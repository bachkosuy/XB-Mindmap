'use strict';
// Project the existing node ports onto the two axes of a brace.
// References use stable node IDs, including when layout or zoom changes.
function braceAxes(o){
 const rad=o.angle*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad);
 const sign=o.n.tipRight?-1:1;
 const port=Math.abs(c)>=Math.abs(s)?[-Math.sign(c)*sign,0]:[0,-Math.sign(s)*sign];
 return {sign,port,local:([x,y])=>[x*c+y*s,y*c-x*s],world:([u,v])=>[u*c-v*s,u*s+v*c]}
}
function braceEdge(o){
 return (o.n.braceLeft?o.bw-braceBand:0)+(o.n.tipRight?3:braceBand-3)
}
function braceEndXY(o,i){
 const {world}=braceAxes(o);
 const [x,y]=o.dockPoints?.[i]||[braceEdge(o),o.bh*(i?.99:.01)];
 const p=world([x-o.bw/2,y-o.bh/2]);
 return [p[0]+o.x,p[1]+o.y]
}
function validSource(o){
 return o&&o.n.shape!==10&&!['area','frame','ink'].includes(o.n.kind)
}
function braceIDs(n,ids){
 let a=ids?.[0]||null,b=ids?.[1]||null;
 if(a===b)b=null;
 if(n.shape===10&&(a||b))n.braceRefs=[a,b];else delete n.braceRefs
}
function dockShape(o,dict,preview=null){
 const {sign,port,local,world}=braceAxes(o);
 const refs=o.n.braceRefs||[null,null];
 let pts=refs.map((id,i)=>{
  if(preview?.i===i)return local(preview.pt);
  let t=dict.get(id);return validSource(t)?local(wirePort(t,port)):null
 });
 const two=pts[0]&&pts[1];
 let list=pts.filter(Boolean);if(!list.length)return o;
 const u=sign>0?Math.min(...list.map(p=>p[0])):Math.max(...list.map(p=>p[0]));
 const flip=two&&pts[0][1]>pts[1][1];
 if(flip)pts.reverse();
 if(two){
  const span=pts[1][1]-pts[0][1];
  if(o.n.braceBase&&o.n.text&&!o.n.figure){
   // The distance between live ports replaces the saved height.
   Object.assign(o,measure({...o.n,minH:span/.98},!o.p))
  }else{
  const thin=measure({...o.n,minH:0},!o.p);
  const height=Math.max(thin.bh,span/.98);
  Object.assign(o,dimensions({...o.n,minH:0},o.bw-braceBand,height/1.14));
  if(o.n.textY&&o.n.textY!=='middle')o.fy=(o.n.textY==='top'?-1:1)*Math.max(0,height-thin.bh/1.14)/2
  }
 }
 const v=two?(pts[0][1]+pts[1][1])/2:pts[0]?pts[0][1]+o.bh*.49:pts[1][1]-o.bh*.49;
 const a=braceEdge(o);
 [o.x,o.y]=world([u-a+o.bw/2,v]);
 o.dockPoints=pts.map((p,i)=>p?[a+p[0]-u,o.bh/2+p[1]-v]:[a,o.bh*(i?.99:.01)]);
 o.dockFlip=!!flip;
 return o
}
function anchorBraces(dict){
 for(let o of dict.values())if(o.n.shape===10&&o.n.braceRefs)dockShape(o,dict)
}
function braceControls(o){
 if(o.n.shape!==10||o.n.locked)return '';
 return [0,1].map(i=>{
  const [x,y]=o.dockPoints?.[i]||[braceEdge(o),o.bh*(i?.99:.01)];
  const ref=o.dockFlip?1-i:i,attached=o.n.braceRefs?.[ref];
  const title=attached?'Kéo để đổi ô nguồn hoặc kéo ra để tách':'Kéo đến điểm nối của ô nguồn';
  return '<span class="dockGrip'+(attached?' linked':'')+'" data-dock="'+i+'" title="'+title+'" style="left:'+(x+(o.n.tipRight?9:-9))+'px;top:'+y+'px"></span>'
 }).join('')
}
function showMagnet(points){
 $('sketch').innerHTML=points.map(({p,hit})=>{
  let [x,y]=p,ink=hit?'#0abb98':'#489cff';
  return '<g transform="translate('+x+' '+y+') scale('+1/cam.z+')"><circle r="12" fill="'+ink+'" opacity=".2"/><circle r="'+(hit?6:4)+'" fill="'+ink+'" stroke="white" stroke-width="1.5"/></g>'
 }).join('')
}
function nearestSource(o,pt,skip,hints){
 const {port}=braceAxes(o);
 let best=null,dist=50;
 for(let t of pos.values()){
  if(!validSource(t)||t.n.id===skip||t.n.locked)continue;
  const p=wirePort(t,port),d=Math.hypot(p[0]-pt[0],p[1]-pt[1])*cam.z;
  if(d<dist){dist=d;best={id:t.n.id,p,hit:d<=17}}
 }
 if(best)hints.push(best);
 return best?.hit?best.id:null
}
function braceDrag(d,dx,dy,disable=false){
 const o=pos.get(d.n.id),n={...d.n};
 const focused=d.dock!=null;
 const prior=[...(n.braceRefs||[null,null])];
 if(o.dockFlip)prior.reverse();
 let m=d.resize?resizeBox(d,dx,dy):{...o,n,x:o.x+dx,y:o.y+dy};
 m.n={...m.n};delete m.dockPoints;delete m.dockFlip;
 const hints=[],refs=[null,null];
 let preview=null;
 if(focused){
  const i=d.dock,anchor=braceEndXY(o,1-i);
  const p=braceEndXY(o,i);p[0]+=dx;p[1]+=dy;
  refs[1-i]=prior[1-i];
  if(!disable){
   const cursor=[p[0]+(d.grab?.[0]||0),p[1]+(d.grab?.[1]||0)];
   refs[i]=nearestSource(o,cursor,refs[1-i],hints)||nearestSource(o,p,refs[1-i],hints)
  }
  const {local,world}=braceAxes(o);
  const [u,v]=local(anchor),[x,y]=local(p);
  const height=clamp((y-v)*(i?1:-1)/.98,36,1200);
  m.n.minH=height;
  rememberBraceSize(m.n,o);
  Object.assign(m,measure(m.n,!o.p));
  const mid=v+(i?-1:1)*m.bh*.49;
  [m.x,m.y]=world([u-braceEdge(m)+m.bw/2,mid]);
  if(!refs[i])preview={i,pt:p};
  if(refs[i]&&!refs[1-i])m.n.minH=m.bh
 }else if(!disable){
  for(let i of [0,1]){
   const pt=braceEndXY(m,i);
   const held=d.resize&&prior[i]&&(Math.abs(Math.sin(o.angle*Math.PI/180))>.5?
    !d.resize.includes((o.angle===90)===(i===0)?'e':'w'):!d.resize.includes((o.angle===180)===(i===0)?'s':'n'));
   refs[i]=held?prior[i]:nearestSource(m,pt,refs[1-i]||prior[1-i],hints)
  }
 }
 if(refs.some(Boolean)&&!prior.some(Boolean)){
  m.n.braceLeft=!m.n.tipRight;
  Object.assign(m,measure(m.n,!o.p))
 }
 braceIDs(m.n,refs);
 dockShape(m,pos);
 d.braceBox=m;
 showMagnet(hints);
 if(preview){
  const ghost={...m};
  if(ghost.n.braceRefs)dockShape(ghost,pos,preview);
  else{
   const [x,y]=braceAxes(ghost).local([preview.pt[0]-ghost.x,preview.pt[1]-ghost.y]);
   ghost.dockPoints=[[braceEdge(m),m.bh*.01],[braceEdge(m),m.bh*.99]];
   ghost.dockPoints[preview.i]=[x+m.bw/2,y+m.bh/2]
  }
  return ghost
 }
 return m
}
function displayBrace(m){
 const el=$('n'+m.n.id);if(!el)return;
 Object.assign(el.style,{fontSize:m.size+'px',left:(m.x-m.w/2)+'px',top:(m.y-m.h/2)+'px',width:m.w+'px',height:m.h+'px',transform:''});
 const tpl=document.createElement('template');tpl.innerHTML=objectBody(m);
 el.querySelector('.objFace').replaceWith(tpl.content.firstElementChild)
}
function followSources(ids){
 for(const o of pos.values()){
  if(o.n.braceRefs?.some(id=>ids.has(id))&&!ids.has(o.n.id))displayBrace(dockShape({...o},pos))
 }
}
function saveBrace(d){
 const n=d.n,m=d.braceBox;
 for(let k of ['braceLeft','wrapW','minW','minH','braceBase','braceRefs']){
  if(m.n[k]==null)delete n[k];else n[k]=m.n[k]
 }
 if(n.braceRefs?.every(Boolean))n.minH=Math.min(1200,m.bh);
 const refs=n.braceRefs;
 delete n.braceRefs;
 keepPositions(new Map([[n.id,m]]));if(refs)n.braceRefs=refs;
 $('sketch').replaceChildren()
}
function detachBrace(n,o){
 if(!n.braceRefs||n.locked)return;
 before();delete n.braceRefs;n.minH=Math.min(o.bh,1200);
 keepPositions(new Map([[n.id,o]]));changed()
}
function braceOptions(n){
 return item('meaning:common',n.conclusion?'circle':'check','Ý chung')+
 item('meaning:result',n.conclusion?'check':'circle','Kết luận')+
 (n.braceRefs?'<hr>'+item('undock','unlink','Tách khỏi ô nguồn'):'')+
 '<p class="dockHelp">Kéo hai chấm xanh trên ngoặc đến mép hai ô. Giữ Ctrl khi kéo để tắt lực hút.</p>'
}


