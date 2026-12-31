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
    static string dir;
    static LibraryStore storage;
    bool quitting;
    const string site="https://xb-mindmap.local/";
    WebView2 web=new WebView2();
    bool closing,ready;
    string vault;
    string inbox,active="";
    readonly System.Windows.Forms.Timer watch=new System.Windows.Forms.Timer();
    readonly System.Windows.Forms.Timer nap=new System.Windows.Forms.Timer();
    readonly Stopwatch minimized=new Stopwatch();
    string session="";
    int generation;
    bool busy;
    bool Down {get{return WindowState==FormWindowState.Minimized;}}
    void Wake(){
        generation++;
        nap.Stop();
        if(web==null){
            web=new WebView2();
            Mount();
            Init(this,EventArgs.Empty);
        }else if(ready){
            web.Visible=true;
            web.CoreWebView2.Resume();
        }
    }
    void Schedule(){
        if(!Down){Wake();return;}
        generation++;
        minimized.Restart();
        nap.Interval=30000;
        nap.Start();
    }
    async void Sleep(object sender,EventArgs args){
        if(!Down||closing||quitting||!ready||busy||active!="")return;
        int ticket=generation;
        busy=true;
        try{
            var c=web.CoreWebView2;
            if(minimized.ElapsedMilliseconds>=300000){
                nap.Interval=30000;
                c.Resume();
                c.PostWebMessageAsString("sleep:"+ticket);
                return;
            }
            if(await c.ExecuteScriptAsync("canSleep()")!="true"||ticket!=generation||!Down||active!=""||closing)return;
            web.Visible=false;
            bool suspended=await c.TrySuspendAsync();
            if(ticket!=generation||!Down||active!=""||closing){c.Resume();return;}
            if(suspended)nap.Interval=(int)Math.Max(1000,300500-minimized.ElapsedMilliseconds);
        }catch(Exception){if(web!=null&&!web.IsDisposed)web.Visible=true;}
        finally{busy=false;}
    }
    void Mount(){
        web.Dock=DockStyle.Fill;web.DefaultBackgroundColor=BackColor;Controls.Add(web);
    }
    void Poll(object sender, EventArgs args){
        if(closing||quitting||active!=""||(!ready&&web!=null))return;
        try{
            foreach(string f in Directory.EnumerateFiles(inbox,"*.xbrequest")){
                var token=Path.GetFileNameWithoutExtension(f);
                Guid guid;
                if(!Guid.TryParseExact(token,"N",out guid))continue;
                if(File.Exists(Path.Combine(inbox,token+".ok"))||File.Exists(Path.Combine(inbox,token+".error")))continue;
                if(new FileInfo(f).Length>8388608){File.WriteAllText(Path.Combine(inbox,token+".error"),"Over 8 MiB");continue;}
                if(Down){WindowState=FormWindowState.Maximized; if(!ready)return;}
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
        storage=new LibraryStore(dir);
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
        Mount();
        nap.Tick+=Sleep;
        bool wasDown=false;
        Resize+=(s,e)=>{
            if(closing||Down==wasDown)return;
            wasDown=Down;
            Schedule();
        };
        FormClosed+=(s,e)=>{nap.Dispose();watch.Dispose();};
        Shown+=Init;
        FormClosing+=(s,e)=>{if(ready&&!closing&&!test){e.Cancel=true;if(quitting)return;quitting=true;Wake();web.CoreWebView2.PostWebMessageAsString("close");}};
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
            c.SetVirtualHostNameToFolderMapping("xbfig.local",storage.Figures,CoreWebView2HostResourceAccessKind.DenyCors);
            c.NavigationStarting+=(s,a)=>{if(!a.Uri.StartsWith(site,StringComparison.Ordinal))a.Cancel=true;};
            c.NewWindowRequested+=(s,a)=>{a.Handled=true;};
            c.WebMessageReceived+=Message;
            c.ProcessFailed+=(s,a)=>{if(web==null||web.CoreWebView2!=c)return;ready=false;Fail("WebView2: "+a.ProcessFailedKind);};
            if(!test&&inbox==null){
                inbox=Path.Combine(dir,"Inbox");
                Directory.CreateDirectory(inbox);
                watch.Interval=750;watch.Tick+=Poll;watch.Start();
            }
            c.Navigate(site+"index.html"+(test?"?test":""));
        }catch(Exception x){Fail(x.ToString());closing=true;Close();}
    }
    async void Message(object sender,CoreWebView2WebMessageReceivedEventArgs a){
        if(web==null||sender!=web.CoreWebView2||!a.Source.StartsWith(site,StringComparison.Ordinal))return;
        var c=web.CoreWebView2;
        string msg=a.TryGetWebMessageAsString();
        int split=msg.IndexOf(':');if(split<0)return;
        string op=msg.Substring(0,split),data=msg.Substring(split+1);
        try{
            if(op=="tree"||op=="image"||op=="storeImage"){
                int p=data.IndexOf(':');
                if(p<0)return;
                string token=data.Substring(0,p),arg=data.Substring(p+1);
                string result;
                try{result="asset:"+token+":"+await System.Threading.Tasks.Task.Run(()=>storage.Asset(op,arg));}
                catch(Exception){result="assetError:"+token+":";}
                if(!IsDisposed&&web!=null&&web.CoreWebView2==c)c.PostWebMessageAsString(result);
                return;
            }
            if(op=="sleep"){
                if(!ready||!Down||closing||active!=""||sender!=c)return;
                var parts=data.Split(new[]{'\n'},3);
                if(parts.Length!=3||parts[0]!=generation.ToString())return;
                await storage.Save(parts[2]);
                if(!ready||!Down||closing||quitting||active!=""||web==null||web.CoreWebView2!=c||parts[0]!=generation.ToString())return;
                session=parts[1];
                ready=false;
                nap.Stop();
                BeginInvoke(new Action(()=>{
                    if(!Down||closing||active!=""||parts[0]!=generation.ToString()){
                        ready=true;web.Visible=true;c.Resume();session="";return;
                    }
                    c.WebMessageReceived-=Message;
                    web.Dispose();web=null;
                }));
                return;
            }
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
                    await storage.Save(data);Reply(true,"saved");
                    c.PostWebMessageAsString("saved");
                    if(WindowState==FormWindowState.Minimized)WindowState=FormWindowState.Maximized;
                    Activate();
                }catch(Exception err){Reply(false,err.Message);throw;}
                return;
            }
            if(op=="cancelLoad"){closing=true;Close();return;} if(op=="load"){
                if(session!=""){c.PostWebMessageAsString("session:"+session);session="";}
                var json=await storage.Read();
                if(IsDisposed||web==null||c!=web.CoreWebView2)return;
                c.PostWebMessageAsString("data:"+json);
                ready=true;
            }else if(op=="save"||op=="quit"){
                await storage.Save(data);
                if(IsDisposed||web==null||c!=web.CoreWebView2)return;
                c.PostWebMessageAsString("saved");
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
        }catch(Exception x){if(op=="quit")quitting=false;if(IsDisposed||web==null||web.CoreWebView2!=c)return;c.PostWebMessageAsString(op=="save"||op=="quit"||op=="commit"?"writeError":"error");Fail(x.Message);}
    }
}
