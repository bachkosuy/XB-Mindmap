'use strict';
let page='canvas',topic=0;
function chapters(){return map.root.kids.filter(n=>!n.free)}
function viewButtons(){
 return '<div class="modes">'+btn('atlas','waypoints','Tổng quan các nhánh','Tổng quan',page==='overview'?'picked':'')+btn('read','book-open','Đọc nhánh','Đọc nhánh',page==='read'?'picked':'')+btn('canvas','pencil-line','Chỉnh sửa sơ đồ','Sơ đồ',page==='canvas'?'picked':'')+'</div>'+btn('arrange','sliders-horizontal','Bố cục và kiểu ô','Bố cục','arrange')
}
function showPage(mode,index=topic){
 hidePhrases();stopPeek();hide();finish();if(framed())choose(null);page=mode;topic=index;pending=connecting=null;hand=spaced=false;drag=null;
 $('find').hidden=true;
 let panel=$('atlas');panel.hidden=mode==='canvas';board.classList.toggle('reading',!panel.hidden);
 panel.replaceChildren();shell();tools();
 if(panel.hidden){transform();return}
 let list=chapters();if(!list.length)list=[map.root];
 topic=clamp(index,0,list.length-1);
 if(mode==='overview')overview(list);
 else reader(list);
 panel.scrollTop=0;icons()
}
function hue(i){return tones[i%tones.length]}
function heading(n,i){
 let m=labelText(n).match(/^(\d+(?:\.\d+)*)[.)]?\s+([\s\S]+)/);
 return [m?m[1]:String(i+1).padStart(2,'0'),m?m[2]:labelText(n)||'Chưa đặt tên']
}
const viewNames={steps:'Trình tự',compare:'So sánh',tree:'Phân loại',check:'Kiểm tra',example:'Ví dụ',concept:'Khái niệm',formula:'Công thức'};
function overview(list){
 let r=map.root,parts=labelText(r).split(/\s+·\s+/),pre=parts.length>1?parts.shift():'Chủ đề chính';
 let card=(n,i)=>{
  let [num,title]=heading(n,i),total=all(n).length-1,pics=all(n).filter(k=>k.figure).length;
  return '<button class="topic" data-do="read:'+i+'" style="--tone:'+hue(i)+'"><span class="num">'+esc(num)+'</span><span class="grow"><strong>'+esc(title)+'</strong><small>'+(viewNames[n.studyRole]?viewNames[n.studyRole]+' · ':'')+(total?total+' ý':'Đọc nội dung')+(pics?' <span>·</span> '+ico('image')+pics+' hình':'')+'</small></span>'+ico('chevron-right')+'</button>'
 };
 let half=Math.ceil(list.length/2);
 $('atlas').innerHTML='<div class="spread"><svg id="ribbons"></svg><div class="branchList">'+list.slice(0,half).map(card).join('')+'</div><button class="hub" data-do="locate:'+r.id+'" title="Đến chủ đề chính trên sơ đồ"><span>'+ico('waypoints')+esc(pre)+'</span><strong>'+esc(parts.join(' · ')||map.title)+'</strong><small>'+list.length+' nhánh &nbsp; · &nbsp; '+(all(r).length)+' ô</small></button><div class="branchList">'+list.slice(half).map((n,j)=>card(n,j+half)).join('')+'</div></div><div class="tip">'+ico('mouse-pointer-click')+'Chọn một nhánh để đọc chi tiết</div>';
 drawRibbons()
}
function drawRibbons(){
 if(!$('ribbons'))return;
 let svg=$('ribbons'),a=svg.getBoundingClientRect(),b=$('atlas').querySelector('.hub').getBoundingClientRect();
 if(!a.width)return;
 let paths='';
 document.querySelectorAll('.topic').forEach((el,i)=>{
  let c=el.getBoundingClientRect(),left=c.x<b.x;
  let x=(left?b.left:b.right)-a.x,y=b.top+b.height/2-a.top,u=(left?c.right:c.left)-a.x,v=c.top+c.height/2-a.top,m=(x+u)/2;
  paths+='<path d="M'+x+' '+y+'C'+m+' '+y+' '+m+' '+v+' '+u+' '+v+'" fill="none" stroke="'+hue(i)+'" stroke-width="3"/><circle cx="'+u+'" cy="'+v+'" r="5" fill="'+hue(i)+'"/>'
 });
 svg.innerHTML=paths
}
function topicExtras(n){
 return (n.figure?'<button class="largeFig" data-do="enlarge:'+n.id+'" title="Xem hình lớn"><img src="'+n.figure+'" alt="'+esc(n.text)+'">'+ico('maximize-2')+'</button>':'')+
 
 readComments(n)
}
function reader(list){
 let n=list[topic],[num,title]=heading(n,topic);
 function jump(k){return btn('locate:'+k.id,'locate-fixed','Đến ô này trên sơ đồ','','toNode')}
 function text(k){
  return '<div class="lineText role-'+esc(k.studyRole||'')+'"><span class="grow">'+phraseReader(k,labelText(k)||'Chưa đặt tên')+'</span>'+jump(k)+'</div>'
 }
 function row(k){
  return '<li class="'+(k.kids.length?'subHead':'')+'">'+text(k)+topicExtras(k)+(k.kids.length?'<ul>'+k.kids.map(row).join('')+'</ul>':'')+'</li>'
 }
 let children=n.kids.filter(t=>!t.free);
 let cards=children.map((k,i)=>{
  let step=n.studyRole==='steps'?'<span class="stepNo">'+(i+1)+'</span>':'';
  return '<section class="block"><div class="blockTitle">'+step+text(k)+'</div>'+(k.kids.length?'<ul>'+k.kids.map(row).join('')+'</ul>':'')+topicExtras(k)+'</section>'
 }).join('');
 let layout=n.studyRole==='compare'&&children.length>=2?'compare':n.studyRole==='steps'?'steps':n.studyRole==='check'?'check':'';
 let nav=list.map((k,i)=>{let [no,t]=heading(k,i);return '<button data-do="read:'+i+'" style="--tone:'+hue(i)+'" class="'+(topic===i?'here':'')+'"><b>'+esc(no)+'</b><span>'+esc(t)+'</span></button>'}).join('');
 $('atlas').innerHTML='<div class="reader" style="--tone:'+hue(topic)+'"><nav>'+btn('atlas','arrow-left','Quay lại tổng quan','Tổng quan')+nav+'</nav><article><div class="readHead"><span class="num">'+esc(num)+'</span><h1>'+phraseReader(n,title)+'</h1>'+jump(n)+'</div>'+topicExtras(n) +'<div class="readingBlocks '+layout+'">'+cards+'</div>'+'<footer>'+(topic?btn('read:'+(topic-1),'arrow-left','Nhánh trước','Nhánh trước'):'')+'<span class="grow"></span>'+(topic+1<list.length?btn('read:'+(topic+1),'arrow-right','Nhánh tiếp','Nhánh tiếp','primary'):btn('atlas','waypoints','Tổng quan','Tổng quan','primary'))+'</footer></article></div>';
 let active=$('atlas').querySelector('nav .here');if(active)active.parentElement.scrollTop=active.offsetTop-active.parentElement.clientHeight/2
}
function centerOn(n){
 let o=pos.get(n.id);if(!o)return;
 let z=clamp((board.clientWidth-130)/o.w,.4,1.06);
 cam={x:board.clientWidth/2-o.x*z,y:board.clientHeight/2-o.y*z,z};choose(n);transform();remember();save()
}
function pageAction(op,k,g,x,y){
 switch(op){
 case 'styleBranch':styleBranch(x,y);break;
 case 'branchStyle':{
  let n=current();if(!n||n.locked||!pos.get(sel)?.p)break;
  if(k!=='reset'&&(!['wire','paint'].includes(k)||!presets[k].some(a=>a[0]===g)))break;
  before();
  if(k==='reset')delete n.branchViz;
  else n.branchViz={...n.branchViz,[k]:g};
  changed();break
 }
 case 'atlas':map.startPage='overview';save();showPage('overview');break;
 case 'read':{
  let index=topic;
  if(k!=null)index=+k;
  else if(page==='canvas'&&sel){let i=chapters().findIndex(t=>all(t).includes(current()));if(i>=0)index=i}
  showPage('read',index);break
 }
 case 'canvas':map.startPage='canvas';showPage('canvas');save();break;
 case 'locate':{
  let n=get(k);if(!n)break;
  showPage('canvas');
  if(!pos.has(k)){before();for(let p=parent(n);p;p=parent(p))p.fold=false;changed()}
  centerOn(n);break
 }
 case 'enlarge':{
  let n=get(k);if(!n?.figure)break;
  modal(n.text,'<img class="imageZoom" src="'+n.figure+'">',null,'Đóng');break
 }
 case 'arrange':designMenu(x,y);break;
 case 'design':{
  let v=look(map.root);
  if(!presets[k]?.some(a=>a[0]===g))break;
  let readingTopic=page==='read'?chapters()[topic]:null,fromReader=page!=='canvas',selected=current(),prior=pos.get(sel);
  if(fromReader)showPage('canvas');
  before();v[k]=g;map.root.viz=v;
  if(fromReader)choose(null);
  changed();
  if(k==='flow'||fromReader){
   if(selected&&prior&&!fromReader&&pos.has(sel)){
    let now=pos.get(sel);cam.x+=(prior.x-now.x)*cam.z;cam.y+=(prior.y-now.y)*cam.z;transform()
   }else if(readingTopic&&pos.has(readingTopic.id))centerOn(readingTopic);
   else {fit();if(cam.z<.62)toast('Nhấp vào ô bất kỳ để phóng to · Ctrl + 0 để xem toàn bộ')}
  }
  remember();save();break
 }
 default:return false
 }
 return true
}
function atlasKey(e,k,ctrl){
 if(!map||page==='canvas')return false;
 if(k==='escape'){e.preventDefault();if(!menu.hidden)hide();else if(document.body.classList.contains('focus'))act('focus');else showPage(page==='read'?'overview':'canvas');return true}
 if(ctrl&&['f','0'].includes(k)){showPage('canvas');return false}
 if(ctrl&&['s','k','n','p'].includes(k)||k==='f8'||k==='?')return false;
 if(page==='read'&&['arrowleft','arrowright'].includes(k)&&!ctrl){e.preventDefault();showPage('read',topic+(k==='arrowright'?1:-1))}
 return true
}

