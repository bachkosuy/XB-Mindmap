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
function shiftPhrases(items,old,next,limit=Infinity,cutEnd){
 if(!items?.length||old===next)return items;
 let a=0,b=old.length,c=next.length;
 while(a<limit&&a<Math.min(b,c)&&old[a]===next[a])a++;
 while(b>(cutEnd??a)&&c>a&&old[b-1]===next[c-1]){b--;c--}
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
 let prev=n.text,limit=Infinity,items=n.phrases,styles=n.formats,cutEnd;
 input.addEventListener('beforeinput',e=>{
  limit=input.selectionStart;cutEnd=input.selectionEnd>limit?input.selectionEnd:undefined;
  if(e.inputType==='deleteContentBackward'&&limit===input.selectionEnd)limit=Math.max(0,limit-1)
 });
 input.syncPhrases=()=>{
  styles=shiftFormats(styles,prev,input.value,limit,cutEnd);
  items=shiftPhrases(items,prev,input.value,limit,cutEnd);prev=input.value;limit=Infinity;cutEnd=undefined;
  return shiftPhrases(items,prev,prev.trim())
 };
 input.syncFormats=()=>shiftFormats(styles,prev,prev.trim());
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
function markedHTML(n,display,base=0){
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
function hidePhrases(){phraseTip.hidden=phraseBar.hidden=phraseButton.hidden=true}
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
 phraseBar.hidden=phraseButton.hidden=true;
 const a=phraseSelection();
 if(a&&!a.n.locked&&a.text.slice(Math.max(0,a.start),a.end).trim()){
  phraseTip.hidden=true;phraseButton.hidden=false;
  const input=$('editor');
  if(edit)input.syncPhrases();
  for(const b of phraseBar.querySelectorAll('button[data-inline]:not([data-inline="edit"])')){
   b.setAttribute('aria-pressed',String(allStyled(a.n,b.dataset.inline,Math.max(a.start,0),Math.min(a.text.length,a.end),edit?input.syncFormats()||[]:a.n.formats)))
  }
  placePhrase(phraseBar,a.r,true)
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
 if(phraseBar.contains(e.target))return;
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


// Offsets are UTF-16, the same as the native editor and phrase notes.
// Different attributes can overlap. For a single attribute intervals are disjoint.
const inlineKeys=['bold','italic','underline'];
function relistText(n,lines,updated){
 const out=updated.split('\n');
 let at=0;
 for(let i=0;i<lines.length;i++){
  const old=lines[i],line=out[i];
  if(old!==line){
   const next=n.text.slice(0,at)+line+n.text.slice(at+old.length);
   n.formats=shiftFormats(n.formats,n.text,next,at);
   n.phrases=shiftPhrases(n.phrases,n.text,next,at);
   n.text=next
  }
  at+=line.length+1
 }
}
function readFormats(src,n){
 if(!Array.isArray(src.formats))return;
 const ends={};
 for(const {key,start,end,on} of src.formats.filter(Boolean)){
  if(!inlineKeys.includes(key)||typeof on!=='boolean'||!Number.isInteger(start)||!Number.isInteger(end)||start<(ends[key]||0)||start>=end||end>n.text.length)continue;
  (n.formats??=[]).push({key,start,end,on});ends[key]=end
 }
}
function shiftFormats(items,old,next,limit=Infinity,cutEnd){
 if(!items?.length||old===next)return items;
 let a=0,b=old.length,c=next.length;
 while(a<Math.min(b,c,limit)&&old[a]===next[a])a++;
 while(b>(cutEnd??a)&&c>a&&old[b-1]===next[c-1]){b--;c--}
 const out=[],delta=c-b;
 for(const p of items){
  if(p.end<=a)out.push(p);
  else if(p.start>=b)out.push({...p,start:p.start+delta,end:p.end+delta});
  else {
   const covers=p.start<=a&&p.end>=b;
   const start=p.start<a?p.start:covers?a:c;
   const end=p.end>b?p.end+delta:covers?c:a;
   if(end>start)out.push({...p,start,end})
  }
 }
 return out.length?out:undefined
}
function baseStyle(n,key){return !!n[key]||key==='bold'&&n===map.root}
function allStyled(n,key,start,end,items=n.formats){
 let i=start;
 for(const p of items||[]){
  if(p.key!==key||p.end<=i||p.start>=end)continue;
  if(!p.on||p.start>i&&!baseStyle(n,key))return false;
  i=p.end
 }
 return i>=end||baseStyle(n,key)
}
function setRangeStyle(n,key,start,end){
 const on=!allStyled(n,key,start,end),out=[];
 for(const p of n.formats||[]){
  if(p.key!==key||p.start>=end||p.end<=start)out.push(p);
  else {
   if(p.start<start)out.push({...p,end:start});
   if(p.end>end)out.push({...p,start:end})
  }
 }
 if(on!==baseStyle(n,key))out.push({key,start,end,on});
 if(out.length)n.formats=out.sort((a,b)=>a.start-b.start);else delete n.formats
}
function clearRangeStyle(n,key){
 if(!n.formats)return;
 n.formats=n.formats.filter(p=>p.key!==key);
 if(!n.formats.length)delete n.formats
}
// Split only at style boundaries. Never insert untrusted text as markup.
function richDisplay(n,display,base=0,svg=false){
 const offsets=sourceOffsets(n.text.slice(base),display),runs=[];
 for(const p of n.formats||[]){
  if(p.end<=base)continue;
  const start=offsets.findIndex(x=>x>=p.start-base);
  if(start<0||offsets[start]>=p.end-base)continue;
  let end=start+1;
  for(let i=end;i<offsets.length;i++){
   if(offsets[i]>=p.end-base)break;
   if(offsets[i]!=null)end=i+1
  }
  runs.push({...p,start,end})
 }
 const cuts=[...new Set([0,display.length,...runs.flatMap(p=>[p.start,p.end])])].sort((a,b)=>a-b);
 let html='';
 for(let i=1;i<cuts.length;i++){
  const from=cuts[i-1],to=cuts[i],str=display.slice(from,to);
  const attrs=Object.fromEntries(runs.filter(p=>p.start<=from&&p.end>=to).map(p=>[p.key,p.on]));
  let style='';
  if('bold' in attrs)style+='font-weight:'+(attrs.bold?700:400)+';';
  if('italic' in attrs)style+='font-style:'+(attrs.italic?'italic':'normal')+';';
  if(attrs.underline??n.underline)style+='text-decoration:underline'+(n.strike?' line-through':'')+';';
  const body=svg?esc(str):markedHTML(n,str,base+(offsets.slice(from,to).find(Number.isInteger)??0));
  const tag=svg?'tspan':'span';
  html+=style?'<'+tag+' style="'+style+'">'+body+'</'+tag+'>':body
 }
 return html
}
function phraseHTML(n,display,base=0){
 return n.formats?.length?richDisplay(n,display,base):markedHTML(n,display,base)
}
function exportLines(n,lines){
 if(!n.formats?.length)return lines.map(esc);
 const display=lines.join('\n'),offsets=sourceOffsets(n.text,display.slice(labelText(n).length-n.text.length));
 let prefix=labelText(n).length-n.text.length,at=0;
 return lines.map((s,i)=>{
  const pre=i===0?prefix:0;
  const start=offsets.slice(at,at+s.length-pre).find(Number.isInteger)??0;
  at+=s.length-pre+1;
  return esc(s.slice(0,pre))+richDisplay(n,s.slice(pre),start,true)
 })
}
function redrawText(){
 const reading=page==='read',y=$('atlas').scrollTop;
 changed();
 if(reading){showPage('read',topic);$('atlas').scrollTop=y}
}
function selectInline(n,start,end){
 const el=page==='read'?[...$('atlas').querySelectorAll('[data-phrase-text]')].find(el=>el.dataset.phraseText===n.id):$('n'+n.id)?.querySelector('.phraseCanvas');
 if(!el)return;
 if(page==='read'){start-=+el.dataset.base;end-=+el.dataset.base}
 else{
  const offsets=sourceOffsets(n.text,el.textContent);
  start=offsets.findIndex(v=>v>=start);
  end=offsets.findLastIndex(v=>v<end)+1
 }
 if(start<0||end<=start)return;
 const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),range=document.createRange();
 let node,at=0;
 while(node=walk.nextNode()){
  const stop=at+node.length;
  if(start>=at&&start<stop)range.setStart(node,start-at);
  if(end>at&&end<=stop){
   range.setEnd(node,end-at);
   const sel=getSelection();sel.removeAllRanges();sel.addRange(range);selectionButton();return
  }
  at=stop
 }
}
function inlineAction(key,part=phraseSelection()){
 if(!part||part.n.locked||dialog.open)return false;
 let {n,start,end,text}=part;
 start=Math.max(0,start);end=Math.min(text.length,end);
 while(start<end&&/\s/.test(text[start]))start++;
 while(end>start&&/\s/.test(text[end-1]))end--;
 if(start>=end)return false;
 finish();getSelection().removeAllRanges();hidePhrases();hide();
 if(n.text!==text||n!==get(n.id))return true;
 if(key==='edit'){
  modal('Sửa phần đã chọn','<textarea id="value" rows="3" spellcheck="false">'+esc(text.slice(start,end))+'</textarea>',v=>{
   const next=text.slice(0,start)+v+text.slice(end);
   if(!next.trim()&&n.shape!==10)return false;
   if(next===text)return;
   before();const old=pos.get(n.id);
   n.phrases=shiftPhrases(n.phrases,text,next,start,end);
   n.formats=shiftFormats(n.formats,text,next,start,end);
   n.text=next.trim();n.phrases=shiftPhrases(n.phrases,next,n.text);n.formats=shiftFormats(n.formats,next,n.text);
   if(n.shape===10&&old)pinBrace(n,old);
   if(n===map.root&&map.auto){map.title=n.text.split('\n')[0].slice(0,120);shell()}
   redrawText()
  });
  $('value').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();dialog.querySelector('form').requestSubmit()}};
 }else{
  before();setRangeStyle(n,key,start,end);redrawText();selectInline(n,start,end)
 }
 return true
}
const phraseBar=document.createElement('div');
phraseBar.id='phraseBar';phraseBar.hidden=true;phraseBar.setAttribute('role','toolbar');phraseBar.setAttribute('aria-label','Định dạng phần đã chọn');
phraseBar.innerHTML='<button data-inline="edit" title="Sửa phần đã chọn (F2)">Sửa</button><button data-inline="bold" title="In đậm (Ctrl+B)"><b>B</b></button><button data-inline="italic" title="In nghiêng (Ctrl+I)"><i>I</i></button><button data-inline="underline" title="Gạch chân (Ctrl+U)"><u>U</u></button>';
document.body.append(phraseBar);phraseBar.append(phraseButton);
phraseBar.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation()});
phraseBar.addEventListener('mousedown',e=>e.preventDefault());
phraseBar.addEventListener('click',e=>{
 const b=e.target.closest('[data-inline]');if(b)inlineAction(b.dataset.inline)
});
document.addEventListener('keydown',e=>{
 if(e.isComposing||dialog.open||e.altKey||e.shiftKey||!map||e.target.matches('textarea:not(#editor),input'))return;
 const ctrl=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
 const key=ctrl?({b:'bold',i:'italic',u:'underline'})[k]:k==='f2'?'edit':null;
 if(!key)return;
 const part=phraseSelection();
 if(!part)return;
 e.preventDefault();e.stopImmediatePropagation();
 if(!e.repeat)inlineAction(key,part)
},true);

