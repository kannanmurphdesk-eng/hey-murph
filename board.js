'use strict';
// v88: Dashboard board. Focus = 10 numbered slots (open Focus items, max 3 P1).
// To do items become sticky notes in columns; the column is stored on the item as `col`
// (synced through Dropbox like every other item field). Items without `col` get one from their tags / Important / Urgent.
const BCOLS=[
 {k:'dc',n:'Damage control',tag:'damage control',c:'#ffb4ac',h:'#c0392b'},
 {k:'pdc',n:'Preventive damage control',tag:'preventive damage control',c:'#ffe28a',h:'#9a6b00'},
 {k:'ns',n:'Necessary task',tag:'necessary task',c:'#bfe3ff',h:'#1f6aa5'},
 {k:'qw',n:'Quick wins',tag:'quick wins',c:'#cdf3c5',h:'#2e7d32'},
 {k:'tl',n:'Thankless',tag:'',c:'#e3d9ff',h:'#5e35b1',opt:true}];
const BCK=BCOLS.map(c=>c.k),BCOL=Object.fromEntries(BCOLS.map(c=>[c.k,c]));
const FT2COL={'Damage control':'dc','Preventive damage control':'pdc','Necessary task':'ns'};
let bShowAllDone=false;
// v96: each type group is a dropdown, collapsed until tapped. Open/closed state stays on this device only.
const BOPENK='heymurph.boardOpen.v1';
function bOpenMap(){try{const o=JSON.parse(localStorage.getItem(BOPENK));return o&&typeof o==='object'?o:{}}catch(e){return{}}}
function bIsOpen(k){return!!bOpenMap()[k]}
function bSetOpen(k,on){const o=bOpenMap();if(on)o[k]=true;else delete o[k];try{localStorage.setItem(BOPENK,JSON.stringify(o))}catch(e){}}
function bToggle(k){bSetOpen(k,!bIsOpen(k));render()}
function bColHtml(k,name,h,inner,n){const on=bIsOpen(k);
 return`<div class="bcol${on?' open':' shut'}${k==='done'?' bcold':''}" data-col="${k}" style="--h:${h}"><button type="button" class="bch" data-btog="${k}" aria-expanded="${on?'true':'false'}"><i class="bchev" aria-hidden="true"></i><span>${name}</span><b class="bcn">${n}</b></button><div class="bbody">${on?inner:''}</div></div>`}
// v90: Focus slots follow item.forder (set by Murph ops) when present, then P1 first, then oldest first.
const fOrd=(a,b)=>((a.forder??99)-(b.forder??99))||(b.top-a.top)||(a.created-b.created);
function colOf(i){if(BCK.includes(i.col))return i.col;const tg=i.tags||[];
 for(const c of BCOLS)if(c.tag&&tg.includes(c.tag))return c.k;
 if(i.important&&i.urgent)return'dc';if(i.important)return'pdc';
 const tp=i.topic&&items.find(x=>x.id===i.topic);if(tp){const ft=focusType(tp);if(FT2COL[ft])return FT2COL[ft];const t=(tp.tags||[]).find(x=>x==='quick wins');if(t)return'qw'}
 return'ns'}
function setCol(id,k){const i=items.find(x=>x.id===id);if(!i||!BCK.includes(k))return;
 i.col=k;const tag=BCOL[k].tag;i.tags=(i.tags||[]).filter(t=>!FTAGS.includes(t));if(tag)i.tags.push(tag);
 if(i.done){i.done=false;i.doneAt=null}i.updatedAt=Date.now();save();render()}
function setDone(id,on){const i=items.find(x=>x.id===id);if(!i||!!i.done===on)return;toggleDone(id)}
function bNote(i,isDone){const ss=subsOf(i),k=isDone?'':colOf(i),od=!isDone&&isOver(i);
 return`<div class="bnote${isDone?' bdone':''}" data-id="${i.id}" style="--n:${isDone?'#e6e6e6':BCOL[k].c}"><span class="bh" aria-label="Drag to another column" title="Drag">⋮⋮</span><div class="bt" data-bt>${esc(i.title)}
 <div class="bm">${od?'<span class="bod">Overdue</span>':''}${i.due&&!isDone?`<span>📅 ${esc(i.due)}</span>`:''}${ss.length?`<span>☑ ${ss.filter(s=>s.done).length}/${ss.length}</span>`:''}${i.important&&!isDone?'<span>Important</span>':''}${i.urgent&&!isDone?'<span>Urgent</span>':''}${i.notes?'<span>📝</span>':''}</div></div></div>`}