async function testBraceLinks(ok,shot){
 const prior=map,light=db.light;
 const r=node('Giá trị của doanh nghiệp');
 const a=loose({text:'Khách hàng nhận được sản phẩm phù hợp',color:'#ca4776',minW:280,minH:90,size:18,side:-1,free:false,wrapW:true},0,-24);
 const b=loose({text:'Cổ đông hưởng lợi từ tăng trưởng',color:'#ca4776',minW:280,minH:90,size:18,side:-1,free:false,wrapW:true},0,24);
 const n=loose({text:'Cả hai cùng hưởng lợi khi doanh nghiệp tạo giá trị',shape:10,minH:150,minW:300,wrapW:true,braceLeft:true,color:'#86c9ed',size:18},-681,0);
 const m=make('Giá trị của doanh nghiệp',r);
 r.kids.push(a,b,n);db.maps.push(m);db.light=false;
 openMap(m);choose(n);
 const obj=()=>pos.get(n.id),target=t=>wirePort(pos.get(t.id),[-1,0]);
 const near=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])<1;
 function sendDrag(el,dx,dy,ctrlKey=false){
  const rect=el.getBoundingClientRect(),x=rect.left+rect.width/2,y=rect.top+rect.height/2;
  const ev=(type,i)=>new PointerEvent('pointer'+type,{clientX:x+i*dx*cam.z,clientY:y+i*dy*cam.z,bubbles:true,cancelable:true,button:0,pointerId:6,ctrlKey});
  el.dispatchEvent(ev('down',0));board.dispatchEvent(ev('move',1));board.dispatchEvent(ev('up',1))
 }
 function magnet(i,t){
  let p=braceEndXY(obj(),i),q=target(t),handle=$('n'+n.id).querySelector('[data-dock="'+i+'"]');
  let rc=handle.getBoundingClientRect();
  ok(document.elementFromPoint(rc.x+rc.width/2,rc.y+rc.height/2)===handle,'dock handle '+i);
  sendDrag(handle,q[0]-p[0]-5/cam.z,q[1]-p[1]-3/cam.z)
 }
 magnet(0,a);ok(n.braceRefs?.[0]===a.id&&!readerPairs().length,'one port only');
 magnet(1,b);ok(n.braceRefs?.[1]===b.id&&near(braceEndXY(obj(),0),target(a))&&near(braceEndXY(obj(),1),target(b)),'both ports snap');
 act('braceLinks');ok(menu.querySelector('[data-do="meaning:result"]'),'relation menu');hide();
 fit();if(window.captureLinks)await shot('map');
 act('atlas');ok(!$('atlas').querySelector('.ideaResult,.readerLines,.ideas'),'no shared summary in overview');
 showPage('read',0);ok($('atlas').querySelector('.ideaResult')?.innerText.includes('Ý chung')&&$('atlas').querySelector('.relatedRow'),'cross branch reference');
 $('atlas').querySelector('.ideaResult .toNode').click();ok(page==='canvas'&&current()===n,'locate brace');
 act('meaning:result');showPage('overview');
 ok(!$('atlas').querySelector('.ideaResult'),'no conclusion in overview');
 showPage('read',1);ok($('atlas').querySelector('.ideaResult')?.textContent.includes('Kết luận'),'reader connection');
 showPage('canvas');fit();choose(a);sendDrag($('n'+a.id),35,-26);
 ok(near(braceEndXY(obj(),0),target(a))&&near(braceEndXY(obj(),1),target(b)),'attached move');
 choose(n);act('braceSide');ok(near(braceEndXY(obj(),0),target(a)),'anchored label');act('braceSide');
 let cloned=renew(r);ok(cloned.kids[2].braceRefs[0]===cloned.kids[0].id,'copy relationship');
 ok(copySVG(n,'svg').includes(bracePath(obj())),'attached SVG');
 act('undock');ok(!n.braceRefs&&!readerPairs().length,'detach both');undo();ok(obj().n.braceRefs?.[1]===b.id,'restore binding');
 sendDrag($('n'+n.id),10,0,true);

 ok(!obj().n.braceRefs,'Ctrl bypass');undo();
 const saved=JSON.parse(writeDB()).maps.find(t=>t.id===m.id).root.kids[2];
 ok(saved.braceRefs.join()===a.id+','+b.id&&saved.conclusion,'serialized sources');
 let old=map;importRoot(JSON.parse(JSON.stringify(map.root)));ok(readerPairs()[0]?.brace.conclusion,'import relationship');
 let restored=map.root.kids[2];remove(map.root.kids[0]);ok(!readerPairs().length&&!restored.braceRefs[0],'remove source');
 db.maps=db.maps.filter(t=>t!==old&&t!==map);db.light=light;openMap(prior)
}


