'use strict';
let page='canvas',topic=0;
function inlineBraces(pairs){
 return new Set(pairs.filter(({brace,a,b})=>!brace.kids.length&&(!a.free||!b.free)).map(p=>p.brace))
}
function chapters(pairs=readerPairs()){
 const inline=inlineBraces(pairs);
 return map.root.kids.filter(n=>!inline.has(n)&&(!n.free||n.kids.some(k=>all(k).some(t=>t.figure))))
}
function viewButtons(){
 return '<div class="modes">'+btn('atlas','waypoints','Tổng quan các nhánh','Tổng quan',page==='overview'?'picked':'')+btn('read','book-open','Đọc nhánh','Đọc nhánh',page==='read'?'picked':'')+btn('canvas','pencil-line','Chỉnh sửa sơ đồ','Sơ đồ',page==='canvas'?'picked':'')+'</div>'+btn('arrange','sliders-horizontal','Bố cục và kiểu ô','Bố cục','arrange')
}
function showPage(mode,index=topic){
 hidePhrases();stopPeek();hide();finish();if(framed())choose(null);page=mode;topic=index;pending=connecting=null;hand=spaced=false;drag=null;
 $('find').hidden=true;
 let panel=$('atlas');panel.hidden=mode==='canvas';board.classList.toggle('reading',!panel.hidden);
 clearReadingLinks();panel.replaceChildren();shell();tools();
 if(panel.hidden){transform();return}
 const pairs=readerPairs();let list=chapters(pairs);if(!list.length)list=[map.root];
 topic=clamp(index,0,list.length-1);
 if(mode==='overview')overview(list);
 else reader(list,pairs);
 panel.scrollTop=0;icons()
}
function hue(i){return tones[i%tones.length]}
function heading(n,i){
 let m=labelText(n).match(/^(\d+(?:\.\d+)*)[.)]?\s+([\s\S]+)/);
 return [m?m[1]:String(i+1).padStart(2,'0'),m?m[2]:labelText(n)||(n.figure?'Hình ảnh':'Chưa đặt tên')]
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
function topicExtras(n){return readComments(n)}
// Walk one chapter only. A loose canvas image is never part of another chapter.
function readerGallery(branch,hidden){
 const photos=[];
 function visit(n,p){
  if(n.figure)photos.push({n,p});
  for(const k of n.kids)if(!k.free)visit(k,n)
 }
 visit(branch,null);
 if(!photos.length)return '';
 const title=n=>(labelText(n)||'').split('\n')[0].trim();
 return '<section class="branchPhotos"><h2>'+ico('images')+'Hình ảnh <small>'+photos.length+'</small></h2>'+photos.map(({n,p},i)=>{
  const source=p&&title(p)||title(branch)||'Hình ảnh';
  const caption=hidden.has(n)&&n.text?'<div class="photoCaption">'+phraseReader(n,labelText(n))+'</div>':'';
  const name=esc(n.text||source);
  return '<figure><figcaption><span class="photoNum">'+(i+1)+'</span><span class="grow">'+esc(source)+'</span>'+
   btn('locate:'+n.id,'locate-fixed','Đến ảnh trên sơ đồ','','toNode')+'</figcaption>'+
   '<button class="largeFig" data-do="enlarge:'+n.id+'" title="Xem hình lớn"><img loading="lazy" src="'+n.figure+'" alt="'+name+'">'+ico('maximize-2')+'</button>'+
   caption+(hidden.has(n)?readComments(n):'')+'</figure>'
 }).join('')+'</section>'
}

