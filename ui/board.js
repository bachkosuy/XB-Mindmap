'use strict';
let boardMode='diagram',pending=null,penDrag=null,penColor='#f79e4d',penWidth=5,clockEnd=0,clockTick;
const railModes=[['diagram','workflow','Sơ đồ','Q'],['wire','panels-top-left','Khung giao diện','W'],['cards','columns-3','Thẻ công việc','Shift C']];
const railItems={
 pointer:['mouse-pointer-2','Chọn · Kéo trên nền để chọn vùng','Esc'],hand:['hand','Di chuyển','Space'],
 blocks:['shapes','Hình sơ đồ','S'],sticky:['sticky-note','Giấy ghi chú','N'],mind:['git-fork','Sơ đồ tư duy','M'],
 wireparts:['blocks','Thành phần giao diện','E'],frames:['smartphone','Khung thiết bị','F'],
 card:['credit-card','Thẻ','A'],stack:['columns-3','Chồng thẻ','S'],
 join:['corner-up-right','Đường nối','C'],textBox:['type','Văn bản','T'],iconsBox:['smile-plus','Biểu tượng','X'],hyper:['link','Liên kết','K'],pen:['pencil','Vẽ tay','H'],area:['panel-top-dashed','Khung vùng','.'],templates:['panels-top-left','Mẫu','Ctrl Alt T'],allTools:['square-plus','Tất cả công cụ','/'],
 attach:['paperclip','Tệp'],imageBox:['image','Chèn ảnh · Ctrl + V để dán','I'],clip:['video','Video'],countdown:['timer','Đếm ngược'],voting:['vote','Bỏ phiếu cá nhân'],tableBox:['table','Bảng','E'],components:['component','Thành phần đã lưu'],componentsList:['component','Thành phần giao diện'],fileOpen:['folder-open','Mở thư viện','Ctrl K'],
 outline:['list-tree','Dán dàn ý'],import:['file-up','Nhập sơ đồ'],new:['plus','Sơ đồ mới','Ctrl N'],note:['notebook-pen','Ghi chú theo cụm chữ'],comments:['message-square','Bình luận','Ctrl Alt M'],color:['palette','Màu nhánh'],edit:['pencil-line','Sửa chữ','F2'],add:['plus','Thêm nhánh con','Tab'],sibling:['list-plus','Thêm cùng cấp','Enter']
};
const modeRows={diagram:['blocks','sticky','mind'],wire:['wireparts','frames'],cards:['card','stack']};
const tailRows=['join','textBox','iconsBox','hyper','pen','area','templates','allTools'];
const chipLabel=(s,k)=>s+(k?' ('+k+')':'');
function rail(){
 let b=op=>{let [i,label,key]=railItems[op];let active=pending?pending.tool===op:op==='join'?connecting:hand?op==='hand':op==='pointer'&&!connecting;
 return btn(op,i,chipLabel(label,key),'',active?'sel':'')};
 return railModes.map(([k,i,l,h])=>btn('boardMode:'+k,i,chipLabel(l,h),'',boardMode===k?'modeOn':'')).join('')+'<hr>'+['pointer','hand'].map(b).join('')+'<hr>'+modeRows[boardMode].map(b).join('')+'<hr>'+tailRows.map(b).join('')
}
const memoColors=['#ffec91','#ffc398','#ffb6c4','#f2b0e8','#d7bfff','#b9ccff','#a1e3ff','#acf0e8','#bbeba4','#e4f2a1','#f5f5fc','#cfdbea','#ff9e66','#9fc4ff','#95daa8'];
const extraShapes=[
 ['Bình hành ngược','M1 1H81L99 99H19Z',1.48,1.06],
 ['Tác nhân','M50 2A13 13 0 1 0 50 28A13 13 0 1 0 50 2M50 28V59M22 39H78M30 79L50 59L70 79',1.1,3.8,.38],
 ['Mã nguồn','M12 1H99V99H1V12ZM12 1V12H1',1.2,1.24],
 ['Chú thích','M1 1H99V79H34L20 99V79H1Z',1.1,1.4,-.1],
 ['Đường tự do · L','M1 50H99',1,1],
 ['Chữ thập','M1 1L99 99M99 1L1 99',1.05,1.1]
];
shapes.push(...extraShapes);
const diagramSet=[0,1,2,3,4,13,5,7,8,9,14,15,16,17,18,10,11,12];
const wires=[
 ['Chữ nhật','Khung'],['Nút bấm','Tiếp tục'],['Liên kết','Tìm hiểu thêm ↗'],['Đường thẳng',' '],['Chú thích','Chú thích'],['Dấu chéo',' '],['Ảnh','▧   Hình ảnh'],['Ô nhập','Nhập nội dung…'],['Ảnh đại diện','👤'],['Hình tròn',' '],['Hộp chọn','☑   Lựa chọn'],['Nút radio','◉   Lựa chọn'],['Danh sách xổ xuống','Chọn mục                 ⌄'],['Thẻ ngang','Tổng quan   |   Chi tiết'],['Thanh tab di động','⌂       ♡       ☰'],['Thẻ dọc','Tổng quan\nChi tiết\nCài đặt'],['Nhập nhiều dòng','Nội dung…\n\n'],['Chữ mẫu','Lorem ipsum dolor sit amet, consectetur adipiscing elit.'],['Đoạn chữ','━━━━━━━━━━\n━━━━━━━━━━\n━━━━━━'],['Thanh trượt','━━━━●──────'],['Tiến độ','██████░░░░  60%'],['Lớp phủ',' '],['Bảng',''],['Công tắc','●  Bật'],['Chú giải','Thông tin'],['Đánh giá','★★★★☆'],['Video','▶   00:00 ━━━━━'],['Bản đồ','📍  Vị trí'],['Nhãn','Mới']];
