'use strict';
// Keep branch styling on the child and cross-link styling on the source, keyed like linkBends.
const wireTypes=[['smooth','spline','Cong'],['line','move-up-right','Thẳng'],['elbow','corner-down-right','Gấp khúc'],['rounded','route','Gấp khúc bo góc']];
const wireOptions={
 type:wireTypes.map(t=>t[0]), pattern:['solid','dash','dot'], arrow:['none','end','start','both']
};
function cleanWire(v){
 let s={};if(!v||typeof v!=='object')return s;
 for(let k in wireOptions)if(wireOptions[k].includes(v[k]))s[k]=v[k];
 if(Number.isFinite(v.width)&&v.width>=1&&v.width<=10)s.width=v.width;
 if(typeof v.color==='string'&&/^#[0-9a-f]{6}$/i.test(v.color))s.color=v.color;
 if(typeof v.label==='string')s.label=v.label.trim().slice(0,80);
 for(let k of ['start','end']){
  let p=v[k];if(Array.isArray(p)&&p.length===2&&p.every(t=>Number.isFinite(t)&&Math.abs(t)<=1)&&p.some(t=>Math.abs(t)===1))s[k]=p
 }
 return s
}
function setWire(w,v){
 let s=cleanWire(v);
 if(w.line){w.line.style=s;return}
 if(w.branch){if(Object.keys(s).length)w.dst.branchStyle=s;else delete w.dst.branchStyle}
 else if(Object.keys(s).length){w.src.linkStyles??={};w.src.linkStyles[w.to]=s}
 else if(w.src.linkStyles)delete w.src.linkStyles[w.to]
}
function forgetLink(n,to){
 if(n.linkBends)delete n.linkBends[to];
 if(n.linkStyles)delete n.linkStyles[to]
}
// Adapted from xyflow/system smoothstep-edge.ts getBend (MIT, see xyflow-LICENSE.txt).
function wireCorner(a,b,c,size){
 const dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
 let r=Math.min(dist(a,b)/2,dist(b,c)/2,size);
 if(!r||a[0]===b[0]&&b[0]===c[0]||a[1]===b[1]&&b[1]===c[1])return 'L'+b;
 let inset=p=>b.map((v,i)=>v+Math.sign(p[i]-v)*r);
 return 'L'+inset(a)+' Q'+b+' '+inset(c)
}
function wirePort(o,p){return [o.x+p[0]*o.w/2,o.y+p[1]*o.h/2]}
function nearestPort(o,x,y){
 let dx=(x-o.x)*2/o.w,dy=(y-o.y)*2/o.h;
 let snap=t=>Math.abs(t)<.17?0:clamp(t,-.9,.9);
 return Math.abs(dx)>Math.abs(dy)?[Math.sign(dx),snap(dy)]:[snap(dx),dy<0?-1:1]
}
let portPreview=null;
function wireGeometry(a,b,branch,light,line=null){
 let src=a.n,dst=b.n,key=line?'f:'+line.id:branch?'b:'+dst.id:'l:'+src.id+':'+dst.id;
 let style=line?.style||(branch?dst.branchStyle:src.linkStyles?.[dst.id])||{};
 let bend=line?line.bend:bendOf(src,dst,branch);
 if(line&&previewRoutes?.routeKeys.has(key)&&(!previewRoutes.translate||![line.start,line.end].some(Array.isArray)))
  bend=[(bend?.[0]||0)+previewRoutes.dx,(bend?.[1]||0)+previewRoutes.dy];
 let [dx,dy]=bend||[0,0];
 let def=line?'line':branch?(b.edgeParent!==b.p?'elbow':b.viz?.wire||'smooth'):'smooth';
 let type=style.type||def,arrow=style.arrow||(line?'none':branch&&def!=='elbow'?'none':'end');
 let color=style.color||(line?(light?'#436499':'#adc7f6'):!branch?a.color:b.viz?.paint==='old'&&dst.study?(light?'#536b80':'#a5b7c7'):blend(b.color,light?'#253b50':'#99afc1',a.p?.66:.94));
 let width=style.width||(!branch||a.p?2:3.4),pattern=style.pattern||(line?'solid':!branch||dst.dash?'dash':'solid');
 let arch=!line&&!branch&&type==='smooth'&&!style.start&&!style.end;
 let sign=b.y>=a.y?-1:1,vertical=branch?b.down:Math.abs(b.y-a.y)>Math.abs(b.x-a.x);
 let dir=vertical?(b.y>=a.y?1:-1):(b.x>=a.x?1:-1);
 let pa=style.start||(arch?[0,sign]:vertical?[0,dir]:[dir,0]);
 let pb=style.end||(arch?[0,sign]:vertical?[0,-dir]:[-dir,0]);
 let A=wirePort(a,pa),B=wirePort(b,pb);
 if(portPreview?.key===key){if(portPreview.end==='start')A=portPreview.point;else B=portPreview.point}
 let [x,y]=A,[u,v]=B,m=(x+u)/2+dx,t=(y+v)/2+dy,mid=[m,t];
 let points=[A],d='M'+A;
 if(type==='smooth'){
  let c1,c2;
  if(arch){
   let top=(sign<0?Math.min(y,v):Math.max(y,v))+sign*clamp(Math.abs(x-u)*.25,55,210);
   c1=[x,top];c2=[(x+u)/2+(Math.abs(x-u)<70?115:0),top]
  }else{
   let control=([x,y],p)=>Math.abs(p[0])===1?[x+p[0]*Math.max(18,Math.abs(u-A[0])/2),y]:[x,y+p[1]*Math.max(18,Math.abs(v-A[1])/2)];
   c1=control(A,pa);c2=control(B,pb)
  }
  for(let c of [c1,c2]){c[0]+=dx*4/3;c[1]+=dy*4/3}
  mid=A.map((z,i)=>(z+3*c1[i]+3*c2[i]+B[i])/8);
  d+=' C'+c1+' '+c2+' '+B;points.push(c1,c2,B)
 }else{
  if(type==='line'){if(bend)points.push(mid)}
  else{
   // Two doglegs meet at the draggable centre, even for aligned endpoints.
   let side=p=>Math.abs(p[0])===1;
   let h=side(pa),k=side(pb);
   if(h===k&&(h?t>=Math.min(y,v)&&t<=Math.max(y,v):m>=Math.min(x,u)&&m<=Math.max(x,u)))points.push(...(h?[[m,y],[m,v]]:[[x,t],[u,t]]));
   else {
    let leg=([X,Y],horizontal)=>horizontal?[[(X+m)/2,Y],[(X+m)/2,t]]:[[X,(Y+t)/2],[m,(Y+t)/2]];
    points.push(...leg(A,h),mid,...leg(B,k).reverse())
   }
  }
  points.push(B);points=points.filter((p,i,l)=>!i||p[0]!==l[i-1][0]||p[1]!==l[i-1][1]);
  for(let i=1;i<points.length-1;i++)d+=wireCorner(points[i-1],points[i],points[i+1],type==='rounded'?12:0);
  d+='L'+B
 }
 return {line,key,from:src.id,to:dst.id,src,dst,branch,style,type,arrow,color,width,pattern,points,mid,A,B,d}
}
function wireSVG(w,light,interactive,box){
 let {d,color,width,pattern,arrow,points,style,mid}=w;
 let dash=pattern==='dash'?[width*2+4,width+3]:pattern==='dot'?[.1,width+4]:null;
 let svg='<path d="'+d+'" stroke="'+color+'" stroke-width="'+width+'" fill="none" stroke-linecap="round" stroke-linejoin="round"'+(dash?' stroke-dasharray="'+dash.join(' ')+'"':'')+'/>';
 function tip(p,q){
  if(!q)return '';
  let angle=Math.atan2(p[1]-q[1],p[0]-q[0])*180/Math.PI,r=7+width*1.6;
  return '<path transform="translate('+p+') rotate('+angle+')" d="M0 0L-'+r+' '+r/2+'L-'+r+' -'+r/2+'Z" fill="'+color+'"/>'
 }
 if(arrow==='both'||arrow==='start')svg+=tip(points[0],points[1]);
 if(arrow==='both'||arrow==='end')svg+=tip(points.at(-1),points.at(-2));
 let [x,y]=mid,label=style.label,lw=0;
 if(label){
  wireText.font='600 14px Segoe UI';lw=Math.ceil(wireText.measureText(label).width)+18;
  svg+='<g class="wireLabel"><rect x="'+(x-lw/2)+'" y="'+(y-13)+'" width="'+lw+'" height="26" rx="7" fill="'+(light?'#fff':'#19232e')+'" stroke="'+color+'"/><text text-anchor="middle" x="'+x+'" y="'+(y+5)+'" font-family="Segoe UI" font-size="14" font-weight="600" fill="'+(light?'#19232e':'#fff')+'">'+esc(label)+'</text></g>'
 }
 if(box){
  for(let [px,py] of [...points,[x-lw/2,y],[x+lw/2,y]]){
   let l=Math.min(box.x,px-26),top=Math.min(box.y,py-26);
   box.w=Math.max(box.x+box.w,px+26)-l;box.h=Math.max(box.y+box.h,py+26)-top;box.x=l;box.y=top
  }
 }
 if(!interactive)return svg;
 wireIndex.set(w.key,w);
 return wireGroup(w.key,w.src,w.dst,'<path class="wireHit" d="'+d+'" fill="none" stroke="transparent" stroke-width="16" vector-effect="non-scaling-stroke"/>'+svg)
}
const wireText=document.createElement('canvas').getContext('2d');
function curves(dict,light=db.light,interactive=false,box=null){
 let out=zones(dict,light)+sectionSVG(dict);
 let root=dict.values().next().value.n;
 for(let line of root.lines||[]){
  let w=standaloneGeometry(line,dict,light);if(w)out+=wireSVG(w,light,interactive,box)
 }
 for(let a of dict.values())for(let to of a.n.links||[]){
  let b=dict.get(to);if(b&&a!==b)out+=wireSVG(wireGeometry(a,b,false,light),light,interactive,box)
 }
 for(let o of dict.values())if(o.p&&o.p.n.kind!=='stack'&&!o.n.hideWire)
  out+=wireSVG(wireGeometry(o.edgeParent||o.p,o,true,light),light,interactive,box);
 return out
}

function singleWire(){
 return !sel&&selectedWires.size===1?wireIndex.get([...selectedWires][0]):null
}
function wireHandles(){
 let el=$('wireHandles'),w=singleWire();
 el.hidden=!w||!!drag?.moved||!!w?.src.locked||!!w?.dst.locked;
 if(el.hidden)return;
 for(let dot of el.children){
  let pt=dot.dataset.port==='start'?w.A:dot.dataset.port==='end'?w.B:w.mid;
  dot.style.left=cam.x+pt[0]*cam.z+'px';
  dot.style.top=cam.y+(pt[1]+(dot.dataset.port==='mid'&&w.style.label?13:0))*cam.z+'px'
 }
}
function wireButtons(){
 let w=singleWire(),sep='<span class="sep"></span>';
 let types=wireTypes.map(([k,i,t])=>btn('edge:type:'+k,i,t,'',w?.type===k?'on':'')).join('');
 return types+sep+btn('edge:color','','Màu đường nối','<i class="dot" style="--c:'+(w?.color||'var(--accent)')+'"></i>','sq')+
 btn('edge:width','align-justify','Độ dày')+btn('edge:pattern','minus','Nét liền, đứt hoặc chấm')+
 btn('edge:arrow','arrow-right','Đầu mũi tên')+(w?btn('edge:label','type','Nhãn đường nối · Nhấp đúp'):'')+sep+
 btn('edge:more','ellipsis','Đặt lại và thao tác khác')
}
function wireMenu(x,y){
 popup('<div class="menuHint">Đường nối · '+selectedWires.size+'</div>'+
 wireTypes.map(([k,i,t])=>item('edge:type:'+k,i,t,singleWire()?.type===k?'✓':'')).join('')+
 '<hr>'+item('edge:color','palette','Màu đường nối','›')+item('edge:width','align-justify','Độ dày','›')+
 item('edge:pattern','minus','Kiểu nét','›')+item('edge:arrow','arrow-right','Mũi tên','›')+
 (singleWire()?item('edge:label','type','Sửa nhãn'):'')+
 '<hr>'+item('edge:reset','rotate-ccw','Đặt lại đường đi')+item('edge:default','paintbrush','Khôi phục kiểu gốc')+
 (!sel?item('dup','copy-plus','Nhân đôi thành đường tự do','Ctrl D')+item('delete','trash-2','Xóa đường nối','Del'):''),x,y)
}
function wireAction(k,v,x,y){
 let routes=movableWires(new Map()),w=singleWire();
 if(k==='more')return wireMenu(x,y);
 if(!routes.length)return toast('Đường nối gắn với ô đang khóa hoặc đang được di chuyển');
 function apply(fn){before();for(let r of routes)fn(r,{...r.style});changed()}
 if(k==='label'&&w)return modal('Nhãn đường nối','<input id="value" maxlength="80" placeholder="Để trống để bỏ nhãn" value="'+esc(w.style.label)+'">',label=>apply((r,s)=>setWire(r,{...s,label})));
 if(k==='reset')return apply((r,s)=>{delete s.start;delete s.end;writeBend(r,0,0);setWire(r,s)});
 if(k==='default')return apply((r,s)=>{setWire(r,{label:s.label});writeBend(r,0,0)});
 if(k==='color'&&!v){
  popup('<div class="swatches">'+palette.map(c=>btn('edge:color:'+c,'',c,'<i class="dot" style="--c:'+c+'"></i>')).join('')+'</div><label class="wireCustom">Màu tùy chọn <input type="color" id="wireCustom" value="'+(w?.color||palette[0])+'"></label>'+item('edge:color:auto','rotate-ccw','Theo màu nhánh'),x,y);
  $('wireCustom').onchange=e=>{hide();wireAction('color',e.target.value)};return
 }
 let choices={width:[1,2,3,4,6,8,10].map(n=>[n,n+' px']),pattern:[['solid','Nét liền'],['dash','Nét đứt'],['dot','Nét chấm']],arrow:[['none','Không có'],['end','Ở cuối'],['start','Ở đầu'],['both','Hai đầu']]};
 if(!v&&choices[k])return popup(choices[k].map(([code,t])=>{
  let sample=k==='arrow'?({none:'―',end:'⟶',start:'⟵',both:'⟷'})[code]:'<i class="wireSample" style="border-top:'+(k==='width'?code:3)+'px '+({dot:'dotted',dash:'dashed'}[code]||'solid')+'"></i>';
  return btn('edge:'+k+':'+code,'',t,sample+t+(w?.[k]===code?'<small>✓</small>':''))
 }).join(''),x,y);
 apply((r,s)=>{
  if(k==='type')writeBend(r,0,0);
  s[k]=k==='width'?Number(v):v;setWire(r,s)
 })
}
// Refresh only incident paths while dragging a single node.
function redrawIncident(node){
 for(let w of wireIndex.values()){
  if(w.src!==node&&w.dst!==node)continue;
  let next=w.line?standaloneGeometry(w.line,pos,db.light):wireGeometry(pos.get(w.from),pos.get(w.to),w.branch,db.light);
  let html=wireSVG(next,db.light,true);
  w.el.insertAdjacentHTML('afterend',html);next.el=w.el.nextElementSibling;w.el.remove()
 }
}
function wireAt(e){return wireIndex.get(e.target.closest('[data-wire]')?.dataset.wire)}
function startWire(e){
 let port=e.target.closest('[data-port]')?.dataset.port;
 let w=port?singleWire():wireAt(e);if(!w)return false;
 if(e.shiftKey){
  let keys=new Set(selectedWires);if(keys.has(w.key))keys.delete(w.key);else keys.add(w.key);
  pick(new Set(selectedNodes().map(n=>n.id)),keys);return true
 }
 if(!selectedWires.has(w.key)||sel)pick(new Set(),[w.key]);
 if(w.src.locked||w.dst.locked){toast('Ô đang khóa');return true}
 let bends=movableWires(new Map());
 drag={translate:port!=='mid'&&!e.target.closest('.wireLabel'),type:port&&port!=='mid'?'port':'group',w,end:port,prior:selectionState(),pointer:e.pointerId,
  x:e.clientX,y:e.clientY,points:new Map(),bends,routeKeys:new Set(bends.map(r=>r.key))};
 captureBoard(e);e.preventDefault();return true
}
function previewPort(e,d){
 let [x,y]=world(e),el=document.elementFromPoint(e.clientX,e.clientY)?.closest('.node');
 let o=pos.get(el?.dataset.id),other=d.end==='start'?d.w.to:d.w.from;
 board.querySelector('.wireTarget')?.classList.remove('wireTarget');
 d.target=null;
 if(o&&!o.n.locked&&o.n.id!==other){
  el.classList.add('wireTarget');d.target=o.n;d.anchor=nearestPort(o,x,y);
  [x,y]=wirePort(o,d.anchor)
 }
 d.point=[x,y];d.blocked=!!o&&!d.target;portPreview={key:d.w.key,end:d.end,point:[x,y]};
 drawWires();wireIndex.get(d.w.key)?.el.classList.add('lit');
 $('wireHandles').hidden=true
}
function stopPort(){
 portPreview=null;board.querySelector('.wireTarget')?.classList.remove('wireTarget')
}
function commitPort(d){
 stopPort();
 let w=d.w;
 if(w.line&&d.moved&&!d.blocked){
  let other=d.end==='start'?w.B:w.A;
  if(!d.target&&Math.hypot(other[0]-d.point[0],other[1]-d.point[1])*cam.z<4){render();return}
  before();w.line[d.end]=d.target?.id||d.point;
  if(d.target)w.line.style[d.end]=d.anchor;else delete w.line.style[d.end];
  changed();return
 }
 if(!d.moved){toolbar();return}
 if(!d.target||d.blocked){render();if(d.moved)toast('Thả đầu nối vào một ô khác hoặc trên viền ô hiện tại');return}
 let src=d.end==='start'?d.target:w.src,dst=d.end==='end'?d.target:w.dst;
 let style={...w.style,[d.end]:d.anchor};
 if(src===w.src&&dst===w.dst){before();setWire(w,style);changed();return}
 let key='l:'+src.id+':'+dst.id;
 if(src.links?.includes(dst.id)||[...wireIndex.values()].some(r=>r.branch&&r.from===src.id&&r.to===dst.id)){
  render();toast('Hai ô đã có đường nối theo hướng này');return
 }
 before();
 // A visual reconnection must never silently reparent, fold or delete a subtree.
 if(w.branch){w.dst.hideWire=true}
 else {w.src.links=w.src.links.filter(id=>id!==w.to);forgetLink(w.src,w.to)}
 (src.links??=[]).push(dst.id);
 let r={src,dst,to:dst.id,branch:false};
 setWire(r,{type:w.type,arrow:w.arrow,color:w.color,width:w.width,pattern:w.pattern,...style});
 let bend=d.bends[0];writeBend(r,bend.x,bend.y);
 selectedWires=new Set([key]);changed();
 if(w.branch)toast('Đã đổi đường nối và giữ nguyên cấp của nhánh')
}


// Standalone lines store each end as either a world point or an attached node ID.
function standaloneGeometry(line,dict,light){
 let moving=previewRoutes?.routeKeys.has('f:'+line.id)&&previewRoutes.translate;
 function endpoint(p,side){
  if(!Array.isArray(p))return dict.get(p);
  return {x:p[0]+(moving?previewRoutes.dx:0),y:p[1]+(moving?previewRoutes.dy:0),w:0,h:0,n:{id:line.id+side}}
 }
 let a=endpoint(line.start,'a'),b=endpoint(line.end,'b');
 if(a&&b)return wireGeometry(a,b,false,light,line)
}
function writeMotion(w,dx,dy,bend=false){
 if(w.line&&!bend&&[w.line.start,w.line.end].some(Array.isArray)){
  for(let p of [w.line.start,w.line.end])if(Array.isArray(p)){p[0]+=dx;p[1]+=dy}
 }else writeBend(w,w.x+dx,w.y+dy)
}
function endpointAt(e){
 let [x,y]=world(e),el=document.elementFromPoint(e.clientX,e.clientY)?.closest('.node'),o=pos.get(el?.dataset.id);
 if(o&&!o.n.locked)return {p:o.n.id,anchor:nearestPort(o,x,y)};
 return {p:[x,y]}
}
function startLine(e){
 let {p,anchor}=endpointAt(e);
 drag={type:'drawLine',prior:selectionState(),pointer:e.pointerId,x:e.clientX,y:e.clientY,
  line:{id:id(),start:p,end:world(e),style:{type:'line',start:anchor}}};
 captureBoard(e);e.preventDefault()
}
function traceLine(e,d){
 let {p,anchor}=endpointAt(e);
 d.line.end=p;d.line.style.end=anchor;
 let w=standaloneGeometry(d.line,pos,db.light);
 $('sketch').innerHTML=w?wireSVG(w,db.light,false):''
}
function finishLine(d){
 $('sketch').replaceChildren();pending=null;tools();
 let line=d.line;
 if(!d.moved){
  let [x,y]=Array.isArray(line.start)?line.start:wirePort(pos.get(line.start),line.style.start);
  line.end=[x+135/cam.z,y];delete line.style.end
 }
 if(line.start===line.end)return toast('Chọn hai ô khác nhau');
 before();(map.root.lines??=[]).push(line);selectedWires=new Set(['f:'+line.id]);boxed=true;changed()
}
function remapLines(lines,ids){
 let out=[],valid=p=>Array.isArray(p)&&p.length===2&&p.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e6);
 let end=p=>valid(p)?p:typeof p==='string'?ids.get(p):null;
 for(let l of lines.slice(0,5000)){
  let start=end(l?.start),finish=end(l?.end);
  if(!start||!finish||start===finish)continue;
  out.push({id:id(),start,end:finish,style:cleanWire(l.style),bend:valid(l.bend)?l.bend:undefined})
 }
 return out
}
function pruneLines(ids){
 walk(map.root,n=>{if(n.braceRefs)braceIDs(n,n.braceRefs.map(id=>ids.has(id)?null:id))});
 if(map.root.lines)map.root.lines=map.root.lines.filter(l=>!ids.has(l.start)&&!ids.has(l.end))
}
function copyLines(){
 return [...selectedWires].map(k=>{
  let w=wireIndex.get(k),{type,pattern,arrow,width,color}=w;
  return {start:w.A,end:w.B,style:{type,pattern,arrow,width,color,label:w.style.label},bend:w.line?w.line.bend:bendOf(w.src,w.dst,w.branch)}
 })
}
function pasteLines(lines){
 if(!lines.length)return;
 let items=clone(lines);before();clearRegion();sel=null;
 for(let l of items){
  l.id=id();for(let p of [l.start,l.end]){p[0]+=32/cam.z;p[1]+=32/cam.z}
  (map.root.lines??=[]).push(l);selectedWires.add('f:'+l.id)
 }
 boxed=true;changed()
}