function reader(list,pairs){
 const inline=inlineBraces(pairs);
 const sources=new Set(pairs.flatMap(p=>[p.a,p.b]));
 const hidden=new Set();
 const childrenOf=k=>k.kids.filter(child=>{
  if(child.figure&&!child.kids.length&&!sources.has(child)){hidden.add(child);return false}
  return !inline.has(child)
 });
 let n=list[topic],[num,title]=heading(n,topic);
 function jump(k){return btn('locate:'+k.id,'locate-fixed','Đến ô này trên sơ đồ','','toNode')}
 function text(k){
  return '<div class="lineText role-'+esc(k.studyRole||'')+'"><span class="grow">'+phraseReader(k,labelText(k)||(k.figure?'Hình ảnh':'Chưa đặt tên'))+'</span>'+jump(k)+'</div>'
 }
 function row(k){
  const kids=childrenOf(k);
  return '<li class="'+(kids.length?'subHead':'')+'">'+text(k)+topicExtras(k)+(kids.length?'<ul>'+kids.map(row).join('')+'</ul>':'')+'</li>'
 }
 let children=childrenOf(n).filter(t=>!t.free);
 let cards=children.map((k,i)=>{
  const kids=childrenOf(k);
  let step=n.studyRole==='steps'?'<span class="stepNo">'+(i+1)+'</span>':'';
  return '<section class="block"><div class="blockTitle">'+step+text(k)+'</div>'+(kids.length?'<ul>'+kids.map(row).join('')+'</ul>':'')+topicExtras(k)+'</section>'
 }).join('');
 let layout=n.studyRole==='compare'&&children.length>=2?'compare':n.studyRole==='steps'?'steps':n.studyRole==='check'?'check':'';
 let nav=list.map((k,i)=>{let [no,t]=heading(k,i);return '<button data-do="read:'+i+'" style="--tone:'+hue(i)+'" class="'+(topic===i?'here':'')+'"><b>'+esc(no)+'</b><span>'+esc(t)+'</span></button>'}).join('');
 $('atlas').innerHTML='<div class="reader" style="--tone:'+hue(topic)+'"><nav>'+btn('atlas','arrow-left','Quay lại tổng quan','Tổng quan')+nav+'</nav><article><div class="readHead"><span class="num">'+esc(num)+'</span><h1>'+phraseReader(n,title)+'</h1>'+jump(n)+'</div>'+topicExtras(n) +'<div class="readingBlocks '+layout+'">'+cards+'</div>'+readerGallery(n,hidden)+'<footer>'+(topic?btn('read:'+(topic-1),'arrow-left','Nhánh trước','Nhánh trước'):'')+'<span class="grow"></span>'+(topic+1<list.length?btn('read:'+(topic+1),'arrow-right','Nhánh tiếp','Nhánh tiếp','primary'):btn('atlas','waypoints','Tổng quan','Tổng quan','primary'))+'</footer></article></div>';
 linkReaderRows(n,pairs,text);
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
  else if(page==='canvas'&&sel){
   const pairs=readerPairs(),selected=current(),pair=pairs.find(p=>p.brace===selected);
   const i=chapters(pairs).findIndex(t=>all(t).some(n=>pair?n===pair.a||n===pair.b:n===selected));
   if(i>=0)index=i
  }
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
  modal(esc(n.text||'Hình ảnh'),'<img class="imageZoom" src="'+n.figure+'">',null,'Đóng');break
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


// A brace is a relationship between existing rows, not an extra chapter.
function readerPairs(){
 const nodes=all(map.root),index=new Map(nodes.map(n=>[n.id,n])),pairs=[];
 for(const brace of nodes){
  if(brace.shape!==10||!brace.braceRefs)continue;
  const [a,b]=brace.braceRefs.map(id=>index.get(id));
  if(a&&b&&a!==b&&a.shape!==10&&b.shape!==10)pairs.push({brace,a,b})
 }
 return pairs
}
let readingObserver=null;
function clearReadingLinks(){
 readingObserver?.disconnect();readingObserver=null
}
function linkReaderRows(branch,pairs,text){
 const article=$('atlas').querySelector('article'),blocks=article.querySelector('.readingBlocks');
 const rows=new Map();
 for(const tag of article.querySelectorAll('[data-phrase-text]')){
  const line=tag.closest('.lineText,.readHead');
  if(line)rows.set(tag.dataset.phraseText,line)
 }
 const links=[];
 for(const {brace,a,b} of pairs){
  let sources=[rows.get(a.id),rows.get(b.id)];
  const visible=sources.filter(Boolean);
  if(!visible.length&&branch!==map.root)continue;
  const last=visible.sort((a,b)=>a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1).at(-1);
  const card=last?.closest('.block');
  const sameCard=card&&visible.every(el=>el.closest('.block')===card);
  if(!sameCard&&visible.length>1)blocks.classList.add('acrossCards');
  let section=card;
  if(sameCard&&visible.length===2){
   // A nested heading may own the two rows inside a longer section.
   let common=last.closest('li');
   while(common&&!visible.every(el=>common.contains(el)))common=common.parentElement.closest('li');
   if(common)section=common
  }
  const foot=document.createElement('div');
  foot.className='ideaFoot';
  if(section)section.append(foot);
  else if(last)blocks.before(foot);
  else blocks.append(foot);
  // When the other endpoint belongs to a different chapter, only add the missing reference.
  sources=sources.map((line,i)=>{
   if(line)return line;
   const src=i?b:a;
   foot.insertAdjacentHTML('beforeend',btn('locate:'+src.id,'corner-down-right','Đến ô liên quan',esc(labelText(src)||'Ô chưa đặt tên'),'relatedRow'));
   return foot.lastElementChild
  });
  const name=brace.conclusion?'Kết luận':'Ý chung';
  foot.insertAdjacentHTML('beforeend','<div class="ideaResult" data-result="'+esc(brace.id)+'"><span class="ideaKind">'+name+'</span>'+text(brace)+'</div>'+topicExtras(brace));
  const result=foot.querySelector('.ideaResult');
  links.push({sources,result,card});
 }
 if(!links.length)return;
 article.classList.add('hasIdeas');
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('aria-hidden','true');svg.classList.add('readerLines');article.append(svg);
 const draw=()=>{
  if(!article.isConnected||page!=='read')return;
  const base=article.getBoundingClientRect();if(!base.width)return;
  const paths=[],lanes=[];
  const segments=links.map(({sources,result,card})=>{
   const dest=result.getBoundingClientRect(),edge=(card||result).getBoundingClientRect().right-base.left;
   const end=dest.top+dest.height/2-base.top;
   const starts=sources.map(el=>{
    const r=el.getBoundingClientRect();
    return {x:(el.closest('.block')||el).getBoundingClientRect().right-base.left,y:r.top+r.height/2-base.top}
   }).sort((a,b)=>a.y-b.y);
   return {edge,starts,end,tip:dest.right-base.left-9}
  }).sort((a,b)=>a.starts[0].y-b.starts[0].y);
  for(const {edge,starts,end,tip} of segments){
   const [a,b]=starts;
   let lane=lanes.findIndex(l=>l.end+5<a.y||Math.abs(l.x-edge)>40);
   if(lane<0)lane=lanes.length;
   lanes[lane]={end,x:edge};
   const rail=edge+Math.min(33,16+lane*8);
   const r=Math.max(1,Math.min(8,(b.y-a.y)/3,(end-b.y)/3));
   let d='M'+(a.x+1)+' '+a.y+' H'+(rail-r)+' Q'+rail+' '+a.y+' '+rail+' '+(a.y+r)+
     ' V'+(end-r)+' Q'+rail+' '+end+' '+(rail-r)+' '+end+' H'+tip+
     ' M'+(b.x+1)+' '+b.y+' H'+rail+
     ' M'+(tip+6)+' '+(end-5)+' L'+tip+' '+end+' l6 5';
   paths.push('<g><path d="'+d+'"/><circle cx="'+(a.x+1)+'" cy="'+a.y+'" r="2.8"/><circle cx="'+(b.x+1)+'" cy="'+b.y+'" r="2.8"/></g>')
  }
  svg.innerHTML=paths.join('')
 };
 readingObserver=new ResizeObserver(draw);
 for(const el of article.querySelectorAll('.block,li,.lineText,.readHead,.ideaFoot,.readingBlocks,.relatedRow'))readingObserver.observe(el);
 readingObserver.observe(article);
 draw()
}