async function testInline(ok,shot){
 const old=map,light=db.light;db.light=true;
 let n=node('Chi phí cố định và chi phí biến đổi');
 n.side=1;n.dx=140;n.dy=-80;n.size=21;
 const second=node('Đánh giá hiệu quả hoạt động');second.side=1;second.dx=140;second.dy=76;second.size=21;
 const m=make('Kế toán quản trị',node('Kế toán quản trị',[node('Phân tích chi phí',[n,second])]));
 db.maps.push(m);openMap(m);fit();choose(n);
 const key=(k,el=document.body)=>el.dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true,ctrlKey:true}));
 const select=str=>selectInline(n,n.text.indexOf(str),n.text.indexOf(str)+str.length);
 const click=k=>phraseBar.querySelector('[data-inline="'+k+'"]').click();
 const label=()=>$('n'+n.id).querySelector('.phraseCanvas');
 const style=(k,v)=>[...label().querySelectorAll('span')].filter(s=>s.style[k]===v).map(s=>s.textContent).join('').replace(/\s+/g,' ');
 select('cố định');ok(!phraseBar.hidden&&selectedCopyText()==='cố định','inline toolbar');
 click('bold');key('i');key('u');
 ok(!n.bold&&!n.italic&&!n.underline&&n.formats.length===3&&style('fontWeight','700')==='cố định'&&style('fontStyle','italic')==='cố định'&&style('textDecoration','underline')==='cố định','three range styles');
 key('u');ok(n.formats.length===2,'toggle only underline');
 select('biến đổi');click('underline');
 ok(style('textDecoration','underline')==='biến đổi','distinct words');
 select('cố định');click('edit');
 ok(dialog.open&&$('value').value==='cố định','edit selection only');
 $('value').value='bất biến';dialog.querySelector('form').requestSubmit();
 ok(n.text==='Chi phí bất biến và chi phí biến đổi'&&style('fontWeight','700')==='bất biến'&&style('textDecoration','underline')==='biến đổi','range edit retains surrounding styles');
 begin(n);let input=$('editor');input.setSelectionRange(0,7);key('b',input);
 ok(!edit&&style('fontWeight','700').includes('Chi phí')&&!n.bold,'format inside editor');
 getSelection().removeAllRanges();
 begin(n);$('editor').value='A '+n.text;finish();
 ok(n.formats[0].start===2,'move styles on insert');
 undo();n=get(n.id);
 ok(n.formats[0].start===0&&n.text.startsWith('Chi phí'),'undo preserves inline');
 const svg=copySVG(n,'svg');
 ok(svg.includes('<tspan')&&svg.includes('text-decoration:underline'),'styled SVG');
 showPage('read',0);select('bất biến');key('u');
 ok(page==='read'&&selectedCopyText()==='bất biến'&&$('atlas').querySelector('[style*="underline"]'),'reader formatting');
 getSelection().removeAllRanges();showPage('canvas');choose(n);fit();
 n.phrases=[{start:8,end:16,body:'Ví dụ'}];render();
 ok(label().querySelector('mark')?.textContent==='bất biến','format plus phrase note');
 n.size=18;render();fit();select('biến đổi');
 if(window.previewInline)await shot('map');
 getSelection().removeAllRanges();choose(null);hidePhrases();
 const rect=rectOf(pos.get(n.id)),top=rect.t,edge=rect.r;
 const pointer=(type,x,y)=>{
  const r=board.getBoundingClientRect();
  board.dispatchEvent(new PointerEvent('pointer'+type,{bubbles:true,button:0,pointerId:7,clientX:r.left+cam.x+x*cam.z,clientY:r.top+cam.y+y*cam.z}))
 };
 pointer('down',edge+76,top-35);pointer('move',edge-14,top+10);
 ok(sel===n.id&&extras.size===0,'partial node drag in reverse');
 if(window.previewInline)await shot('home');
 pointer('up',edge-14,top+10);
 ok(framed()&&sel===n.id,'partial selection committed');
 choose(null);
 ok(touchesBox(rect,{l:edge,r:edge+8,t:top,b:top+10})&&!touchesBox(rect,{l:edge+3,r:edge+8,t:top,b:top+10}),'touching edge and gap');
 const w=wireIndex.get('b:'+n.id),around=([x,y])=>({l:x-2,r:x+2,t:y-2,b:y+2});
 ok(wireTouches(w,around(w.mid)),'partial curved connector');
 const wb=wireBounds(w);
 ok([[wb.l,wb.t],[wb.r,wb.t],[wb.l,wb.b],[wb.r,wb.b]].some(p=>!wireTouches(w,around(p))),'empty curve corner excluded');
 ok(segmentHits([0,0],[100,100],around([45,45]))&&!segmentHits([0,0],[100,100],around([45,54])),'line intersection');
 ok(arrowHits([20,0],[0,0],5,around([7,5])),'arrowhead touch');
 const stored=JSON.parse(writeDB()).maps.find(x=>x.id===m.id).root.kids[0].kids[0];
 ok(stored.formats.length===n.formats.length,'saved styles');
 importRoot(clone(m.root));ok(map.root.kids[0].kids[0].formats.length===n.formats.length,'import range formats');
 db.maps=db.maps.filter(x=>x!==m&&x!==map);db.light=light;openMap(old)
}
