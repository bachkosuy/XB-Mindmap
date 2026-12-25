using System;
using System.IO;
using System.Text;
using System.Linq;
using System.Threading;
using System.Drawing;
using System.Windows.Forms;
using System.Diagnostics;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
class XB : Form {
    [DllImport("user32")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32")] static extern bool ShowWindow(IntPtr h,int n);
    [DllImport("user32")] static extern bool IsIconic(IntPtr h);
    static string home=AppDomain.CurrentDomain.BaseDirectory;
    static bool test;
    static string dir,db;
    const string site="https://xb-mindmap.local/";
    WebView2 web=new WebView2();
    bool closing,ready;
    string vault;
    string inbox,active="";
    readonly System.Windows.Forms.Timer watch=new System.Windows.Forms.Timer();
    void Poll(object sender, EventArgs args){
        if(!ready||closing||active!="")return;
        try{
            foreach(string f in Directory.EnumerateFiles(inbox,"*.xbrequest")){
                var token=Path.GetFileNameWithoutExtension(f);
                Guid guid;
                if(!Guid.TryParseExact(token,"N",out guid))continue;
                if(File.Exists(Path.Combine(inbox,token+".ok"))||File.Exists(Path.Combine(inbox,token+".error")))continue;
                if(new FileInfo(f).Length>8388608){File.WriteAllText(Path.Combine(inbox,token+".error"),"Over 8 MiB");continue;}
                string body=File.ReadAllText(f);
                web.CoreWebView2.PostWebMessageAsString("incoming:"+token+":"+body);
                active=token;break;
            }
        }catch(IOException){}catch(UnauthorizedAccessException){}
    }
    void Reply(bool success,string message){
        if(active.Length==0)return;
        string path=Path.Combine(inbox,active+(success?".ok":".error"));
        File.WriteAllText(path+".tmp",message,new UTF8Encoding(false));
        File.Move(path+".tmp",path);
        active="";
    }
    [STAThread] static void Main(string[] args){
        test=args.Contains("--test");
        dir=Path.Combine(home,test?"TestData":"Data");
        db=Path.Combine(dir,"library.json");
        Directory.CreateDirectory(dir);
        bool first;
        using(var guard=new Mutex(true,"Local\\XB_Mindmap_1398"+test,out first)){
            if(!first){
                foreach(var p in Process.GetProcessesByName(Process.GetCurrentProcess().ProcessName)){
                    var h=p.MainWindowHandle;
                    if(h!=IntPtr.Zero){if(IsIconic(h)) ShowWindow(h,9);SetForegroundWindow(h);break;}
                }
                return;
            }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new XB());
        }
    }
    XB(){
        Text="XB Mindmap"; Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor=Color.FromArgb(14,22,31); MinimumSize=new Size(830,540);
        if(test){ClientSize=new Size(1440,850);StartPosition=FormStartPosition.Manual;Location=new Point(-4000,-3000);ShowInTaskbar=false;}
        else WindowState=FormWindowState.Maximized;
        web.Dock=DockStyle.Fill; web.DefaultBackgroundColor=BackColor;Controls.Add(web);
        Shown+=Init;
        FormClosing+=(s,e)=>{if(ready&&!closing&&!test){e.Cancel=true;web.CoreWebView2.PostWebMessageAsString("close");}};
    }
    void Fail(string m){
        if(test)File.WriteAllText(Path.Combine(dir,"result.txt"),m);
        else MessageBox.Show(m,Text,MessageBoxButtons.OK,MessageBoxIcon.Warning);
    }
    async void Init(object sender,EventArgs e){
        try{
            var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(dir,"WebView"));
            await web.EnsureCoreWebView2Async(env);
            var c=web.CoreWebView2;
            c.Settings.AreDefaultContextMenusEnabled=false;c.Settings.IsZoomControlEnabled=false;
            c.Settings.AreBrowserAcceleratorKeysEnabled=false;c.Settings.IsStatusBarEnabled=false;
            c.Settings.AreDevToolsEnabled=false;
            c.SetVirtualHostNameToFolderMapping("xb-mindmap.local",Path.Combine(home,"ui"),CoreWebView2HostResourceAccessKind.Deny);
            vault=Path.Combine(dir,"Attachments");Directory.CreateDirectory(vault);
            c.SetVirtualHostNameToFolderMapping("xbmedia.local",vault,CoreWebView2HostResourceAccessKind.DenyCors);
            c.NavigationStarting+=(s,a)=>{if(!a.Uri.StartsWith(site,StringComparison.Ordinal))a.Cancel=true;};
            c.NewWindowRequested+=(s,a)=>{a.Handled=true;};
            c.WebMessageReceived+=Message;
            c.ProcessFailed+=(s,a)=>{ready=false;Fail("WebView2: "+a.ProcessFailedKind);};
            if(!test){
                inbox=Path.Combine(dir,"Inbox");
                Directory.CreateDirectory(inbox);
                watch.Interval=750;watch.Tick+=Poll;watch.Start();
            }
            c.Navigate(site+"index.html"+(test?"?test":""));
        }catch(Exception x){Fail(x.ToString());closing=true;Close();}
    }
    void Save(string data){
        if(!data.StartsWith("{")||!data.EndsWith("}"))throw new InvalidDataException();
        string tmp=db+".tmp";
        File.WriteAllText(tmp,data,new UTF8Encoding(false));
        if(File.Exists(db)){
            string daily=Path.Combine(dir,"backup-"+DateTime.Today.ToString("yyyy-MM-dd")+".json");
            if(!File.Exists(daily)){
                File.Copy(db,daily);
                foreach(var f in Directory.GetFiles(dir,"backup-????-??-??.json").OrderByDescending(t=>t).Skip(14))File.Delete(f);
            }
            File.Replace(tmp,db,db+".bak");
        }else File.Move(tmp,db);
    }
    async void Message(object sender,CoreWebView2WebMessageReceivedEventArgs a){
        if(!a.Source.StartsWith(site,StringComparison.Ordinal))return;
        var c=web.CoreWebView2;
        string msg=a.TryGetWebMessageAsString();
        int split=msg.IndexOf(':');if(split<0)return;
        string op=msg.Substring(0,split),data=msg.Substring(split+1);
        try{
            if(op=="copyText"){
                if(data.Length==0)return;
                try{
                    string text=data.Replace("\r\n","\n").Replace("\n","\r\n");
                    Clipboard.SetDataObject(text,true,5,30);
                }catch(Exception){c.PostWebMessageAsString("copyFailed");}
                return;
            }
            if(op=="busy"){active="";return;}
            if(op=="reject"){Reply(false,data);return;}
            if(op=="commit"&&active.Length>0){
                try{
                    Save(data);Reply(true,"saved");
                    c.PostWebMessageAsString("saved");
                    if(WindowState==FormWindowState.Minimized)WindowState=FormWindowState.Maximized;
                    Activate();
                }catch(Exception err){Reply(false,err.Message);throw;}
                return;
            }
            if(op=="cancelLoad"){closing=true;Close();return;} if(op=="load"){
                c.PostWebMessageAsString("data:"+(File.Exists(db)?File.ReadAllText(db):""));
                ready=true;
            }else if(op=="save"||op=="quit"){
                Save(data);c.PostWebMessageAsString("saved");
                if(op=="quit"){closing=true;BeginInvoke(new Action(Close));}
            }else if(op=="folder"&&!test){Process.Start("explorer.exe","\""+dir+"\"");}
            else if(op=="web"&&!test){
                Uri address;
                if(Uri.TryCreate(data,UriKind.Absolute,out address)&&(address.Scheme=="https"||address.Scheme=="http")&&address.UserInfo=="")
                    Process.Start(new ProcessStartInfo(address.AbsoluteUri){UseShellExecute=true});
            }else if(op=="attach"&&!test){
                using(var picker=new OpenFileDialog()){
                    bool video=data=="clip";
                    picker.Filter=video?"Video|*.mp4;*.webm;*.mov":"Tệp|*.*";
                    if(picker.ShowDialog(this)!=DialogResult.OK)return;
                    var ext=video?Path.GetExtension(picker.FileName).ToLowerInvariant():".bin";
                    if(video&&!new[]{".mp4",".webm",".mov"}.Contains(ext))return;
                    string name=Guid.NewGuid().ToString("N")+ext;
                    File.Copy(picker.FileName,Path.Combine(vault,name),false);
                    c.PostWebMessageAsString("attachment:"+Path.GetFileName(picker.FileName)+"\n"+name);
                }
            }else if(op=="reveal"&&!test){
                string[] attachment=data.Split(new char[]{'\n'},2);data=attachment[0];
                if(!System.Text.RegularExpressions.Regex.IsMatch(data,@"\A[a-f0-9]{32}\.(bin|mp4|webm|mov)\z"))return;
                string source=Path.Combine(vault,data);
                if(!File.Exists(source)){Fail("Không tìm thấy bản đính kèm trong Data/Attachments.");return;}
                if(data.EndsWith(".bin")){
                    using(var dlg=new SaveFileDialog()){
                        if(attachment.Length==2)dlg.FileName=String.Concat(attachment[1].Split(Path.GetInvalidFileNameChars()));
                        dlg.Filter="Tệp|*.*";dlg.Title="Lưu bản sao tệp đính kèm";dlg.InitialDirectory=home;
                        if(dlg.ShowDialog(this)==DialogResult.OK)File.Copy(source,dlg.FileName,true);
                    }
                }else Process.Start("explorer.exe","/select,\""+source+"\"");
            }else if(op=="print"&&!test)c.ShowPrintUI(CoreWebView2PrintDialogKind.Browser);
            else if(op=="export"&&!test){
                var p=data.Split(new char[]{'\n'},3);
                if(!new[]{"png","svg","json","md"}.Contains(p[0]))return;
                using(var dialog=new SaveFileDialog()){
                    dialog.Filter=p[0]+"|*."+p[0]; dialog.DefaultExt=p[0];
                    dialog.FileName=String.Concat(p[1].Split(Path.GetInvalidFileNameChars()))+"."+p[0];
                    dialog.InitialDirectory=home;
                    if(dialog.ShowDialog(this)==DialogResult.OK){
                        if(p[0]=="png")File.WriteAllBytes(dialog.FileName,Convert.FromBase64String(p[2]));
                        else File.WriteAllText(dialog.FileName,p[2],new UTF8Encoding(false));
                        c.PostWebMessageAsString("exported");
                    }
                }
            }else if(op=="capture"&&test&&(data=="map"||data=="home")){
                using(var f=File.Create(Path.Combine(dir,data+".png")))await c.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,f);
                c.PostWebMessageAsString("captured");
            }else if(op=="test"&&test){File.WriteAllText(Path.Combine(dir,"result.txt"),data);Close();}
        }catch(Exception x){c.PostWebMessageAsString("error");Fail(x.Message);}
    }
}