async function testReaderLinks(ok,shot){
 const prior=map,light=db.light;
 const a=node('Customer value\n• The worth customers attach to particular product or service features.');
 const b=node('Shareholder value\n• The worth owners or shareholders attach to the business.');
 b.comments=['What do shareholders value?'];
 const k=node('Processes and techniques help managers use organisational resources effectively and efficiently to enhance two kinds of value.',[a,b]);
 k.comments=['effective: đạt được mục tiêu','efficient: sử dụng nguồn lực hiệu quả'];
 const t=node('1.2. What is management accounting?',[k,node('Organisational resources\n• Financial and non-financial resources')]);
 const n=loose({shape:10,text:'Both customers and shareholders benefit when managers use resources well.',braceRefs:[a.id,b.id]},-50,120);
 const m=make('Management accounting',node('Chapter 1 · Management accounting',[node('1.1. Introduction'),t,node('1.3. The role of managers'),n]));
 db.maps.push(m);db.light=true;openMap(m);showPage('read',1);
 const panel=$('atlas'),first=panel.querySelector('.block');
 const wait=()=>new Promise(r=>setTimeout(r,140));
 function valid(){
  const svg=panel.querySelector('.readerLines'),base=svg.getBoundingClientRect(),dots=svg.querySelectorAll('circle'),rows=panel.querySelectorAll('li>.lineText'),dest=panel.querySelector('.ideaResult').getBoundingClientRect();
  const center=e=>e.top+e.height/2-base.top;
  return rows.length===2&&dots.length===2&&[0,1].every(i=>Math.abs(+dots[i].getAttribute('cy')-center(rows[i].getBoundingClientRect()))<1)&&Math.abs(svg.querySelector('path').getBBox().y+svg.querySelector('path').getBBox().height-center(dest)-5)<1
 }
 ok(first.lastElementChild.classList.contains('ideaFoot')&&panel.querySelectorAll('.ideaResult').length===1&&!panel.querySelector('.relatedRow'),'one inline result before next section');
 await wait();ok(valid(),'both rows connected to result');
 const before=first.getBoundingClientRect().bottom;
 first.querySelector(':scope > details').open=true;await wait();
 ok(first.getBoundingClientRect().bottom>before+40&&valid(),'arrow follows expanded comments');
 if(window.previewReader)await shot('map');
 db.light=false;openMap(m);showPage('read',1);panel.style.width='540px';await wait();
 ok(valid()&&panel.scrollWidth<=panel.clientWidth+1,'narrow reader');
 panel.style.removeProperty('width');db.light=true;openMap(m);showPage('overview');await wait();
 ok(!panel.querySelector('.readerLines,.ideaFoot,.ideas')&&!panel.innerText.includes(n.text),'overview has no extra section');
 if(window.previewReader)await shot('home');
 showPage('canvas');choose(n);act('read');ok(topic===1&&panel.querySelector('.ideaResult'),'read from selected brace');
 n.free=false;showPage('overview');ok(panel.querySelectorAll('.topic').length===3,'attached brace is not a chapter');
 n.free=true;
 t.studyRole='compare';t.kids[1].kids.push(k.kids.pop());showPage('read',1);await wait();
 ok(panel.querySelector('.block:nth-child(2) .ideaFoot')&&valid(),'across sections');
 db.maps=db.maps.filter(x=>x!==m);db.light=light;openMap(prior)
}