function renderBoard(){const el=$('#board');const F=openIn('focus').sort(fOrd),p1=F.filter(x=>x.top).length;
 let slots='';for(let n=0;n<CAP;n++){const f=F[n];const ty=f?focusType(f):'';
  slots+=f?`<div class="fslot" data-fid="${f.id}"><span class="fn">${n+1}</span><span class="ft">${esc(f.title)}${f.top?' <b class="p1">P1</b>':''}${ty?`<i class="fdot" style="--c:${FTYPEC[ty]}" title="${esc(ty)}"></i>`:''}</span></div>`
   :`<div class="fslot empty"><span class="fn">${n+1}</span><input class="fin" placeholder="Focus topic" enterkeyhint="done" aria-label="Focus slot ${n+1}"></div>`}
 const open=openIn('todo'),done=items.filter(i=>i.done&&i.list==='todo').sort((a,b)=>(b.doneAt||0)-(a.doneAt||0));
 const by={};for(const k of BCK)by[k]=[];for(const i of open)by[colOf(i)].push(i);
 const srt=(a,b)=>(isOver(b)-isOver(a))||todoSort(a,b);
 const cols=BCOLS.filter(c=>!c.opt||by[c.k].length).map(c=>bColHtml(c.k,c.n,c.h,by[c.k].sort(srt).map(i=>bNote(i,false)).join('')||'<div class="bempty">Empty zone. Drop a note here.</div>',by[c.k].length)).join('');
 const dl=bShowAllDone?done:done.slice(0,12);
 const dcol=bColHtml('done','Done','#555',(dl.map(i=>bNote(i,true)).join('')||'<div class="bempty">Drop a finished note here.</div>')+(done.length>12?`<button type="button" class="bmore" data-bmore>${bShowAllDone?'Show fewer':'Show all '+done.length}</button>`:''),done.length);
 el.innerHTML=`<div class="bhd2"><div class="bhd"><div class="btog"><button type="button" class="on">Tasks</button><button type="button" data-bcal>Calendar</button></div><h2>Dashboard</h2><div class="bsub">Drag a note by the dots to another column. Tap a note to add sub-tasks and tick them off. Syncs through Dropbox.</div></div>${bSide()}</div>
 <div class="fbox"><div class="fbh"><b>Focus list</b><span>${F.length}/${CAP} · P1 ${p1}/${TOPCAP}</span></div><div class="fgrid">${slots}</div></div>
 ${idBox()}
 <div class="bbar"><span class="bpill">To do List (${open.length})</span><span class="blinks">List view: <a data-lv="focus">Focus</a> · <a data-lv="todo">To do</a></span></div>
 <form class="badd" id="bAdd"><input id="bAddIn" placeholder="New task, for example: Call NIT Calicut for tender feedback" autocomplete="off"><select id="bAddCol" aria-label="Task type">${BCOLS.map(c=>`<option value="${c.k}"${c.k==='ns'?' selected':''}>${c.n}</option>`).join('')}</select><button>Add task</button></form>
 <div class="bcols">${cols}${dcol}</div><div class="bfoot">${open.length} pending, ${done.length} done</div>`}
// ---- events
$('#board').addEventListener('submit',e=>{if(e.target.id!=='bAdd')return;e.preventDefault();const t=$('#bAddIn').value.trim(),k=$('#bAddCol').value;if(!t)return;
 const i=mk(t,'todo',{col:k,tags:BCOL[k].tag?[BCOL[k].tag]:[]});items.push(i);bSetOpen(k,true);save();render();toast('Added to '+BCOL[k].n);setTimeout(()=>{const x=$('#bAddIn');if(x)x.focus()},0)});
function fAdd(inp){const t=inp.value.trim();if(!t)return;inp.value='';add(t,'focus')}
$('#board').addEventListener('keydown',e=>{const f=e.target.closest('.fin');if(f&&e.key==='Enter'){e.preventDefault();fAdd(f)}});
$('#board').addEventListener('focusout',e=>{const f=e.target.closest('.fin');if(f&&f.value.trim())fAdd(f)});
$('#board').addEventListener('click',e=>{if(bDrag.moved)return;
 const lv=e.target.closest('[data-lv]');if(lv){view=lv.dataset.lv;render();scrollTo(0,0);return}
 const tg=e.target.closest('[data-btog]');if(tg){bToggle(tg.dataset.btog);return}
 if(e.target.closest('[data-bmore]')){bShowAllDone=!bShowAllDone;render();return}
 const fs=e.target.closest('.fslot[data-fid]');if(fs){openView(fs.dataset.fid);return}
 const n=e.target.closest('.bnote');if(n&&!e.target.closest('.bh'))openNote(n.dataset.id)});
