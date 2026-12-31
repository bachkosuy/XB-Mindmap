'use strict';
// All paths share a 100 by 100 viewBox. The last values reserve space for the label.
const shapes=[
 ['Chữ nhật','M3 1H97Q99 1 99 4V96Q99 99 97 99H3Q1 99 1 96V4Q1 1 3 1Z',1,1],
 ['Viên thuốc','M24 1H76C107 1 107 99 76 99H24C-7 99 -7 1 24 1Z',1.22,1.12],
 ['Elip','M1 50A49 49 0 1 0 99 50A49 49 0 1 0 1 50Z',1.39,1.39],
 ['Hình thoi','M50 1L99 50 50 99 1 50Z',1.92,1.96],
 ['Bình hành','M19 1H99L81 99H1Z',1.48,1.06],
 ['Hình thang','M17 1H83L99 99H1Z',1.44,1.08],
 ['Thang bo góc','M21 1H79Q84 1 85 9L98 90Q100 99 95 99H5Q0 99 2 90L15 9Q16 1 21 1Z',1.39,1.1],
 ['Tam giác','M50 1L99 99H1Z',1.95,2.05,.225],
 ['Lục giác','M50 1L98 25V75L50 99 2 75V25Z',1.12,1.86],
 ['Cơ sở dữ liệu','M2 14C2 -3 98 -3 98 14V86C98 103 2 103 2 86ZM2 14C2 31 98 31 98 14',1.12,1.54,.058],
 ['Dấu ngoặc','M34 2Q16 2 16 14V37Q16 50 2 50Q16 50 16 63V86Q16 98 34 98',1.28,1.14,.0,.095],
 ['Đám mây','M14 75Q-8 65 7 46Q-2 20 22 22Q31 0 49 12Q67 -5 78 19Q100 15 93 41Q108 52 93 68Q99 92 76 86Q64 103 48 90Q30 104 24 85Q11 91 14 75Z',1.42,1.65],
 ['Ngôi sao','M4 36L25 30 23 6 46 20 61 1 67 25 94 17 83 41 99 56 77 64 83 89 59 79 44 99 36 75 10 86 19 60 1 51 16 46Z',1.95,2.07]
];
const styleKeys=['shape','braceLeft','tipRight','textY','mode','opacity','align','underline','strike','bold','italic','color','fill','size','dash','study'];
let extras=new Set(),styleBuffer=null;
function readProps(src,n){
 for(let key of ['shape','opacity','angle','minW','minH','dx','dy','shiftX','shiftY','layer']){
  if(Number.isFinite(src[key]))n[key]=clamp(src[key],-100000,100000)
 }
 for(let key of ['locked','underline','strike','preview','braceLeft','tipRight','wrapW'])if(src[key]===true)n[key]=true;
 for(let key of ['symbol','section'])if(typeof src[key]==='string')n[key]=src[key].slice(0,90);
 if(['solid','outline','dotted','plain'].includes(src.mode))n.mode=src.mode;
 if(src.conclusion===true)n.conclusion=true;
 if(n.shape===10&&Array.isArray(src.braceBase)&&src.braceBase.length===2&&src.braceBase.every(v=>Number.isFinite(v)&&v>0&&v<=100000))n.braceBase=src.braceBase.slice();
 if(Array.isArray(src.braceRefs)&&src.braceRefs.length===2)braceIDs(n,src.braceRefs.map(id=>typeof id==='string'?id:null));
 if(['top','middle','bottom'].includes(src.textY))n.textY=src.textY;
 if(['left','center','right'].includes(src.align))n.align=src.align;
 if(Array.isArray(src.comments))n.comments=src.comments.filter(s=>typeof s==='string');
 if(!Number.isInteger(n.shape)||!shapes[n.shape])delete n.shape
}
function labelText(n){return (n.symbol?n.symbol+'  ':'')+n.text}
function dimensions(n,w,h){
 let [,path,sx,sy,fy=0,fx=0]=shapes[n.shape||0];
 let bw=Math.max(w*sx,Math.min(n.minW||0,1600)),bh=Math.max(h*sy,Math.min(n.minH||0,1200));
 if(n.shape===10){
  bw=Math.max(w+braceBand,Math.min(n.minW||0,1600));
  fx=(n.braceLeft?-1:1)*braceBand/(2*bw);
  w=bw-braceBand
 }else if(n.wrapW&&n.minW&&!n.figure)w=Math.max(w,bw/sx);
 if(n.textY&&n.shape===10)fy=(n.textY==='top'?-1:n.textY==='bottom'?1:0)*Math.max(0,bh-h)/(2*bh);
 let angle=n.angle||0,rad=angle*Math.PI/180,c=Math.abs(Math.cos(rad)),s=Math.abs(Math.sin(rad));
 return {w:Math.ceil(bw*c+bh*s),h:Math.ceil(bw*s+bh*c),bw,bh,fx:fx*bw,fy:fy*bh,angle,tw:w}
}
function modeOf(n,root){return n.mode||(n.study&&n.fill?'dotted':n.fill||root?'solid':'plain')}
function skin(o,light){
 let {n,color}=o,mode=modeOf(n,!o.p),solid=mode==='solid',base=!o.p&&!n.fill&&!n.mode;
 let bg=base?(light?'#e1e8f3':'#2e3f50'):solid?color:mode==='plain'?'none':(light?'#ffffff':'#111b26');
 let ink=mode==='plain'||base||!solid?(light?'#192739':'#edf2fa'):fg(color);
 let stroke=mode==='plain'?'none':base?'none':color;
 let path=shapes[n.shape||0][1],alpha=clamp(n.opacity??1,.1,1);
 if(n.study&&mode==='dotted'){bg=color;stroke=light?'#a99c9c':'#b4a4a7';ink=fg(color)}
 if(n.kind==='area'||n.kind==='frame')bg='none';
 if(n.shape===10){path=bracePath(o);bg='none';ink=light?'#192739':'#edf2fa';stroke=color}
 let line='<path d="'+path+'" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-width="'+(mode==='dotted'?1.3:1.8)+'" fill="'+bg+'" stroke="'+stroke+'" '+(mode==='dotted'?'stroke-dasharray="4 4"':'')+'/>';
 if(n.kind==='frame')line=frameLine(n);
 return restyle(o,light,{line,ink,alpha,align:n.align||(n.text.includes('•')?'left':'center'),deco:([n.underline&&!n.formats?.length?'underline':'',n.strike?'line-through':''].join(' ').trim()||'none')})
}
function objectBody(o){
 let {n,bw,bh,fx,fy,tw,angle}=o,{line,ink,alpha,align,deco}=skin(o,db.light);
 if(n.shape===10)line+='<path d="'+bracePath(o)+'" fill="none" stroke="transparent" stroke-width="12" vector-effect="non-scaling-stroke"/>';
 let special=boardSpecial(o);
 if(special)return '<div class="objFace" style="width:'+bw+'px;height:'+bh+'px;opacity:'+alpha+';transform:rotate('+angle+'deg)">'+special+'</div>'+(n.comments?.length?'<button class="bubble" data-do="comments:'+n.id+'">'+n.comments.length+'</button>':'');
 return '<div class="objFace" style="width:'+bw+'px;height:'+bh+'px;transform:rotate('+angle+'deg);opacity:'+alpha+';color:'+ink+'"><svg viewBox="0 0 100 100" preserveAspectRatio="none">'+line+'</svg><div class="label" style="width:'+(tw-18)+'px;transform:translate('+fx+'px,'+fy+'px);text-align:'+align+';text-decoration:'+deco+'">'+(n.figure?'<img class="fig" draggable="false" src="'+n.figure+'">':'')+phraseLabel(n,o.lines.join('\n'))+'</div>'+braceControls(o)+'</div>'+
 (n.locked?'<span class="padlock">🔒</span>':grips())+
 (n.comments?.length?'<button class="bubble" data-do="comments:'+n.id+'" aria-label="Bình luận">'+n.comments.length+'</button>':'')
}
function svgObject(o,light){
 let {n,x,y,bw,bh,fx,fy,angle,size,lines,weight,tw}=o,{line,ink,alpha,align,deco}=skin(o,light);
 let special=boardSpecial(o);
 if(special)return '<g opacity="'+alpha+'" transform="translate('+x+' '+y+') rotate('+angle+') translate('+(-bw/2)+' '+(-bh/2)+')">'+special+'</g>';
 let s='<g transform="translate('+x+' '+y+') rotate('+angle+')" opacity="'+alpha+'"><g transform="translate('+(-bw/2)+' '+(-bh/2)+') scale('+(bw/100)+' '+(bh/100)+')">'+line+'</g><g transform="translate('+fx+' '+fy+')">';
 if(n.figure)s+='<image href="'+n.figure+'" x="-154" y="'+(-88-lines.length*size*.69)+'" width="308" height="168"/>';
 let xx=align==='center'?0:(tw/2-9)*(align==='left'?-1:1);
 const richLines=exportLines(n,lines);
 lines.forEach((l,i)=>s+='<text x="'+xx+'" y="'+((n.kind==='frame'||n.kind==='area'?-bh/2+10+lines.length*size*.69:n.figure?88:0)+size*.34+(i-(lines.length-1)/2)*size*1.38)+'" text-anchor="'+({left:'start',center:'middle',right:'end'})[align]+'" font-family="Segoe UI,sans-serif" font-weight="'+weight+'" font-style="'+(n.italic?'italic':'normal')+'" text-decoration="'+deco+'" font-size="'+size+'" fill="'+ink+'">'+richLines[i]+'</text>');
 return s+'</g></g>'
}
function sectionSVG(dict){
 let out='';
 for(let a of dict.values())if(a.n.section){
 let group=all(a.n).map(n=>dict.get(n.id)).filter(Boolean);
 let x=Math.min(...group.map(o=>o.x-o.w/2))-12,y=Math.min(...group.map(o=>o.y-o.h/2))-29;
 let w=Math.max(...group.map(o=>o.x+o.w/2))+12-x,h=Math.max(...group.map(o=>o.y+o.h/2))+12-y;
 out+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="10" stroke="#8591bc" fill="#8899dd" fill-opacity=".06"/><text x="'+(x+9)+'" y="'+(y+19)+'" fill="#899bce" font-size="13" font-family="Segoe UI">'+esc(a.n.section)+'</text>'
 }return out
}
function ordered(dict){return [...dict.values()].sort((a,b)=>(a.n.layer||0)-(b.n.layer||0))}
function selectedNodes(){return [...new Set([sel,...extras])].filter(k=>pos.has(k)).map(k=>pos.get(k).n)}
function applyMany(callback){
 let list=selectedNodes().filter(n=>!n.locked);
 if(!list.length)return toast('Mở khóa ô trước khi chỉnh sửa');
 before();list.forEach(callback);changed()
}
function setStyle(n,source){for(let k of styleKeys){if(source[k]===undefined)delete n[k];else n[k]=source[k]}}
function snapshotStyle(n){let out={};setStyle(out,n);out.color=pos.get(n.id)?.color||n.color;out.mode=modeOf(n,n===map.root);return out}
function toolbar(){if(regionToolbar())return;
 let n=current();bar.hidden=!n||!!edit||!pos.has(sel);if(bar.hidden)return;
 let a=(cmd,ic,t,on)=>btn(cmd,ic,t,'',on?'on':'');
 let sep='<span class="sep"></span>',mode=modeOf(n,n===map.root);
 bar.innerHTML=n.locked?a('lock','lock-open','Mở khóa (Shift + L)')+a('comments','message-square','Bình luận')+a('context','ellipsis','Thêm thao tác'):
 (n.shape===10?btn('braceSide','arrow-left-right','Chuyển chữ qua phía bên kia dấu ngoặc','Đổi phía chữ','braceSwap')+a('braceLinks','git-merge','Liên kết hai ô · Ý chung hoặc kết luận',n.braceRefs?.every(Boolean))+a('braceFlip','flip-horizontal','Đảo đầu nhọn')+a('braceAlign','align-vertical-justify-center','Căn chữ theo chiều dọc')+sep:'')+
 a('read','book-open','Đọc nhánh')+(pos.get(sel)?.p?a('styleBranch','palette','Kiểu riêng cho nhánh'):'')+sep+a('typography','type','Định dạng chữ')+sep+a('shapes','shapes','Đổi hình dạng')+btn('color','','Màu sắc','<i class="dot" style="--c:'+pos.get(sel).color+'"></i>','sq')+sep+
 btn('mode:solid','','Tô đặc','<i class="sample solid"></i>','sq '+(mode==='solid'?'on':''))+btn('mode:outline','','Viền liền','<i class="sample"></i>','sq '+(mode==='outline'?'on':''))+btn('mode:dotted','','Viền đứt','<i class="sample dotted"></i>','sq '+(mode==='dotted'?'on':''))+sep+
 btn('opacity','','Độ mờ','<i class="checker"></i>','sq')+sep+a('symbols','smile-plus','Biểu tượng')+a('rotate','rotate-cw','Xoay ô')+sep+a('dup','copy','Nhân đôi')+a('comments','message-square','Bình luận',n.comments?.length)+sep+a('context','ellipsis','Thêm thao tác');
 icons();placeBar()
}
function context(n,x,y){
 if(sel!==n.id&&!extras.has(n.id))choose(n);
 else if(sel!==n.id){extras.delete(n.id);extras.add(sel);sel=n.id;toolbar()}
 let sub=(cmd,i,t)=>item(cmd,i,t,'›');
 let s=(n.asset||n.url?item('launch:'+n.id,'external-link','Mở nội dung'):'')+(n.kind==='table'?item('edit','table','Sửa bảng'):'')+item('copy','copy','Sao chép','Ctrl C')+sub('copyas','files','Sao chép dưới dạng…');
 if(!n.locked)s+=(n===map.root?'':item('cut','scissors','Cắt','Ctrl X'))+(buffer?item('paste','clipboard','Dán nhánh','Ctrl V'):'')+(n===map.root?'':item('delete','trash-2','Xóa','Del')+item('keep','unlink','Xóa và giữ kết nối','Ctrl Del'));
 s+='<hr>'+item('comments','message-square','Thêm bình luận','Ctrl Alt M')+item('note','sticky-note','Ghi chú');
 if(n.figure)s+=item('enlarge:'+n.id,'maximize-2','Xem hình lớn');
 if(!n.locked&&n.shape===10)s+='<hr>'+item('braceSide','arrow-left-right','Đổi phía chữ')+sub('braceLinks','git-merge','Liên kết hai ô')+item('braceFlip','flip-horizontal','Đảo đầu nhọn')+sub('braceAlign','align-vertical-justify-center','Căn chữ theo chiều dọc');
 if(!n.locked&&pos.get(n.id)?.p)s+=sub('styleBranch','palette','Kiểu riêng cho nhánh');
 if(!n.locked)s+='<hr>'+item('shapes','shapes','Đổi hình dạng','›')+item('copyStyle','paintbrush','Sao chép kiểu','Ctrl Alt C')+(styleBuffer?item('pasteStyle','paint-roller','Dán kiểu','Ctrl Alt V'):'')+item('defaultStyle','bookmark','Lưu làm kiểu mặc định','Ctrl Shift D')+(db.defaultStyle?item('clearDefault','undo-2','Xóa kiểu mặc định'):'')+'<hr>'+sub('layers','layers','Sắp xếp lớp')+sub('alignment','align-start-vertical','Căn chỉnh')+item('component','component','Tạo thành phần','Ctrl Alt K');
 if(n.hideWire&&!n.locked)s+=item('restoreWire','git-fork','Hiện lại đường nối');
 s+=item('lock',n.locked?'lock-open':'lock',n.locked?'Mở khóa':'Khóa','Shift L');
 if(!n.locked)s+=item('section','panels-top-left',n.section?'Đổi tên / bỏ khung':'Đóng khung nhánh')+item('snap','grid-3x3','Căn vào lưới')+item('resetPos','move','Về bố cục tự động');
 s+=item('thumb','image',n.preview?'Dùng ảnh toàn sơ đồ':'Đặt làm ảnh thu nhỏ')+'<hr>'+sub('branchMenu','git-fork','Thao tác nhánh');
 popup(s,x,y)
}
function shapeMenu(n,x,y){
 let body=shapes.slice(0,13).map(([title,path],i)=>btn('shape:'+i,'',title,'<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="'+path+'" stroke="currentColor" stroke-width="7" stroke-linejoin="round" fill="none"/></svg>',(n.shape||0)===i?'on':'')).join('');
 popup('<div class="shapeGrid">'+body+'</div>',x,y)
}
function copyTree(n){let rows=['flowchart LR'],index=0;
 function visit(a,p){let i='N'+index++;rows.push('  '+i+'["'+a.text.replace(/["<>\\]/g,' ').replace(/\n/g,'<br/>')+'"]');if(p)rows.push('  '+p+' --> '+i);a.kids.forEach(k=>visit(k,i))}
 visit(n);return rows.join('\n')
}
function copySVG(n,mode){
 let o=pos.get(n.id),w=o.w+30,h=o.h+30,light=mode==='light'||(mode!=='dark'&&db.light);
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'">'+(['dark','light','bg'].includes(mode)?'<rect width="100%" height="100%" fill="'+(light?'#fff':'#0e1720')+'"/>':'')+svgObject({...o,x:w/2,y:h/2},light)+'</svg>'
}
async function pngBlob(svg){
 let img=new Image(),url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
 try{img.src=url;await img.decode();let c=document.createElement('canvas'),z=Math.min(3,7000/Math.max(img.width,img.height));c.width=img.width*z;c.height=img.height*z;c.getContext('2d').drawImage(img,0,0,c.width,c.height);return await new Promise(resolve=>c.toBlob(resolve,'image/png'))}finally{URL.revokeObjectURL(url)}
}
async function copyAs(n,k){
 let svg=copySVG(n,k),text=k==='svg'?svg:k==='mermaid'?copyTree(n):k==='text'?n.text:k==='link'?'xb://'+map.id+'/'+n.id:k==='position'?'xb://'+map.id+'/view/'+[cam.x,cam.y,cam.z].join('/'):'';
 try{
 if(k==='svg')text=await portableSVG(text);
 if(text)writeXBText(text);
 else await navigator.clipboard.write([new ClipboardItem({'image/png':portableSVG(svg).then(pngBlob)})]);
 toast(k==='link'||k==='position'?'Đã sao chép · Dùng ⚡ → Mở liên kết XB':'Đã sao chép vào bộ nhớ tạm')
 }catch(e){toast('Không thể sao chép. Hãy thử khi cửa sổ đang hoạt động.')}
}
function followXB(raw){
 if(!raw?.startsWith('xb://'))return toast('Cần liên kết xb://');
 let [m,k,...vals]=raw.slice(5).split('/'),a=db.maps.find(a=>!a.trash&&a.id===m);if(!a)return toast('Không tìm thấy sơ đồ');
 if(!a.root)return whenLoaded(a,()=>followXB(raw));
 if(k==='view'&&vals.length===3&&vals.every(v=>Number.isFinite(+v))){if(map!==a)openMap(a);cam={x:+vals[0],y:+vals[1],z:clamp(+vals[2],.04,4)};transform();remember();save();return}
 let n=all(a.root).find(t=>t.id===k);if(!n)return toast('Không tìm thấy ô');
 if(map!==a)openMap(a);for(let p=parent(n);p;p=parent(p))p.fold=false;render();choose(n,true);save()
}
function objectAction(op,k,n,x,y){
 const pop=s=>popup(s,x,y),sub=(cmd,icon,label)=>item(cmd,icon,label,'›');
 let list=selectedNodes(),o=pos.get(n.id);
 switch(op){
 case 'braceLinks':pop(braceOptions(n));break;
 case 'meaning':applyMany(t=>{if(t.shape===10)t.conclusion=k==='result'});break;
 case 'undock':detachBrace(n,o);break;
 case 'braceSide':swapBraceLabel(n,o);break;
 case 'braceFlip':applyMany(t=>{if(t.shape===10)t.tipRight=!t.tipRight});break;
 case 'braceAlign':pop(['top','middle','bottom'].map((v,i)=>item('braceY:'+v,(n.textY||'middle')===v?'check':'align-vertical-justify-'+['start','center','end'][i],['Căn trên','Căn giữa','Căn dưới'][i])).join(''));break;
 case 'braceY':applyMany(t=>{if(t.shape===10)t.textY=k});break;
 case 'shapes':shapeMenu(n,x,y);break;
 case 'shape':applyMany(t=>{t.shape=+k;if(t.shape!==10){delete t.braceRefs;delete t.braceBase}if(modeOf(t,t===map.root)==='plain')t.mode='outline'});break;
 case 'mode':applyMany(t=>{t.mode=k;t.fill=k==='solid'||k==='dotted'&&t.study});break;
 case 'opacity':pop([1,.85,.7,.5,.3,.15].map(v=>item('alpha:'+v,n.opacity===v?'check':'circle',Math.round(v*100)+'%')).join(''));break;
 case 'alpha':applyMany(t=>t.opacity=+k);break;
 case 'rotate':pop([0,45,90,135,180,225,270,315].map(v=>item('angle:'+v,'rotate-cw',v+'°')).join(''));break;
 case 'angle':applyMany(t=>t.angle=+k);break;
 case 'symbols':pop('<div class="emojiGrid">'+['⭐','💡','🎯','✔️','❌','⚠️','📌','🔍','❤️','🔥','📚','🧠','📈','💬','🏷️','🕒','☀️','🔑','📝','🚀'].map(s=>btn('symbol:'+s,'',s,s)).join('')+'</div>'+item('symbol:','x','Bỏ biểu tượng'));break;
 case 'symbol':applyMany(t=>t.symbol=k);break;
 case 'typography':pop(item('bold','bold','In đậm','Ctrl B')+item('italic','italic','In nghiêng','Ctrl I')+item('underline','underline','Gạch chân','Ctrl U')+item('strike','strikethrough','Gạch ngang')+sub('size','type','Cỡ chữ')+'<hr>'+['Trái','Giữa','Phải'].map((l,i)=>item('alignText:'+['left','center','right'][i],['align-left','align-center','align-right'][i],'Căn '+l.toLowerCase())).join('')+item('bullet','list','Danh sách gạch đầu dòng')+item('numberList','list-ordered','Danh sách đánh số')+item('edit','pencil','Sửa chữ','F2'));break;
 case 'alignText':applyMany(t=>t.align=k);break;
 case 'bullet':case 'numberList':applyMany(t=>{let lines=t.text.split('\n'),re=op==='bullet'?/^• /:/^\d+\. /,clear=lines.every(l=>re.test(l));const updated=lines.map((l,i)=>(clear?'':op==='bullet'?'• ':(i+1)+'. ')+l.replace(/^(• |\d+\. )/,'')).join('\n');relistText(t,lines,updated)});break;
 case 'underline':case 'strike':applyMany(t=>{t[op]=!t[op];clearRangeStyle(t,op)});break;
 case 'commentClear':before();delete n.comments;changed();break;
 case 'comments':openThread(k?get(k):n);break;
 case 'copyStyle':styleBuffer=snapshotStyle(n);toast('Đã sao chép kiểu ô');break;
 case 'pasteStyle':if(styleBuffer)applyMany(t=>setStyle(t,styleBuffer));else toast('Hãy sao chép kiểu trước');break;
 case 'defaultStyle':db.defaultStyle=snapshotStyle(n);save();toast('Đã lưu kiểu cho các nhánh mới');break;
 case 'clearDefault':delete db.defaultStyle;save();toast('Đã bỏ kiểu mặc định');break;
 case 'component':ask('Lưu nhánh thành mẫu dùng lại',n.text.slice(0,60),v=>{(db.components??=[]).push({title:v,root:clone(n)});save();toast('Đã lưu · Chèn từ biểu tượng khối ở thanh trái')});break;
 case 'components':pop((db.components||[]).map((c,i)=>item('insertComponent:'+i,'component',c.title)).join('')+'<hr>'+item('component','plus','Lưu nhánh đang chọn'));break;
 case 'insertComponent':if(!n.locked)pasteNode(n,db.components[+k].root);else toast('Ô đang khóa');break;
 case 'lock':{let state=!n.locked;before();list.forEach(t=>t.locked=state);changed();break}
 case 'section':modal('Khung bao quanh nhánh','<input id="value" maxlength="70" value="'+esc(n.section||n.text.slice(0,45))+'"><p>Để trống tên nếu muốn bỏ khung.</p>',v=>{before();n.section=v;changed()});break;
 case 'thumb':{let state=!n.preview;before();walk(map.root,t=>delete t.preview);if(state)n.preview=true;changed();toast(state?'Ảnh thu nhỏ đã dùng nhánh này':'Đã dùng ảnh toàn sơ đồ');break}
 case 'snap':applyMany(t=>{let a=pos.get(t.id);t.dx=(t.dx||0)+Math.round(a.x/16)*16-a.x;t.dy=(t.dy||0)+Math.round(a.y/16)*16-a.y});break;
 case 'resetPos':applyMany(t=>{for(let k of ['dx','dy','shiftX','shiftY','minW','minH','wrapW','layer'])delete t[k]});break;
 case 'layers':pop([['forward','Đưa lên một lớp','Ctrl ]'],['front','Đưa lên trên cùng',']'],['backward','Lùi một lớp','Ctrl ['],['back','Đưa xuống dưới cùng','[']].map(([v,l,h])=>item('layer:'+v,'layers',l,h)).join(''));break;
 case 'layer':{
 let a=ordered(pos).map(t=>t.n),move=a.filter(t=>list.includes(t)&&!t.locked),others=a.filter(t=>!move.includes(t));
 if(!move.length)break;
 before();
 if(k==='front')a=others.concat(move);else if(k==='back')a=move.concat(others);
 else {let d=k==='forward'?1:-1;
 for(let t of (d===1?move.reverse():move)){let i=a.indexOf(t);if(a[i+d]&&!move.includes(a[i+d]))[a[i],a[i+d]]=[a[i+d],t]}}
 a.forEach((t,i)=>t.layer=i);changed();break}
 case 'alignment':pop('<p class="menuHint">Shift + nhấp để chọn nhiều ô</p>'+['Căn trái','Giữa theo chiều ngang','Căn phải','Căn trên','Giữa theo chiều dọc','Căn dưới'].map((l,i)=>item('alignBoxes:'+i,'scan',l,'Alt '+'AHDWVS'[i])).join(''));break;
 case 'alignBoxes':{
 if(list.length<2){toast('Giữ Shift và nhấp thêm ô để căn chỉnh');break}
 let axis=+k<3?'x':'y',off=axis==='x'?'dx':'dy',len=axis==='x'?'w':'h',sign=(+k%3)-1;
 let centers=list.map(t=>pos.get(t.id)),lo=Math.min(...centers.map(a=>a[axis]-a[len]/2)),hi=Math.max(...centers.map(a=>a[axis]+a[len]/2));
 let aim=sign===-1?lo:sign===1?hi:(lo+hi)/2;
 applyMany(t=>{let a=pos.get(t.id);t[off]=(t[off]||0)+aim-a[axis]-sign*a[len]/2});break}
 case 'copyas':pop([['png','PNG trong suốt'],['bg','PNG có nền'],['dark','PNG nền tối'],['light','PNG nền sáng'],['svg','Mã SVG'],['mermaid','Mermaid của nhánh'],['text','Nội dung ô'],['link','Liên kết đến ô'],['position','Liên kết vị trí bảng']].map(([v,l])=>item('sendCopy:'+v,'copy',l,v==='png'?'Ctrl Shift C':'')).join(''));break;
 case 'sendCopy':copyAs(n,k);break;
 case 'openLink':ask('Dán liên kết nội bộ XB','',followXB);break;
 case 'branchMenu':pop(item('edit','pencil','Sửa nội dung','F2')+item('add','git-fork','Thêm con','Tab')+(n===map.root?item('left:'+n.id,'arrow-left','Thêm nhánh trái'):item('sibling','list-plus','Thêm cùng cấp','Enter'))+(n.kids.length?item('collapse:'+n.id,'fold-horizontal',n.fold?'Mở rộng':'Thu gọn','Alt .'):'')+item('dup','copy-plus','Nhân đôi','Ctrl D')+item('connect','corner-up-right','Nối hai chủ đề','C')+item('dash','minus','Đổi nét đường nối')+(n.links?.length?item('unlink','unlink','Xóa liên kết đi'):'')+item('mode:plain','x','Bỏ nền và viền'));break;
 default:return false
 }return true
}
function extraKey(e,k,ctrl){
 if(!map||!sel||edit)return false;
 let cmd=ctrl&&e.altKey?({c:'copyStyle',v:'pasteStyle',m:'comments',k:'component'})[k]:
 ctrl&&e.shiftKey?({c:'sendCopy:png',d:'defaultStyle'})[k]:
 e.altKey&&'ahdwvs'.includes(k)?'alignBoxes:'+'ahdwvs'.indexOf(k):
 k===']'?(ctrl?'layer:forward':'layer:front'):k==='['?(ctrl?'layer:backward':'layer:back'):e.shiftKey&&k==='l'?'lock':null;
 if(!cmd)return false;e.preventDefault();act(cmd);return true
}

// Dimensions are local to the shape, selection handles are in board coordinates.
const braceBand=36;
function bracePath(o){
 const edge=o.n.braceLeft?o.bw-braceBand:0;
 const x=p=>100*(edge+3+(o.n.tipRight?1-p:p)*(braceBand-6))/o.bw;
 const a=x(1),b=x(.53),c=x(0),r=Math.min(23,1500/o.bh);
 const point=([x,y])=>100*x/o.bw+' '+100*y/o.bh;
 const start=o.dockPoints?'M'+point(o.dockPoints[0])+' L':'M';
 const end=o.dockPoints?' L'+point(o.dockPoints[1]):'';
 return start+a+' 1 Q'+b+' 1 '+b+' '+(1+r)+' V'+(50-r)+' Q'+b+' 50 '+c+' 50 Q'+b+' 50 '+b+' '+(50+r)+' V'+(99-r)+' Q'+b+' 99 '+a+' 99'+end
}
function braceOffset(o){
 let d=(o.bw-braceBand)/2*(o.n.braceLeft?1:-1),rad=o.angle*Math.PI/180;
 return {x:d*Math.cos(rad),y:d*Math.sin(rad)}
}
function pinBrace(n,old){
 if(n.braceRefs)return;
 const a=braceOffset(old),b=braceOffset({n,...measure(n,!old.p)});
 keepPositions(new Map([[n.id,{x:old.x+a.x-b.x,y:old.y+a.y-b.y}]]))
}
function swapBraceLabel(n,o){
 if(n.locked||n.shape!==10)return;
 before();const old={...o,n:{...n}};n.braceLeft=!n.braceLeft;pinBrace(n,old);changed()
}
function grips(){
 return ['n','s','e','w','nw','ne','sw','se'].map(dir=>'<span class="grip" data-edge="'+dir+'" style="cursor:'+dir+'-resize" title="Kéo để đổi kích thước"></span>').join('')
}
function resizeBox(d,dx,dy){
 const o=pos.get(d.n.id),n={...d.n},edge=d.resize;
 const sx=edge.includes('e')?1:edge.includes('w')?-1:0,sy=edge.includes('s')?1:edge.includes('n')?-1:0;
 const rad=o.angle*Math.PI/180,c=Math.abs(Math.cos(rad)),s=Math.abs(Math.sin(rad));
 // For diagonal rotations, the board-aligned bounds are square.
 if(c>.001&&s>.001){
  let k=(sx*dx+sy*dy)/(Math.abs(sx)+Math.abs(sy));
  n.minW=clamp(o.bw*(1+k/o.w),40,1600);n.minH=clamp(o.bh*(1+k/o.h),26,1200)
 }else{
  if(sx)n[s>.5?'minH':'minW']=clamp(o.w+sx*dx,40,s>.5?1200:1600);
  if(sy)n[s>.5?'minW':'minH']=clamp(o.h+sy*dy,26,s>.5?1600:1200)
 }
 const widthChanged=(sx&&c>.001)||(sy&&s>.001);
 const heightChanged=(sy&&c>.001)||(sx&&s>.001);
 if(widthChanged)n.wrapW=true;
 if(n.shape===10){
  if(!widthChanged)n.minW=o.bw;
  if(!heightChanged)n.minH=o.bh;
  rememberBraceSize(n,o)
 }
 let m={...o,n,...measure(n,!o.p)};
 m.x=o.x+sx*(m.w-o.w)/2;m.y=o.y+sy*(m.h-o.h)/2;
 return m
}
function previewBox(d,dx,dy){
 let m=resizeBox(d,dx,dy),el=$('n'+d.n.id);
 Object.assign(el.style,{width:m.w+'px',height:m.h+'px',left:(m.x-m.w/2)+'px',top:(m.y-m.h/2)+'px'});
 const face=el.querySelector('.objFace'),next=document.createElement('template');
 next.innerHTML=objectBody(m);face.replaceWith(next.content.firstElementChild);
 let original=pos.get(d.n.id);pos.set(d.n.id,m);
 try{redrawIncident(d.n);followSources(new Set([d.n.id]))}finally{pos.set(d.n.id,original)}
}
function commitBox(d,dx,dy){
 const m=resizeBox(d,dx,dy);
 for(const k of ['minW','minH','wrapW'])if(m.n[k]!=null)d.n[k]=m.n[k];
 keepPositions(new Map([[d.n.id,m]]))
}
function positionEditor(input,n,o){
 const draft={...n,text:input.value},m={...o,n:draft,...measure(draft,!o.p)};
 if(n.braceRefs)dockShape(m,pos);
 const face=input.parentElement,style=skin(m,db.light);
 const brace=n.shape===10,frame=['area','frame'].includes(n.kind);
 const shift=brace?(m.bw-o.bw)/2*(n.braceLeft?-1:1):0;
 face.style.width=m.bw+'px';face.style.height=m.bh+'px';
 face.style.transform='rotate('+m.angle+'deg) translateX('+shift+'px)';
 face.querySelector('svg').innerHTML=style.line;
 const y=frame?9+m.lines.length*m.size*.69:m.bh/2+m.fy+(n.figure?88:0);
 if(brace)input.style.fontSize=m.size+'px';
 Object.assign(input.style,{width:Math.max(22,m.tw-18)+'px',height:'auto',left:(m.bw/2+m.fx)+'px',top:y+'px',textAlign:style.align,color:style.ink,textDecoration:style.deco});
 input.style.height=Math.ceil(input.scrollHeight+1)+'px';
}



async function testShapeEditing(ok,shot){
 const old=map,light=db.light;
 const m=make('Giá trị trong doanh nghiệp',node('Giá trị tạo ra'));
 db.light=true;
 const a=loose({shape:10,text:'Dấu ngoặc',minW:198,minH:208,color:'#597ec4',bold:true},-242,0);
 const b=loose({text:'Giá trị cho khách hàng\nLợi ích khi sử dụng sản phẩm',size:18,minW:324,minH:88,align:'left',color:'#547ce3'},-110,-60);
 const c=loose({text:'Giá trị cho cổ đông\nLợi ích từ khoản đầu tư',size:18,minW:324,minH:88,align:'left',color:'#547ce3'},-110,60);
 m.root.kids.push(b,c,a);m.root.dx=235;
 db.maps.push(m);openMap(m);choose(a);
 const id=a.id,el=()=>$('n'+id),o=()=>pos.get(id);
 const key=(k,extra={})=>$('editor').dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true,...extra}));
 const near=(a,b)=>Math.abs(a-b)<1.1;
 const input=v=>{$('editor').value=v;$('editor').dispatchEvent(new Event('input'))};
 const spine=()=>o().x+braceOffset(o()).x;
 const beforeX=spine();
 begin(a);input('“Giá trị”');
 ok(getComputedStyle($('editor')).backgroundColor==='rgba(0, 0, 0, 0)'&&getComputedStyle(el().querySelector('.objFace')).visibility==='visible','transparent edit');
 ok(!el().querySelector('.objFace svg path').getAttribute('fill').includes('#'),'open brace');
 ok(key('Enter',{shiftKey:true})&&edit===a,'Shift Enter newline');
 ok(key('Enter',{isComposing:true})&&edit===a,'IME Enter');
 key('Enter');ok(!edit&&pos.size===4&&a.text==='“Giá trị”','Enter commits brace');
 act('braceSide');ok(o().fx<0&&near(beforeX,spine()),'label left with fixed brace');
 act('braceFlip');ok(a.tipRight&&near(beforeX,spine()),'flip tip');
 act('braceY:top');ok(o().fy<0,'top');act('braceY:bottom');ok(o().fy>0,'bottom');act('braceY:middle');
 act('braceFlip');ok(picture(map.root).includes('“Giá trị”'),'SVG brace label');
 fit();begin(a);input('“Giá trị”');$('editor').setSelectionRange(1,8);
 if(location.search==='?test'&&window.captureBraces)await shot('map');
 key('Enter');
 if(window.captureBraces){act('theme');await shot('home');act('theme')}
 const nget=()=>get(id);
 function resize(dir,dx,dy,who=id){
  let g=$('n'+who).querySelector('[data-edge="'+dir+'"]'),r=g.getBoundingClientRect();
  let x=r.left+r.width/2,y=r.top+r.height/2;
  ok(document.elementFromPoint(x,y)?.closest('.grip')===g,'hit '+dir);
  const event=(type,x,y)=>new PointerEvent('pointer'+type,{button:0,pointerId:3,clientX:x,clientY:y,bubbles:true,cancelable:true});
  g.dispatchEvent(event('down',x,y));board.dispatchEvent(event('move',x+dx,y+dy));board.dispatchEvent(event('up',x+dx,y+dy))
 }
 for(let dir of ['w','e','n','s','nw','ne','se','sw']){
  let p=o(),x=dir.includes('e')?1:dir.includes('w')?-1:0,y=dir.includes('n')?-1:dir.includes('s')?1:0;
  resize(dir,32*x,24*y);
  let q=o();ok(near(q.x-x*q.w/2,p.x-x*p.w/2)&&near(q.y-y*q.h/2,p.y-y*p.h/2)&&near(q.w,p.w+Math.abs(x)*32/cam.z)&&near(q.h,p.h+Math.abs(y)*24/cam.z),'anchored '+dir);
  undo();ok(near(o().w,p.w)&&near(o().h,p.h),'undo '+dir)
 }
 begin(nget());input('');key('Enter');ok(!edit&&!nget().text&&near(spine(),beforeX),'empty brace');undo();
 let target=get(b.id);choose(target);let width=pos.get(b.id).w;resize('e',-152,0,b.id);
 ok(pos.get(b.id).w<width&&pos.get(b.id).lines.length>=3,'narrow and wrap');undo();
 let copy={};readProps({...nget(),tipRight:true,textY:'bottom'},copy);
 ok(copy.braceLeft&&copy.tipRight&&copy.textY==='bottom','read brace options');
 db.light=light;db.maps=db.maps.filter(v=>v!==m);openMap(old)
}
