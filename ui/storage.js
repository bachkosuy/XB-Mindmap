'use strict';
// WebView requests only local objects; the host validates every name.
const localFigure=/^https:\/\/xbfig\.local\/([a-f0-9]{64}\.(?:png|jpg|webp))$/;
const inlineFigure=/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
const waitingAssets=new Map(), treeCache=new WeakMap(), stagedTrees=new Map();
const pendingWrites=[];
let ticketNo=0, navigation=0, readingJob=false, previewEpoch=0, observer;
function assetRequest(op,arg){
 return new Promise((resolve,reject)=>{
  let ticket=String(++ticketNo);
  waitingAssets.set(ticket,{resolve,reject});
  send(op,ticket+':'+arg)
 })
}
function receiveAsset(s){
 let begin=s.indexOf(':')+1,end=s.indexOf(':',begin),key=s.slice(begin,end);
 let waiter=waitingAssets.get(key);waitingAssets.delete(key);
 if(!waiter)return;
 if(s.startsWith('assetError:'))waiter.reject(Error('Không đọc hoặc lưu được dữ liệu sơ đồ hay ảnh.'));
 else waiter.resolve(s.slice(end+1))
}
async function storeFigures(root,external=false){
 const values=all(root).filter(n=>n.figure);
 for(const n of values){
  if(!external&&localFigure.test(n.figure))continue;
  if(typeof n.figure!=='string'||!inlineFigure.test(n.figure))throw Error('Định dạng ảnh không được hỗ trợ.');
  n.figure=await assetRequest('storeImage',n.figure)
 }
}
async function portableTree(root){
 let copy=clone(root),figs=new Map();
 for(const n of all(copy)){
  const key=localFigure.exec(n.figure)?.[1];if(!key)continue;
  if(!figs.has(key))figs.set(key,await assetRequest('image',key));
  n.figure=figs.get(key)
 }
 return copy
}
async function portableSVG(svg){
 const keys=new Set([...svg.matchAll(/<image href="https:\/\/xbfig\.local\/([a-f0-9]{64}\.(?:png|jpg|webp))"/g)].map(m=>m[1]));
 for(const k of keys)svg=svg.replaceAll('<image href="https://xbfig.local/'+k+'"','<image href="'+await assetRequest('image',k)+'"');
 return svg
}
function checkTree(root){
 walk(root,n=>{
   if(typeof n.text!=='string'||!Array.isArray(n.kids)||(n.figure&&!localFigure.test(n.figure)))throw Error('Cấu trúc sơ đồ hoặc đường dẫn ảnh không hợp lệ.')
 });
 return root
}
async function readTree(a){
 if(a.root)return a.root;
 const key=a._xbRoot;
 let root=checkTree(JSON.parse(stagedTrees.get(key)??await assetRequest('tree',key)));
 return a.root||root
}
async function hydrate(a){
 if(!a.root){
  const value=await readTree(a);
  if(!a.root){
   a.root=value;treeCache.set(a,JSON.stringify(value))
  }
 }
}
async function whenLoaded(a,fn){
 const seq=++navigation;
 try{
  await hydrate(a);
  if(seq===navigation&&!document.body.inert&&db.maps.includes(a))fn()
 }catch(e){toast(e.message)}
}
// Each save contains the small catalog and only as-yet-unconfirmed revisions.
// Never mark an edited tree as persisted until the atomic index swap succeeds.
function packet(){
 const index={...db,version:2,maps:[]},parts=[];
 for(const a of db.maps){
  const {root,...meta}=a;
  if(root){
   let raw=JSON.stringify(root);
   if(!a._xbRoot||treeCache.get(a)!==raw){
    if(a._xbRoot)stagedTrees.delete(a._xbRoot);
    a._xbRoot=id().replaceAll('-','');a._xbCount=all(root).length;
    stagedTrees.set(a._xbRoot,raw);
    treeCache.set(a,raw)
   }
   meta._xbRoot=a._xbRoot;meta._xbCount=a._xbCount
  }
  if(!meta._xbRoot)throw Error('Thiếu tệp sơ đồ');
  if(stagedTrees.has(meta._xbRoot))parts.push(meta._xbRoot+stagedTrees.get(meta._xbRoot));
  index.maps.push(meta)
 }
 return [JSON.stringify(index),...parts].join('\n')
}
function pushSave(op){
 let data=writeDB(true);
 pendingWrites.push(data.split('\n').slice(1).map(s=>s.slice(0,32)));
 send(op,data)
}
function savedTrees(success){
 let ids=pendingWrites.shift();
 if(!success||!ids)return;
 for(const key of ids)stagedTrees.delete(key);
 if(testing)return;
 for(let a of db.maps)if(a!==map&&a.root&&treeCache.has(a)&&!stagedTrees.has(a._xbRoot)&&JSON.stringify(a.root)===treeCache.get(a)){
  delete a.root;treeCache.delete(a)
 }
}
function stopCards(){
 previewEpoch++;observer?.disconnect();
 if($('cards'))$('cards').replaceChildren()
}
async function showCards(){
 const epoch=++previewEpoch;
 observer?.disconnect();
 const q=low($('query').value);
 let list=db.maps.filter(a=>view==='trash'?a.trash:!a.trash&&(view==='all'||view==='recent'||view==='star'&&a.star||a.group===view))
   .sort((a,b)=>view==='recent'?b.recent-a.recent:b.time-a.time);
 if(q){
  const hits=[];
  for(const a of list){
   if(epoch!==previewEpoch)return;
   try{if(low(a.title).includes(q)||all(await readTree(a)).some(n=>low(n.text).includes(q)))hits.push(a)}
   catch(e){toast(e.message)}
  }
  if(epoch!==previewEpoch)return;
  list=hits
 }
 $('cards').innerHTML=(!q&&view!=='trash'?'<div class="card blank" data-do="new"><span class="logo">'+ico('plus')+'</span><b>Tạo sơ đồ mới</b></div>':'')+list.map((a,i)=>'<div class="card" data-do="'+(a.trash?'restore':'open')+':'+a.id+'"><div class="preview" data-preview="'+i+'"></div><div class="meta"><div class="grow"><div class="cut"><b>'+esc(a.title)+'</b></div><small>'+(a.root?all(a.root).length:a._xbCount)+' chủ đề  ·  '+new Date(a.time).toLocaleDateString('vi-VN')+'</small></div>'+(a.trash?btn('restore:'+a.id,'undo-2','Khôi phục'):btn('star:'+a.id,'star','Yêu thích','',a.star?'gold':'')+btn('options:'+a.id,'ellipsis','Tùy chọn'))+'</div></div>').join('')+(!list.length?'<p>'+(q?'Không tìm thấy sơ đồ.':'Chưa có sơ đồ ở đây.')+'</p>':'');
 icons();
 const queue=[];let painting=false;
 async function paint(){
  if(painting)return;painting=true;
  while(queue.length&&epoch===previewEpoch){
   const el=queue.shift(),a=list[+el.dataset.preview];
   await new Promise(requestAnimationFrame);
   if(epoch!==previewEpoch)break;
   try{
    const r=await readTree(a);
    if(epoch===previewEpoch)el.innerHTML=picture(all(r).find(t=>t.preview)||r,true)
   }catch(e){el.textContent='Không thể đọc bản xem trước'}
  }
  painting=false
 }
 observer=new IntersectionObserver(entries=>{
  if(epoch!==previewEpoch)return;
  for(const e of entries)if(e.isIntersecting){observer.unobserve(e.target);queue.push(e.target)}
  paint()
 },{root:$('home')});
 document.querySelectorAll('#cards [data-preview]').forEach(el=>observer.observe(el))
}
