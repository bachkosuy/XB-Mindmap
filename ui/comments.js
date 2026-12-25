'use strict';
const peek=document.createElement('section');
peek.id='commentPeek';peek.hidden=true;peek.setAttribute('aria-label','Bình luận');document.body.append(peek);
let hoverClock,leaveClock,hoverTarget=null;
function stopPeek(){
 clearTimeout(hoverClock);clearTimeout(leaveClock);
 peek.hidden=true;hoverTarget=null
}
function leavePeek(){
 clearTimeout(leaveClock);
 if(peek.hidden)stopPeek();
 else leaveClock=setTimeout(stopPeek,320)
}
function commentItems(n,preview=false){
 return (n.comments||[]).map((s,i)=>{
  let label='Sửa bình luận '+(i+1);
  let attr=preview?'data-do="editComment:'+esc(n.id)+':'+i+'"':'data-edit="'+i+'"';
  return '<div class="commentItem"><div class="commentRow"><span>Bình luận '+(i+1)+'</span><button type="button" '+attr+' aria-label="'+label+'" class="commentEdit">'+ico('pencil')+'Sửa</button></div><div class="peekLine" dir="auto">'+esc(s)+'</div></div>'
 }).join('')
}
function showPeek(el){
 if(!el?.isConnected||drag||edit||dialog.open||!menu.hidden||!map||penDrag||page!=='canvas')return stopPeek();
 const n=get(el.dataset.id);
 if(!n?.comments?.length)return stopPeek();
 hoverTarget=el;
 peek.innerHTML='<div class="peekTitle">'+ico('messages-square')+'<strong>Bình luận</strong><span>'+n.comments.length+'</span>'+btn('comments:'+n.id,'plus','Thêm bình luận','Thêm','commentEdit')+'</div><div class="commentStream" tabindex="0" aria-label="Nội dung bình luận">'+commentItems(n,true)+'</div>';
 peek.hidden=false;icons();
 const r=el.getBoundingClientRect(),gap=9,pad=10;
 const w=peek.offsetWidth,h=peek.offsetHeight;
 let x=r.right+gap,y=r.top;
 if(x+w>innerWidth-pad){
  x=r.left-w-gap;
  if(x<pad){
   x=r.left+(r.width-w)/2;y=r.bottom+gap;
   if(y+h>innerHeight-pad)y=r.top-h-gap;
   if(y<pad){
    x=r.left>innerWidth-r.right?pad:innerWidth-w-pad;y=r.top
   }
  }
 }
 peek.style.left=clamp(x,pad,innerWidth-w-pad)+'px';
 peek.style.top=clamp(y,pad,innerHeight-h-pad)+'px'
}
document.addEventListener('pointerover',e=>{
 if(e.target.closest('.phraseMark'))return stopPeek();
 if(peek.contains(e.target)||hoverTarget?.contains(e.target)){clearTimeout(leaveClock);return}
 const el=e.target.closest?.('.node');
 if(!el?.querySelector('.bubble')||dialog.open||page!=='canvas')return;
 stopPeek();hoverTarget=el;hoverClock=setTimeout(()=>showPeek(el),230)
});
document.addEventListener('pointerout',e=>{
 if(!hoverTarget||(!hoverTarget.contains(e.target)&&!peek.contains(e.target)))return;
 let to=e.relatedTarget;
 if(to instanceof Node&&(hoverTarget.contains(to)||peek.contains(to)))return;
 leavePeek()
});
for(let ev of ['wheel','pointerdown','keydown'])document.addEventListener(ev,e=>{
 if(peek.contains(e.target)){clearTimeout(leaveClock);return}
 stopPeek()
},true);
peek.addEventListener('keydown',e=>{
 e.stopPropagation();
 if(e.key==='Escape'){e.preventDefault();stopPeek()}
});
window.addEventListener('blur',stopPeek);window.addEventListener('resize',stopPeek);