const frames=[['Khung trống',450,290],['Cửa sổ',570,350],['iPhone',240,475],['Android',265,470],['Máy tính bảng',440,550],['Đồng hồ',180,200],['Hai điện thoại',525,460]];
const blueprints=[['Kế hoạch học tập',['Mục tiêu','Kiến thức trọng tâm','Luyện tập','Tự đánh giá']],['Phân tích SWOT',['Điểm mạnh','Điểm yếu','Cơ hội','Thách thức']],['5W1H',['What · Việc gì?','Why · Vì sao?','Who · Ai?','When · Khi nào?','Where · Ở đâu?','How · Bằng cách nào?']],['Kế hoạch dự án',['Phạm vi','Nhân sự','Tiến độ','Rủi ro']],['Kanban',['Cần làm','Đang làm','Hoàn thành']],['Lưu đồ quyết định',['Bắt đầu','Đạt yêu cầu?','Có','Không']]];
function world(e){let r=board.getBoundingClientRect();return [(e.clientX-r.left-cam.x)/cam.z,(e.clientY-r.top-cam.y)/cam.z]}
function arm(tool,props={},editNow=false){
 hand=false;connecting=null;pending={tool,props,editNow};choose(null);tools();board.style.cursor='crosshair';
 toast(tool==='pen'?'Kéo để vẽ · Esc để dừng':tool==='area'?'Kéo tạo vùng hoặc nhấp để đặt khung':'Nhấp lên bảng để đặt · Esc để hủy')
}
function loose(props,x,y){
 let n=Object.assign(node('Ý mới'),{free:true,dx:x,dy:y,color:'#8ba2fc',mode:'outline',layer:2},props);
 return n
}
function putFree(props,x,y,start=false){
 before();let n=loose(props,x,y);map.root.kids.push(n);pending=null;extras.clear();sel=n.id;changed();tools();
 if(start)begin(n);return n
}
function handlePlacement(e){
 if(!pending||spaced||e.button!==0)return false;
 let [x,y]=world(e),{tool,props,editNow}=pending;
 if(tool==='pen'||tool==='area'){
  penDrag={tool,points:[[x,y]],props};if(e.isTrusted)board.setPointerCapture(e.pointerId);return true
 }

 if(tool==='card'){
  let hit=e.target.closest('.node');if(hit&&get(hit.dataset.id)?.kind==='stack'){pending=null;tools();stackCard(get(hit.dataset.id));return true}
 }
 if(tool==='imageBox'){placeBoardImages(imageDestination(e),[props]);return true}
 putFree(props,x,y,editNow);return true
}
function pathData(points,width){
 let path=xbStroke(points,{size:width,thinning:.14,smoothing:.55,streamline:.48,last:true});
 return 'M'+path.map(v=>v.map(z=>z.toFixed(1)).join(' ')).join('L')+'Z'
}
function inkBounds(pts,w){
 let x=Infinity,y=Infinity,r=-Infinity,b=-Infinity;
 for(let [a,c] of pts){x=Math.min(x,a);y=Math.min(y,c);r=Math.max(r,a);b=Math.max(b,c)}
 return {x:(x+r)/2,y:(y+b)/2,w:r-x+2*w,h:b-y+2*w}
}
function penMove(e){
 let d=penDrag;if(!d)return false;
 let pt=world(e),[x,y]=d.points[0];
 if(d.tool==='pen'){
  if(d.points.length<5000)d.points.push(pt);
  $('sketch').innerHTML='<path fill="'+penColor+'" d="'+pathData(d.points,penWidth)+'"/>'
 }else{
  d.points[1]=pt;$('sketch').innerHTML='<rect x="'+Math.min(x,pt[0])+'" y="'+Math.min(y,pt[1])+'" width="'+Math.abs(pt[0]-x)+'" height="'+Math.abs(pt[1]-y)+'" fill="#738ef319" stroke="#95aaff" stroke-dasharray="6 4"/>'
 }
 return true
}
function penEnd(){
 let d=penDrag;if(!d)return false;penDrag=null;$('sketch').innerHTML='';
 let {x,y,w,h}=inkBounds(d.points,d.tool==='pen'?penWidth:0);
 if(d.tool==='area')putFree({...d.props,minW:w<20?410:w,minH:h<20?255:h},x,y,true);
 else{
 let ink=d.points.map(([a,b])=>[+(a-x).toFixed(2),+(b-y).toFixed(2)]);
 putFree({text:'Nét vẽ',kind:'ink',ink,penWidth,color:penColor,minW:w,minH:h},x,y);
 choose(null);pending={tool:'pen'};tools();board.style.cursor='crosshair'
 }
 return true
}
function inkSvg(n,w,h){
 let b=inkBounds(n.ink,n.penWidth);
 return '<svg class="inkSvg" width="'+w+'" height="'+h+'" viewBox="'+[-b.w/2,-b.h/2,b.w,b.h].join(' ')+'" preserveAspectRatio="none"><path d="'+pathData(n.ink,n.penWidth)+'" fill="'+n.color+'"/></svg>'
}
function boxDimensions(n){
 if(n.kind==='ink'&&n.ink)return dimensions(n,1,1);
 if(n.kind==='table'&&n.cells)return dimensions(n,n.cells[0].length*140,n.cells.length*46)
}
function tableSVG(n,w,h){
 let cols=n.cells[0].length,cw=w/cols,rh=h/n.cells.length;
 return '<svg width="'+w+'" height="'+h+'" class="tableFace">'+n.cells.map((row,i)=>row.map((v,j)=>'<rect x="'+j*cw+'" y="'+i*rh+'" width="'+cw+'" height="'+rh+'" fill="'+(i===0?n.color:db.light?'#fff':'#1a2838')+'" stroke="#7889a4"/><text x="'+(j*cw+9)+'" y="'+((i+.5)*rh+5)+'" font-family="Segoe UI" font-size="14" fill="'+(i===0?fg(n.color):db.light?'#162434':'#fff')+'">'+esc(v.length>Math.floor(cw/9)?v.slice(0,Math.floor(cw/9)-1)+'…':v)+'</text>').join('')).join('')+'</svg>'
}
function boardSpecial(o){
 let {n,bw,bh}=o;
 if(n.kind==='ink'&&n.ink)return inkSvg(n,bw,bh);
 if(n.kind==='table'&&n.cells)return tableSVG(n,bw,bh);
 return ''
}
function boardProps(src,n){
 if(src.free===true)n.free=true;
 if(Number.isInteger(src.device)&&src.device>=0&&src.device<7)n.device=src.device;
 if(['ink','table','memo','area','frame','card','stack','icon','url','asset','video','wire','text'].includes(src.kind))n.kind=src.kind;
 if(src.kind==='ink'&&Array.isArray(src.ink)&&src.ink.length&&src.ink.length<=5000&&src.ink.every(pt=>Array.isArray(pt)&&pt.length===2&&pt.every(Number.isFinite))){
 n.ink=src.ink;n.penWidth=clamp(+src.penWidth||4,1,60);n.color='#949494'}
 if(src.kind==='table'&&Array.isArray(src.cells)&&src.cells.length&&src.cells.length<=40&&src.cells.every(a=>Array.isArray(a)&&a.length===src.cells[0].length&&a.length&&a.length<=12&&a.every(v=>typeof v==='string')))n.cells=src.cells;
 if(typeof src.url==='string'&&/^(https?:\/\/|xb:\/\/)/i.test(src.url))n.url=src.url;
 if(typeof src.asset==='string'&&/^[a-f0-9]{32}\.(bin|mp4|webm|mov)$/i.test(src.asset))n.asset=src.asset;
 if(Number.isInteger(src.votes)&&src.votes>0)n.votes=src.votes
}
function freeLayout(root,dict){
 for(let n of root.kids.filter(a=>a.free)){
  let part=layout(n,true);
  for(let o of part.dict.values()){
    o.x+=n.dx||0;o.y+=n.dy||0;dict.set(o.n.id,o)
  }
 }
}
function extraBadge(n){
 return (n.votes?'<span class="votes">♥ '+n.votes+'</span>':'')+
 (n.asset||n.url?btn('launch:'+n.id,n.url?'external-link':n.kind==='video'?'play':'folder-open','Mở nội dung','','accessBadge'):'')+
 (n.kind==='stack'?btn('stackCard:'+n.id,'plus','Thêm thẻ','','accessBadge'):'')
}
function stackCard(n){
 if(n.locked)return toast('Chồng thẻ đang khóa');
 before();n.fold=false;let c=node('Việc mới');Object.assign(c,{kind:'card',minW:180,minH:60,color:'#384961',fill:true});n.kids.push(c);sel=c.id;changed();begin(c)
}
function editTable(n=null){
 if(n?.locked)return toast('Ô đang khóa');
 let cells=n?.cells||[['Nội dung','Ghi chú'],['',''],['','']];
 let grid=()=>{let box=$('cellGrid');box.style.gridTemplateColumns='repeat('+cells[0].length+',minmax(100px,1fr))';box.innerHTML=cells.map((r,i)=>r.map((s,j)=>'<input maxlength="200" placeholder="'+(i?'…':'Cột '+(j+1))+'" value="'+esc(s)+'">').join('')).join('');
 [...box.children].forEach((el,i)=>el.oninput=()=>cells[Math.floor(i/cells[0].length)][i%cells[0].length]=el.value)};
 cells=clone(cells);
 modal('Bảng dữ liệu','<div class="flex"><button type="button" id="rowPlus">+ Hàng</button><button type="button" id="colPlus">+ Cột</button><button type="button" id="rowLess">− Hàng</button><button type="button" id="colLess">− Cột</button></div><div id="cellGrid"></div>',()=>{
 let obj={cells,kind:'table',text:cells.map(r=>r.join(' | ')).join('\n')||'Bảng'};
 if(n){before();Object.assign(n,obj);changed()}else arm('tableBox',{...obj,color:'#6353be'})
 },n?'Lưu':'Đặt lên bảng');grid();
 $('rowPlus').onclick=()=>{if(cells.length<40)cells.push(Array(cells[0].length).fill(''));grid()};
 $('colPlus').onclick=()=>{if(cells[0].length<12)cells.forEach(r=>r.push(''));grid()};
 $('rowLess').onclick=()=>{if(cells.length>1)cells.pop();grid()};
 $('colLess').onclick=()=>{if(cells[0].length>1)cells.forEach(r=>r.pop());grid()}
}
function insertTemplate(i){
 let [title,rows]=blueprints[i],root=node(title,rows.map((s,j)=>Object.assign(node(s),{color:palette[j],side:j%2?1:-1,fill:true})));
 if(i===4){for(let c of root.kids){c.kind='stack';c.minW=180;c.minH=50}}
 if(i===5){let [a,b,c,d]=root.kids;a.kids=[b];b.kids=[c,d];b.shape=3;root.kids=[a]}
 arm('templates',{...root,fill:true,color:'#6b44bf',bold:true})
}
function searchMenu(title,entries,x,y){
 popup('<input id="railQuery" placeholder="'+esc(title)+'"><div id="railResults">'+entries.join('')+'</div>',x,y);
 let q=$('railQuery');q.oninput=()=>{for(let b of $('railResults').children)b.hidden=!low(b.textContent+' '+b.title).includes(low(q.value))};
 q.onkeydown=e=>{if(e.key==='Escape'){hide();board.focus()}if(e.key==='Enter')$('railResults').querySelector('button:not([hidden])')?.click()};q.focus()
}
function iconMenu(x,y){
 let labels=['Học tập','Công việc','Ký hiệu','Tự nhiên','Con người','Công nghệ','Di chuyển','Ăn uống'];
 let sets=['🎓📖📚✏️📝🧠🔬📐📓📎📍🎯','💼📈💰🏦💳🗓️📊📉🏢💡☎️🗂️','✅❌❗❓⚠️🔑⭐❤️➕➖↗️➡️','🌱🌳🌎🌞🌙🌈🔥💧🌸🐾🐶🐱','👤👥👨‍🎓👩‍🎓👍👏💬😊😎😂🙋🙌','🖥️💻📱💾⚙️🔒🔍📷🖨️🔌🔋🎧','✈️🚆🚕🚲🚌🚢🚀🗺️🏠⛺🏝️🛣️','☕🍎🍓🍌🍕🍚🥗🍰🥐🍜🍵🥛'];
 let seg=new Intl.Segmenter('vi',{granularity:'grapheme'});
 popup('<div class="iconList">'+sets.map((s,i)=>'<div class="iconHeader">'+labels[i]+'</div><div class="icons13">'+[...seg.segment(s)].map(({segment:v})=>btn('placeIcon:'+v,'',labels[i]+' '+v,v)).join('')+'</div>').join('')+'</div>',x,y)
}
function clockTool(){
 let box=$('clockFace');if(clockEnd){clearInterval(clockTick);clockEnd=0;box.hidden=true;return}
 modal('Đồng hồ đếm ngược','<p>Thời gian tính bằng phút</p><input id="value" required type="number" min="0.1" max="720" step="0.1" value="5">',v=>{
 clockEnd=Date.now()+Number(v)*60000;box.hidden=false;
 let tick=()=>{let s=Math.max(0,Math.ceil((clockEnd-Date.now())/1000));box.textContent='◷  '+Math.floor(s/60)+':'+String(s%60).padStart(2,'0')+'    ×';if(!s){clearInterval(clockTick);box.textContent='Hết giờ  ×';toast('Đã hết thời gian')}};
 tick();clockTick=setInterval(tick,500)
 },'Bắt đầu')
}
// Clipboard and file picker share the same local image store.
async function storeBoardImage(file){
 const bitmap=await createImageBitmap(file);
 let source=file;
 try{
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)){
   const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;
   canvas.getContext('2d').drawImage(bitmap,0,0);
   source=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
   if(!source)throw Error('image')
  }
 }finally{bitmap.close()}
 const raw=await new Promise((resolve,reject)=>{
  const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsDataURL(source)
 });
 const src=await assetRequest('storeImage',raw);
 if(!localFigure.test(src))throw Error('image');
 return src
}
function insertImage(){
 const field=$('insertImage'),target=map;field.value='';
 field.onchange=async()=>{
  const file=field.files[0];if(!file)return;
  try{
   const src=await storeBoardImage(file);
   if(map!==target||page!=='canvas')return toast('Hãy mở lại sơ đồ rồi chọn ảnh.');
   arm('imageBox',{text:file.name,figure:src,mode:'plain',size:14});
   toast('Nhấp lên ô để gắn vào nhánh, hoặc lên nền để đặt ảnh rời.')
  }catch{toast('Không đọc được ảnh này')}
 };field.click()
}
let imagePointer=null;
function trackBoardPoint(e){
 imagePointer={clientX:e.clientX,clientY:e.clientY}
}
document.addEventListener('pointermove',trackBoardPoint,true);
document.addEventListener('pointerdown',trackBoardPoint,true);
document.addEventListener('pointerout',e=>{if(!e.relatedTarget)imagePointer=null});
function imageDestination(point){
 const rect=board.getBoundingClientRect();
 const inside=point&&point.clientX>=rect.left&&point.clientX<rect.right&&point.clientY>=rect.top&&point.clientY<rect.bottom;
 const pt=inside?point:{clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2};
 const hit=inside?document.elementFromPoint(pt.clientX,pt.clientY):null;
 const target=hit?.closest('#nodes .node');
 let owner=target?get(target.dataset.id):null;
 if(!inside&&!framed())owner=current();
 if(owner&&['ink','area','frame','stack'].includes(owner.kind))owner=null;
 return {owner,at:world(pt)}
}
function placeBoardImages(dest,items){
 const {owner,at}=dest;
 if(!items.length)return;
 if(owner&&(get(owner.id)!==owner||owner.locked))return toast(owner.locked?'Ô đang khóa':'Ô đích đã thay đổi. Hãy dán lại ảnh.');
 finish();hide();before();clearRegion();pending=connecting=null;hand=false;
 let last;
 if(owner)owner.fold=false;
 items.forEach((props,i)=>{
  if(owner){
   last=Object.assign(node(),props);
   if(owner===map.root){last.side=at[0]<pos.get(owner.id).x?-1:1;last.color=palette[owner.kids.length%palette.length]}
   owner.kids.push(last)
  }else{
   last=loose(props,at[0]+i*34,at[1]+i*34);
   map.root.kids.push(last)
  }
 });
 sel=last.id;changed();tools();
 if(owner)reveal(last);
 toast(owner?'Đã gắn ảnh vào '+(owner.text.split('\n')[0].slice(0,62)||'nhánh đã chọn'):'Đã đặt ảnh trên nền')
}
let pasteQueue=Promise.resolve();
function pasteOnBoard(e){
 if(!map||page!=='canvas'||dialog.open||drag||penDrag||e.defaultPrevented||!e.clipboardData)return;
 const input=e.target.closest?.('input,textarea,[contenteditable=true]');
 if(input&&input.id!=='editor')return;
 const files=Array.from(e.clipboardData.files).filter(f=>f.type.startsWith('image/')||/\.(png|webp|jpe?g|bmp|gif)$/i.test(f.name));
 if(!files.length){
  for(const item of e.clipboardData.items){
   if(item.kind!=='file'||!item.type.startsWith('image/'))continue;
   const file=item.getAsFile();if(file)files.push(file)
  }
 }
 if(!files.length){
  if(!input&&!edit&&buffer&&!e.clipboardData.files.length){e.preventDefault();act('paste')}
  return
 }
 e.preventDefault();
 const target=map,seq=navigation,dest=imageDestination(imagePointer);
 if(edit)dest.owner=edit;
 if(dest.owner?.locked)return toast('Ô đang khóa');
 if(edit)finish();
 // Resolve the drop location before decoding, even if the pointer moves afterwards.
 pasteQueue=pasteQueue.then(async()=>{
  const items=[];
  for(const file of files)items.push({text:'',figure:await storeBoardImage(file),mode:'plain',size:14});
  if(target!==map||seq!==navigation||page!=='canvas'||dialog.open||edit||drag||penDrag)return toast('Vị trí dán đã thay đổi. Hãy dán lại ảnh.');
  placeBoardImages(dest,items)
 }).catch(()=>toast('Không đọc được ảnh. Thử phím I để chọn tệp ảnh.'))
}
document.addEventListener('paste',pasteOnBoard);

