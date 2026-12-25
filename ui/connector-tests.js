'use strict';
async function testConnectors(ok,shot){
 const old=map;
 let m=make('Đường nối',node('Dự án',[node('Kế hoạch'),node('Thực hiện'),node('Đánh giá')]));
 db.maps.push(m);openMap(m);
 let [a,b,c]=m.root.kids;
 a.dx=b.dx=c.dx=125;a.dy=-86;c.dy=86;render();fit();
 const xy=([x,y])=>{let r=board.getBoundingClientRect();return [r.left+cam.x+x*cam.z,r.top+cam.y+y*cam.z]};
 const at=pt=>document.elementFromPoint(...xy(pt));
 function pointer(el,op,pt,shiftKey=false){
  let [clientX,clientY]=xy(pt);el.dispatchEvent(new PointerEvent('pointer'+op,{bubbles:true,clientX,clientY,button:0,shiftKey,pointerId:4}))
 }
 function click(w,shift=false){
  let el=at(w.mid);ok(el?.closest('[data-wire]')===w.el,'hit '+w.type+' '+el?.tagName);
  pointer(el,'down',w.mid,shift);pointer(board,'up',w.mid)
 }
 let k='b:'+a.id;
 click(wireIndex.get(k));ok(singleWire()?.key===k&&!$('wireHandles').hidden,'select connector');
 for(let t of ['line','elbow','rounded','smooth','rounded']){
  bar.querySelector('[data-do="edge:type:'+t+'"]').click();
  ok(singleWire()?.type===t,'route '+t)
 }
 act('edge:color:#35cbb2');act('edge:width:4');act('edge:pattern:dash');act('edge:arrow:both');
 act('edge:label');$('value').value='Ưu tiên & <A>';dialog.querySelector('form').requestSubmit();
 let svg=picture(m.root);
 ok(svg.includes('Ưu tiên &amp; &lt;A&gt;')&&svg.includes('stroke-width="4"')&&svg.includes('Q')&&!svg.includes('wireHit'),'styled export');
 let mid=singleWire().mid,end=[mid[0]-32,mid[1]-30];
 pointer(at(mid),'down',mid);pointer(board,'move',end);pointer(board,'up',end);
 ok(Math.abs(a.branchBend[0]+32)<.01&&Math.abs(singleWire().mid[1]-end[1])<.01,'move bend');
 await shot('map');
 act('edge:reset');ok(!a.branchBend&&a.branchStyle.type==='rounded','reset bend');
 click(wireIndex.get('b:'+b.id),true);act('edge:width:6');
 ok(selectedWires.size===2&&b.branchStyle.width===6&&a.branchStyle.width===6,'multi edit');
 pick([],[k]);
 function dragPort(end,target,abort=false){
  let w=singleWire(),pt=end==='start'?w.A:w.B,el=at(pt);
  ok(el?.dataset.port===end,'handle '+end);
  pointer(el,'down',pt);pointer(board,'move',target);
  if(abort)cancelRegion();else pointer(board,'up',target)
 }
 let box=pos.get(a.id);
 dragPort('end',[box.x,box.y+box.h/2-4]);
 ok(a.branchStyle.end[1]===1,'side snap');
 box=pos.get(c.id);
 dragPort('start',[box.x,box.y],true);ok(!a.hideWire&&!portPreview,'cancel');
 dragPort('start',[box.x,box.y]);
 ok(a.hideWire&&c.links.includes(a.id)&&parent(a)===m.root&&singleWire().style.label,'reconnect without reparenting');
 let linked=singleWire().key;
 undo();ok(!get(a.id).hideWire&&singleWire().key===k,'wire undo');
 undo(true);ok(singleWire().key===linked,'wire redo');
 box=pos.get(b.id);dragPort('end',[box.x,box.y]);
 ok(get(c.id).links.includes(b.id)&&!get(c.id).linkStyles[a.id],'reconnect end');
 act('edge:type:line');act('edge:pattern:dot');act('edge:color:#ff786c');
 let copied=renew(m.root);ok(copied.kids[2].linkStyles[copied.kids[1].id].pattern==='dot','clone wire');
 importRoot(JSON.parse(JSON.stringify(m.root)));
 let [u,v,z]=map.root.kids;
 ok(z.linkStyles[v.id].color==='#ff786c'&&z.links.includes(v.id)&&u.hideWire,'JSON round trip');
 pick([],['l:'+z.id+':'+v.id]);act('delete');
 ok(!z.links.length&&!z.linkStyles[v.id]&&pos.size===4,'safe delete');
 choose(u);act('restoreWire');ok(wireIndex.has('b:'+u.id),'restore wire');
 act('placeShape:17');
 let start=[-215,-145],finish=[-88,-95];
 pointer(board,'down',start);pointer(board,'move',finish);pointer(board,'up',finish);
 ok(singleWire()?.line&&singleWire().type==='line','draw standalone');
 let line=singleWire().line;
 let point=singleWire().mid.map((v,i)=>(v+line.start[i])/2);
 pointer(at(point),'down',point);pointer(board,'move',[point[0]+20,point[1]]);pointer(board,'up',[point[0]+20,point[1]]);
 ok(Math.abs(line.start[0]-start[0]-20)<.01,'translate standalone');
 act('edge:type:smooth');act('edge:width:4');
 box=pos.get(z.id);dragPort('end',[box.x,box.y]);
 ok(line.end===z.id,'dock free end');
 dragPort('end',finish);ok(Array.isArray(line.end),'detach free end');
 act('dup');ok(map.root.lines.length===2&&singleWire().line.style.width===4,'duplicate line');
 act('copy');act('paste');ok(map.root.lines.length===3,'paste line');
 act('delete');ok(map.root.lines.length===2,'delete standalone');
 pick([z.id],[...wireIndex.values()].filter(w=>w.line).map(w=>w.key));
 act('dup');ok(map.root.lines.length===4&&selectedWires.size===2,'duplicate mixed group');
 act('delete');ok(map.root.lines.length===2,'remove mixed group');
 let copy=renew(map.root);ok(copy.lines.length===2&&copy.lines[0].id!==line.id,'clone lines');
 act('placeShape:17');pointer(board,'down',start);pointer(board,'move',finish);cancelRegion();ok(!pending&&!drag&&!$('sketch').firstChild,'cancel draw');
 let previous=map;
 importRoot(JSON.parse(JSON.stringify(map.root)));
 ok(map.root.lines.length===2&&[...wireIndex.values()].filter(w=>w.line).length===2,'standalone import');
 db.maps=db.maps.filter(t=>t!==previous);
 db.maps=db.maps.filter(t=>t!==map&&t!==m);openMap(old)
}