// ---- drag by handle (pointer events: mouse, pen and touch)
const bDrag={id:null,ghost:null,src:null,over:null,moved:false,dx:0,dy:0,raf:0,y:0,x:0};
function bOver(x,y){const t=document.elementFromPoint(x,y);return t&&t.closest('#board .bcol')}
$('#board').addEventListener('pointerdown',e=>{const h=e.target.closest('.bh');if(!h||e.button>0)return;e.preventDefault();
 const n=h.closest('.bnote'),r=n.getBoundingClientRect();bDrag.id=n.dataset.id;bDrag.src=n;bDrag.moved=false;bDrag.dx=e.clientX-r.left;bDrag.dy=e.clientY-r.top;
 const g=n.cloneNode(true);g.classList.add('bghost');g.style.width=r.width+'px';g.style.left=r.left+'px';g.style.top=r.top+'px';document.body.appendChild(g);bDrag.ghost=g;n.classList.add('bsrc');
 try{h.setPointerCapture(e.pointerId)}catch(_){}});
function bAuto(){if(!bDrag.ghost)return;const y=bDrag.y,m=70,vh=innerHeight;if(y<m)scrollBy(0,-Math.ceil((m-y)/5));else if(y>vh-m-60)scrollBy(0,Math.ceil((y-(vh-m-60))/5));bHot(bOver(bDrag.x,bDrag.y));bDrag.raf=requestAnimationFrame(bAuto)}
document.addEventListener('pointermove',e=>{if(!bDrag.ghost)return;e.preventDefault();if(!bDrag.moved){bDrag.moved=true;bDrag.raf=requestAnimationFrame(bAuto)}
 bDrag.y=e.clientY;bDrag.ghost.style.left=(e.clientX-bDrag.dx)+'px';bDrag.ghost.style.top=(e.clientY-bDrag.dy)+'px';
 bDrag.x=e.clientX;bHot(bOver(e.clientX,e.clientY))},{passive:false});
function bHot(c){if(c!==bDrag.over){if(bDrag.over)bDrag.over.classList.remove('bhot');if(c)c.classList.add('bhot');bDrag.over=c}}
function bEnd(drop){cancelAnimationFrame(bDrag.raf);const id=bDrag.id,c=bDrag.over;if(bDrag.ghost)bDrag.ghost.remove();if(bDrag.src)bDrag.src.classList.remove('bsrc');if(c)c.classList.remove('bhot');
 bDrag.ghost=bDrag.src=bDrag.over=null;bDrag.id=null;setTimeout(()=>bDrag.moved=false,50);
 if(!drop||!id||!c)return;const k=c.dataset.col,i=items.find(x=>x.id===id);if(!i)return;
 bSetOpen(k,true);if(k==='done'){if(!i.done){setDone(id,true);toast('Done ✓')}else render()}else if(i.done||colOf(i)!==k){setCol(id,k);toast('Moved to '+BCOL[k].n)}else render()}
document.addEventListener('pointerup',()=>{if(bDrag.ghost)bEnd(true)});document.addEventListener('pointercancel',()=>{if(bDrag.ghost)bEnd(false)});
// ---- note sheet: sub-tasks, column, done
function openNote(id){const i=items.find(x=>x.id===id);if(!i)return;let d=$('#bSheet');
 if(!d){d=document.createElement('dialog');d.id='bSheet';d.className='poed bsheet';document.body.appendChild(d);
  d.addEventListener('click',e=>{const b=e.target.closest('[data-b]');if(!b)return;const it=items.find(x=>x.id===d.dataset.id);if(!it)return;const a=b.dataset.b;
   if(a==='close')d.close();else if(a==='details'){d.close();openView(it.id)}else if(a==='done'){d.close();toggleDone(it.id)}
   else if(a==='sub'){const ss=subsOf(it);const n=+b.dataset.n;if(ss[n]){ss[n].done=!ss[n].done;it.subs=ss;it.updatedAt=Date.now();save();render();openNote(it.id)}}
   else if(a==='subdel'){const ss=subsOf(it);ss.splice(+b.dataset.n,1);it.subs=ss;it.updatedAt=Date.now();save();render();openNote(it.id)}});
  d.addEventListener('submit',e=>{e.preventDefault();const it=items.find(x=>x.id===d.dataset.id),inp=d.querySelector('#bSubIn');const t=inp&&inp.value.trim();if(!it||!t)return;const ss=subsOf(it);ss.push({t,done:false});it.subs=ss;it.updatedAt=Date.now();save();render();openNote(it.id);setTimeout(()=>{const x=$('#bSubIn');if(x)x.focus()},0)});
  d.addEventListener('change',e=>{if(e.target.id!=='bColSel')return;const it=items.find(x=>x.id===d.dataset.id);if(it){setCol(it.id,e.target.value);openNote(it.id)}})}
 d.dataset.id=id;const ss=subsOf(i),k=colOf(i);
 d.innerHTML=`<div class="pdh">${esc(i.title)}</div>${i.done?'<div class="bsd">Done</div>':''}
 <label class="bcl">Column<select id="bColSel">${BCOLS.map(c=>`<option value="${c.k}"${c.k===k?' selected':''}>${c.n}</option>`).join('')}</select></label>
 <div class="jlab">Sub-tasks ${ss.length?`(${ss.filter(s=>s.done).length}/${ss.length})`:''}</div>
 <div class="bsubs">${ss.map((s,n)=>`<div class="bsr${s.done?' on':''}"><button type="button" class="bck" data-b="sub" data-n="${n}" aria-label="${s.done?'Untick':'Tick'}">${s.done?'✓':''}</button><span>${esc(s.t)}</span><button type="button" class="bx" data-b="subdel" data-n="${n}" aria-label="Remove sub-task">×</button></div>`).join('')||'<div class="pbl">No sub-tasks yet.</div>'}</div>
 <form class="bsadd"><input id="bSubIn" placeholder="Add a sub-task" autocomplete="off"><button>Add</button></form>
 <div class="btns"><button type="button" data-b="close">Close</button><button type="button" data-b="done">${i.done?'Undo done':'Done'}</button><button type="button" class="primary" data-b="details">Details</button></div>`;
 if(!d.open)d.showModal()}