function openAsset(n){
 if(n.url?.startsWith('xb://'))return followXB(n.url);
 if(n.url){modal('Mở liên kết trong trình duyệt','<p style="overflow-wrap:anywhere">'+esc(n.url)+'</p>',()=>send('web',n.url),'Mở liên kết');return}
 if(n.kind==='video'&&n.asset){
 modal(n.text,'<video controls style="width:100%" src="https://xbmedia.local/'+esc(n.asset)+'"></video><p>Nếu định dạng không phát được, chọn Mở vị trí tệp.</p>',()=>send('reveal',n.asset+'\n'+n.text.split('\n')[0]),'Mở vị trí tệp');
 dialog.addEventListener('close',()=>dialog.querySelector('video')?.pause(),{once:true})
 }else if(n.asset)send('reveal',n.asset+'\n'+n.text.split('\n')[0])
}
function penMenu(x,y){
 popup('<div class="menuHint">Màu bút</div><div class="swatches">'+palette.map((v,i)=>btn('penColor:'+i,'',v,'<i class="dot" style="--c:'+v+'"></i>',penColor===v?'on':'')).join('')+'</div>'+[2,5,10,18].map(w=>item('penWidth:'+w,w===penWidth?'check':'pencil','Bút '+w+' px')).join('')+item('eraser','eraser','Xóa nét vẽ'),x,y)
}
function boardAction(op,k,n,x,y){
 let pop=s=>popup(s,Math.max(board.getBoundingClientRect().left+55,x),y);
 let menuAt=board.getBoundingClientRect().left+62;
 switch(op){
 case 'boardMode':boardMode=k;pending=null;connecting=null;hand=false;tools();break;
 case 'allTools':searchMenu('Tìm công cụ…',[...new Set(['attach','imageBox','clip','countdown','voting','blocks','sticky','tableBox','wireparts','frames','mind','card','stack',...tailRows.slice(0,-1),'components','comments','note','edit','add','sibling','color','outline','import','new','fileOpen'])].map(v=>item(v,railItems[v][0],railItems[v][1],railItems[v][2]||'')),menuAt,65);break;
 case 'fileOpen':library();break;
 case 'blocks':pop('<div class="shapeGrid">'+diagramSet.map(i=>btn('placeShape:'+i,'',shapes[i][0],'<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="'+shapes[i][1]+'" stroke="currentColor" stroke-width="6" fill="none"/></svg>')).join('')+'</div>'+item('tableBox','table','Bảng','E'));break;
 case 'placeShape':if(k==='17'){arm('line');toast('Kéo để vẽ đường · Thả trên ô để gắn đầu nối');break}arm('blocks',{shape:+k,mode:'outline',minW:k==='10'?196:100,minH:k==='10'?148:54,text:[17,18].includes(+k)?' ':shapes[+k][0]},![17,18].includes(+k));break;
 case 'sticky':pop('<div class="menuHint">Màu giấy ghi chú</div><div class="swatches">'+memoColors.map((v,i)=>btn('post:'+i,'',v,'<i class="memoColor" style="background:'+v+'"></i>')).join('')+'</div>');break;
 case 'post':arm('sticky',{kind:'memo',color:memoColors[+k],fill:true,minW:158,minH:150,text:'Ghi chú'},true);break;
 case 'mind':if(current())act('add');else arm('mind',{text:'Chủ đề chính',color:'#7543d5',fill:true,bold:true},true);break;
 case 'join':if(current())act('connect');else{arm('join');toast('Chọn ô đầu tiên, sau đó chọn ô đích')}break;
 case 'textBox':arm('textBox',{kind:'text',text:'Văn bản',mode:'plain',size:18},true);break;
 case 'iconsBox':iconMenu(menuAt,y);break;
 case 'placeIcon':arm('iconsBox',{kind:'icon',text:k,mode:'plain',size:28});break;
 case 'hyper':modal('Gắn liên kết','<input id="nameLink" placeholder="Tên hiển thị"><input id="value" required placeholder="https://… hoặc xb://…"><p id="hintLink"></p>',v=>{
 if(!/^(https?:\/\/|xb:\/\/)/i.test(v)){$('hintLink').textContent='Dùng địa chỉ http, https hoặc xb.';return false}
 try{let u=new URL(v);if(!u.host)throw Error();arm('hyper',{url:u.href,kind:'url',text:$('nameLink').value.trim()||u.hostname,symbol:'🔗',underline:true})}catch{$('hintLink').textContent='Kiểm tra địa chỉ';return false}
 },'Đặt lên bảng');break;
 case 'launch':openAsset(get(k));break;
 case 'pen':penMenu(menuAt,y);break;
 case 'penColor':penColor=palette[k];arm('pen');break;
 case 'penWidth':penWidth=+k;arm('pen');break;
 case 'eraser':arm('eraser');toast('Nhấp vào nét vẽ muốn xóa');break;
 case 'area':arm('area',{kind:'area',text:'Vùng mới',mode:'outline',layer:-20},true);break;
 case 'templates':searchMenu('Tìm mẫu…',blueprints.map((a,i)=>item('blueprint:'+i,'layout-template',a[0])).concat((db.components||[]).map((c,i)=>item('insertComponent:'+i,'component',c.title))),menuAt,y);break;
 case 'blueprint':insertTemplate(+k);break;
 case 'wireparts':searchMenu('Tìm thành phần…',wires.map((a,i)=>item('wire:'+i,'panels-top-left',a[0])),menuAt,90);break;
 case 'wire':{
 let i=+k;if(i===22){editTable();break}
 let shape=({3:17,4:16,5:18,8:2,9:2,23:1,24:16,28:1})[i]||0;
 arm('wireparts',{kind:'wire',shape,mode:[1,21,23,28].includes(i)?'solid':i===2?'plain':'outline',opacity:i===21?.35:1,color:'#6355cc',minW:[8,9].includes(i)?75:145,minH:[8,9].includes(i)?75:44,text:wires[i][1],underline:i===2});break}
 case 'frames':pop(frames.map((a,i)=>item('frame:'+i,'smartphone',a[0],String(i+1))).join(''));break;
 case 'frame':{let [l,w,h]=frames[k];arm('frames',{kind:'frame',device:+k,mode:'outline',layer:-25,text:l,minW:w,minH:h});break}
 case 'card':arm('card',{kind:'card',minW:190,minH:76,color:'#344866',fill:true,text:'Việc mới'},true);break;
 case 'stack':arm('stack',{kind:'stack',minW:210,minH:52,color:'#6047b9',fill:true,text:'Chồng thẻ'},true);break;
 case 'stackCard':stackCard(get(k));break;
 case 'tableBox':editTable();break;
 case 'imageBox':insertImage();break;
 case 'attach':case 'clip':send('attach',op);break;
 case 'countdown':clockTool();break;
 case 'voting':if(!sel){toast('Chọn một ô để ghi phiếu cá nhân');break}pop(item('vote:1','thumbs-up','Thêm một phiếu')+item('vote:-1','minus','Bớt một phiếu')+item('vote:0','rotate-ccw','Đặt lại số phiếu'));break;
 case 'vote':applyMany(t=>t.votes=+k?Math.max(0,(t.votes||0)+Number(k)):0);break;
 default:return false
 }return true
}
function boardKey(e,k,ctrl){
 if(!map||edit||e.target.closest('input,textarea,dialog'))return false;
 let cmd=ctrl&&e.altKey&&k==='t'?'templates':ctrl||e.altKey?null:e.shiftKey&&k==='l'?null:e.shiftKey&&k==='c'?'boardMode:cards':
 ({q:'boardMode:diagram',w:'boardMode:wire',s:boardMode==='cards'?'stack':'blocks',n:'sticky',m:'mind',t:'textBox',x:'iconsBox',h:'pen',k:'hyper',c:'join','.':'area','/':'allTools',e:boardMode==='wire'?'wireparts':'tableBox',i:'imageBox',f:boardMode==='wire'?'frames':'placeShape:8',a:boardMode==='cards'?'card':'placeShape:16',r:'placeShape:0',o:'placeShape:2',u:'placeShape:1',g:'placeShape:7',p:'placeShape:4',l:'placeShape:17',y:'placeShape:9',j:'placeShape:11',b:'placeShape:10'})[k];
 if(!cmd)return false;e.preventDefault();if(!e.repeat)act(cmd);return true
}
function frameLine(n){
 let i=n.device||0;
 let stroke='<g fill="none" stroke="currentColor" stroke-width=".6" opacity=".68">';
 if(i===0)return stroke+'<rect x="1" y="1" width="98" height="98" rx="1"/></g>';
 if(i===1)return stroke+'<rect x="1" y="1" width="98" height="98" rx="2"/><path d="M1 11H99"/><circle cx="5" cy="6" r="1"/><circle cx="8" cy="6" r="1"/><circle cx="11" cy="6" r="1"/></g>';
 let face='<rect x="1" y="1" width="98" height="98" rx="'+(i===5?22:9)+'"/><path d="M36 97H64" stroke-width="1.3" stroke-linecap="round"/>'+(i===3?'<circle cx="50" cy="3" r="1"/>':'<path d="M40 3H60" stroke-width="1.2" stroke-linecap="round"/>');
 return stroke+(i===6?'<g transform="scale(.48 1)">'+face+'</g><g transform="translate(52 0) scale(.48 1)">'+face+'</g>':face)+'</g>'
}
function layoutStack(root,dict){
 if(root.kind!=='stack'||root.fold)return;
 let base=dict.get(root.id),y=base.h/2+16;
 for(let card of root.kids){
  let o=dict.get(card.id);if(!o)continue;
  let family=all(card).map(a=>dict.get(a.id)).filter(Boolean);
  let top=Math.min(...family.map(t=>t.y-t.h/2)),dx=-o.x;
  for(let t of family){t.inStack=true;t.x+=dx;t.y+=y-top}
  y=Math.max(...family.map(t=>t.y+t.h/2))+12
 }
}
function dropCard(d,e){
 let n=d.n;
 if(!n||n.kind!=='card'||d.resize)return false;
 let old=parent(n);if(!old||old.locked){render();return true}
 let [x,y]=world(e);
 let stack=[...pos.values()].find(o=>o.n.kind==='stack'&&Math.abs(o.x-x)<=o.w/2&&Math.abs(o.y-y)<=o.h/2+10)?.n;
 let hover=[...pos.values()].find(o=>o.n!==n&&o.n.kind==='card'&&Math.abs(o.x-x)<=o.w/2&&Math.abs(o.y-y)<=o.h/2)?.n;
 if(hover&&parent(hover)?.kind==='stack')stack=parent(hover);
 if(stack&&(stack.locked||all(n).includes(stack))){render();return true}
 if(!stack&&old.kind!=='stack')return false;
 before();old.kids.splice(old.kids.indexOf(n),1);
 if(stack){delete n.free;delete n.dx;delete n.dy;delete n.shiftX;delete n.shiftY;stack.fold=false;let i=hover?stack.kids.indexOf(hover):-1;stack.kids.splice(i<0?stack.kids.length:i,0,n)}
 else{n.free=true;n.dx=x;n.dy=y;delete n.shiftX;delete n.shiftY;map.root.kids.push(n)}
 changed();return true
}