// Keep the requested font in n.size. Store the original geometry, not a
// succession of rounded font sizes, so going back to 100% is lossless.
function rememberBraceSize(n,o){
 if(n.shape!==10||!n.text||n.figure)return;
 const w=n.minW||o.bw,h=n.minH||o.bh;
 if(w>=o.bw-.01&&h>=o.bh-.01)return;
 if(!n.braceBase||o.size>=(n.size||(!o.p?22:16)))n.braceBase=[o.bw,o.bh];
 n.minW=w;n.minH=h;n.wrapW=true
}
function fitBraceLabel(n,root,normal){
 const [bw,bh]=n.braceBase;
 const w=n.minW||bw,h=n.minH||bh;
 const gutter=braceBand+(root?45:36);
 const ratio=Math.min(1,(w-gutter)/Math.max(1,bw-gutter),h/bh);
 const floor=Math.min(8,normal);
 const limit=Math.max(floor,Math.round(normal*ratio*4)/4);
 const test=size=>measure(n,root,size);
 const fits=m=>m.bw<=w+.01&&m.bh<=h+.01;
 let best=test(limit);
 if(fits(best)||limit===floor)return best;
 // Wrapped lines can increase in count. Find the largest fitting quarter pixel.
 let lo=floor*4,hi=Math.round(limit*4)-1;
 best=test(floor);
 while(lo<=hi){
  const mid=(lo+hi)>>1,trial=test(mid/4);
  if(fits(trial)){best=trial;lo=mid+1}else hi=mid-1
 }
 return best
}

