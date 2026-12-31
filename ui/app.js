'use strict';
const $=id=>document.getElementById(id), board=$('board'), menu=$('menu'), bar=$('bar'), dialog=$('dialog'),host=window.chrome.webview,send=(op,v='')=>host.postMessage(op+':'+v);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const ico=name=>'<i data-lucide="'+name+'"></i>', icons=()=>lucide.createIcons({attrs:{'aria-hidden':true}});
const btn=(cmd,icon,title,label='',cls='')=>'<button type="button" class="'+(label?'':'sq ')+cls+'" data-do="'+esc(cmd)+'" title="'+esc(title)+'" aria-label="'+esc(title)+'">'+(icon?ico(icon):'')+label+'</button>';
const item=(cmd,icon,title,key='')=>btn(cmd,icon,title,esc(title)+'<small>'+esc(key)+'</small>');
const palette=['#ed62ae','#60b8ff','#35cbb2','#ffb453','#b492ff','#ff786c','#8cd778','#e4ce60','#61d5ec','#93a4bf'];
const id=()=>crypto.randomUUID(), clone=structuredClone.bind(window), low=s=>s.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/đ/g,'d');
let db,map,view='all',sel=null,edit=null,drag=null,hand=false,spaced=false,hist=[],future=[],buffer,folder='private',timer,toastTimer,loading=true;
let pos=new Map(),cam={x:0,y:0,z:1},mini=false,bounds,searchIndex=0,failed=false;
const node=(text='',kids=[])=>({id:id(),text,kids});
const make=(title,root=node(title),group='private')=>({id:id(),title,root,group,time:Date.now(),recent:Date.now()});
const walk=(r,fn,p=null)=>{fn(r,p);r.kids.forEach(k=>walk(k,fn,r))};
function all(r){let a=[];walk(r,n=>a.push(n));return a}
const get=i=>map&&all(map.root).find(n=>n.id===i), parent=n=>all(map.root).find(p=>p.kids.includes(n)),current=()=>get(sel);
function initial(){
 let root=node('XB Mindmap',[
 node('Bắt đầu',[node('Nhấp đúp để sửa chữ'),node('Tab   ·   Thêm nhánh con'),node('Enter   ·   Thêm nhánh cùng cấp')]),
 node('Sắp xếp',[node('Alt + kéo nhánh sang chủ đề khác'),node('Bấm dấu trừ để thu gọn')]),
 node('Di chuyển',[node('Ctrl + cuộn để thu phóng'),node('Giữ Space và kéo bảng')]),
 node('Thư viện',[node('Ctrl + N   ·   Sơ đồ mới'),node('Ctrl + K   ·   Tìm nhanh')])]);
 root.kids.forEach((k,i)=>{k.side=i<2?1:-1;k.color=palette[i];k.bold=true});
 let a=make('Làm quen với XB Mindmap',root);a.star=true;
 return {version:1,groups:[{id:'private',title:'Cá nhân'}],maps:[a],last:a.id,closed:[]}
}
function toast(t){clearTimeout(toastTimer);$('toast').textContent=t;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,2600)}
function writeDB(split=false){
 const encode=()=>split?packet():JSON.stringify(db);
 const input=$('editor');
 if(!edit||!input||(!input.value.trim()&&edit.shape!==10&&!edit.figure))return encode();
 let old=edit.text,items=edit.phrases,formats=edit.formats;edit.phrases=input.syncPhrases();edit.formats=input.syncFormats();edit.text=input.value.trim();
 try{return encode()}finally{edit.text=old;edit.phrases=items;edit.formats=formats}
}
function save(now=false){if(loading||document.body.inert)return;clearTimeout(timer);let f=()=>pushSave('save');if(now)f();else timer=setTimeout(f,300)}
function status(){if($('saved'))$('saved').innerHTML=ico(failed?'circle-alert':'cloud-check')+(failed?'Lỗi lưu':'Đã lưu trên máy');icons()}
function popup(html,x,y){menu.innerHTML=html;menu.hidden=false;icons();menu.style.left=Math.max(5,Math.min(x,innerWidth-menu.offsetWidth-6))+'px';menu.style.top=Math.max(5,Math.min(y,innerHeight-menu.offsetHeight-6))+'px'}
function hide(){menu.hidden=true}
function modal(title,body,submit,ok='Lưu'){
 hide();dialog.innerHTML='<form><h2>'+esc(title)+'</h2>'+body+'<div class="actions">'+(submit?'<button type="button" id="dismiss">Hủy</button>':'')+'<button class="primary">'+esc(ok)+'</button></div></form>';
 if($('dismiss'))$('dismiss').onclick=()=>dialog.close();
 dialog.querySelector('form').onsubmit=e=>{e.preventDefault();let v=$('value')?.value.trim();if(submit&&submit(v)===false)return;dialog.close()};
 dialog.showModal();$('value')?.select();icons()
}
function ask(title,v,fn){modal(title,'<input id="value" required maxlength="150" autocomplete="off" value="'+esc(v)+'">',s=>s?fn(s):false)}
function help(){
 modal('Phím tắt',[
 ['Tất cả công cụ','/'],['Sơ đồ / Giao diện / Thẻ','Q / W / Shift + C'],['Hình / Giấy ghi chú / Chữ','S / N / T'],['Biểu tượng / Liên kết / Vẽ','X / K / H'],['Khung vùng / Chèn ảnh','. / I'],['Quét vùng chọn','Kéo trái trên nền trống'],['Thêm vào vùng chọn','Shift + kéo / nhấp'],['Xóa vùng chọn','Delete'],['Di chuyển sơ đồ','Vuốt hai ngón'],['Thu phóng','Ctrl + cuộn'],['Di chuyển ô tự do','Kéo'],['Đổi cấp hoặc thứ tự','Alt + kéo'],['Khóa / mở ô','Shift + L'],['Sao chép / dán kiểu','Ctrl + Alt + C / V'],['Thêm bình luận','Ctrl + Alt + M'],['Tạo chủ đề / thêm nhánh','M'],['Đường tự do','L rồi kéo'],['Nối hai chủ đề','C, rồi chọn đích'],['Chỉnh đường nối','Nhấp, kéo giữa hoặc hai đầu'],['Sửa nhãn đường','F2 / Enter'],['Thêm nhánh con','Tab'],['Chốt khi đang sửa','Enter'],['Thêm nhánh khi chỉ chọn ô','Enter'],['Đổi kích thước','Kéo cạnh hoặc góc'],['Đổi phía chữ trên ngoặc','Chọn ngoặc → Đổi phía chữ'],['Chèn dòng khi sửa','Shift + Enter'],['Sửa nội dung','F2 / Nhấp đúp'],['Chọn nhánh','← ↑ ↓ →'],['Thu gọn / mở rộng','Alt + .'],['Sao chép / cắt / dán','Ctrl + C / X / V'],['Nhân đôi','Ctrl + D'],['Xóa và giữ nhánh con','Ctrl + Delete'],['Hoàn tác / Làm lại','Ctrl + Z / Y'],['Vừa màn hình','Ctrl + 0'],['Di chuyển bảng','Space + kéo'],['Tìm nội dung','Ctrl + F'],['Thư viện / Sơ đồ mới','Ctrl + K / N'],['Xuất PDF','Ctrl + P']
 ].map(([l,k])=>'<div class="line">'+l+'<kbd>'+k+'</kbd></div>').join('')+'<p>Kéo để đặt ô tự do. Giữ Alt khi kéo để đổi cấp, thứ tự hoặc bên của nhánh. Dữ liệu tự lưu trong thư mục Data.</p>',null,'Đóng')
}
const groupName=g=>db.groups.find(x=>x.id===g)?.title||'Cá nhân';
const pages={all:'Thư viện',recent:'Gần đây',star:'Yêu thích',trash:'Thùng rác'};
function shell(){
 let side=$('side'),scroll=$('tree')?.scrollTop||0;
 side.hidden=!!db.hide;document.body.classList.toggle('light',!!db.light);
 side.innerHTML='<div class="brand">'+btn('sidebar','panel-left','Ẩn thanh bên')+'<span class="logo">'+ico('waypoints')+'</span><span class="grow">XB Mindmap</span>'+btn('new','plus','Sơ đồ mới (Ctrl + N)','','purple')+'</div>'+
 ['all','recent','star'].map((k,i)=>btn('view:'+k,['layout-grid','history','star'][i],pages[k],pages[k],!map&&view===k?'active':'')).join('')+
 '<div class="eyebrow">THƯ MỤC<span class="grow"></span>'+btn('group','folder-plus','Thêm thư mục')+'</div><div id="tree">'+db.groups.map(g=>{
 let open=!db.closed.includes(g.id);
 return '<div class="row">'+btn('fold:'+g.id,open?'chevron-down':'chevron-right','Đóng / mở thư mục')+btn('view:'+g.id,g.id==='private'?'lock-keyhole':'folder',g.title,'<span class="cut">'+esc(g.title)+'</span>','grow')+btn('gmenu:'+g.id,'ellipsis','Tùy chọn thư mục','','more')+'</div>'+
 (open?db.maps.filter(a=>!a.trash&&a.group===g.id).map(a=>'<div class="row sub '+(map===a?'here':'')+'">'+btn('open:'+a.id,'network',a.title,'<span class="cut">'+esc(a.title)+'</span>','grow')+btn('options:'+a.id,'ellipsis','Tùy chọn','','more')+'</div>').join(''):'')
 }).join('')+'</div>'+btn('theme',db.light?'moon':'sun','Đổi giao diện',db.light?'Giao diện tối':'Giao diện sáng')+btn('view:trash','trash-2','Thùng rác','Thùng rác')+btn('folder','folder-open','Mở thư mục lưu','Dữ liệu trên máy');
 $('tree').scrollTop=scroll;
 $('top').innerHTML=(db.hide?btn('sidebar','panel-left','Mở thanh bên'):'')+(map?
 btn('view:'+map.group,'folder',groupName(map.group),'<span class="cut">'+esc(groupName(map.group))+'</span>','muted name')+'<span class="muted">/</span>'+btn('title','network','Đổi tên','<span class="cut">'+esc(map.title)+'</span>','name')+btn('options:'+map.id,'chevron-down','Tùy chọn sơ đồ')+btn('star:'+map.id,'star','Yêu thích','',map.star?'gold':'')+
 '<span class="grow"></span>'+viewButtons()+'<span id="saved" class="saved"></span>'+btn('export','download','Xuất sơ đồ','Xuất')+btn('focus','maximize','Ẩn / hiện công cụ (F8)')+btn('find','search','Tìm trong sơ đồ (Ctrl + F)')+btn('help','circle-help','Phím tắt'):
 '<strong style="margin-left:9px">XB Mindmap</strong><span class="grow"></span>'+btn('import','file-up','Nhập tệp','Nhập tệp')+btn('outline','list-tree','Dán dàn ý','Dán dàn ý')+btn('help','circle-help','Phím tắt'));
 board.hidden=!map;$('home').hidden=!!map;
 if(map)status();else icons()
}
function library(v='all'){navigation++;clearReadingLinks();clearRegion();drag=null;page='canvas';$('atlas').hidden=true;$('atlas').replaceChildren();board.classList.remove('reading');stopPeek();pending=null;penDrag=null;
 finish();hide();if(map)remember();connecting=null;map=null;db.last=null;sel=null;view=v;folder=pages[v]?'private':v;
 $('find').hidden=true;document.body.classList.remove('focus');shell();
 $('home').innerHTML='<div class="flex wrap"><h1>'+esc(pages[v]||groupName(v))+'</h1><span class="grow"></span><input id="query" placeholder="Tìm tên hoặc nội dung…" autocomplete="off">'+btn('new','plus','Sơ đồ mới','Sơ đồ mới','primary')+'</div><div id="cards"></div>';
 $('query').oninput=cards;cards();save()
}
function cards(){return showCards()}
function options(a,x,y){let k=':'+a.id;popup(item('rename'+k,'pencil','Đổi tên')+item('duplicate'+k,'copy','Tạo bản sao')+item('move'+k,'folder-input','Chuyển thư mục')+item('star'+k,'star',a.star?'Bỏ yêu thích':'Yêu thích')+'<hr>'+item('trash'+k,'trash-2','Đưa vào thùng rác'),x,y)}
function remember(){if(map&&board.clientWidth>0&&board.clientHeight>0)map.cam={...cam,w:board.clientWidth,h:board.clientHeight}}
function openMap(a,fresh=false,restored=null){imagePointer=null;navigation++;stopCards();clearReadingLinks();clearRegion();drag=null;page='canvas';topic=0;board.classList.remove('reading');$('atlas').hidden=true;$('atlas').replaceChildren();stopPeek();pending=null;penDrag=null;$('sketch').innerHTML='';extras.clear();
 finish();hide();if(map)remember();connecting=null;map=a;view='';folder=a.group;db.last=a.id;a.recent=Date.now();sel=null;hist=[];future=[];hand=false;mini=false;
 if(restored){({hist,future,hand,mini}=restored);restoreSelection(restored.selection)}
 $('find').hidden=true;$('mini').hidden=!mini;shell();tools();render();
 if(a.cam&&!fresh){cam={...a.cam};cam.x+=(board.clientWidth-cam.w)/2;cam.y+=(board.clientHeight-cam.h)/2;transform()}else fit();
 if(fresh)begin(a.root);else if(a.startPage==='overview'||(a.root.study&&chapters().length>1&&all(a.root).length>=24&&a.startPage!=='canvas'))showPage('overview');save()
}
function create(a=make('Chưa đặt tên',node('Chủ đề chính'),folder),fresh=true){
 db.maps.unshift(a);db.closed=db.closed.filter(k=>k!==a.group);openMap(a,fresh)
}
function snap(){return JSON.stringify({root:map.root,title:map.title,auto:map.auto,...selectionState()})}
function before(){hist.push(snap());if(hist.length>100)hist.shift();future=[]}
function changed(){map.time=Date.now();remember();render();save();historyButtons()}
function undo(redo=false){finish();let from=redo?future:hist,to=redo?hist:future;if(!from.length)return;to.push(snap());let s=JSON.parse(from.pop());clearRegion();restoreSelection(s);map.root=s.root;map.title=s.title;map.auto=s.auto;shell();changed()}
function historyButtons(){for(let [op,stack] of [['undo',hist],['redo',future]]){let b=document.querySelector('#bottom [data-do="'+op+'"]');if(b)b.disabled=!stack.length}}