async function testBoardPaste(ok,shot){
 const prior=map,old=buffer,light=db.light;
 const src=node('Biến phí',[node('Tổng biến phí tăng theo sản lượng.')]);
 const part=node('1.1. Ứng xử của chi phí',[src,node('Định phí',[node('Tổng định phí không đổi trong phạm vi phù hợp.')])]);
 part.side=1;const other=node('1.2. Dự toán chi phí');other.side=-1;
 const m=make('Kế toán quản trị',node('Kế toán quản trị',[part,other]));
 db.maps.push(m);db.light=true;openMap(m);fit();choose(other);
 const canvas=document.createElement('canvas');canvas.width=920;canvas.height=352;
 const c=canvas.getContext('2d');
 c.fillStyle='white';c.fillRect(0,0,920,352);
 c.fillStyle='#172d4a';c.font='bold 26px Segoe UI';c.fillText('Tổng biến phí theo sản lượng',44,39);
 c.font='20px Segoe UI';c.fillStyle='#526682';c.fillText('Triệu đồng',44,77);c.fillText('Sản lượng',810,278);
 for(let i=0;i<=4;i++){
  c.fillStyle='#e5ebf4';c.fillRect(102,290-i*48,750,2);c.fillStyle='#526682';
  c.fillText(String(i*5),54,296-i*48);c.fillText(String(i*100),100+i*172,329)
 }
 c.lineWidth=5;c.strokeStyle='#6353cc';c.beginPath();c.moveTo(105,290);c.lineTo(793,98);c.stroke();
 for(let i=0;i<=4;i++){c.fillStyle='#6353cc';c.beginPath();c.arc(105+i*172,290-i*48,7,0,Math.PI*2);c.fill()}
 const blob=await new Promise(r=>canvas.toBlob(r));
 const data=new DataTransfer();data.items.add(new File([blob],'image.png',{type:'image/png'}));data.setData('text/plain','chart');
 const paste=(dt=data,to=board)=>to.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));
 function point(n){
  const rect=$('n'+n.id).getBoundingClientRect();
  board.dispatchEvent(new PointerEvent('pointermove',{clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2,bubbles:true}))
 }
 buffer=node('stale');point(src);
 ok(board.dispatchEvent(new KeyboardEvent('keydown',{ctrlKey:true,key:'v',bubbles:true,cancelable:true})),'native Ctrl V enabled');
 ok(!paste(),'consume image paste');point(other);await pasteQueue;
 const picture=src.kids.at(-1),url=picture.figure;
 ok(localFigure.test(url)&&!picture.free&&other.kids.length===0,'attach at pointer before decode');
 ok(current()===picture&&pos.has(picture.id)&&!picture.text,'select image child');
 await $('n'+picture.id).querySelector('img').decode();
 choose(null);fit();
 if(window.previewBoardPaste)await shot('map');
 showPage('read',0);
 const panel=$('atlas'),gallery=()=>panel.querySelector('.branchPhotos');
 ok(gallery()?.previousElementSibling.classList.contains('readingBlocks')&&gallery().nextElementSibling.tagName==='FOOTER','images after all branch content');
 ok(gallery().querySelector('figcaption').innerText.includes(src.text)&&panel.querySelectorAll('.largeFig').length===1&&!panel.innerText.includes('Chưa đặt tên'),'caption source without duplicate');
 await gallery().querySelector('img').decode();
 if(window.previewBoardPaste){
  $('toast').hidden=true;
  gallery().scrollIntoView({block:'end'});panel.scrollTop+=30;await shot('home')
 }
 gallery().querySelector('.largeFig').click();ok(dialog.open&&dialog.querySelector('img').src===url,'open full image');dialog.close();
 showPage('read',1);ok(!gallery(),'unrelated chapter clean');
 showPage('read',0);gallery().querySelector('.toNode').click();ok(page==='canvas'&&current()===picture,'locate attached image');
 const portable=await portableTree(m.root);ok(inlineFigure.test(portable.kids[0].kids[0].kids.at(-1).figure),'inline image in JSON');
 await storeFigures(portable,true);ok(portable.kids[0].kids[0].kids.at(-1).figure===url,'restore image file');
 undo();ok(!get(picture.id),'undo image');undo(true);ok(get(picture.id).figure===url,'redo image');
 const parentNode=get(src.id);fit();choose(parentNode);
 const r=board.getBoundingClientRect();
 const pt={clientX:r.left+board.clientWidth-95,clientY:r.top+93};
 board.dispatchEvent(new PointerEvent('pointermove',{...pt,bubbles:true}));const at=world(pt);
 paste();await pasteQueue;
 ok(current()?.free&&current().figure===url&&Math.abs(current().dx-at[0])<2,'blank canvas free image');
 showPage('read',0);ok(gallery().querySelectorAll('img').length===1,'exclude loose image');
 showPage('canvas');fit();parentNode.locked=true;point(parentNode);paste();await pasteQueue;
 ok(parentNode.kids.length===2,'locked target');
 parentNode.locked=false;parentNode.fold=true;render();fit();point(parentNode);paste();await pasteQueue;
 ok(!parentNode.fold&&parentNode.kids.length===3&&parentNode.kids.at(-1).figure===url,'repeated paste on folded node');
 showPage('read',0);ok(gallery().querySelectorAll('img').length===2,'multiple photos');
 showPage('canvas');choose(parentNode);const text=new DataTransfer();text.setData('text/plain','stale');
 paste(text);ok(current()?.text==='stale','internal paste preserved');
 begin(parentNode);ok(paste(text,$('editor')),'native text paste in editor');finish();
 fit();point(parentNode);
 const pointBefore=imagePointer;
 arm('imageBox',{text:'Ví dụ.png',figure:url,mode:'plain',size:14});
 board.dispatchEvent(new PointerEvent('pointerdown',{...pointBefore,button:0,bubbles:true}));
 ok(current().figure===url&&parent(current())===parentNode,'file image placement inside node');
 undo();fit();const restored=get(src.id);
 begin(restored);paste(data,$('editor'));await pasteQueue;
 ok(!edit&&parent(current())===restored&&current().figure===url,'paste image in text editor');
 const count=restored.kids.length;
 point(parentNode);paste();showPage('overview');await pasteQueue;
 ok(restored.kids.length===count,'skip paste after leaving board');
 db.maps=db.maps.filter(x=>x!==m);db.light=light;buffer=old;openMap(prior)
}
