'use strict';
// Use the same geometry and palette for the canvas, library and SVG exports.
const tones=['#50d6bf','#ad98ff','#ffb468','#76bcff','#fc90b7','#94d581','#7adbe9','#facf61'];
const presets={
 flow:[['auto','git-fork','Theo nhánh'],['balance','move-horizontal','Hai phía'],['right','arrow-right','Sang phải'],['down','network','Từ trên xuống'],['groups','group','Theo cụm']],
 paint:[['soft','layers','Phân cấp'],['paper','panels-top-left','Thẻ màu'],['bare','baseline','Tối giản'],['old','history','Nguyên bản']],
 wire:[['smooth','spline','Cong'],['elbow','corner-down-right','Gấp khúc'],['line','move-up-right','Thẳng']]
};
function look(r){
 let standard=r.study, v=r.viz||{}, result={flow:'auto',paint:standard?'soft':'bare',wire:'smooth'};
 for(let k in presets)if(presets[k].some(([code])=>code===v[k]))result[k]=v[k];
 return result
}
function branchLook(v,n){
 let local={...v};
 for(let key of ['paint','wire'])if(presets[key].some(a=>a[0]===n.branchViz?.[key]))local[key]=n.branchViz[key];
 return local
}
function styleBranch(x,y){
 let n=current(),o=pos.get(sel);if(!n||!o||n.locked||!o.p)return;
 let group=['paint','wire'].map((k,i)=>'<h4>'+['Kiểu ô trong nhánh','Đường nối trong nhánh'][i]+'</h4><div>'+presets[k].map(([code,icon,label])=>btn('branchStyle:'+k+':'+code,icon,label,label+(o.viz[k]===code?ico('check'):''),o.viz[k]===code?'picked':'')).join('')+'</div>').join('');
 popup('<div class="design"><div class="cut localName">'+esc(n.text)+'</div>'+group+'<hr>'+item('branchStyle:reset','rotate-ccw','Theo kiểu của nhánh cha')+'</div>',x-70,y-120)
}
function designMenu(x,y){
 const v=look(map.root);
 popup('<div class="design">'+Object.keys(presets).map((k,i)=>'<h4>'+['Hướng nhánh','Kiểu ô','Đường nối'][i]+'</h4><div>'+presets[k].map(([code,icon,label])=>btn('design:'+k+':'+code,icon,label,label+(v[k]===code?ico('check'):''),v[k]===code?'picked':'')).join('')+'</div>').join('')+'</div>',x-130,y)
}
function fullHex(v){
 if(/^#[0-9a-f]{3}$/i.test(v))return '#'+[...v.slice(1)].map(x=>x+x).join('');
 return /^#[0-9a-f]{6}$/i.test(v)?v:'#8093af'
}
function blend(hex,other,p){
 hex=fullHex(hex);other=fullHex(other);
 return '#'+[1,3,5].map(i=>Math.round(parseInt(hex.slice(i,i+2),16)*p+parseInt(other.slice(i,i+2),16)*(1-p)).toString(16).padStart(2,'0')).join('')
}
function autoBox(o){
 let n=o.n;
 return o.viz&&o.viz.paint!=='old'&&!n.kind&&!n.free&&!n.mode&&n.shape==null&&(!n.fill||n.study)&&(!n.study||!n.color||studyColors.includes(n.color))
}
function restyle(o,light,base){
 if(!autoBox(o))return base;
 let {n,p,color,bw,bh}=o,root=!p,main=p&&!p.p,leaf=!n.kids.length&&!n.figure;
 let paper=o.viz.paint==='paper',bare=o.viz.paint==='bare';
 let accent=light?blend(color,'#142039',.64):color;
 let bg=light?'#ffffff':'#172535',ink=light?'#172842':'#f1f5fc',stroke=blend(accent,bg,.53);
 if(root){bg=n.color&&!n.study?n.color:'#6240c9';ink=fg(bg);stroke=light?bg:'#b3a3ff'}
 else if(main){bg=paper?blend(color,bg,.32):blend(color,'#ffffff',.73);ink=paper?ink:'#112337';stroke=accent}
 else if(bare&&!n.figure){bg='none';stroke='none';if(!leaf)ink=light?blend(color,'#051123',.42):accent}
 else if(leaf&&!paper){bg=light?'#ffffff':'#182635';stroke=light?'#cad6e2':'#394d60'}
 else {bg=blend(color,bg,light?(paper?.17:.14):.15)}
 if(n.studyRole==='example'&&!main&&!root&&!bare){
  bg=light?'#e7f6fb':'#183345';stroke=light?'#80b7cf':'#4984a1';ink=light?'#123e59':'#e0f6ff'
 }
 if(n.studyRole==='formula'||(!bare&&!paper&&leaf&&!main&&!root&&/(?:\s=\s|^[yY]\s*=)/.test(n.text))){
  accent=light?'#ba740b':'#ffc255';bg=light?'#fff6dc':'#362c1e';ink=light?'#603b0b':'#ffe3af';stroke=light?'#e5c880':'#846334'
 }
 let radius=root?14:main?11:8;
 base.line='<rect x="0" y="0" width="100" height="100" rx="'+(100*radius/bw)+'" ry="'+(100*radius/bh)+'" vector-effect="non-scaling-stroke" stroke-width="'+(main?1.65:1.35)+'" stroke="'+stroke+'" fill="'+bg+'"/>';
 if(leaf&&!paper&&!bare)base.line+='<path d="M0 28V72" vector-effect="non-scaling-stroke" stroke-width="3.5" stroke-linecap="round" stroke="'+accent+'"/>';
 base.ink=ink;
 if(!n.align&&!n.figure&&!root&&!main&&o.lines.length>1)base.align='left';
 return base
}
function arrange(root,dict,r,part){
 let viz=part?{flow:'auto',paint:'old',wire:'smooth'}:look(root),down=viz.flow==='down',grouped=viz.flow==='groups';
 // Only chain short, ordered leaf sequences visually. Parent links stay intact for editing.
 let seq=new Map(),firstStep=new Map(),logical=new Map();
 if(!part)walk(root,n=>{
  if(n.studyRole!=='steps'||n.fold)return;
  let items=n.kids.filter(k=>!k.free);
  if(items.length<2||items.length>4||items.some(k=>k.kids.length||k.kind))return;
  firstStep.set(n,items[0]);
  items.forEach((k,i)=>{logical.set(k,n);if(i)seq.set(items[i-1],k)})
 });
 let branches=root.kids.filter(n=>!n.free),sides=new Map(),load=[0,0];
 for(let n of branches){
  let s=n.side||1;
  if(down||viz.flow==='right')s=1;
  if(viz.flow==='balance'||grouped){
   let j=load[0]<=load[1]?0:1;s=j===0?1:-1;
   load[j]+=all(n).reduce((z,k)=>z+(k.figure?4:k.kids.length?.25:1),0)
  }
  sides.set(n,firstStep.has(root)?1:s)
 }
 r.viz=viz;r.down=down;
 for(let s of [-1,1]){
  let tree=d3.hierarchy(root,n=>{
   if(n.fold)return [];
   if(seq.has(n))return [seq.get(n)];
   if(firstStep.has(n))return n===root&&s<0?[]:[firstStep.get(n)];
   return n===root?branches.filter(k=>sides.get(k)===s):n.kids.filter(k=>!k.free)
  });
  let levels=[],offset=[0],axis=down?'h':'w',cross=down?'w':'h';
  tree.each(d=>{
   d.box=d.parent?measure(d.data,false):r;
   levels[d.depth]=Math.max(levels[d.depth]||0,d.box[axis])
  });
  for(let j=1;j<levels.length;j++)offset[j]=offset[j-1]+levels[j-1]+(j===1?94:66);
  d3.tree().nodeSize([1,1]).separation((a,b)=>(a.box[cross]+b.box[cross])/2+(a.parent===b.parent?23:42))(tree);
  let bands=new Map();
  tree.each(d=>{
   if(!d.parent)return;
   let edgeParent=dict.get(d.parent.data.id),n=d.data,p=dict.get(logical.get(n)?.id)||edgeParent;
   let idx=edgeParent===r?branches.indexOf(n):edgeParent.idx;
   let local=branchLook(p.viz,n);
   let color=n.color||(p===r?palette[idx%palette.length]:p.color);
   if(local.paint!=='old'&&root.study&&!n.mode&&n.shape==null&&(!n.color||studyColors.includes(n.color)))color=tones[idx%tones.length];
   let along=offset[d.depth]-levels[0]/2+d.box[axis]/2;
   if(!down&&!root.study&&viz.flow==='auto')along=s*p.x+p.w/2+(p===r?92:68)+d.box.w/2;
   let o={n,p,edgeParent,s,idx,viz:local,down,x:down?d.x:s*along,y:down?along:d.x,color,...d.box};
   dict.set(n.id,o);
   if(grouped){if(!bands.has(idx))bands.set(idx,[]);bands.get(idx).push(o)}
  });
  if(grouped){
   let cursor=0;
   for(let group of bands.values()){
    let a=Math.min(...group.map(o=>o.y-o.h/2)),b=Math.max(...group.map(o=>o.y+o.h/2));
    for(let o of group){o.y+=cursor-a;o.band=group[0].n.id}
    cursor+=b-a+96
   }
   for(let group of bands.values())for(let o of group)o.y-=(cursor-96)/2
  }
 }
}
function zones(dict,light){
 let bands=new Map(),out='';
 for(let o of dict.values())if(o.band){if(!bands.has(o.band))bands.set(o.band,[]);bands.get(o.band).push(o)}
 for(let group of bands.values()){
  let x=Math.min(...group.map(o=>o.x-o.w/2))-23,y=Math.min(...group.map(o=>o.y-o.h/2))-24;
  let w=Math.max(...group.map(o=>o.x+o.w/2))+23-x,h=Math.max(...group.map(o=>o.y+o.h/2))+24-y;
  let color=group[0].color;
  out+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="22" fill="'+color+'" fill-opacity=".045" stroke="'+color+'" stroke-opacity=".48" stroke-width="1.7"/>'
 }
 return out
}