function readComments(n){
 if(!n.comments?.length)return '';
 return '<details data-thread="'+esc(n.id)+'"><summary>'+n.comments.length+' bình luận</summary>'+
 n.comments.map((s,i)=>'<div class="readComment"><div class="peekLine" dir="auto">'+esc(s)+'</div>'+
 btn('editComment:'+n.id+':'+i,'pencil','Sửa bình luận '+(i+1),'Sửa','commentEdit')+'</div>').join('')+'</details>'
}
function commitComments(n,fn){
 before();fn();changed();
 if(page==='read'){
  const details=Array.from($('atlas').querySelectorAll('[data-thread]')).find(el=>el.dataset.thread===n.id);
  if(details){
   let open=details.open;
   details.outerHTML=readComments(n).replace('<details ',open?'<details open ':'<details ')
   icons()
  }
 }
}
function openThread(n,index=-1){
 if(!n||dialog.open||!Number.isInteger(index)||index< -1||(index!==-1&&typeof n.comments?.[index]!=='string'))return;
 stopPeek();
 let active=index,draft='',scroll=0,fromList=index<0;
 let markup='<div class="commentContext cut">'+esc(n.text||'Chủ đề')+'</div>'+
  '<div id="commentList" class="commentStream"></div>'+
  '<label id="commentLabel" for="value"></label><textarea id="value" required placeholder="Viết bình luận cá nhân…"></textarea>'+
  '<small id="commentHelp">Ctrl + Enter để lưu</small>';
 modal('Bình luận',markup,()=>{
  if(!input.value.trim()){input.setCustomValidity('Nhập nội dung bình luận trước khi lưu.');input.reportValidity();return false}
  const text=input.value.trim();
  if(active<0)commitComments(n,()=>{(n.comments??=[]).push(text)});
  else{
   if(text!==n.comments[active])commitComments(n,()=>{n.comments[active]=text});
   if(fromList){showList();return false}
  }
 },'Thêm');
 const form=dialog.querySelector('form'),input=$('value'),list=$('commentList'),title=form.querySelector('h2');
 const saveButton=form.querySelector('.primary'),actions=form.querySelector('.actions');
 const removeLast=document.createElement('button');
 removeLast.type='button';removeLast.className='removeLast';removeLast.textContent='Xóa dòng cuối';
 removeLast.onclick=()=>{if(active<0&&n.comments?.length){commitComments(n,()=>n.comments.pop());showList(true)}};
 actions.prepend(removeLast);
 input.oninput=()=>input.setCustomValidity('');
 function focusText(text){
  input.setCustomValidity('');input.value=text;input.focus();input.setSelectionRange(text.length,text.length);
  input.scrollTop=0
 }
 function showList(refresh=false){
  if(refresh){draft=input.value;scroll=list.scrollTop}
  active=-1;form.classList.remove('editingComment');
  title.textContent='Bình luận';$('commentLabel').textContent='Bình luận mới';saveButton.textContent='Thêm';
  list.innerHTML=commentItems(n);list.hidden=removeLast.hidden=!n.comments?.length;
  icons();list.scrollTop=scroll;focusText(draft)
 }
 function showEdit(i){
  if(fromList){draft=input.value;scroll=list.scrollTop}
  active=i;form.classList.add('editingComment');
  title.textContent='Sửa bình luận';$('commentLabel').textContent='Bình luận '+(i+1)+' / '+n.comments.length;
  list.hidden=removeLast.hidden=true;saveButton.textContent='Lưu thay đổi';
  focusText(n.comments[i])
 }
 list.onclick=e=>{const b=e.target.closest('[data-edit]');if(b)showEdit(Number(b.dataset.edit))};
 $('dismiss').onclick=()=>{if(fromList&&active>=0)showList();else dialog.close()};
 form.onkeydown=e=>{
  if(e.key==='Escape'&&active>=0&&fromList){e.preventDefault();showList()}
  if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();if(!e.repeat)form.requestSubmit()}
 };
 if(fromList)showList();else showEdit(index)
}

