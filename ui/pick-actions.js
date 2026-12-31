'use strict';
function packRegion(){
 const list=selectedNodes(),ids=new Set(list.map(n=>n.id));
 if(!list.length){toast('Chọn cả hai ô để sao chép đường nối');return}
 let items=[];
 function collect(n){
  let item;
  if(ids.has(n.id)){
   let o=pos.get(n.id);item=clone({...n,kids:[]});
   delete item.lines;item.links=(n.links||[]).filter(to=>ids.has(to));delete item.preview;
   delete item.shiftX;delete item.shiftY;
   if(!o.p||!ids.has(o.p.n.id)){
    item.free=true;item.dx=o.x;item.dy=o.y;
    delete item.hideWire;delete item.branchBend;items.push(item)
   }
  }
  for(let k of n.kids){let child=collect(k);if(item&&child&&!child.free)item.kids.push(child)}
  return item
 }
 collect(map.root);
 let lines=[];
 for(let key of selectedWires){
  let w=wireIndex.get(key);
  if(!w?.line)continue;
  let line=clone(w.line);
  if(!ids.has(line.start))line.start=w.A;
  if(!ids.has(line.end))line.end=w.B;
  lines.push(line)
 }
 return {region:true,items,lines,points:list.map(n=>{let o=pos.get(n.id);return [n.id,o.x,o.y]})}
}
function pasteRegion(data){
 if(!data)return;
 if(map.root.locked)return toast('Chủ đề trung tâm đang khóa');
 let items=clone(data.items),ids=new Map(),targets=new Map();
 for(let item of items)walk(item,n=>{let key=id();ids.set(n.id,key);n.id=key});
 for(let item of items)walk(item,n=>remapLinks(n,ids));
 let dx=36/cam.z,dy=36/cam.z;
 for(let [id,x,y] of data.points)targets.set(ids.get(id),{x:x+dx,y:y+dy});
 let lines=remapLines(clone(data.lines||[]),ids),lineIds=new Set(lines.map(l=>l.id));
 for(let l of lines)for(let p of [l.start,l.end])if(Array.isArray(p)){p[0]+=dx;p[1]+=dy}
 before();if(lines.length)(map.root.lines??=[]).push(...lines);map.root.kids.push(...items);keepPositions(targets);
 clearRegion();let keys=[...targets.keys()];sel=keys.shift();extras=new Set(keys);boxed=true;changed();
 pick(new Set(targets.keys()),[...wireIndex.values()].filter(w=>lineIds.has(w.line?.id)||targets.has(w.from)&&targets.has(w.to)).map(w=>w.key))
}
function groupActions(op,x,y){
 if(op==='restoreWire'&&current()&&!current().locked){before();delete current().hideWire;delete current().branchBend;changed();return true}
 if(op==='paste'&&buffer?.wireCopy){pasteLines(buffer.wireCopy);return true}
 if(!sel&&selectedWires.size&&['dup','copy','cut'].includes(op)){
  if(op==='dup')pasteLines(copyLines());
  else {buffer={wireCopy:copyLines()};writeXBText('Đường nối');if(op==='cut')removeRegion();else toast('Đã sao chép đường nối')}
  return true
 }
 if(op==='paste'&&buffer?.region){pasteRegion(buffer);return true}
 if(!framed())return false;
 switch(op){
  case 'unselect':choose(null);break;
  case 'delete':case 'keep':removeRegion();break;
  case 'dup':pasteRegion(packRegion());break;
  case 'copy':case 'cut':{
   let data=packRegion();if(!data)break;
   buffer=data;writeXBText(data.items.flatMap(item=>all(item).map(labelForCopy)).filter(Boolean).join('\n')||'Vùng chọn');if(op==='cut')removeRegion();else toast('Đã sao chép '+data.points.length+' đối tượng');break
  }
  case 'resetBends':{
   let routes=movableWires(new Map());if(routes.length){before();for(let r of routes)writeBend(r,0,0);changed()}break
  }
  case 'context':groupMenu(x,y);break;
  default:return false
 }
 return true
}
function groupMenu(x,y){
 let options=sel?item('copy','copy','Sao chép vùng chọn','Ctrl C')+item('dup','copy-plus','Nhân đôi','Ctrl D')+item('alignment','align-start-vertical','Căn chỉnh')+item('layers','layers','Sắp xếp lớp'):'';
 popup(options+item('delete','trash-2','Xóa vùng chọn','Del')+item('unselect','x','Bỏ chọn','Esc'),x,y)
}
