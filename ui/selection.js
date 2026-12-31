'use strict';
// The diagram is in world coordinates. The two overlay rectangles stay in screen pixels.
let boxed=false, selectedWires=new Set(), wireIndex=new Map(), hull=null;
const framed=()=>boxed||extras.size>0||selectedWires.size>0;
const selectionState=()=>({sel,extra:[...extras],wires:[...selectedWires],boxed});
function restoreSelection(s){
 sel=s.sel??null;extras=new Set(s.extra||[]);selectedWires=new Set(s.wires||[]);boxed=!!s.boxed
}
function clearRegion(){
 $('wireHandles').hidden=true;boxed=false;selectedWires.clear();extras.clear();hull=null;
 $('groupFrame').hidden=$('rubber').hidden=true;
 board.classList.remove('hasRegion','brushing','movingGroup','insideGroup');
 bar.classList.remove('groupBar','outside');
 $('edges').querySelectorAll('.lit').forEach(el=>el.classList.remove('lit'))
}
function wireGroup(key,a,b,html){
 return '<g data-wire="'+esc(key)+'" data-from="'+esc(a.id)+'" data-to="'+esc(b.id)+'">'+html+'</g>'
}
function drawWires(){
 wireIndex.clear();let g=$('edges');
 g.innerHTML=curves(pos,db.light,true,drag?null:bounds);
 for(let el of g.querySelectorAll('g[data-wire]'))wireIndex.get(el.dataset.wire).el=el

}
function wireBounds(w){
 if(!w.box){
  let b=w.el.getBBox();w.box={l:b.x,t:b.y,r:b.x+b.width,b:b.y+b.height}
 }
 return w.box
}
function rectOf(o){
 let h=o.n.shape===17&&!o.angle?4:o.h;
 return {l:o.x-o.w/2,t:o.y-h/2,r:o.x+o.w/2,b:o.y+h/2}
}
function selectionBounds(){
 let box={l:Infinity,t:Infinity,r:-Infinity,b:-Infinity};
 function include(a){
  box.l=Math.min(box.l,a.l);box.t=Math.min(box.t,a.t);
  box.r=Math.max(box.r,a.r);box.b=Math.max(box.b,a.b)
 }
 for(let n of selectedNodes())include(rectOf(pos.get(n.id)));
 for(let key of selectedWires){let w=wireIndex.get(key);if(w)include(wireBounds(w))}
 return Number.isFinite(box.l)?box:null
}
function setRect(el,l,t,r,b){
 el.hidden=false;el.style.left=l+'px';el.style.top=t+'px';
 el.style.width=(r-l)+'px';el.style.height=(b-t)+'px'
}
function placeFrame(){
 if(!hull||!framed()||drag?.type==='brush')return;
 let pad=7,l=cam.x+hull.l*cam.z-pad,t=cam.y+hull.t*cam.z-pad,r=cam.x+hull.r*cam.z+pad,b=cam.y+hull.b*cam.z+pad;
 if(!sel&&selectedWires.size)$('groupFrame').hidden=true;else setRect($('groupFrame'),l,t,r,b);wireHandles();
 if(bar.hidden)return;
 let w=board.clientWidth,h=board.clientHeight,bw=bar.offsetWidth,bh=bar.offsetHeight;
 bar.classList.toggle('outside',r<0||l>w||t>h||b<0);
 bar.style.left=clamp((l+r-bw)/2,7,Math.max(7,w-bw-7))+'px';
 bar.style.top=clamp(t>bh+20?t-bh-12:b+bh+20<h?b+12:8,6,h-bh-6)+'px'
}
function highlightGroup(){
 let ids=new Set([sel,...extras]);
 for(let el of $('nodes').querySelectorAll('.node'))el.classList.toggle('chosen',ids.has(el.dataset.id));
 for(let w of wireIndex.values())w.el.classList.toggle('lit',selectedWires.has(w.key))
}
function regionToolbar(){
 if(!framed())return false;
 let nodes=selectedNodes();
 for(let k of selectedWires)if(!wireIndex.has(k))selectedWires.delete(k);
 if(!nodes.length&&!selectedWires.size){clearRegion();sel=null;return false}
 sel=nodes[0]?.id||null;extras=new Set(nodes.slice(1).map(t=>t.id));
 boxed=true;
 board.classList.add('hasRegion');bar.classList.add('groupBar');
 highlightGroup();hull=selectionBounds();
 if(drag?.type==='brush'){bar.hidden=true;return true}
 let count=nodes.length+selectedWires.size,sep='<span class="sep"></span>';
 let info=[nodes.length&&nodes.length+' đối tượng',selectedWires.size&&selectedWires.size+' đường nối'].filter(Boolean).join(' · ');
 let buttons=nodes.length?btn('color','palette','Màu sắc')+btn('layers','layers','Sắp xếp lớp')+btn('lock',nodes[0].locked?'lock-open':'lock',nodes[0].locked?'Mở khóa':'Khóa')+sep:'';
 if(nodes.length>1)buttons+=['align-horizontal-justify-start','align-horizontal-justify-center','align-horizontal-justify-end','align-vertical-justify-start','align-vertical-justify-center','align-vertical-justify-end'].map((ic,i)=>btn('alignBoxes:'+i,ic,['Căn trái','Giữa ngang','Căn phải','Căn trên','Giữa dọc','Căn dưới'][i])).join('')+sep;
 if(nodes.length)buttons+=btn('dup','copy-plus','Nhân đôi vùng chọn (Ctrl + D)');
 if(!nodes.length&&selectedWires.size)buttons=wireButtons();
 else if(selectedWires.size)buttons+=btn('resetBends','spline','Đặt lại đường nối');
 bar.innerHTML='<span class="total" title="'+esc(info)+'">'+ico('box-select')+count+'</span>'+sep+buttons+btn('delete','trash-2','Xóa vùng chọn (Delete)','','danger')+btn('unselect','x','Bỏ chọn (Esc)');
 bar.hidden=false;icons();placeFrame();return true
}
function pick(ids,wires=[]){
 let list=[...ids].filter(k=>pos.has(k));
 sel=list.shift()||null;extras=new Set(list);selectedWires=new Set(wires);
 boxed=!!sel||!!selectedWires.size;
 if(!boxed)clearRegion();
 highlightGroup();toolbar()
}
function captureBoard(e){
 if(e.isTrusted)board.setPointerCapture(e.pointerId)
}
function startRegion(e,n,pan){
 if(e.button!==0||pan||pending||connecting||e.target.closest('.grip'))return false;
 if(!(sel&&selectedWires.has(wireAt(e)?.key))&&startWire(e))return true;
 let [x,y]=world(e),has=framed(),ids=new Set(selectedNodes().map(t=>t.id));
 if(n&&e.shiftKey){
  if(ids.has(n.id))ids.delete(n.id);else ids.add(n.id);
  let wires=[...wireIndex.values()].filter(w=>selectedWires.has(w.key)||ids.has(w.from)&&ids.has(w.to)).map(w=>w.key);
  pick(ids,wires);return true
 }
 let inside=hull&&x>=hull.l-7/cam.z&&x<=hull.r+7/cam.z&&y>=hull.t-7/cam.z&&y<=hull.b+7/cam.z;
 let move=has&&!!sel&&!e.shiftKey&&(n?ids.has(n.id):inside);
 if(!move&&n)return false;
 let d={type:move?'group':'brush',x:e.clientX,y:e.clientY,px:x,py:y,pointer:e.pointerId,prior:selectionState(),add:e.shiftKey,empty:!n};
 if(move){
  d.translate=true;d.points=new Map();
  for(let id of ids){
   let o=pos.get(id);if(!o.n.locked)d.points.set(id,{x:o.x,y:o.y})
  }
  d.bends=movableWires(d.points);d.routeKeys=new Set(d.bends.map(w=>w.key));
  if(!d.points.size&&!d.bends.length){toast('Vùng chọn đang khóa');return true}
 }else{
  d.ids=e.shiftKey?ids:new Set();d.wires=e.shiftKey?new Set(selectedWires):new Set();
  if(!e.shiftKey)choose(null);
  d.bounds=Array.from(pos,([k,o])=>[k,rectOf(o)]);
  for(let w of wireIndex.values())wireBounds(w)
 }
 drag=d;captureBoard(e);e.preventDefault();return true
}
function traceRegion(e){
 let d=drag;if(!d?.type)return false;
 if(e.pointerId!==d.pointer)return true;
 let dx=e.clientX-d.x,dy=e.clientY-d.y;
 if(!d.moved&&Math.hypot(dx,dy)<4)return true;
 d.moved=true;bar.hidden=true;
 if(d.type==='drawLine'){traceLine(e,d);return true}
 if(d.type==='port'){previewPort(e,d);return true}
 if(d.type==='brush'){
  board.classList.add('brushing');$('groupFrame').hidden=true;
  let [x,y]=world(e),l=Math.min(x,d.px),t=Math.min(y,d.py),r=Math.max(x,d.px),b=Math.max(y,d.py);
  setRect($('rubber'),cam.x+l*cam.z,cam.y+t*cam.z,cam.x+r*cam.z,cam.y+b*cam.z);
  const pad=.5/cam.z,box={l:l-pad,t:t-pad,r:r+pad,b:b+pad};
  let ids=new Set(d.ids),wires=new Set(d.wires);
  for(let [id,a] of d.bounds)if(touchesBox(a,box))ids.add(id);
  for(let w of wireIndex.values())if((ids.has(w.from)&&ids.has(w.to))||wireTouches(w,box))wires.add(w.key);
  let list=[...ids];sel=list.shift()||null;extras=new Set(list);selectedWires=wires;
  $('rubber').dataset.total=ids.size+wires.size;highlightGroup()
 }else{
  board.classList.add('movingGroup');d.dx=dx/cam.z;d.dy=dy/cam.z;
  for(let [id,p] of d.points){
   let o=pos.get(id);o.x=p.x+d.dx;o.y=p.y+d.dy;
   $('n'+id).style.transform='translate('+d.dx+'px,'+d.dy+'px)'
  }
  followSources(new Set(d.points.keys()));previewRoutes=d;
  try{drawWires()}finally{previewRoutes=null}
  for(let k of selectedWires)wireIndex.get(k)?.el.classList.add('lit');
  hull=selectionBounds();placeFrame()
 }
 return true
}
function finishRegion(e){
 let d=drag;if(!d?.type)return false;
 if(e.pointerId!==d.pointer)return true;
 traceRegion(e);drag=null;board.classList.remove('brushing','movingGroup');$('rubber').hidden=true;
 if(d.type==='drawLine'){finishLine(d);return true}
 if(d.type==='port'){commitPort(d);return true}
 if(d.type==='brush'){pick(new Set([sel,...extras]),selectedWires);return true}
 if(!d.moved){if(d.empty)choose(null);else if(d.w)toolbar();return true}
 if(!d.dx&&!d.dy){render();return true}
 before();
 for(let route of d.bends)writeMotion(route,d.dx,d.dy,!d.translate);
 if(d.points.size)keepPositions(pos);
 changed();return true
}
function cancelRegion(){
 if(!drag?.type)return false;
 if(drag.type==='drawLine'){$('sketch').replaceChildren();pending=null;tools()}
 stopPort();let old=drag.prior;drag=null;clearRegion();restoreSelection(old);render();return true
}
// Resolve the delta against a fresh layout so a free parent never moves a child twice.
function keepPositions(targets){
 let fresh=layout(map.root).dict;
 for(let [id,old] of targets){
  let o=fresh.get(id);if(!o)continue;
  let dx=old.x-o.x,dy=old.y-o.y;
  if(Math.abs(dx)<1e-6&&Math.abs(dy)<1e-6)continue;
  let n=o.n;
  if((n.free&&n.kids.length)||o.inStack){
   n.shiftX=(n.shiftX||0)+dx;n.shiftY=(n.shiftY||0)+dy
  }else{
   n.dx=(n.dx||0)+dx;n.dy=(n.dy||0)+dy
  }
 }
}
function removeRegion(){
 let ids=new Set(selectedNodes().filter(n=>n!==map.root&&!n.locked).map(n=>n.id));
 let wires=[...selectedWires].map(k=>wireIndex.get(k)).filter(w=>w&&!w.src.locked&&!w.dst.locked);
 if(!ids.size&&!wires.length)return toast('Giữ lại chủ đề trung tâm và đối tượng khóa');
 let skipped=ids.size<selectedNodes().length;before();
 for(let w of wires){
  if(w.line){map.root.lines=map.root.lines.filter(l=>l!==w.line);continue}
  let {src,dst}=w;
  if(ids.has(src.id)||ids.has(dst.id))continue;
  if(w.branch)dst.hideWire=true;
  else{src.links=src.links.filter(x=>x!==dst.id);forgetLink(src,dst.id)}
 }
 function prune(n){
  let children=[];
  for(let k of n.kids){
   prune(k);
   if(!ids.has(k.id)){children.push(k);continue}
   for(let child of k.kids){
    if(k.free){child.free=true;child.dx=pos.get(child.id)?.x??k.dx;child.dy=pos.get(child.id)?.y??k.dy}
    else if(n===map.root)child.side=k.side||1;
    delete child.branchBend;children.push(child)
   }
  }
  n.kids=children;
  if(n.links)n.links=n.links.filter(id=>!ids.has(id));
  for(let key of [...Object.keys(n.linkBends||{}),...Object.keys(n.linkStyles||{})])if(ids.has(key))forgetLink(n,key)
 }
 if(ids.size){prune(map.root);pruneLines(ids);keepPositions(pos)}
 clearRegion();sel=null;changed();if(skipped)toast('Đã giữ lại chủ đề trung tâm hoặc đối tượng khóa')
}
let previewRoutes=null;
function bendOf(src,dst,branch){
 let p=branch?dst.branchBend:src.linkBends?.[dst.id];
 if(previewRoutes?.routeKeys.has(branch?'b:'+dst.id:'l:'+src.id+':'+dst.id))return [(p?.[0]||0)+previewRoutes.dx,(p?.[1]||0)+previewRoutes.dy];
 return p
}
function movableWires(points){
 let routes=[];
 for(let key of selectedWires){
  let w=wireIndex.get(key);if(!w||(!w.line||![w.line.start,w.line.end].some(Array.isArray))&&(points.has(w.from)||points.has(w.to)))continue;
  let {src,dst}=w;
  if(src.locked||dst.locked)continue;
  let [x,y]=(w.line?w.line.bend:bendOf(src,dst,w.branch))||[0,0];
  routes.push({...w,src,dst,x,y})
 }
 return routes
}
function writeBend(w,x,y){
 if(w.line){if(x||y)w.line.bend=[x,y];else delete w.line.bend;return}
 if(w.branch){if(x||y)w.dst.branchBend=[x,y];else delete w.dst.branchBend}
 else if(x||y){w.src.linkBends??={};w.src.linkBends[w.to]=[x,y]}
 else if(w.src.linkBends)delete w.src.linkBends[w.to]
}
function wireMetadata(src,n){
 let valid=p=>Array.isArray(p)&&p.length===2&&p.every(i=>Number.isFinite(i)&&Math.abs(i)<=1e6);
 if(src.branchStyle)n.branchStyle=cleanWire(src.branchStyle);
 if(src.linkStyles&&typeof src.linkStyles==='object')n.linkStyles=Object.fromEntries(Object.entries(src.linkStyles).filter(([id])=>n.links.includes(id)).map(([id,v])=>[id,cleanWire(v)]));
 if(src.hideWire===true)n.hideWire=true;
 if(valid(src.branchBend))n.branchBend=src.branchBend;
 if(src.linkBends&&typeof src.linkBends==='object'){
  n.linkBends=Object.fromEntries(Object.entries(src.linkBends).filter(([id,p])=>valid(p)&&n.links.includes(id)))
 }
}
function remapLinks(n,ids){
 if(n.braceRefs)braceIDs(n,n.braceRefs.map(id=>ids.get(id)));
 if(n.lines)n.lines=remapLines(n.lines,ids);
 if(n.linkStyles)n.linkStyles=Object.fromEntries(Object.entries(n.linkStyles).filter(([id])=>ids.has(id)).map(([id,s])=>[ids.get(id),s]));
 if(n.linkBends)n.linkBends=Object.fromEntries(Object.entries(n.linkBends).filter(([id])=>ids.has(id)).map(([id,p])=>[ids.get(id),p]));
 n.links=(n.links||[]).map(i=>ids.get(i)).filter(Boolean)
}
function nudgeGroup(key,step){
 let dx=step*((key==='arrowright')-(key==='arrowleft')),dy=step*((key==='arrowdown')-(key==='arrowup'));
 let points=new Map();
 for(let n of selectedNodes())if(!n.locked){let o=pos.get(n.id);points.set(n.id,{x:o.x+dx,y:o.y+dy})}
 let routes=movableWires(points);if(!points.size&&!routes.length)return;
 before();for(let w of routes)writeMotion(w,dx,dy);
 keepPositions(points);changed()
}
function boardWheel(e){
 if(page!=='canvas'||e.target.closest('textarea,input,#tools,#bar,#find'))return;
 e.preventDefault();if(edit||drag||penDrag)return;
 let r=board.getBoundingClientRect(),step=e.deltaMode===1?18:e.deltaMode===2?r.height:1;
 let dx=e.deltaX*step,dy=e.deltaY*step;
 if(e.ctrlKey||e.metaKey){zoom(Math.exp(-clamp(dy,-180,180)*.0025),e.clientX-r.left,e.clientY-r.top);return}
 if(e.shiftKey&&!dx){dx=dy;dy=0}
 cam.x-=dx;cam.y-=dy;transform();remember();save()
}