// ---- v91: Important dates (5 slots) in meta.importantDates {slots:[{date,text}],updatedAt}; synced with meta.
const IDN=5;
function idSlots(){let a=[];try{a=(META.importantDates&&Array.isArray(META.importantDates.slots))?META.importantDates.slots:[]}catch(e){}const o=[];for(let k=0;k<IDN;k++){const x=a[k]||{};o.push({date:String(x.date||''),text:String(x.text||'')})}return o}
function idSave(sl){try{const now=Date.now();META.importantDates={slots:sl,updatedAt:now};META.updatedAt=now;msave()}catch(e){toast('Could not save important dates')}}
const idOn=d=>idSlots().filter(x=>x.date===d&&(x.text||x.date));
function idBox(){const sl=idSlots(),t=today();return`<div class="fbox idbox"><div class="fbh"><b>Important dates</b><span>${sl.filter(x=>x.date||x.text).length}/${IDN}</span></div><div class="idg">${sl.map((x,k)=>`<div class="idr${x.date&&x.date<t?' past':''}${x.date===t?' tdy':''}" data-idk="${k}"><span class="fn">${k+1}</span><input type="date" class="idd" value="${esc(x.date)}" aria-label="Important date ${k+1}"><input class="idt" value="${esc(x.text)}" placeholder="What happens" maxlength="120" aria-label="What happens on date ${k+1}"></div>`).join('')}</div></div>`}
$('#board').addEventListener('change',e=>{const r=e.target.closest('[data-idk]');if(!r)return;const sl=idSlots(),k=+r.dataset.idk;sl[k]={date:r.querySelector('.idd').value,text:r.querySelector('.idt').value.trim()};idSave(sl)});
$('#board').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.closest('.idt'))e.target.blur()});
// ---- v91: clock + small month calendar (tap → Calendar tab)
function bSide(){const n=new Date(),y=n.getFullYear(),m=n.getMonth(),t=today(),first=new Date(y,m,1),nd=new Date(y,m+1,0).getDate(),lead=(first.getDay()+6)%7;
 const ids=new Set(idSlots().filter(x=>x.date).map(x=>x.date));let c='';for(let k=0;k<lead;k++)c+='<i></i>';
 for(let d=1;d<=nd;d++){const iso=`${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;let lg=null;try{lg=typeof calLog==='function'?calLog(iso):null}catch(e){}
  c+=`<i class="${iso===t?'tdy':''}${ids.has(iso)?' imp':''}${lg&&lg.type?' lgd t-'+lg.type:''}">${d}</i>`}
 return`<div class="bside" data-bcal role="button" tabindex="0" aria-label="Open calendar"><div class="bclock" id="bClock">${bTime()}</div><div class="bcdate">${n.toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long'})}</div>
 <div class="bmini"><div class="bmh">${first.toLocaleDateString('en-IN',{month:'long',year:'numeric'})}</div><div class="bmw">${['M','T','W','T','F','S','S'].map(x=>`<b>${x}</b>`).join('')}</div><div class="bmg">${c}</div></div></div>`}
const bTime=()=>new Date().toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit',hour12:true});
setInterval(()=>{const c=document.getElementById('bClock');if(c)c.textContent=bTime()},15000);
$('#board').addEventListener('click',e=>{if(e.target.closest('[data-bcal]')){view='travel';if(typeof dlMon!=='undefined')dlMon=today().slice(0,7);render();scrollTo(0,0)}});
if(view==='board')render();
