using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Collections.Generic;
using System.Web.Script.Serialization;

// Only the library index is mutable. Publish it last, after flushing new objects.
sealed class LibraryStore {
    readonly string index, maps;
    public readonly string Figures;
    public LibraryStore(string dir) {
        index=Path.Combine(dir,"library.json");
        maps=Directory.CreateDirectory(Path.Combine(dir,"Maps")).FullName;
        Figures=Directory.CreateDirectory(Path.Combine(dir,"Figures")).FullName;
    }
    static readonly UTF8Encoding Utf=new UTF8Encoding(false,true);
    static void Publish(string path,byte[] bytes,bool replace) {
        if(!replace&&File.Exists(path)){
            if(!File.ReadAllBytes(path).SequenceEqual(bytes))throw new InvalidDataException("File content mismatch: "+path);
            return;
        }
        string tmp=path+"."+Guid.NewGuid().ToString("N")+".tmp";
        try{
            using(var f=new FileStream(tmp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                f.Write(bytes,0,bytes.Length);f.Flush(true);
            }
            if(replace&&File.Exists(path))File.Replace(tmp,path,path+".bak");
            else File.Move(tmp,path);
        }finally{if(File.Exists(tmp))File.Delete(tmp);}
    }
    string Tree(string key){
        if(!Regex.IsMatch(key,@"\A[a-f0-9]{32}\z"))throw new InvalidDataException("Bad map reference");
        return Path.Combine(maps,key+".json");
    }
    static string Digest(byte[] bytes){
        using(var sha=SHA256.Create())return BitConverter.ToString(sha.ComputeHash(bytes)).Replace("-","").ToLowerInvariant();
    }
    static string Mime(string ext){return ext=="jpg"?"jpeg":ext;}
    public string Asset(string op,string value){
        if(op=="tree")return File.ReadAllText(Tree(value),Utf);
        if(op=="image"){
            if(!Regex.IsMatch(value,@"\A[a-f0-9]{64}\.(png|jpg|webp)\z"))throw new InvalidDataException();
            var bytes=File.ReadAllBytes(Path.Combine(Figures,value));
            if(Digest(bytes)!=value.Substring(0,64))throw new InvalidDataException("Image checksum mismatch");
            return "data:image/"+Mime(Path.GetExtension(value).Substring(1))+";base64,"+Convert.ToBase64String(bytes);
        }
        var head=Regex.Match(value,@"\Adata:image/(png|jpeg|webp);base64,");
        if(op!="storeImage"||!head.Success)throw new InvalidDataException();
        var buf=Convert.FromBase64String(value.Substring(head.Length));
        string name=Digest(buf)+"."+head.Groups[1].Value.Replace("jpeg","jpg");
        Publish(Path.Combine(Figures,name),buf,false);
        return "https://xbfig.local/"+name;
    }
    // WebView sends one compact JSON index, followed by changed trees only.
    // Acknowledgements are issued in order, including on close and deep sleep.
    readonly HashSet<string> recent=new HashSet<string>();
    HashSet<string> previous;
    public void Commit(string payload){
        var lines=payload.Split('\n');
        var json=new JavaScriptSerializer{MaxJsonLength=Int32.MaxValue,RecursionLimit=512};
        var doc=json.Deserialize<Dictionary<string,object>>(lines[0]);
        if((int)doc["version"]!=2||!(doc["maps"] is System.Collections.IEnumerable))throw new InvalidDataException();
        var refs=new HashSet<string>();
        foreach(Dictionary<string,object> m in (System.Collections.IEnumerable)doc["maps"]){
            string k=(string)m["_xbRoot"];
            Tree(k);refs.Add(k);
        }
        for(int i=1;i<lines.Length;i++){
            string k=lines[i].Substring(0,32), body=lines[i].Substring(32);
            if(!refs.Contains(k)||!body.StartsWith("{")||!body.EndsWith("}"))throw new InvalidDataException("Invalid tree");
            string path=Tree(k);
            bool fresh=!File.Exists(path);
            Publish(path,Utf.GetBytes(body),false);
            if(fresh)recent.Add(k);
        }
        foreach(string k in refs)if(!File.Exists(Tree(k)))throw new FileNotFoundException("Missing tree "+k);
        if(File.Exists(index)){
            string dir=Path.GetDirectoryName(index);
            string daily=Path.Combine(dir,"backup-"+DateTime.Today.ToString("yyyy-MM-dd")+".json");
            if(!File.Exists(daily)){
                File.Copy(index,daily);
                recent.Clear(); // Never collect objects that could appear in a daily snapshot.
                foreach(var p in Directory.GetFiles(dir,"backup-????-??-??.json").OrderByDescending(x=>x).Skip(14))
                    try{File.Delete(p);}catch(IOException){}catch(UnauthorizedAccessException){}
            }
            if(File.ReadAllText(index,Utf)==lines[0])return;
        }
        Publish(index,Utf.GetBytes(lines[0]),true);
        // Reclaim only revisions created during this run and superseded in BOTH indexes.
        if(previous!=null)foreach(string k in recent.Where(k=>!refs.Contains(k)&&!previous.Contains(k)).ToArray()){
            try{File.Delete(Tree(k));recent.Remove(k);}catch(IOException){}catch(UnauthorizedAccessException){}
        }
        previous=refs;
    }
    Task queue=Task.FromResult(0);
    public Task Save(string packet){
        queue=queue.ContinueWith(prior=>Commit(packet),TaskScheduler.Default);
        return queue;
    }
    public Task<string> Read(){
        return queue.ContinueWith(prior=>{
            if(prior.IsFaulted)throw prior.Exception;
            if(File.Exists(index)){
                string data=File.ReadAllText(index,Utf);
                if(String.IsNullOrWhiteSpace(data))throw new InvalidDataException("Empty library");
                return data;
            }
            if(File.Exists(index+".bak")||Directory.EnumerateFiles(maps,"*.json").Any())throw new IOException("Missing library.json");
            return "";
        },TaskScheduler.Default);
    }
}