// Inclusive intersection, also for zero-width sweeps and tangent edges.
function touchesBox(a,b){
 return a.l<=b.r&&a.r>=b.l&&a.t<=b.b&&a.b>=b.t
}
function segmentHits([x,y],[u,v],box){
 let lo=0,hi=1;
 for(const [origin,delta,min,max] of [[x,u-x,box.l,box.r],[y,v-y,box.t,box.b]]){
  if(!delta){if(origin<min||origin>max)return false;continue}
  const a=(min-origin)/delta,b=(max-origin)/delta;
  lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
  if(lo>hi)return false
 }
 return true
}
function pathHits(points,box){
 return points.some((p,i)=>i>0&&segmentHits(points[i-1],p,box))
}
function arrowHits(p,q,width,box){
 if(!q)return false;
 const r=7+width*1.6,a=Math.atan2(p[1]-q[1],p[0]-q[0]),x=Math.cos(a)*r,y=Math.sin(a)*r;
 const corner=k=>[p[0]-x-k*y/2,p[1]-y+k*x/2];
 if(pathHits([p,corner(1),corner(-1),p],box))return true;
 const dx=box.l-p[0],dy=box.t-p[1],along=-(dx*x+dy*y);
 return along>=0&&along<=r*r&&Math.abs(dx*y-dy*x)*2<=along
}
function wireTouches(w,box){
 const pad=w.width/2,stroke={l:box.l-pad,r:box.r+pad,t:box.t-pad,b:box.b+pad};
 if(!touchesBox(wireBounds(w),stroke))return false;
 if(w.style.label){
  const b=w.el.querySelector('.wireLabel rect').getBBox();
  if(touchesBox(box,{l:b.x,t:b.y,r:b.x+b.width,b:b.y+b.height}))return true
 }
 const p=w.points;
 if((w.arrow==='start'||w.arrow==='both')&&arrowHits(p[0],p[1],w.width,box))return true;
 if((w.arrow==='end'||w.arrow==='both')&&arrowHits(p.at(-1),p.at(-2),w.width,box))return true;
 if(w.type!=='smooth'&&w.type!=='rounded')return pathHits(p,stroke);
 // Cache a polyline per rendered path, subdividing only where it curves.
 if(!w.samples){
  const path=w.el.querySelector('.wireHit'),len=path.getTotalLength(),pts=[p[0]];
  const point=d=>{const q=path.getPointAtLength(d);return [q.x,q.y]};
  function sample(a,b,x,y,level){
   const d=(a+b)/2,m=point(d),span=b-a;
   if(level<12&&span>1&&(span>64||Math.hypot(x[0]-y[0],x[1]-y[1])<span-.03||Math.hypot(m[0]-(x[0]+y[0])/2,m[1]-(x[1]+y[1])/2)>.2)){
    sample(a,d,x,m,level+1);sample(d,b,m,y,level+1)
   }else pts.push(y)
  }
  sample(0,len,p[0],p.at(-1),0);w.samples=pts
 }
 return pathHits(w.samples,stroke)
}