async function testBraceScale(ok,shot){
 const previous=map,light=db.light;db.light=true;
 const m=make('Cost behaviour',node('Cost behaviour'));
 const a=loose({text:'Variable costs',size:21,minW:190,minH:72,color:'#8975e9'},135,-108);
 const b=loose({text:'Fixed costs',size:21,minW:190,minH:72,color:'#8975e9'},135,108);
 const n=loose({text:'Used to\n• Plan (budget) costs\n• Control costs\n• Make decisions',size:24,bold:true,shape:10,braceLeft:true,wrapW:true,minW:360,minH:220,color:'#8677dc',braceRefs:[a.id,b.id]},-155,0);
 m.root.kids.push(a,b,n);m.root.dx=455;
 db.maps.push(m);openMap(m);fit();choose(n);
 const box=()=>pos.get(n.id),el=()=>$('n'+n.id),font=()=>parseFloat(getComputedStyle(el().querySelector('.label')).fontSize);
 const fits=()=>{const l=el().querySelector('.label');return l.scrollWidth<=l.clientWidth+1&&l.getBoundingClientRect().height<=el().getBoundingClientRect().height+1};
 const pinned=()=>[a,b].every((src,i)=>{
  const p=braceEndXY(box(),i),q=wirePort(pos.get(src.id),[-1,0]);
  return Math.hypot(p[0]-q[0],p[1]-q[1])<1
 });
 function pull(edge,dx,dy,preview){
  const g=el().querySelector('[data-edge="'+edge+'"]'),r=g.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
  const send=(type,t)=>(t?board:g).dispatchEvent(new PointerEvent('pointer'+type,{button:0,pointerId:11,clientX:x+dx*t*cam.z,clientY:y+dy*t*cam.z,bubbles:true,cancelable:true}));
  send('down',0);send('move',1);if(preview)preview();send('up',1)
 }
 const initial=box().bw;
 ok(pinned()&&font()===24&&fits(),'full-size multiline brace');
 if(window.previewBraceScale)await shot('home');
 let previewSize;
 pull('w',118,0,()=>{previewSize=font();ok(previewSize<24&&fits(),'live font shrink')});
 ok(pinned()&&box().bw<initial-110&&font()===previewSize&&fits(),'scaled font with two ports');
 if(window.previewBraceScale)await shot('map');
 const small=box().size;
 begin(n);ok(parseFloat(getComputedStyle($('editor')).fontSize)===small,'scaled edit field');finish();
 ok(picture(map.root).includes('font-size="'+small+'"'),'scaled SVG export');
 const stored=JSON.parse(writeDB()).maps.find(x=>x.id===m.id).root.kids[2];
 const imported=node(stored.text);readProps(stored,imported);imported.size=stored.size;imported.bold=true;
 ok(imported.braceBase&&layout(imported,true).dict.get(imported.id).size===small,'saved brace sizing');
 undo();ok(font()===24&&pinned(),'undo scale');undo(true);ok(font()===small&&pinned(),'redo scale');
 pull('w',-118,0);ok(font()===24&&pinned(),'restore original font');
 const free=box().n;detachBrace(free,box());choose(free);
 pull('s',0,-73);ok(font()<24&&box().bh<160&&fits(),'height-only shrink');
 undo();choose(box().n);pull('sw',100,-54);ok(font()<24&&fits(),'corner shrink');
 const tiny=measure({...box().n,minW:80,minH:20},false);
 ok(tiny.size===8&&tiny.bh>=tiny.lines.length*8*1.38,'readable minimum');
 act('font:21');ok(font()===21&&!box().n.braceBase,'manual font resets scale');
 db.maps=db.maps.filter(x=>x!==m);db.light=light;openMap(previous)
}
