'use strict';
// Offsets use the same UTF-16 units as textarea.selectionStart.
function readPhrases(src,n){
 if(!Array.isArray(src.phrases))return;
 let end=0;
 for(const a of src.phrases){
  if(!a||!Number.isInteger(a.start)||!Number.isInteger(a.end)||a.start<end||a.start>=a.end||a.end>n.text.length||typeof a.body!=='string'||!a.body.trim())continue;
  (n.phrases??=[]).push({start:a.start,end:a.end,body:a.body});end=a.end
 }
}
function removeOldNotes(data){
 let dirty=false;
 for(const m of data.maps)walk(m.root,n=>{if(Object.hasOwn(n,'note')){delete n.note;dirty=true}});
 return dirty
}
function shiftPhrases(items,old,next,limit=Infinity){
 if(!items?.length||old===next)return items;
 let a=0,b=old.length,c=next.length;
 while(a<limit&&a<Math.min(b,c)&&old[a]===next[a])a++;
 while(b>a&&c>a&&old[b-1]===next[c-1]){b--;c--}
 const delta=c-b,out=[];
 for(const p of items){
  if(p.end<=a)out.push(p);
  else if(p.start>=b)out.push({...p,start:p.start+delta,end:p.end+delta});
  else if(a>=p.start&&b<=p.end||p.start<a||p.end>b){
   // Keep edits within the marked phrase, never move a deleted phrase to a namesake.
   const inside=a>=p.start&&b<=p.end;
   const start=inside||p.start<a?p.start:c,end=inside||p.end>b?p.end+delta:a;
   if(next.slice(start,end).trim())
    out.push({...p,start,end});
  }
 }
 return out
}
function trackPhrases(input,n){
 let prev=n.text,limit=Infinity,items=n.phrases;
 input.addEventListener('beforeinput',e=>{
  limit=input.selectionStart;
  if(e.inputType==='deleteContentBackward'&&limit===input.selectionEnd)limit=Math.max(0,limit-1)
 });
 input.syncPhrases=()=>{
  items=shiftPhrases(items,prev,input.value,limit);prev=input.value;limit=Infinity;
  return shiftPhrases(items,prev,prev.trim())
 };
 input.addEventListener('input',input.syncPhrases)
}
// Canvas line wrapping adds or replaces whitespace. Match characters in order.
function sourceOffsets(text,display){
 const result=[];let at=0;
 for(let i=0;i<display.length;i++){
  if(/\s/.test(display[i]))continue;
  while(at<text.length&&/\s/.test(text[at]))at++;
  if(display[i]!==text[at])return [];
  result[i]=at++
 }
 return result
}
function phraseHTML(n,display,base=0){
 if(!n.phrases?.length)return esc(display);
 const offsets=sourceOffsets(n.text.slice(base),display);
 let j=0,html='',from=0,start=0,last=0,active=-1;
 function flush(){
  if(active<0)return;
  html+=esc(display.slice(from,start))+'<mark class="phraseMark" data-phrase="'+active+'" data-owner="'+esc(n.id)+'">'+esc(display.slice(start,last))+'</mark>';
  from=last
 }
 offsets.forEach((index,i)=>{
  const at=base+index;
  while(j<n.phrases.length&&n.phrases[j].end<=at)j++;
  const next=j<n.phrases.length&&n.phrases[j].start<=at?j:-1;
  if(next!==active){flush();start=i;active=next}
  last=i+1
 });
 flush();return html+esc(display.slice(from))
}
function phraseLabel(n,display){
 const prefix=labelText(n).length-n.text.length;
 return esc(display.slice(0,prefix))+'<span class="phraseCanvas" data-phrase-text="'+esc(n.id)+'">'+phraseHTML(n,display.slice(prefix))+'</span>'
}
function phraseReader(n,text){
 let offset=labelText(n).length-n.text.length;
 if(!labelText(n).startsWith(text))offset-=labelText(n).length-text.length;
 const prefix=Math.max(0,offset),base=Math.max(0,-offset);
 const lines=text.slice(prefix).split('\n');let i=base;
 return esc(text.slice(0,prefix))+'<span data-phrase-text="'+esc(n.id)+'" data-base="'+base+'">'+lines.map((s,k)=>{
  const html=phraseHTML(n,s,i);i+=s.length+1;
  return k?'\n<span class="subLine">'+html+'</span>':html
 }).join('')+'</span>'
}
const phraseButton=document.createElement('button'),phraseTip=document.createElement('div');
phraseButton.id='phraseButton';phraseButton.textContent='Ghi chú';phraseTip.id='phraseTip';
phraseButton.hidden=phraseTip.hidden=true;document.body.append(phraseButton,phraseTip);
function hidePhrases(){phraseTip.hidden=phraseButton.hidden=true}
function placePhrase(el,r,above){
 el.hidden=false;
 el.style.left=Math.max(6,Math.min(innerWidth-el.offsetWidth-6,r.left))+'px';
 const up=r.top-el.offsetHeight-7,down=r.bottom+7;
 el.style.top=Math.max(6,Math.min(innerHeight-el.offsetHeight-6,(above&&up>=6||down+el.offsetHeight>innerHeight)?up:down))+'px'
}
function phraseSelection(){
 if(dialog.open||!map)return;
 const input=$('editor');
 if(edit&&input&&input.selectionStart!==input.selectionEnd){
  const offset=input.value.length-input.value.trimStart().length;
  return {n:edit,start:input.selectionStart-offset,end:input.selectionEnd-offset,r:input.getBoundingClientRect(),text:input.value.trim()}
 }
 const s=getSelection();if(!['canvas','read'].includes(page)||!s.rangeCount||s.isCollapsed)return;
 const range=s.getRangeAt(0),el=(s.anchorNode?.nodeType===1?s.anchorNode:s.anchorNode?.parentElement)?.closest('[data-phrase-text]');
 if(!el||!el.contains(range.startContainer)||!el.contains(range.endContainer))return;
 const n=get(el.dataset.phraseText);if(!n)return;
 const pre=document.createRange();pre.selectNodeContents(el);pre.setEnd(range.startContainer,range.startOffset);
 const pos=pre.toString().length;
 if(el.classList.contains('phraseCanvas')){
  const offsets=sourceOffsets(n.text,el.textContent).slice(pos,pos+range.toString().length).filter(Number.isInteger);
  if(!offsets.length)return;
  return {n,start:offsets[0],end:offsets.at(-1)+1,r:range.getBoundingClientRect(),text:n.text}
 }
 const start=+el.dataset.base+pos;
 return {n,start,end:start+range.toString().length,r:range.getBoundingClientRect(),text:n.text}
}
function selectionButton(){
 phraseButton.hidden=true;
 const a=phraseSelection();
 if(a&&!a.n.locked&&a.text.slice(Math.max(0,a.start),a.end).trim()){
  phraseTip.hidden=true;placePhrase(phraseButton,a.r,true)
 }
}
function annotateSelection(){
 const a=phraseSelection();if(!a)return;
 let {n,start,end,text}=a;
 start=Math.max(0,start);end=Math.min(text.length,end);
 while(start<end&&/\s/.test(text[start]))start++;
 while(end>start&&/\s/.test(text[end-1]))end--;
 if(start>=end)return;
 finish();getSelection().removeAllRanges();hidePhrases();
 if(n.text===text)openPhrase(n,start,end)
}
function openPhrase(n,start,end){
 if(dialog.open||n.locked||get(n.id)!==n)return;
 const old=n.phrases?.find(p=>p.start<end&&p.end>start);
 if(old&&(old.start!==start||old.end!==end))return toast('Cụm này trùng một phần ghi chú đã có. Hãy chọn lại hoặc bấm vào chữ đã tô.');
 function commit(body){
  if(get(n.id)!==n)return;
  before();
  const list=(n.phrases||[]).filter(p=>p!==old);
  if(body)list.push({start,end,body});
  if(list.length)n.phrases=list.sort((a,b)=>a.start-b.start);else delete n.phrases;
  changed();
  if(page==='read'){
   const el=$('atlas').querySelector('article'),y=el.scrollTop,scroll=$('atlas').scrollTop;
   showPage('read',topic);$('atlas').querySelector('article').scrollTop=y;$('atlas').scrollTop=scroll
  }
 }
 hidePhrases();stopPeek();
 modal(old?'Sửa ghi chú':'Ghi chú','<div class="phraseQuote">'+esc(n.text.slice(start,end))+'</div><textarea id="value" required placeholder="Nhập ghi chú…">'+esc(old?.body)+'</textarea>',v=>{
  if(!v){$('value').focus();return false}
  if(v!==old?.body)commit(v)
 });
 $('value').onkeydown=e=>{if(e.ctrlKey&&e.key==='Enter'&&!e.isComposing){e.preventDefault();dialog.querySelector('form').requestSubmit()}};
 if(old){
  const del=document.createElement('button');del.type='button';del.id='removePhrase';del.textContent='Xóa ghi chú';
  del.onclick=()=>{commit('');dialog.close()};dialog.querySelector('.actions').prepend(del)
 }
}
phraseButton.onpointerdown=e=>{e.preventDefault();e.stopPropagation()};
phraseButton.onclick=annotateSelection;
document.addEventListener('selectionchange',selectionButton);
document.addEventListener('select',selectionButton,true);
document.addEventListener('pointerup',()=>requestAnimationFrame(selectionButton));
document.addEventListener('pointerover',e=>{
 const mark=e.target.closest('.phraseMark');phraseTip.hidden=true;
 if(!mark||edit||dialog.open||drag||hand||pending||!phraseButton.hidden)return;
 const item=get(mark.dataset.owner)?.phrases?.[+mark.dataset.phrase];if(!item)return;
 stopPeek();phraseTip.textContent=item.body;placePhrase(phraseTip,mark.getBoundingClientRect(),false)
});
document.addEventListener('pointerout',e=>{if(e.target.closest('.phraseMark'))phraseTip.hidden=true});
document.addEventListener('pointerdown',e=>{
 if(e.target===phraseButton)return;
 hidePhrases();
 if(e.target.closest('.node .phraseMark,.node.chosen .phraseCanvas')&&!hand&&!spaced&&!pending&&!connecting&&!framed()&&!e.altKey&&!e.ctrlKey&&!e.shiftKey&&e.button===0)e.stopPropagation()
},true);
document.addEventListener('click',e=>{
 const mark=e.target.closest('.phraseMark');
 if(!mark||hand||pending||spaced||!getSelection().isCollapsed)return;
 const n=get(mark.dataset.owner),p=n?.phrases?.[+mark.dataset.phrase];
 if(p)openPhrase(n,p.start,p.end)
});
window.addEventListener('scroll',hidePhrases,true);
window.addEventListener('resize',hidePhrases);
window.addEventListener('blur',hidePhrases);
function testPhrases(ok){
 const oldMap=map,n=node('price sensitivity and price sensitivity'),chapter=node('2.1. Buyers',[n]);
 n.note='old';n.comments=['unchanged'];
 const tmp=make('Phrases',node('Root',[chapter]));
 ok(removeOldNotes({maps:[tmp]})&&!n.note&&n.comments[0]==='unchanged','legacy notes');
 create(tmp,false);choose(n);
 const canvas=$('n'+n.id).querySelector('.phraseCanvas'),r=document.createRange(),selText=getSelection();
 r.selectNodeContents(canvas);selText.removeAllRanges();selText.addRange(r);
 ok(phraseSelection()?.end===n.text.length,'canvas selection');
 const ctrlCopy=()=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'c',ctrlKey:true,bubbles:true,cancelable:true}));
 ctrlCopy();ok(testClipboard===n.text,'copy wrapped text');selText.removeAllRanges();begin(n);$('editor').setSelectionRange(22,39);selectionButton();
 ok(!phraseButton.hidden,'phrase selection');
 phraseButton.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}));
 phraseButton.click();
 const submit=v=>{$('value').value=v;dialog.querySelector('form').requestSubmit()};
 submit('Độ nhạy về giá');
 const mark=()=>$('n'+n.id).querySelector('mark');
 const highlight=document.createRange();highlight.selectNodeContents(mark());
 selText.removeAllRanges();selText.addRange(highlight);ctrlCopy();
 ok(testClipboard==='price sensitivity'&&buffer.text===testClipboard,'copy exact phrase');
 selText.removeAllRanges();
 ok(n.phrases[0].start===22&&mark().textContent.replace(/\s/g,'')==='pricesensitivity','repeated phrase');
 mark().dispatchEvent(new PointerEvent('pointerover',{bubbles:true}));
 ok(!phraseTip.hidden&&phraseTip.textContent==='Độ nhạy về giá','phrase hover');
 mark().click();submit('Độ nhạy giá');
 begin(n);$('editor').value='A '+n.text;finish();
 ok(n.phrases[0].start===24&&n.phrases[0].body==='Độ nhạy giá','phrase edit');
 showPage('read',0);
 const el=$('atlas').querySelector('[data-phrase-text="'+n.id+'"]');
 const range=document.createRange();range.setStart(el.firstChild,2);range.setEnd(el.firstChild,7);
 const selection=getSelection();selection.removeAllRanges();selection.addRange(range);ctrlCopy();ok(testClipboard==='price','copy reader');selectionButton();phraseButton.click();submit('Giá');
 ok(n.phrases.length===2&&$('atlas').querySelectorAll('mark').length===2,'reader selection');
 showPage('canvas');mark().click();$('removePhrase').click();
 ok(n.phrases.length===1&&n.phrases[0].start===24,'phrase delete');
 undo();ok(get(n.id).phrases.length===2,'phrase undo');
 importRoot(clone(map.root));ok(map.root.kids[0].kids[0].phrases.length===2,'phrase import');
 db.maps=db.maps.filter(m=>m!==map&&m!==tmp);openMap(oldMap)
}