const ctx=document.createElement('canvas').getContext('2d');
function measure(n,root,override){
 let custom=boxDimensions(n);if(custom)return {...custom,lines:[],weight:400,size:16};
 let size=override??(n.size||(root?22:16)),weight=n.bold||root?600:400;
 if(!override&&n.shape===10&&n.braceBase&&n.text&&!n.figure)return fitBraceLabel(n,root,size);
 const hasStyle=key=>n.formats?.some(p=>p.key===key&&p.on);
 ctx.font=(n.italic||hasStyle('italic')?'italic ':'')+(hasStyle('bold')?700:weight)+' '+size+'px "Segoe UI"';
 const brace=n.shape===10,margin=root?45:36;
 const room=brace?n.minW-braceBand:n.minW/shapes[n.shape||0][2];
 const wrap=n.wrapW&&n.minW?clamp(room-margin,24,1564):312;
 let lines=[];for(let line of labelText(n).split('\n')){
 let acc='';for(let word of line.split(/(\s+)/)){
 if(acc&&ctx.measureText(acc+word).width>wrap){lines.push(acc.trimEnd());acc=''}
 for(let ch of word){if(ctx.measureText(acc+ch).width>wrap){lines.push(acc);acc=''}acc+=ch}
 }lines.push(acc)}
 let w=Math.max(brace||n.wrapW?50:root?126:50,...lines.map(t=>Math.ceil(ctx.measureText(t).width)+(root?45:36)));
 return {size,weight,lines,...dimensions(n,n.figure?Math.max(330,w):w,Math.ceil(lines.length*size*1.38)+(root?28:21)+(n.figure?176:0))}
}
function layout(root,part=false){
 let dict=new Map(),r={n:root,x:0,y:0,s:0,color:root.color||palette[4],...measure(root,true)};dict.set(root.id,r);
 arrange(root,dict,r,part);
 for(let a of dict.values()){if(part&&a===r)continue;a.x+=a.n.dx||0;a.y+=a.n.dy||0}
 layoutStack(root,dict);
 freeLayout(root,dict);
 if(!part)for(let o of dict.values()){o.x+=o.n.shiftX||0;o.y+=o.n.shiftY||0}
 if(!part)anchorBraces(dict);
 let arr=[...dict.values()],x=Math.min(...arr.map(o=>o.x-o.w/2))-45,y=Math.min(...arr.map(o=>o.y-o.h/2))-40;
 return {dict,b:{x,y,w:Math.max(...arr.map(o=>o.x+o.w/2))+45-x,h:Math.max(...arr.map(o=>o.y+o.h/2))+40-y}}
}
let connecting=null;
function linkMode(n){
 connecting=connecting?null:n.id;choose(n);tools();toast(connecting?'Chọn chủ đề thứ hai để nối · Esc để hủy':'Đã hủy nối')
}
function joinNodes(a,b){
 connecting=null;if(a&&a!==b){before();a.links=a.links||[];if(a.links.includes(b.id)){a.links=a.links.filter(i=>i!==b.id);forgetLink(a,b.id)}else a.links.push(b.id);changed()}
 choose(b);tools()
}
function fg(c){return (parseInt(c.slice(1,3),16)*.299+parseInt(c.slice(3,5),16)*.587+parseInt(c.slice(5),16)*.114)>148?'#162434':'#fff'}
function picture(root,thumb=false,white=false){
 let {dict,b}=layout(root);let light=white||db.light;
 let paths=curves(dict,light,false,b);let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+[b.x,b.y,b.w,b.h].join(' ')+'" width="'+b.w+'" height="'+b.h+'">'+(thumb?'':'<rect x="'+b.x+'" y="'+b.y+'" width="100%" height="100%" fill="'+(light?'#ffffff':'#0e1720')+'"/>')+paths;
 for(let o of ordered(dict)){
 let {x,y,w,h,n}=o;
 svg+=svgObject(o,light);
 if(n.fold&&n.kids.length)svg+='<circle r="6" cx="'+(o.down?x:x+(o.s||1)*(w/2+10))+'" cy="'+(o.down?y+h/2+10:y)+'" fill="'+o.color+'"/>'
 }return svg+'</svg>'
}
function render(){stopPeek();hidePhrases();
 let {dict,b}=layout(map.root);pos=dict;bounds=b;drawWires();
 let out='';for(let o of ordered(pos)){
 let {n,x,y,w,h,s,color,weight,size}=o;
 let add=(d,cmd,label,tip,fold=false)=>'<button title="'+tip+'" data-do="'+cmd+':'+n.id+'" class="handle '+(fold?'folded':'')+(o.down?' south':'')+'" style="'+(o.down?'':(d===1?'right':'left')+':-21px')+'">'+label+'</button>';
 out+='<div id="n'+n.id+'" data-id="'+n.id+'" data-kind="'+esc(n.kind||'')+'" class="node '+(n.shape===10?'brace ':'')+(!o.p?'root ':'')+(n.study?'study ':'')+(sel===n.id||extras.has(n.id)?'chosen':'')+'" style="left:'+(x-w/2)+'px;top:'+(y-h/2)+'px;width:'+w+'px;height:'+h+'px;--color:'+color+';font-size:'+size+'px;font-weight:'+weight+';font-style:'+(n.italic?'italic':'normal')+';'+'">'+objectBody(o)+extraBadge(n)+
 (n.kids.some(t=>!t.free)?add(s||1,'collapse',n.fold?n.kids.filter(t=>!t.free).reduce((z,c)=>z+all(c).length,0):'−',n.fold?'Mở rộng':'Thu gọn',n.fold):n.locked?'':add(s||1,'child','+','Thêm nhánh con'))+
 (!o.p&&!n.locked&&!o.down&&!['right','balance','groups'].includes(o.viz?.flow)?add(-1,'left','+','Thêm nhánh trái'):'')+'</div>'
 }
 $('nodes').innerHTML=out;transform();toolbar()
}
function transform(){stopPeek();hidePhrases();
 $('space').style.transform='translate('+cam.x+'px,'+cam.y+'px) scale('+cam.z+')';
 $('space').style.setProperty('--hit',12/cam.z+'px');
 let step=22*cam.z;while(step<10)step*=2;
 board.style.backgroundSize=step+'px '+step+'px';board.style.backgroundPosition=cam.x+'px '+cam.y+'px';
 if($('percent'))$('percent').textContent=Math.round(cam.z*100)+'%';
 placeBar();drawMini()
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function fit(){let w=board.clientWidth,h=board.clientHeight,b=bounds,z=clamp(Math.min((w-95)/b.w,(h-90)/b.h),.04,1.15);
 cam={x:w/2+18-(b.x+b.w/2)*z,y:h/2-(b.y+b.h/2)*z,z};transform();remember()}
function zoom(f,x=board.clientWidth/2,y=board.clientHeight/2){
 let z=clamp(cam.z*f,.04,4);cam.x=x+(cam.x-x)*z/cam.z;cam.y=y+(cam.y-y)*z/cam.z;cam.z=z;transform();remember();save()
}
function drawMini(){
 if(!mini)return;let c=$('mini'),g=c.getContext('2d'),b=bounds,k=Math.min(c.width/b.w,c.height/b.h),x=c.width/2-(b.x+b.w/2)*k,y=c.height/2-(b.y+b.h/2)*k;
 g.clearRect(0,0,c.width,c.height);
 for(let o of pos.values()){g.fillStyle=o.color;g.fillRect(x+(o.x-o.w/2)*k,y+(o.y-o.h/2)*k,o.w*k,Math.max(3,o.h*k))}
 g.strokeStyle='#8b80ff';g.lineWidth=3;g.strokeRect(x-cam.x*k/cam.z,y-cam.y*k/cam.z,board.clientWidth*k/cam.z,board.clientHeight*k/cam.z);
 c.onclick=e=>{cam.x=board.clientWidth/2-(e.offsetX*2-x)/k*cam.z;cam.y=board.clientHeight/2-(e.offsetY*2-y)/k*cam.z;transform();remember();save()}
}
function tools(){
 $('tools').innerHTML=rail();
 $('bottom').innerHTML='<div class="panel">'+btn('undo','undo-2','Hoàn tác (Ctrl + Z)')+btn('redo','redo-2','Làm lại (Ctrl + Y)')+'</div><div class="panel">'+btn('out','minus','Thu nhỏ')+btn('in','plus','Phóng to')+btn('fit','','Vừa màn hình (Ctrl + 0)','<span id="percent">100%</span>')+btn('mini','map','Bản đồ nhỏ')+'</div><div class="panel">'+btn('commands','zap','Lệnh nhanh')+btn('help','circle-help','Phím tắt')+'</div>';
 board.style.cursor=pending?'crosshair':hand?'grab':'';historyButtons();icons();transform()
}
function placeBar(){if(framed())return placeFrame();if(bar.hidden)return;let o=pos.get(sel);if(!o)return;
 let cx=cam.x+o.x*cam.z,cy=cam.y+o.y*cam.z;
 bar.classList.toggle('outside',cx+o.w*cam.z/2<0||cy+o.h*cam.z/2<0||cx-o.w*cam.z/2>board.clientWidth||cy-o.h*cam.z/2>board.clientHeight);
 bar.style.left=clamp(cam.x+o.x*cam.z-bar.offsetWidth/2,6,board.clientWidth-bar.offsetWidth-6)+'px';
 const cluster=[o,...(o.n.braceRefs||[]).map(id=>pos.get(id)).filter(Boolean)];
 let top=cam.y+Math.min(...cluster.map(t=>t.y-t.h/2))*cam.z-bar.offsetHeight-12;
 let below=cam.y+Math.max(...cluster.map(t=>t.y+t.h/2))*cam.z+14;
 bar.style.top=clamp(top<5&&below<=board.clientHeight-bar.offsetHeight-6?below:top,4,board.clientHeight-bar.offsetHeight-6)+'px'
}
function choose(n,ensure=false){
 finish();clearRegion();document.querySelectorAll('.node.chosen').forEach(el=>el.classList.remove('chosen'));sel=n?.id||null;$('n'+sel)?.classList.add('chosen');toolbar();if(ensure&&n)reveal(n)
}
function reveal(n){
 let o=pos.get(n.id);if(!o)return;
 let x=cam.x+o.x*cam.z,y=cam.y+o.y*cam.z;
 if(x-o.w*cam.z/2<70||x+o.w*cam.z/2>board.clientWidth-30||y<105||y>board.clientHeight-85){
 cam.x=board.clientWidth/2-o.x*cam.z;cam.y=board.clientHeight/2-o.y*cam.z;transform()
 }}
function begin(n,start){
 if(!n||edit)return;if(n.kind==='ink')return;if(n.kind==='table'&&n.cells)return editTable(n);if(n.locked)return toast('Ô đã khóa · Shift + L để mở');choose(n,n.shape!==10);
 let el=$('n'+n.id);if(!el)return;
 edit=n;bar.hidden=true;
 let input=document.createElement('textarea');input.id='editor';input.spellcheck=false;input.value=start??n.text;
 const face=el.querySelector('.objFace'),o=pos.get(n.id);
 input.rows=1;face.append(input);
 input.oninput=e=>{if(e)save();positionEditor(input,n,o)};
 input.oninput();if(start!=null)save();input.focus({preventScroll:true});if(start==null)input.select();
 trackPhrases(input,n);input.onblur=()=>finish();
 input.onkeydown=e=>{
 if(e.isComposing)return;
 if(e.key==='Escape'||(e.key==='Enter'&&!e.shiftKey)||e.key==='Tab'){
  e.preventDefault();e.stopPropagation();if(e.repeat)return;
  finish();if(e.key==='Tab')add(n)
 }
 };input.onpointerdown=e=>e.stopPropagation()
}
function finish(cancel=false){
 if(!edit)return;let n=edit,input=$('editor'),v=input.value.trim();hidePhrases();edit=null;input.onblur=null;input.remove();
 if(!cancel&&(v||n.shape===10||n.figure)&&v!==n.text){before();let old=pos.get(n.id);n.phrases=input.syncPhrases();n.formats=input.syncFormats();n.text=v;
 if(n.shape===10)pinBrace(n,old);
 if(v&&n===map.root&&(map.auto||map.title==='Chưa đặt tên')){map.title=v.split('\n')[0].slice(0,120);map.auto=true;shell()}changed()}else{
  const el=$('n'+n.id),o=pos.get(n.id);
  if(el&&o){const tpl=document.createElement('template');tpl.innerHTML=objectBody(o);el.querySelector('.objFace').replaceWith(tpl.content.firstElementChild)}
  toolbar();save()
 }
}
const studyColors=['#a80740','#60500c','#384740','#591738','#653714','#284760'];
function depthOf(n){let d=0;while(n!==map.root){n=parent(n);d++}return d}
function add(n=map.root,sibling=false,side){
 if(n.kind==='ink')return;if(n.kind==='card'&&sibling&&parent(n)?.kind==='stack')return stackCard(parent(n));if(n.kind==='stack'&&!sibling)return stackCard(n);
 finish();let p=sibling&&n!==map.root?parent(n):n,k=node('Ý mới');if(p.locked)return toast('Ô cha đang khóa');extras.clear();before();p.fold=false;
 if(p.study){k.study=true;k.fill=true;k.color=studyColors[Math.min(5,depthOf(p)+1)]}
 if(p===map.root){k.side=side||(sibling?n.side:1)||1;if(!p.study)k.color=palette[p.kids.length%palette.length]}
 if(db.defaultStyle)setStyle(k,db.defaultStyle);
 p.kids.splice(sibling&&p!==n?p.kids.indexOf(n)+1:p.kids.length,0,k);sel=k.id;changed();begin(k)
}
function collapse(n){if(n?.kids.length){before();n.fold=!n.fold;sel=n.id;changed()}}
function remove(n,keep=false){
 if(n&&n!==map.root&&parent(n).locked)return toast('Ô cha đang khóa');
 extras.clear();
 if(!n||n===map.root)return toast('Giữ lại chủ đề trung tâm');
 before();let p=parent(n);
 let removed=new Set((keep?[n]:all(n)).map(a=>a.id));
 walk(map.root,t=>{if(t.links?.some(z=>removed.has(z)))t.links=[...new Set(t.links.flatMap(z=>removed.has(z)?(keep&&t!==p?[p.id]:[]):[z]))]});
 if(keep&&n.links?.length)p.links=[...new Set([...(p.links||[]),...n.links.filter(z=>z!==p.id)])];
 pruneLines(removed);
 walk(map.root,t=>{for(let z of [...Object.keys(t.linkStyles||{}),...Object.keys(t.linkBends||{})])if(removed.has(z))forgetLink(t,z)});
 p.kids.splice(p.kids.indexOf(n),1,...(keep?n.kids:[]));sel=p.id;changed()
}
function renew(n){
 let k=clone(n),ids=new Map();walk(k,a=>{let uid=id();ids.set(a.id,uid);a.id=uid});
 walk(k,a=>remapLinks(a,ids));return k
}

// Keep structured copies private to XB. Only the visible labels go to Windows.
function labelForCopy(n){
 return n.cells?.map(row=>row.join('\t')).join('\n')||n.text||''
}
function selectedCopyText(){
 const selection=getSelection();
 if(!selection.rangeCount||selection.isCollapsed)return '';
 const part=phraseSelection();
 // Resolve visual wraps back to the original text, including repeated words.
 if(part)return part.text.slice(part.start,part.end);
 return selection.toString()
}
function writeXBText(text){
 if(!text)return;
 if(testing){testClipboard=text;return}
 send('copyText',text)
}
function copySelectedText(text){
 buffer=node(text);
 writeXBText(text)
}
let testClipboard='';
function pasteNode(n,src){if(!src)return;if(n.locked)return toast('Ô đang khóa');extras.clear();before();let k=renew(src);walk(k,t=>delete t.preview);if(k.free){k.dx=(k.dx||0)+35;k.dy=(k.dy||0)+45;map.root.kids.push(k)}else{n.fold=false;n.kids.push(k)}sel=k.id;changed();reveal(k)}
function outline(text){
 let lines=text.replace(/\r/g,'').split('\n').filter(s=>s.trim());if(!lines.length)throw Error('Dàn ý trống');
 let root=node('Dàn ý'),stack=[{level:-1,n:root}];
 for(let l of lines){
 let level=l.match(/^\s*/)[0].replace(/\t/g,'    ').length;
 let h=l.match(/^(#+)\s+/);if(h)level=h[1].length-1;
 let k=node(l.trim().replace(/^(?:[-*+] |#+ )/,''));
 while(stack.length>1&&stack.at(-1).level>=level)stack.pop();
 if(stack.length>80||lines.length>5000)throw Error('Hãy chia nhỏ tài liệu trước khi nhập');
 stack.at(-1).n.kids.push(k);stack.push({level,n:k})
 }
 return root.kids.length===1?root.kids[0]:root
}
function importRoot(r,job=null){
 let count=0,ids=new Map();
 function clean(o,d){
 if(!o||typeof o.text!=='string'||!Array.isArray(o.kids)||++count>5000||d>80)throw Error('Dữ liệu không hợp lệ hoặc quá lớn');
 let n=node(o.text,o.kids.map(k=>clean(k,d+1)));readProps(o,n);boardProps(o,n);
 for(let k of ['bold','italic','fill','fold','dash'])n[k]=!!o[k];
 if(/^#[a-f0-9]{6}$/i.test(o.color))n.color=o.color;
 ids.set(o.id,n.id);n.links=Array.isArray(o.links)?o.links.slice(0,5000):[];wireMetadata(o,n);
 readPhrases(o,n);readFormats(o,n);
   if(o.study===true)n.study=true;if(d===0&&Array.isArray(o.lines))n.lines=o.lines; if(d===0&&o.viz)n.viz=look(o);
 if(['steps','compare','tree','example','formula','check','concept'].includes(o.studyRole))n.studyRole=o.studyRole;
 if(o.branchViz){n.branchViz={};for(let key of ['paint','wire'])if(presets[key].some(t=>t[0]===o.branchViz[key]))n.branchViz[key]=o.branchViz[key]}
   if(typeof o.figure==='string'&&(localFigure.test(o.figure)||inlineFigure.test(o.figure)))n.figure=o.figure;
 if([14,16,18,21,24,28].includes(o.size))n.size=o.size;
 n.side=o.side===-1?-1:1;return n
 }
 let n=clean(r,0);walk(n,a=>remapLinks(a,ids));if(!job)return create(make(n.text.split('\n')[0].slice(0,120)||'Sơ đồ nhập',n,folder),false);
 let group=db.groups.find(g=>low(g.title)===low(job.group));
 if(!group){group={id:id(),title:job.group};db.groups.push(group)}
 let a=make(job.title,n,group.id);a.delivery=job.token;
 if(job.stay){db.maps.unshift(a);db.closed=db.closed.filter(c=>c!==group.id);
    let query=$('query')?.value;shell();if(!map){$('query').value=query||'';cards()}
 }else{document.body.classList.remove('focus');create(a,false)}
}
$('file').onchange=async e=>{let file=e.target.files[0];if(!file)return;e.target.value='';
 try{let s=await file.text(),root=/\.json$/i.test(file.name)?JSON.parse(s).root:outline(s);await storeFigures(root,true);importRoot(root)}catch(err){toast('Không nhập được tệp. '+err.message)}};
async function exportMap(fmt){
 try{
 let title=map.title.replace(/[\r\n]/g,' ').slice(0,100);
 let out=s=>send('export',fmt+'\n'+title+'\n'+s);
 if(fmt==='json')return out(JSON.stringify({title,root:await portableTree(map.root)},null,2));
 if(fmt==='md'){let s='';function line(n,d){s+='  '.repeat(d)+'- '+n.text.replace(/\n/g,' ')+'\n';n.kids.forEach(k=>line(k,d+1))}line(map.root,0);return out(s)}
 if(fmt==='pdf'){$('paper').innerHTML=await portableSVG(picture(map.root,false,true));return send('print')}
 let svg=await portableSVG(picture(map.root));if(fmt==='svg')return out(svg);
 let img=new Image(),url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
 try{img.src=url;await img.decode();let c=document.createElement('canvas'),scale=Math.min(2,8000/Math.max(img.width,img.height),Math.sqrt(30000000/(img.width*img.height)));c.width=img.width*scale;c.height=img.height*scale;c.getContext('2d').drawImage(img,0,0,c.width,c.height);out(c.toDataURL().split(',')[1])}catch{toast('Không xuất được PNG. Anh có thể dùng SVG.')}finally{URL.revokeObjectURL(url)}
 }catch(e){toast('Không xuất được sơ đồ. '+e.message)}
}
function findNext(){
 let q=low($('search').value);if(!q)return;
 let a=all(map.root).filter(n=>low(n.text+' '+(n.phrases||[]).map(p=>p.body).join(' ')).includes(q));if(!a.length)return toast('Không tìm thấy');
 let n=a[searchIndex++%a.length];for(let p=parent(n);p;p=parent(p))p.fold=false;
 render();if(cam.z<.75)centerOn(n);else choose(n,true);save();$('result').textContent=((searchIndex-1)%a.length+1)+'/'+a.length
}
function act(action,x=innerWidth/2,y=innerHeight/2){
 if((inlineKeys.includes(action)||action==='edit')&&inlineAction(action))return;
 finish();hide();let [op,k,g]=action.split(':'),n=current()||map?.root,a=db.maps.find(m=>m.id===k),group=db.groups.find(t=>t.id===k);
 if(a&&!a.root&&['open','duplicate','restore'].includes(op))return whenLoaded(a,()=>act(action,x,y));
 if(map&&op==='editComment')return openThread(get(k),Number(g));
 if(map&&pageAction(op,k,g,x,y))return;
 if(map&&page==='canvas'&&op==='edge'&&selectedWires.size)return wireAction(k,g,x,y);
 if(map&&page==='canvas'&&groupActions(op,x,y))return;
 if(map&&framed()&&['edit','add','sibling','collapse','left','child','paste','connect','note','find','expand'].includes(op))choose(current());
 if(map&&page!=='canvas'&&['find','fit'].includes(op))showPage('canvas');
 if(map&&n){
  if(!['boardMode','penColor','penWidth','post','placeShape','placeIcon','frame','wire','blueprint'].includes(op)&&pending){pending=null;tools()}
  if(boardAction(op,k,n,x,y))return;
  if(n.locked&&['edit','add','sibling','child','left','cut','delete','keep','paste','bold','italic','paint','font','dash','fill','connect','unlink','section','resetPos','bullet','numberList','pasteStyle'].includes(op))return toast('Ô đã khóa · Shift + L để mở');
  if(['cut','delete'].includes(op)&&all(n).some(t=>t.locked))return toast('Nhánh chứa ô đang khóa');
  if(objectAction(op,k,n,x,y))return;
 }
 switch(op){
 case 'view':return library(k);
 case 'open':return openMap(a);
 case 'new':document.body.classList.remove('focus');return create();
 case 'help':return help();
 case 'sidebar':db.hide=!db.hide;shell();if(map){if(page==='canvas')fit();else drawRibbons()}break;
 case 'theme':db.light=!db.light;shell();if(map){render();drawRibbons()}else cards();break;
 case 'folder':return send('folder');
 case 'fold':db.closed=db.closed.includes(k)?db.closed.filter(v=>v!==k):db.closed.concat(k);shell();if(!map)cards();break;
 case 'group':return ask('Thư mục mới','',v=>{let t={id:id(),title:v};db.groups.push(t);library(t.id)});
 case 'gmenu':return popup(item('newin:'+k,'plus','Tạo sơ đồ tại đây')+item('gname:'+k,'pencil','Đổi tên thư mục')+(k!=='private'&&!db.maps.some(m=>m.group===k)?item('gremove:'+k,'trash-2','Xóa thư mục trống'):''),x,y);
 case 'gremove':db.groups=db.groups.filter(t=>t.id!==k);return library();
 case 'gname':return ask('Tên thư mục',group.title,v=>{group.title=v;save();if(map)shell();else library(view)});
 case 'newin':folder=k;return create();
 case 'options':return options(a,x,y);
 case 'title':a=map;
 case 'rename':return ask('Tên sơ đồ',a.title,v=>{a.title=v;a.auto=false;shell();if(!map)cards();save()});
 case 'star':a.star=!a.star;shell();if(!map)cards();break;
 case 'move':return popup(db.groups.map(t=>item('to:'+k+':'+t.id,'folder',t.title)).join(''),x,y);
 case 'to':a.group=g;db.closed=db.closed.filter(v=>v!==g);if(map===a)folder=g;shell();if(!map)cards();break;
 case 'duplicate':return create(make(a.title+' (bản sao)',renew(a.root),a.group),false);
 case 'trash':a.trash=true;if(!map||map===a)library('all');else shell();toast('Đã chuyển vào thùng rác');break;
 case 'restore':a.trash=false;return openMap(a);
 case 'import':return $('file').click();
 case 'outline':return modal('Tạo sơ đồ từ dàn ý','<p>Mỗi dòng là một ý. Thụt đầu dòng để tạo nhánh con. Có thể dán dàn ý từ Codex.</p><textarea id="value" required placeholder="Chủ đề&#10;  Nhánh thứ nhất&#10;    Ý nhỏ&#10;  Nhánh thứ hai"></textarea><p id="warning"></p>',v=>{try{importRoot(outline(v))}catch(e){$('warning').textContent=e.message;return false}},'Tạo sơ đồ');
 case 'export':return popup(item('format:png','image','Ảnh PNG')+item('format:svg','pen-tool','Ảnh vector SVG')+item('format:pdf','printer','In / Lưu PDF')+'<hr>'+item('format:json','file-json','Tệp XB (.json)')+item('format:md','file-text','Dàn ý Markdown'),x,y);
 case 'format':return exportMap(k);
 case 'commands':return popup(item('openLink','link','Mở liên kết XB')+item('components','component','Thành phần')+item('new','plus','Sơ đồ mới','Ctrl N')+item('outline','list-tree','Dán dàn ý')+item('expand','unfold-horizontal','Mở toàn bộ nhánh')+item('fit','scan','Vừa màn hình')+item('theme','sun-moon','Đổi giao diện')+item('help','keyboard','Phím tắt'),x,y);
 case 'connect':return linkMode(n);
 case 'unlink':before();n.links=[];delete n.linkBends;delete n.linkStyles;return changed();
 case 'hand':case 'pointer':connecting=null;hand=op==='hand';tools();return;
 case 'fit':fit();break;
 case 'in':case 'out':return zoom(op==='in'?1.2:1/1.2);
 case 'focus':document.body.classList.toggle('focus');if(page==='canvas')fit();else drawRibbons();break;
 case 'mini':mini=!mini;$('mini').hidden=!mini;drawMini();return;
 case 'undo':case 'redo':return undo(op==='redo');
 case 'add':case 'sibling':return add(n,op==='sibling');
 case 'left':case 'child':return add(get(k),false,op==='left'?-1:1);
 case 'edit':return begin(n);
 case 'context':return context(n,x,y);
 case 'collapse':return collapse(get(k));
 case 'expand':before();walk(map.root,m=>m.fold=false);changed();fit();break;
 case 'bold':case 'italic':case 'fill':case 'dash':{if(!sel)choose(n);let on=!n[op];return applyMany(t=>{t[op]=on;clearRangeStyle(t,op);if(op==='fill')t.mode=on?'solid':'plain'})}
 case 'note':if(n&&!n.locked){begin(n);if(edit){$('editor').setSelectionRange(0,0);toast('Bôi đen cụm chữ rồi bấm Ghi chú')}}return;
 case 'size':return popup([14,16,18,21,24,28].map(v=>item('font:'+v,'type',v+' px')).join(''),x,y);
 case 'color':return popup('<div class="swatches">'+palette.map((v,i)=>btn('paint:'+i,'',v,'<i class="dot" style="--c:'+v+'"></i>')).join('')+'</div>'+item('paint:auto','rotate-ccw','Màu tự động'),x,y);
 case 'font':case 'paint':if(!sel)choose(n);return applyMany(t=>{if(op==='font'){t.size=+k;delete t.braceBase}else{t.color=palette[k];if(t===map.root)t.fill=k!=='auto'}});
 case 'delete':case 'keep':return remove(n,op==='keep');
 case 'copy':case 'cut':styleBuffer=snapshotStyle(n);buffer=clone(n);writeXBText(labelForCopy(n));if(op==='cut')remove(n);else toast('Đã sao chép nhánh');return;
 case 'paste':return pasteNode(n,buffer);
 case 'dup':return pasteNode(parent(n)||n,n);
 case 'find':$('find').hidden=false;$('find').innerHTML='<input id="search" placeholder="Tìm nội dung…"><small id="result"></small>'+btn('next','arrow-down','Tiếp theo')+btn('stop','x','Đóng');icons();$('search').focus();$('search').oninput=()=>{searchIndex=0;$('result').textContent=''};$('search').onkeydown=e=>{if(e.key==='Enter')findNext();if(e.key==='Escape')$('find').hidden=true};return;
 case 'stop':$('find').hidden=true;return;
 case 'next':return findNext();
 }save()
}
document.addEventListener('pointerdown',e=>{const action=e.target.closest('[data-do]')?.dataset.do;
 if((inlineKeys.includes(action)||action==='edit'||action==='typography')&&phraseSelection()){e.preventDefault();return}
 if(!menu.contains(e.target))hide();if(edit&&e.target.id!=='editor'&&!phraseBar.contains(e.target))finish()},true);
document.addEventListener('click',e=>{
 let el=e.target.closest('[data-do]');if(!el||dialog.open)return;
 let r=el.getBoundingClientRect();act(el.dataset.do,r.left,r.bottom+4)
});
board.addEventListener('contextmenu',e=>{
 if(e.target.closest('textarea,input'))return;
 const selected=selectedCopyText();
 if(selected&&getSelection().containsNode(e.target,true)){
  e.preventDefault();
  popup('<button type="button" id="copySelected">'+ico('copy')+'Sao chép chữ đã chọn<small>Ctrl C</small></button>',e.clientX,e.clientY);
  $('copySelected').onclick=()=>{hide();copySelectedText(selected)};
  return
 }
 if(page!=='canvas')return;e.preventDefault();let el=e.target.closest('.node');
 let w=wireAt(e)||e.target.closest('[data-port]')&&singleWire();
 if(w){if(!selectedWires.has(w.key)||sel)pick([], [w.key]);return wireMenu(e.clientX,e.clientY)}
 if(framed()&&(el?.classList.contains('chosen')||!el))return groupMenu(e.clientX,e.clientY);
 if(el)context(get(el.dataset.id),e.clientX,e.clientY);else popup(item('add','git-fork','Thêm nhánh','M')+(buffer?item('paste','clipboard','Dán nhánh'):'')+item('expand','unfold-horizontal','Mở toàn bộ')+item('fit','scan','Vừa màn hình')+item('new','plus','Sơ đồ mới'),e.clientX,e.clientY)
});
board.ondblclick=e=>{let hit=document.elementFromPoint(e.clientX,e.clientY);
 let w=wireAt(e)||wireIndex.get(hit?.closest('[data-wire]')?.dataset.wire)||hit?.closest('[data-port]')&&singleWire();if(w&&!hand&&!pending){pick([],[w.key]);return act('edge:label')}let el=e.target.closest('.node');if(el&&!e.target.closest('button'))begin(get(el.dataset.id))};
board.addEventListener('wheel',boardWheel,{passive:false});
board.onpointerdown=e=>{if(page!=='canvas'||drag||penDrag)return;
 if(e.target.closest('button,textarea,input,.panel,#mini,#bottom')||e.button===2)return;
 let el=e.target.closest('.node'),n=el&&get(el.dataset.id),pan=hand||spaced||e.button===1;
 if(pending&&!spaced&&e.button===0){
  if(pending.tool==='line'){startLine(e);return}
  if(pending.tool==='join'){if(n){pending=null;choose(n);linkMode(n)}else toast('Nhấp một ô để bắt đầu nối');return}
  if(pending.tool==='eraser'){if(n?.kind==='ink'&&!n.locked)remove(n);return}
  if(handlePlacement(e))return
 }
 if(connecting&&n){if(n.locked)return toast('Ô đang khóa');joinNodes(get(connecting),n);return}
 const handle=!pan&&e.target.closest('.dockGrip');
 if(handle){e.preventDefault();captureBoard(e)}
 if(!handle&&startRegion(e,n,pan))return;
 if(!n&&!pan)return;
 let resize=!pan&&e.target.closest('.grip')?.dataset.edge;
 if(resize){e.preventDefault();captureBoard(e)}
 if(!pan&&n.locked){choose(n);return}
 if(!pan)choose(n);else captureBoard(e);
 drag={n:pan?null:n,dock:handle?Number(handle.dataset.dock):null,resize,free:!pan&&(!e.altKey||!!n.free||n===map.root),x:e.clientX,y:e.clientY,cx:cam.x,cy:cam.y};
 if(handle){
  const p=braceEndXY(pos.get(n.id),drag.dock);
  drag.grab=world(e).map((v,i)=>v-p[i])
 }
 if(!pan&&n!==map.root)drag.sub=new Set(all(n).map(a=>a.id))
};
window.onpointermove=e=>{if(penMove(e)||traceRegion(e))return;
 if(!drag&&hull&&framed()&&!hand&&!pending&&!spaced&&page==='canvas'){
  let [x,y]=world(e);
  board.classList.toggle('insideGroup',x>=hull.l-7/cam.z&&x<=hull.r+7/cam.z&&y>=hull.t-7/cam.z&&y<=hull.b+7/cam.z)
 }
 let d=drag;if(!d)return;
 let dx=e.clientX-d.x,dy=e.clientY-d.y;
 if(!d.moved&&Math.hypot(dx,dy)<5)return;
 d.moved=true;bar.hidden=true;
 if(d.n?.shape===10&&(d.resize||d.free||d.dock!=null)){
  const box=braceDrag(d,dx/cam.z,dy/cam.z,e.ctrlKey);
  displayBrace(box);return
 }
 if(d.resize||d.free){
  let el=$('n'+d.n.id),o=pos.get(d.n.id);
  if(d.resize)previewBox(d,dx/cam.z,dy/cam.z);
  else {
   el.style.transform='translate('+dx/cam.z+'px,'+dy/cam.z+'px)';
   let {x,y}=o;o.x+=dx/cam.z;o.y+=dy/cam.z;
   try{redrawIncident(o.n);followSources(new Set([o.n.id]))}finally{o.x=x;o.y=y}
  }
  return
 }
 if(!d.sub){cam.x=d.cx+dx;cam.y=d.cy+dy;transform();return}
 let el=$('n'+d.n.id);el.style.transform='translate('+dx/cam.z+'px,'+dy/cam.z+'px)';el.style.pointerEvents='none';el.style.opacity='.65';el.style.zIndex=5;
 document.querySelector('.target')?.classList.remove('target');
 let to=document.elementFromPoint(e.clientX,e.clientY)?.closest('.node');
 d.to=to&&!d.sub.has(to.dataset.id)?get(to.dataset.id):null;
 if(d.to)to.classList.add('target')
};
window.onpointerup=e=>{if(penEnd()||finishRegion(e))return;
 let d=drag;drag=null;if(!d?.moved){if(d?.n&&cam.z<.62&&!d.resize&&!d.n.free&&!e.altKey&&!e.shiftKey)centerOn(d.n);return}
 if(d.braceBox){
  braceDrag(d,(e.clientX-d.x)/cam.z,(e.clientY-d.y)/cam.z,e.ctrlKey);
  before();saveBrace(d);changed();return
 }
 if(dropCard(d,e))return;
 if(d.resize||d.free){
  let t=d.n,o=pos.get(t.id),dx=(e.clientX-d.x)/cam.z,dy=(e.clientY-d.y)/cam.z;
  before();
  if(d.resize)commitBox(d,dx,dy);
  else{t.dx=(t.dx||0)+dx;t.dy=(t.dy||0)+dy}
  return changed()
 }
 if(!d.sub){remember();toolbar();return save()}
 let n=d.n,p=parent(n),x=(e.clientX-board.getBoundingClientRect().left-cam.x)/cam.z,y=(e.clientY-board.getBoundingClientRect().top-cam.y)/cam.z;
 let side=x<0?-1:1,to=d.to||p;
 if(to.locked||p.locked){render();return toast('Ô đang khóa')}
 before();delete n.dx;delete n.dy;delete n.shiftX;delete n.shiftY;delete n.hideWire;delete n.branchBend;p.kids.splice(p.kids.indexOf(n),1);
 if(to===map.root)n.side=side;
 to.fold=false;
 let flow=look(map.root).flow;
 let at=to.kids.findIndex(k=>flow==='down'?pos.get(k.id)?.x>x:pos.get(k.id)?.y>y&&(to!==map.root||flow==='right'||(pos.get(k.id)?.s||1)===side));
 to.kids.splice(at<0?to.kids.length:at,0,n);changed()
};
window.onblur=window.onpointercancel=()=>{penDrag=null;$('sketch').innerHTML='';spaced=false;if(cancelRegion())return;if(drag){drag=null;if(map)render()}};
board.addEventListener('lostpointercapture',e=>{if(drag?.type&&drag.pointer===e.pointerId)cancelRegion()});
window.onkeyup=e=>{if(e.code==='Space')spaced=false};
window.onkeydown=e=>{
 if(dialog.open||e.isComposing)return;
 if((edit||e.target.matches('textarea,input'))&&!(e.ctrlKey&&['n','k','s','f'].includes(e.key.toLowerCase())))return;
 if(edit)finish();
 let k=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey,n=current()||map?.root;
 // Let WebView deliver the native paste event with images or text.
 if(ctrl&&!e.altKey&&k==='v')return;
 if(ctrl&&!e.altKey&&!e.shiftKey&&(k==='c'||k==='x')){
  const text=selectedCopyText();
  if(text){
   e.preventDefault();
   if(k==='c')copySelectedText(text);
   else toast('Nhấn F2 để cắt chữ trong ô.');
   return
  }
 }
 if(drag?.braceBox&&k==='escape'){e.preventDefault();drag=null;$('sketch').replaceChildren();render();return}
 if(atlasKey(e,k,ctrl))return;
 if(drag?.type){e.preventDefault();if(k==='escape')cancelRegion();return}
 if(map&&framed()&&!ctrl&&!e.altKey&&['arrowleft','arrowright','arrowup','arrowdown'].includes(k)){
  e.preventDefault();nudgeGroup(k,e.shiftKey?10:1);return
 }
 if(map&&framed()&&k==='escape'&&menu.hidden){e.preventDefault();choose(null);return}
 if(map&&singleWire()&&!ctrl&&['enter','f2'].includes(k)){e.preventDefault();act('edge:label');return}
 if(map&&framed()&&!sel&&!ctrl&&!['escape','delete','backspace',' ','f8','?','l','c'].includes(k))return;
 if(boardKey(e,k,ctrl)||extraKey(e,k,ctrl))return;
 let cmd=ctrl?({n:'new',k:'library',s:'save',z:e.shiftKey?'redo':'undo',y:'redo',d:'dup',c:'copy',x:'cut',b:'bold',i:'italic',u:'underline',p:'format:pdf',f:'find','0':'fit',delete:'keep','=':'in','+':'in','-':'out'})[k]:
 ({tab:'add',enter:'sibling',delete:'delete',backspace:'delete',f2:'edit',f8:'focus',c:'connect',m:'add',v:'pointer',h:'hand','?':'help',escape:'escape',' ':'space'})[k];
 if(e.altKey&&k==='.')cmd='collapse:'+n?.id;
 if(!map&&!['library','new','help','save'].includes(cmd))return;
 if(cmd){e.preventDefault();if(e.repeat&&['add','sibling','new','delete','keep'].includes(cmd))return;
 if(cmd==='library'){library();$('query').focus()}
 else if(cmd==='save'){save(true);toast('Đã yêu cầu lưu')}
 else if(cmd==='escape'){if(!menu.hidden)hide();else if(document.body.classList.contains('focus'))act('focus');else{choose(null);$('find').hidden=true;act('pointer')}}
 else if(cmd==='space')spaced=true;
 else act(cmd);return}
 if(!ctrl&&k.startsWith('arrow')){
 e.preventDefault();let o=pos.get(n.id),v=k==='arrowup'||k==='arrowdown',s=['arrowup','arrowleft'].includes(k)?-1:1;
 if(!o)return;
 if(o.down){
 let list=[...pos.values()].filter(t=>v?(t.p===o||o.p===t)&&(t.y-o.y)*s>0:t.p===o.p&&(t.x-o.x)*s>0);
 list.sort((a,b)=>Math.abs(a.x-o.x)-Math.abs(b.x-o.x));if(list.length)choose(list[0].n,true);return
 }
 let list=[...pos.values()].filter(t=>v?t.p===o.p&&t.s===o.s&&(t.y-o.y)*s>0:(t.p===o||o.p===t)&&(t.x-o.x)*s>0);
 list.sort((a,b)=>Math.abs(a.y-o.y)-Math.abs(b.y-o.y));if(list.length)choose(list[0].n,true)
 }else if(sel&&!ctrl&&!e.altKey&&e.key.length===1){e.preventDefault();begin(n,e.key)}
};
window.onresize=()=>{if(map){transform();remember();drawRibbons()}};
new ResizeObserver(drawRibbons).observe($('atlas'));

let captured,reloaded;
const testing=location.search==='?test';
host.addEventListener('message',receiveBoard);
let wakeState;
function canSleep(){
 return !loading&&!failed&&!waitingAssets.size&&!pendingWrites.length&&!readingJob&&!edit&&!drag&&!penDrag&&!pending&&!connecting&&!clockEnd&&!dialog.open&&
 !document.querySelector('textarea:focus,input:focus,[contenteditable=true]:focus')&&
 ![...document.querySelectorAll('video,audio')].some(v=>!v.paused&&!v.ended)
}
async function receiveBoard(e){
 let s=e.data;
 if(s.startsWith('asset:')||s.startsWith('assetError:'))return receiveAsset(s);
 if(s.startsWith('session:')){wakeState=JSON.parse(s.slice(8));return}
 if(s.startsWith('sleep:')){
   if(!canSleep()||!$('find').hidden||!menu.hidden||document.querySelector('video,audio'))return;
   const state={view,page,topic,hist,future,buffer,styleBuffer,hand,mini,boardMode,penColor,penWidth,
     focus:document.body.classList.contains('focus'),selection:selectionState(),query:$('query')?.value,scroll:$('home').scrollTop};
   const snapshot=JSON.stringify(state);
   if(snapshot.length>8000000)return;
   remember();
   send('sleep',s.slice(6)+'\n'+snapshot+'\n'+writeDB(true));return
 }
 if(s.startsWith('attachment:')){
  if(!map)return;
  let [name,asset]=s.slice(11).split('\n'),video=!asset.endsWith('.bin');
  arm(video?'clip':'attach',{asset,text:name,kind:video?'video':'asset',symbol:video?'▶':'📎',minW:165,minH:56});return
 }
 if(s.startsWith('incoming:')){
    if(loading||drag||dialog.open||pending||penDrag||document.body.inert)return send('busy');
    readingJob=true;
    try{
      let token=s.slice(9,41), job=JSON.parse(s.slice(42));
      if(!/^[0-9a-f]{32}$/.test(token)||!job.title?.trim()||!job.group?.trim()||job.title.length>150||job.group.length>100)throw Error('Sai định dạng XB');
      job.token=token;
      let existing=db.maps.find(a=>a.delivery===token);
      if(!existing){
        await storeFigures(job.root,true);
        if(drag||dialog.open||pending||penDrag||document.body.inert)return send('busy');
        let stay=!!edit||!!document.querySelector('textarea:focus,input:focus');
        job.stay=stay;importRoot(job.root,job)
      }
      clearTimeout(timer);pushSave('commit');
      toast('Đã tạo sơ đồ · '+job.title)
    }catch(err){send('reject',err.message)}finally{readingJob=false}
    return
 }
 if(s.startsWith('data:')&&reloaded){const r=JSON.parse(s.slice(5));await Promise.all(r.maps.map(hydrate));reloaded(r);return}
 if(s.startsWith('data:')){
 try{
 db=s.length>5&&!testing?JSON.parse(s.slice(5)):initial();
 if(![1,2].includes(db.version)||!Array.isArray(db.maps))throw Error('Dữ liệu không đúng định dạng');
 if(db.version===1){
  for(const entry of [...db.maps,...(db.components||[])]){await storeFigures(entry.root);checkTree(entry.root)}
 }else{
  for(const entry of db.maps)if(!/^[a-f0-9]{32}$/.test(entry._xbRoot)||entry.root)throw Error('Tệp chỉ mục không hợp lệ.')
 }
 let a=db.maps.find(v=>v.id===db.last&&!v.trash);
 const w=wakeState;wakeState=null;
 if(w){
   ({buffer,styleBuffer,boardMode,penColor,penWidth}=w);
   document.body.classList.toggle('focus',w.focus)
 }
 if(a){
   const recent=a.recent,start=a.startPage;
   if(w)a.startPage='canvas';
   await hydrate(a);
   openMap(a,false,w);
   if(w){
     a.startPage=start;a.recent=recent;
     historyButtons();
     if(w.page!=='canvas')showPage(w.page,w.topic)
   }
 }else{
   library(w?.view||'all');
   if(w){$('query').value=w.query||'';cards();$('home').scrollTop=w.scroll}
 }
 loading=false;if(db.version===1||s.length===5)save(true);if(testing)runTests()
 }catch(err){loading=true;if(testing)send('test',err.stack);else alert('Không thể mở thư viện. Dữ liệu cũ vẫn được giữ. '+err.message)}
 }else if(s==='close'){navigation++;if(loading){send('cancelLoad');return}finish();remember();clearTimeout(timer);document.body.inert=true;pushSave('quit')}
 else if(s==='saved'){savedTrees(true);if(failed){failed=false;status()}}
 else if(s==='error'||s==='writeError'){if(s==='writeError'){savedTrees(false);document.body.inert=false;}failed=true;status();toast('Không thể ghi tệp. Hãy kiểm tra ổ đĩa.')}
 else if(s==='copyFailed')toast('Không ghi được vào clipboard Windows. Hãy sao chép lại.')
 else if(s==='exported')toast('Đã xuất tệp')
 else if(s==='captured')captured?.()
}
send('load');
async function runTests(){
 const sleep=ms=>new Promise(r=>setTimeout(r,ms)),shot=async name=>{await sleep(360);await new Promise(r=>{captured=r;send('capture',name)})};
 let logs=[];function ok(v,label){if(!v)throw Error(label);logs.push(label)}
 let key=k=>($('editor')||document.body).dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true}));
 try{
 await testBoardPaste(ok,shot);await testBraceScale(ok,shot);await testInline(ok,shot);await testReaderLinks(ok,shot);await testBraceLinks(ok,shot);await testShapeEditing(ok,shot);await testConnectors(ok,shot);testPhrases(ok);ok(pos.size===14,'demo '+pos.size);await shot('map');
 act('new');$('editor').value='Quản trị học';key('Tab');$('editor').value='Mục tiêu';key('Enter');ok(!edit&&map.root.kids.length===1,'Enter saves only');key('Enter');$('editor').value='Kế hoạch';key('Escape');
 ok(map.root.kids.length===2&&map.root.kids[1].text==='Kế hoạch','Tab Enter');
 choose(map.root);collapse(map.root);ok(pos.size===1,'collapse');collapse(map.root);ok(pos.size===3,'expand');
 choose(map.root.kids[0]);act('bold');act('paint:4');act('copy');ok(testClipboard==='Mục tiêu','node clipboard');act('paste');ok(pos.size===4,'copy');undo();ok(pos.size===3,'undo');undo(true);ok(pos.size===4,'redo');
 let one=map.root.kids[0],two=map.root.kids[1];
 choose(one);act('connect');joinNodes(one,two);ok(one.links.includes(two.id)&&picture(map.root).includes('stroke-dasharray'),'connector');
 let pointer=(el,op,x,y,altKey=false)=>el.dispatchEvent(new PointerEvent(op,{bubbles:true,clientX:x,clientY:y,altKey,button:0}));
 let a1=$('n'+one.id),a2=$('n'+two.id),r1=a1.getBoundingClientRect(),r2=a2.getBoundingClientRect();
 pointer(a1,'pointerdown',r1.x+12,r1.y+14,true);pointer(a2,'pointermove',r2.x+10,r2.y+10);pointer(a2,'pointerup',r2.x+10,r2.y+10);
 ok(two.kids.includes(one),'drag reparent');undo();
 {
  before();
  const group=map.root.kids[0];
  group.studyRole='steps';group.kids=[node('A'),node('B'),node('C')];group.fold=false;
  render();
  const item=group.kids[1],sibling=group.kids[2],el=$('n'+item.id),box=el.getBoundingClientRect();
  const x=box.x+10,y=box.y+10,other=pos.get(sibling.id);
  pointer(el,'pointerdown',x,y);pointer(el,'pointermove',x-36,y+27);pointer(el,'pointerup',x-36,y+27);
  const end=$('n'+item.id).getBoundingClientRect(),next=pos.get(sibling.id);
  ok(Math.abs(end.x-box.x+36)<1&&Math.abs(end.y-box.y-27)<1&&next.x===other.x&&next.y===other.y,'step drag without reflow');
  undo();undo();
 }
 {
  const item=get(one.id),el=$('n'+item.id),box=el.getBoundingClientRect(),x=box.x+12,y=box.y+14;
  const prev=pos.get(item.id),owner=parent(item),zoom=cam.z;
  pointer(el,'pointerdown',x,y);pointer(el,'pointermove',x+52,y-33);pointer(el,'pointerup',x+52,y-33);
  const moved=pos.get(item.id);
  ok(parent(item)===owner&&Math.abs((moved.x-prev.x)*zoom-52)<1&&Math.abs((moved.y-prev.y)*zoom+33)<1,'free drag');
  undo();
 }
 act('mini');zoom(1.25);act('fit');act('find');$('search').value='ke hoach';findNext();ok(current().text==='Kế hoạch','find');
 let a=map;act('duplicate:'+a.id);act('trash:'+map.id);ok(!map&&db.maps.length===3,'trash');
 importRoot(outline('Kinh tế\n  Cung\n  Cầu\n    Giá'));ok(pos.size===4,'outline');act('view:all');await shot('home');openMap(a);
 let p=picture(a.root);ok(p.includes('Kế hoạch')&&p.includes('<path'),'export');
 let baseMap=map;choose(map.root);
let fixture='00000000000000000000000000000000';
receiveBoard({data:'attachment:demo.txt\n'+fixture+'.bin'});
ok(pending?.props?.asset===fixture+'.bin','file handoff');act('pointer');
receiveBoard({data:'attachment:demo.mp4\n'+fixture+'.mp4'});
ok(pending?.props?.kind==='video','video handoff');act('pointer');ok($('tools').querySelectorAll('button').length===16,'16 tools');
act('boardMode:wire');act('wireparts');ok($('railResults').children.length===29,'wireframe');act('frames');ok(menu.querySelectorAll('button').length===7,'frames');act('boardMode:cards');act('stack');ok(pending.props.kind==='stack','cards');act('boardMode:diagram');act('allTools');ok($('railResults').children.length>=20,'all tools');hide();
act('blocks');ok(menu.querySelectorAll('.shapeGrid button').length===18,'shapes');
act('post:0');let origin=board.getBoundingClientRect();let tap=(phase,x,y)=>board.dispatchEvent(new PointerEvent(phase,{bubbles:true,cancelable:true,pointerId:33,clientX:origin.left+x,clientY:origin.top+y}));
let was=pos.size;tap('pointerdown',100,110);tap('pointerup',100,110);ok(!!edit,'sticky edit');$('editor').value='Ôn lại';finish();ok(current().free&&pos.size===was+1,'sticky');let noteId=sel;
act('penWidth:5');tap('pointerdown',250,120);tap('pointermove',280,145);tap('pointermove',365,163);tap('pointerup',365,163);ok(pos.size===was+2&&$('nodes').querySelector('.inkSvg'),'pen');act('pointer');
act('tableBox');dialog.querySelector('form').requestSubmit();tap('pointerdown',530,165);tap('pointerup',530,165);ok(current().cells.length===3,'table');
act('area');tap('pointerdown',280,240);tap('pointermove',540,440);tap('pointerup',540,440);finish();ok(current().kind==='area','section');
act('wire:1');tap('pointerdown',375,330);tap('pointerup',375,330);ok(current().kind==='wire','button');
act('stack');tap('pointerdown',100,410);tap('pointerup',100,410);finish();stackCard(current());finish();ok(current().kind==='card','add card');act('vote:1');ok(current().votes===1,'vote');ok(picture(map.root).includes('inkSvg'),'ink export');
let testCard=current(),testStack=parent(testCard),spot=pos.get(testStack.id);
dropCard({n:testCard},{clientX:origin.left+12,clientY:origin.top+5});ok(testCard.free,'unstack');
dropCard({n:testCard},{clientX:origin.left+cam.x+spot.x*cam.z,clientY:origin.top+cam.y+spot.y*cam.z});ok(parent(testCard)===testStack&&pos.get(testCard.id).y>pos.get(testStack.id).y,'drop to stack');
act('frame:2');tap('pointerdown',410,100);tap('pointerup',410,100);ok(current().device===2&&$('n'+sel).querySelector('rect'),'device frame');
let tree=clone(map.root);importRoot(tree);ok(pos.has(map.root.id)&&all(map.root).some(n=>n.kind==='ink'&&n.ink.length===3)&&all(map.root).some(n=>n.kind==='table'&&n.cells.length===3),'round trip');
openMap(baseMap);let speaker=get(noteId);choose(speaker);act('comments');$('value').value='Lần đầu';dialog.querySelector('form').requestSubmit();act('comments');$('value').value='Lần hai <b> & ký tự';dialog.querySelector('form').requestSubmit();
let hoverNode=$('n'+noteId);hoverNode.dispatchEvent(new PointerEvent('pointerover',{bubbles:true}));await sleep(350);ok(!peek.hidden&&peek.textContent.includes('Lần hai <b> & ký tự')&&!peek.querySelector('.peekLine b'),'hover preview');
let pr=peek.getBoundingClientRect();ok(pr.x>=0&&pr.right<=innerWidth&&pr.bottom<=innerHeight,'preview bounds');
hoverNode.dispatchEvent(new PointerEvent('pointerout',{bubbles:true,relatedTarget:board}));await sleep(390);ok(peek.hidden,'hover close');

let exam=node('Môi trường Marketing',[node('Môi trường vĩ mô',[node('Nhân khẩu học'),node('Kinh tế'),node('Đặc trưng văn hóa – xã hội')]),node('Môi trường vi mô',[node('Nhà cung ứng'),node('Trung gian marketing')])]);
walk(exam,t=>{t.study=true;t.fill=true;t.color='#591738';t.shape=0});exam.color='#a80740';exam.kids.forEach(t=>t.color='#60500c');exam.kids[0].side=-1;exam.kids[1].side=1;exam.kids[0].kids[0].shape=1;exam.kids[1].kids[0].shape=3;
create(make('Kiểm tra ô',exam),false);
let target=exam.kids[0].kids[2];choose(target);let el=$('n'+sel),r=el.getBoundingClientRect();
el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:r.x+42,clientY:r.y+8}));
ok(menu.querySelector('[data-do="copyas"]')&&menu.querySelector('[data-do="thumb"]'),'right click');
menu.querySelector('[data-do="shapes"]').click();
ok(menu.querySelectorAll('.shapeGrid button').length===13,'13 icons');
menu.querySelector('[data-do="shape:4"]').click();ok(target.shape===4,'shape click');
for(let i=0;i<13;i++){act('shape:'+i);let box=$('n'+sel),path=i===10?bracePath(pos.get(sel)):shapes[i][1];ok(box.querySelector('path').getAttribute('d')===path&&copySVG(target,'svg').includes(path),'s'+i)}
act('mode:outline');act('alpha:0.7');act('angle:90');act('copyStyle');let dest=exam.kids[1].kids[1];choose(dest);act('pasteStyle');ok(dest.shape===12&&dest.mode==='outline'&&dest.opacity===.7,'styles');
act('lock');act('delete');ok(get(dest.id)?.locked,'lock');act('lock');act('defaultStyle');add(dest);finish();ok(current().shape===12,'default');act('clearDefault');remove(current());
act('comments');$('value').value='Bình luận thử';dialog.querySelector('form').requestSubmit();ok(dest.comments?.length===1,'comments');
act('component');dialog.querySelector('form').requestSubmit();ok(db.components.length===1,'components');
act('section');dialog.querySelector('form').requestSubmit();ok($('edges').innerHTML.includes('Trung gian marketing'),'section');
act('thumb');ok(dest.preview,'preview');
act('layer:front');ok(ordered(pos).at(-1).n===dest,'layer');act('snap');ok(pos.get(dest.id).x%16===0,'snap');
extras.add(exam.kids[1].kids[0].id);act('alignBoxes:0');let left=selectedNodes().map(t=>{let o=pos.get(t.id);return o.x-o.w/2});ok(left[0]===left[1],'multi align');
let blob=await pngBlob(copySVG(dest,'dark'));ok(blob.size>200,'PNG');
act('resetPos');choose(dest);act('shape:1');act('alpha:1');act('mode:dotted');delete dest.section;delete dest.comments;
choose(target);act('shape:0');act('angle:0');act('alpha:1');act('mode:dotted');fit();choose(exam);choose(exam.kids[1]);let box=bar.querySelector('[data-do="shapes"]');box.click();ok(getComputedStyle(document.querySelector('.shapeGrid')).display==='grid','grid CSS');toast.hidden=true;await shot('map');
hide();context(exam.kids[1],540,120);await shot('home');
hide();openMap(a);


save(true);let reread=await new Promise(resolve=>{reloaded=resolve;send('load')});
 ok(reread.last===a.id&&reread.maps.find(m=>m.id===a.id).root.text==='Quản trị học','disk reload');
 await sleep(300);send('test','PASS '+logs.join(', '))
 }catch(e){send('test','FAIL '+e.stack)}
}
