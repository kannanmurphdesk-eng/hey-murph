'use strict';
// ===== v98: The whole app is a book (linear pages). Only Customer Universe keeps the old screen. =====
// v97 introduced Day / Month / task-type / Cold Storage pages.
// UI over existing data (items, habits day log, journal, meta.importantDates).
// v100: One book, three divisions — Calendar (day pages + month), Tasks (Focus, DC, PDC, Overdue, Necessary, Quick Wins, Thankless as 10 open tick/text lines each; PO funnel, Delivery, Payment as blank sheets) and Customer Universe (directory pages). Only text boxes and tick boxes; nothing links between pages except Events ← Day log and Notes for tomorrow → next day. Old task items stay in storage, not shown. Smoother leaf page turns.
// v99g: PO funnel, Delivery and Payment are separate bookmark sheets; flow items stay out of Tasks, Focus, Pending, Today's tasks and counts. Tasks and Cold Storage share one bookmark (tasks on the left, journal on the right). Notes for tomorrow appear clearly on the next day's Notes and Tasks, labelled “From yesterday”.
// v99f: Relative day labels (Today/Yesterday/Tomorrow) only on those three Day pages. Jump buttons read “← Back to today”. today() is Asia/Calcutta. Mini-calendar highlights only today.
// v99e: Notes for tomorrow on day D show as tickable, read-only lines on D+1 Today's tasks (ticks in meta.book.d[D+1].yt; text stays on D.tmr). Day pages use corner folds instead of yesterday/tomorrow chips. Header shows Yesterday/Today/Tomorrow only for those three dates. Cold Storage is a journal of text entries, not tasks.
// v99d: Boxes default to a clean reading view; a small pencil opens that box's edit view (Done saves and returns). Boxes grow with their content (no inner clipping). Phone pages scroll inside each half; up/down swipe between halves only at the scroll ends.
// v99c: Day page starts blank (only Pending and Today's events auto-fill). Swipe/←→ move through days (including tomorrow). On phone the right page slides up from below (↑↓); other sections open from bookmarks. Refresh button re-syncs Dropbox and applies a waiting app update in one tap.
// v99: Day page boxes have free write-in lines stored per day in meta.book (Top 3, today's/pending extras, calls, events, notes).
// New day-page fields are additive in meta.book.d[key] (key = YYYY-MM-DD or YYYY-MM): {calls:[{t,done}], notes, tmr, ev:[{tm,t,done}], goals:[{t,done}], pri:[{t,done}×3], tdy:[{t,done}], pend:[{t,done}], yt:[bool], updatedAt}.
if(!TAGS.includes('thankless')){TAGS.push('thankless');TC.thankless='#a98bf0'}
const BKT=[
 {k:'DC',n:'Damage Control',c:'coral',tc:'#ff9d9d',tag:'damage control',ft:'Damage control',d:'Fire now: a customer or order is at risk.'},
 {k:'PDC',n:'Preventive Damage Control',c:'peach',tc:'#ffc98f',tag:'preventive damage control',ft:'Preventive damage control',d:'Stops tomorrow’s fire: claims, approvals, updates.'},
 {k:'OD',n:'Overdue',c:'butter',tc:'#ffe36e',tag:'overdue',d:'Past its due date. Clear before new work.'},
 {k:'NT',n:'Necessary',c:'sage',tc:'#b3dfa4',tag:'necessary task',ft:'Necessary task',d:'Has to be done, nobody is shouting yet.'},
 {k:'QW',n:'Quick Win',c:'mint',tc:'#9fe3cc',tag:'quick wins',d:'Under ten minutes. Good for gaps in the day.'},
 {k:'TH',n:'Thankless',c:'lav',tc:'#cdbcf5',tag:'thankless',d:'Needed, unglamorous, no applause.'}];
const BKSHORT={'damage control':'DC','preventive damage control':'PDC','overdue':'OD','necessary task':'NT','quick wins':'QW','thankless':'TH','delegation':'DEL'};
// v100: Tasks division pages (two per spread). 10 open lines each, stored in meta.book.d['tk-<id>'].b; sheets in meta.book.d['sheet-<id>'].
const BKTP=[{id:'focus',n:'Focus List',k:'Focus',noTick:true,c:'salmon',tc:'#ffd0a6',d:'Ten open lines for what matters now.'},
 {id:'dc',n:'Damage Control',k:'DC',c:'coral',tc:'#ff9d9d',d:BKT[0].d},{id:'pdc',n:'Preventive Damage Control',k:'PDC',c:'peach',tc:'#ffc98f',d:BKT[1].d},
 {id:'nt',n:'Necessary',k:'NT',c:'sage',tc:'#b3dfa4',d:BKT[3].d},
 // v100i: the Quick Wins page is hidden too (data tk-qw kept untouched)
 // v100h: Overdue, Thankless, Delivery and Payment pages are hidden (removed from the book and bookmarks); their data (tk-od, tk-th, sheet-del, sheet-pay) is kept untouched and shown read-only in Archive
 // v100d: the PO funnel page is hidden (removed from the book and bookmarks); its data (items list 'po', sheet-po) is kept untouched in the data file
 ];
const BKTN=Math.ceil(BKTP.length/2),BKBOX=10,BKCU=12;
const bKeyOf=el=>{const h=el&&el.closest&&el.closest('[data-bkey]');return h?h.dataset.bkey:bs.key};
const BKCOLD=12,BKOUT=8;
let bs={sec:'day',key:today(),side:'L'},bPend=false,bDir=0;
let bkEd=Object.create(null),bkEdAll=false;
const bIsEd=id=>!!(bkEdAll||(id&&bkEd[id]));
const bEdBtn=id=>{if(!id)return'';const ed=bIsEd(id);return`<button type="button" class="b-ed${ed?' on':''}" data-bed="${id}" aria-label="${ed?'Done':'Edit'}">${ed?'✓ Done':'✎'}</button>`};
const bEdAllBtn=()=>`<button type="button" class="b-ed-all${bkEdAll?' on':''}" data-bedall="1">${bkEdAll?'✓ Done':'✎ Edit'}</button>`;
function bClearEd(){bkEd=Object.create(null);bkEdAll=false}
function bFlushEd(){clearTimeout(bNoteT)} // v100k: inline text is no longer auto-saved, so leaving edit mode / turning a page saves nothing
function bGrow(ta){if(!ta)return;const min=ta.classList.contains('b-ruled')?80:24;ta.style.height='auto';ta.style.height=Math.max(min,ta.scrollHeight)+'px'}
const bTmrLines=s=>String(s||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
const bYestLines=D=>bTmrLines((bGet(bAdd(D,-1)).tmr)||'');
function bYestTicks(D){const n=bYestLines(D).length,src=Array.isArray(bGet(D).yt)?bGet(D).yt:[];return Array.from({length:n},(_,k)=>!!(src[k]&&typeof src[k]==='object'?src[k].done:src[k]))}
function bYestHead(){return`<div class="b-fromhead">From yesterday</div>`}
function bYestTaskBlock(D){const L=bYestLines(D);if(!L.length)return'';const ticks=bYestTicks(D);
 return`<div class="b-yest" data-byest="tasks">${bYestHead()}${L.map((t,k)=>`<div class="b-ln from-y${ticks[k]?' dn':''}">${bCb(ticks[k],`data-byt="${k}"`)}<span class="t">${esc(t)}</span></div>`).join('')}</div>`}
function bYestNoteBlock(D){const L=bYestLines(D);if(!L.length)return'';
 return`<div class="b-yest" data-byest="notes">${bYestHead()}${L.map(t=>`<div class="b-ln from-y"><span class="t">${esc(t)}</span></div>`).join('')}</div>`}
const bEntryDate=i=>i&&i.created?new Date(i.created).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):(i&&i.due?i.due:'');
function bFlushCold(){let ch=false;
 document.querySelectorAll('#book [data-bcoldt]').forEach(el=>{const i=items.find(x=>x.id===el.dataset.bcoldt);if(!i)return;const v=el.value.trim();if(v&&v!==i.title){i.title=v;i.updatedAt=Date.now();ch=true}});
 document.querySelectorAll('#book [data-bcoldn]').forEach(el=>{const i=items.find(x=>x.id===el.dataset.bcoldn);if(!i)return;const v=el.value;if((i.notes||'')!==v){i.notes=v;i.updatedAt=Date.now();ch=true}});
 if(ch)save()}
const bIso=dt=>(dt instanceof Date?dt:new Date(dt)).toLocaleDateString('en-CA',{timeZone:'Asia/Calcutta'});
const bAdd=(d,n)=>typeof istAdd==='function'?istAdd(d,n):(function(){const x=new Date(d+'T12:00:00+05:30');x.setTime(x.getTime()+n*864e5);return bIso(x)}());
const bAddM=(m,n)=>{const[y,mo]=m.split('-').map(Number),x=new Date(y,mo-1+n,1);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')};
const bLong=d=>new Date(d+'T12:00').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric'}).replace(/^(\w+) /,'$1, ');
const bShort=d=>new Date(d+'T12:00').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'}).replace(/^(\w+) /,'$1, ');
const bMon=m=>new Date(m+'-01T12:00').toLocaleDateString('en-GB',{month:'long',year:'numeric'});
const bSpread=()=>innerWidth>=900;
const bD=()=>{if(!META.book||typeof META.book!=='object')META.book={d:{}};if(!META.book.d||typeof META.book.d!=='object')META.book.d={};return META.book.d};
const bGet=k=>bD()[k]||{};
function bPut(k,fn){const d=bD(),e=JSON.parse(JSON.stringify(d[k]||{}));fn(e);const now=Date.now();e.updatedAt=now;d[k]=e;META.book.updatedAt=now;META.updatedAt=now;msave()}
const bLogH=()=>{const i=typeof dlHi==='function'?dlHi():null;return i===null?null:H.habits[i]};
const bLog=d=>{const h=bLogH();const e=h&&(h.log||{})[d];return e&&!e.del?e:null};
const bOpen=()=>items.filter(i=>!i.done&&!i.deleted);
const bFocusOrder=(a,b)=>((a.forder??99)-(b.forder??99))||((b.top?1:0)-(a.top?1:0))||((a.created||0)-(b.created||0));
function bTypeOf(i,t){if(t.k==='OD')return(i.tags||[]).includes('overdue')||isOver(i);if((i.tags||[]).includes(t.tag))return true;return!!(t.ft&&i.list==='focus'&&typeof focusType==='function'&&focusType(i)===t.ft)}
const bLN={focus:'Focus',todo:'To do',cold:'Cold'};

function bPri(D){return[0,1,2].map(k=>{const e=(bGet(D).pri||[])[k];return e&&typeof e==='object'?{t:e.t||'',done:!!e.done}:{t:'',done:false}})}
function bPriPut(D,k,ch){bPut(D,x=>{const p=bPri(D).map(e=>({t:e.t,done:e.done}));Object.assign(p[k],ch);x.pri=p})}
const bList=a=>(a||[]).filter(e=>e&&typeof e==='object').map(e=>({t:e.t||'',done:!!e.done,...(e.tm!=null?{tm:e.tm||''}:{})}));
function bListPut(D,key,k,ch){bPut(D,x=>{const a=bList(x[key]);if(!a[k])return;Object.assign(a[k],ch);x[key]=a})}
function bFreeLn(key,k,e,extra=''){return`<div class="b-ln${e.done?' dn':''}">${bCb(e.done,`data-bfree="${key}" data-bi="${k}"`)}<textarea class="b-add" data-bfreet="${key}" data-bi="${k}" maxlength="500" rows="1" enterkeyhint="done" aria-label="Line ${k+1}">${esc(e.t)}</textarea>${extra}${e.t?`<button type="button" class="b-x" data-bfrex="${key}" data-bi="${k}" aria-label="Clear">×</button>`:''}</div>`}
const bFreeBlock=(key,arr,ph)=>`<div class="b-free-tail">`+bList(arr).map((e,k)=>bFreeLn(key,k,e)).join('')+bAddLn(key,ph)+`</div>`;
const bEmpty=()=>`<div class="b-empty">Nothing yet.</div>`;
const bReadTxt=t=>esc(t||'').replace(/\n/g,'<br>');
function bReadLn(cbAttr,text,extra='',done=false){return`<div class="b-ln${done?' dn':''}">${bCb(done,cbAttr)}<span class="t">${bReadTxt(text)}</span>${extra}</div>`}
function bFreeRead(key,arr){return bList(arr).map((e,k)=>e.t?bReadLn(`data-bfree="${key}" data-bi="${k}"`,e.t,'',e.done):'').join('')}
function bFreeView(id,key,arr,ph){return bIsEd(id)?bFreeBlock(key,arr,ph):bFreeRead(key,arr)}
function bNoteView(id,key,val,ph){return bIsEd(id)?`<textarea class="b-ruled" data-bnote="${key}" placeholder="${esc(ph)}">${esc(val||'')}</textarea>`:(val?`<div class="b-read">${bReadTxt(val)}</div>`:'')}
// ---------- small builders ----------
function bCard(cls,title,body,g,id){return`<div class="b-card ${cls}${g?' g':''}" data-box="${id||''}"><h3><span class="b-ht">${title}</span>${bEdBtn(id)}</h3><div class="b-body">${body||bEmpty()}</div></div>`}
const bCb=(on,attr)=>`<button type="button" class="b-cb${on?' ck':''}" ${attr} aria-label="${on?'Undo':'Done'}"></button>`;
function bItem(i,extra=''){const tg=(i.tags||[]).map(t=>BKSHORT[t]).filter(Boolean)[0];
 return`<div class="b-ln${i.done?' dn':''}">${bCb(i.done,`data-bdone="${i.id}"`)}<span class="t" data-bview="${i.id}">${esc(i.title)}</span>${extra}${tg?`<span class="b-tag">${tg}</span>`:''}</div>`}
const bBlank=n=>Array.from({length:Math.max(0,n)},()=>`<div class="b-ln blank"><span class="b-cb nb"></span><span class="t">&nbsp;</span></div>`).join('');
const bAddLn=(kind,ph,extra='')=>`<div class="b-ln"><span class="b-cb nb"></span><textarea class="b-add" data-badd="${kind}" ${extra} placeholder="${esc(ph)}" maxlength="500" rows="1" enterkeyhint="done"></textarea></div>`;
const bDots=d=>{const w=new Date(d+'T12:00').getDay();return`<span class="b-dots">${'SMTWTFS'.split('').map((x,k)=>`<u class="${k===w?'on':''}">${x}</u>`).join('')}</span>`};
const bBinoc='<svg class="b-binoc" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6.5" cy="15.5" r="3.5"/><circle cx="17.5" cy="15.5" r="3.5"/><path d="M6.5 12V7.2A2.2 2.2 0 0 1 8.7 5h1.3M17.5 12V7.2A2.2 2.2 0 0 0 15.3 5h-1.3M10 5h4M9.5 15.5h5"/></svg>';
function bGotoCtrl(){const v=(bs.sec==='day'||bs.sec==='mp')?bs.key:today();return`<label class="b-goto" title="Go to date">${bBinoc}<input type="date" data-bgoto="1" value="${v}" aria-label="Go to date"></label>`}
// ---------- v100g: Journal entries (plain timestamped text), Inbox backlog, Journal page, Archive ----------
const bIsoIST=ms=>new Date(ms+19800000).toISOString().slice(0,19)+'+05:30';
const bJTm=iso=>{if(!iso)return'';try{const d=new Date(iso);if(isNaN(d))return'';return d.toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit',hour12:true,timeZone:'Asia/Calcutta'})}catch(e){return''}};
const bJRaw=a=>(Array.isArray(a)?a:[]).filter(e=>e&&typeof e==='object'&&e.id).map(e=>Object.assign({},e));
const bJl=D=>bJRaw(bGet(D).jl).sort((p,q)=>String(p.at||'').localeCompare(String(q.at||'')));
function bJlAdd(D,v){const now=Date.now();bPut(D,x=>{x.jl=bJRaw(x.jl);x.jl.push({id:'j'+now.toString(36)+Math.random().toString(36).slice(2,6),t:v,at:bIsoIST(now)})})}
function bFlushJl(el){if(!el)return;const D=bKeyOf(el),id=el.dataset.bjlt,v=el.value,cur=bJRaw(bGet(D).jl).find(e=>e.id===id);if(!cur||!v.trim()||cur.t===v)return;
 bPut(D,x=>{x.jl=bJRaw(x.jl).map(e=>e.id===id?Object.assign(e,{t:v,ed:bIsoIST(Date.now())}):e)})}
function bJournalBody(D,dd){const ed=bIsEd('jnl');let h='';
 if(String(dd.jnl||'').trim())h+=ed?`<textarea class="b-ruled" data-bnote="jnl" placeholder="earlier note">${esc(dd.jnl)}</textarea>`:`<div class="b-read">${bReadTxt(dd.jnl)}</div>`;
 bJl(D).forEach(e=>{h+=`<div class="b-jle" data-bjl="${esc(e.id)}"><time>${esc(bJTm(e.at))}</time>${ed?`<textarea class="b-add" data-bjlt="${esc(e.id)}" maxlength="4000" rows="1" aria-label="Journal entry">${esc(e.t)}</textarea>`:`<span class="t">${bReadTxt(e.t)}</span>`}${e.ed?`<small class="b-jed">edited ${esc(bJTm(e.ed))}</small>`:''}</div>`});
 if(ed)h+=`<div class="b-jle"><time class="nb"></time><textarea class="b-add" data-badd="jl" maxlength="4000" rows="1" enterkeyhint="done" placeholder="+ add a journal entry (Shift+Enter for a new line)"></textarea></div>`;
 return h}
// Inbox: backlog = unticked lines on earlier day pages (same sources as the Murph page carry-over). Journal entries and visits are never in it.
const BINB=[['tdy',"Today's tasks"],['pri','Top 3'],['calls','Calls and emails'],['pend','Pending']];
function bInbKept(D){const a=(bGet(D)||{}).inb;return Array.isArray(a)?a.filter(e=>e&&typeof e==='object'&&String(e.t||'').trim()):[]}
function bBacklog(D){if(D!==today())return []; // v100j: backlogs are fetched only for today, never for past or future day pages
 const all=bD(),days=Object.keys(all).filter(k=>/^\d{4}-\d{2}-\d{2}$/.test(k)&&k<=D).sort(),lo=bAdd(D,-30),open=[],doneAt={},mine=new Set();
 const dn=(t,dt)=>{const n=bNorm(t);if(n&&dt>(doneAt[n]||''))doneAt[n]=dt};
 (bMd().done||[]).forEach(m=>dn(m.t,m.date));
 for(const k of days){const v=all[k]||{};
  BINB.forEach(([f,nm])=>{(Array.isArray(v[f])?v[f]:[]).forEach((e,i)=>{if(!e||typeof e!=='object'||!String(e.t||'').trim())return;
   if(e.done)dn(e.t,k);else if(k===D)mine.add(bNorm(e.t));else if(k>=lo)open.push({k:'l',src:k,f,i,sec:nm,t:String(e.t).trim()})})});
  const tm=bTmrLines(v.tmr);if(tm.length){const nx=bAdd(k,1),yt=Array.isArray((all[nx]||{}).yt)?all[nx].yt:[];
   tm.forEach((t,i)=>{const y=yt[i],d=!!(y&&typeof y==='object'?y.done:y);if(d)dn(t,nx);else if(k<D&&k>=lo)open.push({k:'y',src:k,i,sec:'Notes for tomorrow',t})})}}
 const seen=new Set(),out=[];
 open.sort((a,b)=>a.src.localeCompare(b.src)).forEach(it=>{const n=bNorm(it.t);if(seen.has(n)||mine.has(n)||(doneAt[n]&&doneAt[n]>=it.src))return;seen.add(n);out.push(it)});
 // v100p: an item ticked in today's Inbox stays on the list with its tick, so the tick can be seen and undone. It leaves the Inbox from the next day.
 const kept=bInbKept(D).map(e=>({k:e.k==='y'?'y':'l',src:e.src,f:e.f||'',i:+e.i||0,sec:e.sec||'',t:String(e.t).trim(),ck:true})).filter(it=>/^\d{4}-\d{2}-\d{2}$/.test(it.src)&&it.src<D&&it.src>=lo);
 kept.forEach(it=>{const n=bNorm(it.t);if(!n||seen.has(n)||out.some(o=>bNorm(o.t)===n))return;seen.add(n);out.push(it)});
 out.sort((a,b)=>a.src.localeCompare(b.src)||((a.i||0)-(b.i||0)));
 return out}
function bInbox(D){const L=bBacklog(D),openN=L.filter(it=>!it.ck).length,body=L.length?`<ul class="b-ilist">${L.map(it=>`<li class="${it.ck?'dn':''}"><label><input type="checkbox" class="b-ick" data-binb="${it.k}|${it.src}|${it.f||''}|${it.i}|${esc(it.t)}"${it.ck?' checked':''} aria-label="${it.ck?'Undo':'Done'}"><span class="t">${esc(it.t)}</span><small class="b-ifrom">from ${esc(bShort(it.src))}</small></label></li>`).join('')}</ul>`:`<div class="b-empty">Inbox is clear — no backlog.</div>`;
 return bCard('b-inbox',`Inbox${openN?` <em>${openN} backlog</em>`:''}`,body,false,'')}
// v100i: tick = mark the source line done. The row carries its source day/section/index AND its text: if the index no longer holds that text
// (list edited meanwhile), the line is found by its text; every earlier-day copy of the same text is ticked too, so the row cannot stay behind.
function bInboxTick(s){const p=s.split('|'),k=p[0],src=p[1],f=p[2],n=+p[3],txt=p.slice(4).join('|'),nt=bNorm(txt);
 const D=today(),kept=bInbKept(D),already=kept.some(e=>bNorm(e.t)===nt);
 const mark=(day,sec,i,on)=>{const a=bGet(day)[sec];if(!Array.isArray(a))return false;let j=-1;
  if(a[i]&&typeof a[i]==='object'&&bNorm(a[i].t)===nt)j=i;else j=a.findIndex(e=>e&&typeof e==='object'&&bNorm(e.t)===nt&&!!e.done!==on);
  if(j<0)return false;if(sec==='pri')bPriPut(day,j,{done:on});else bListPut(day,sec,j,{done:on});return true};
 const setY=(on)=>{const nx=bAdd(src,1),cnt=bTmrLines(bGet(src).tmr).length;bPut(nx,x=>{const a=Array.from({length:cnt},(_,j)=>!!(Array.isArray(x.yt)?(x.yt[j]&&typeof x.yt[j]==='object'?x.yt[j].done:x.yt[j]):0));a[n]=on;x.yt=a})};
 if(already){
  // v100p: ticking a kept row again undoes it, and the item returns to the open backlog
  if(k==='y')setY(false);else mark(src,f,n,false);
  if(nt){
   Object.keys(bD()).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&d<D).forEach(d=>{
    BINB.forEach(([sec])=>{
     const a=bGet(d)[sec];
     if(!Array.isArray(a))return;
     a.forEach((e,j)=>{
      if(e&&typeof e==='object'&&e.done&&bNorm(e.t)===nt){
       if(sec==='pri')bPriPut(d,j,{done:false});else bListPut(d,sec,j,{done:false});
      }
     });
    });
   });
   Object.keys(bD()).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&d<D).forEach(d=>{
    const tm=bTmrLines(bGet(d).tmr);
    if(!tm.length)return;
    const nx=bAdd(d,1);
    tm.forEach((t,i)=>{
     if(bNorm(t)!==nt)return;
     bPut(nx,x=>{
      const a=Array.from({length:tm.length},(_,j)=>!!(Array.isArray(x.yt)?(x.yt[j]&&typeof x.yt[j]==='object'?x.yt[j].done:x.yt[j]):0));
      a[i]=false;x.yt=a;
     });
    });
   });
  }
  bPut(D,x=>{x.inb=bInbKept(D).filter(e=>bNorm(e.t)!==nt)});
 }else{
  if(k==='y')setY(true);else mark(src,f,n,true);
  // same text still open on another earlier day: tick those copies as well
  if(nt){Object.keys(bD()).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&d<D).forEach(d=>{BINB.forEach(([sec])=>{const a=bGet(d)[sec];if(!Array.isArray(a))return;a.forEach((e,j)=>{if(e&&typeof e==='object'&&!e.done&&bNorm(e.t)===nt){if(sec==='pri')bPriPut(d,j,{done:true});else bListPut(d,sec,j,{done:true})}})})})}
  bPut(D,x=>{const a=bInbKept(D).filter(e=>bNorm(e.t)!==nt);a.push({k,src,f:f||'',i:n,t:txt});x.inb=a});
 }
 const ae=document.activeElement;if(ae&&ae.matches&&ae.matches('input.b-ick'))ae.blur(); // v100p: the checkbox keeps focus, and a redraw is skipped while a book field is focused
}
// Journal page: every day's entries, newest first, grouped by date (reads the same d[date].jl entries as the day pages)
function bJrRows(){const all=bD(),rows=[];let n=0;
 Object.keys(all).filter(k=>/^\d{4}-\d{2}-\d{2}$/.test(k)).sort().reverse().forEach(D=>{const v=all[D]||{},es=[];
  const leg=String(v.jnl||'').trim();if(leg)es.push({t:leg,leg:1});
  bJl(D).slice().reverse().forEach(e=>es.push(e));
  if(es.length){rows.push({h:D});es.forEach(e=>{rows.push({D,e});n++})}});
 return{rows,n}}
function bJrPages(){const ph=!bSpread(),cap=ph?26:27,per=ph?28:58,{rows,n}=bJrRows(),pages=[];let cur=[],u=0,last=null;
 const W=r=>r.h?1.8:String(r.e.t).split('\n').reduce((a,l)=>a+Math.max(1,Math.ceil(l.length/per)),0)+.3;
 rows.forEach((r,i)=>{let w=W(r);
  // a heading is kept together with its first entry (never ends a page)
  if(r.h&&rows[i+1])w+=W(rows[i+1]);
  if(u+w>cap&&cur.length){pages.push(cur);cur=[];u=0}
  if(!r.h&&!cur.length&&last)cur.push({h:r.D,cont:1}),u+=1.8;
  cur.push(r);u+=W(r);last=r.h?r.h:r.D});
 if(cur.length)pages.push(cur);
 return{pages,n}}
const bJrCount=()=>Math.max(1,bJrPages().pages.length);
function bJrPage(p){const{pages,n}=bJrPages(),N=Math.max(1,pages.length);if(p>=N)return bEndPage('End of the Journal');const pg=pages[p]||[];
 const hd=`<div class="b-hd"><div class="b-title">Journal<small>Hey Murph · all days · newest first · page ${p+1} of ${N}</small></div><div class="b-date"><span>Entries:</span> <b>${n}</b></div></div>`;
 const body=pg.length?pg.map(r=>r.h?`<button type="button" class="b-jgd" data-bday="${r.h}">${esc(bLong(r.h))}${r.cont?' <em>(continued)</em>':''}</button>`:`<div class="b-jle"${r.e.leg?'':` data-bjl="${esc(r.e.id)}" data-bjld="${r.D}"`}>${r.e.leg?'<time class="nb"></time>':`<time>${esc(bJTm(r.e.at))}</time>`}<span class="t">${bReadTxt(r.e.t)}</span>${r.e.ed?`<small class="b-jed">edited ${esc(bJTm(r.e.ed))}</small>`:''}</div>`).join(''):'<div class="b-empty">No journal entries yet. Write them in the Journal box on a day page.</div>';
 return hd+bCard('ice b-jr g','Journal <em>plain text · timestamped</em>',body,false,'')}
function bJrSpread(j){return{L:bJrPage(2*j),R:bJrPage(2*j+1),fo:'Journal'}}
// v100i: the Archive page is removed from the book (nothing archived is shown anywhere); the old data stays untouched in the file.
// ---------- Murph page (v100d): the bridge between Kannan and Murph ----------
const bMK='heymurph.murph.v1';
function bMd(){try{return JSON.parse(localStorage.getItem(bMK))||{}}catch(e){return{}}}
let bMpAt=0;function bMpPing(){const n=Date.now();if(n-bMpAt<30000)return;bMpAt=n;try{if(window.HMMurph)window.HMMurph()}catch(e){}}
const bMpTm=ts=>{if(!ts)return'';try{return new Date(ts).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit',hour12:true,timeZone:'Asia/Calcutta'})}catch(e){return''}};
const bNorm=s=>String(s||'').trim().replace(/\s+/g,' ').toLowerCase();
const bVisCust=t=>{const m=String(t||'').replace(/\s*\([^)]*\)\s*$/,'').trim();return /,/.test(m)?m.split(',').map(x=>x.trim()).filter(Boolean):[m].filter(Boolean)};
const bVisits=D=>{const v=((bMd().days||{})[D]||{}).visits;return Array.isArray(v)?v:[]};
// v100f: apply Murph's "done" marks to day-page lines once (marker in d[date].mx keeps a later untick). Runs after a sync so it never works on stale data.
function bApplyDoneAll(){const L=bMd().done;if(!Array.isArray(L)||!L.length||!window.SyncCore)return false;let ch=false;
 for(const m of L){const D=m.date,sec=m.sec,nt=bNorm(m.t),dd=bGet(D),arr=dd[sec];if(!Array.isArray(arr))continue;
  const mid='d'+SyncCore.textHash(D+'|'+sec+'|'+nt);if(dd.mx&&dd.mx[mid])continue;
  if(!arr.some(e=>e&&typeof e==='object'&&!e.done&&bNorm(e.t)===nt))continue;
  bPut(D,x=>{x[sec]=(x[sec]||[]).map(e=>e&&typeof e==='object'&&bNorm(e.t)===nt?Object.assign({},e,{done:true}):e);x.mx=Object.assign({},x.mx,{[mid]:{done:1,ts:Date.now(),auto:1}})});ch=true}
 return ch}
// v100q: the two 28 Dec 2026 notes were saved in the older journal store, which the day-page Journal does not show. Place them on that day's Journal.
function bPlaceDayJournal(){if(typeof J==='undefined'||typeof META==='undefined')return false; // v100r: every Murph journal note (id murph-j-*) shows on its day's Journal, once
 const d=bD();let ch=false;const cut=Date.parse('2026-12-27T00:00:00+05:30');
 for(const src of (J||[])){if(!src||src.deleted||!/^murph-j-/.test(String(src.id||''))||!String(src.text||'').trim())continue;
  const cr=+src.created||Date.parse(src.created)||0;if(!cr||cr<cut)continue;
  const D=new Date(cr+19800000).toISOString().slice(0,10);
  const day=d[D]||{},jl=bJRaw(day.jl),jp=Array.isArray(day.jp)?day.jp:[];if(jl.some(e=>e.id===src.id)||jp.includes(src.id))continue;
  const copy=JSON.parse(JSON.stringify(day));copy.jl=jl;copy.jl.push({id:src.id,t:String(src.text).trim(),at:bIsoIST(cr)});copy.jp=jp.concat(src.id);
  copy.updatedAt=Date.now();d[D]=copy;ch=true}
 if(ch){META.book.updatedAt=Date.now();META.updatedAt=Date.now();msave()}
 return ch}
window.addEventListener('hm-synced',()=>{try{bPlaceDayJournal();bApplyDoneAll();if(typeof view!=='undefined'&&view==='book'&&!bkBusy)renderBook(true)}catch(e){console.warn('murph done',e)}}); // v100i: always redraw after a sync so month counts and day types reflect synced data
function bMp(D){bMpPing();const t=today(),dd=bGet(D),M=bMd(),md=(M.days||{})[D]||{},ak=(M.acks||{})[D],mx=dd.mx||{};
 const rel=D===t?'Today':D===bAdd(t,-1)?'Yesterday':D===bAdd(t,1)?'Tomorrow':'';
 const hd=`<div class="b-hd"><div class="b-title">Murph page<small>Hey Murph · the bridge between Kannan and Murph</small></div><div class="b-date"><span>Date:</span> <b>${bLong(D)}</b>${rel?`<span class="b-rel" data-brel="${rel}">${rel}</span>`:''}${D!==t?'<button type="button" class="b-today" data-btoday="1">← Back to today</button>':''}${bEdAllBtn()}<br>${bGotoCtrl()}${bDots(D)}</div></div>`;
 const km=dd.km||'',st=km.trim()?(ak&&window.SyncCore&&ak.h===SyncCore.textHash(km)?'<div class="b-mst ok">✓ Murph has read this</div>':'<div class="b-mst">Waiting for Murph</div>'):'';
 const L=hd+bCard('sky b-kb','Kannan → Murph <em>write here for Murph’s attention</em>',st+bNoteView('km','km',km,'Write to Murph — anything you want him to look at…'),false,'km');
 const nl=(md.notes||[]).slice().sort((a,b)=>(a.ts||0)-(b.ts||0)).map(n=>`<div class="b-ln"><span class="b-cb nb"></span><span class="t">${bReadTxt(n.t)}${n.ts?`<small class="b-msrc">${esc(bMpTm(n.ts))}</small>`:''}</span></div>`).join('');
 const bMpShow=c=>{const src=String(c.src||'');if(!/^\d{4}-\d{2}-\d{2}$/.test(src)||src>=D)return false;if((M.done||[]).some(m=>m.date===src&&bNorm(m.t)===bNorm(c.t)))return false;return !/\b(Damage Control|Preventive Damage Control|Overdue|Necessary|Quick Wins|Thankless|Focus List)\b/.test(String(c.sec||''))}; // v100e: only earlier-day day-page lines; task-page lines and anything dated today/later are hidden
 const car=(md.carried||[]).filter(c=>bMpShow(c)&&!(mx[c.id]&&mx[c.id].clr)),open=car.filter(c=>!(mx[c.id]&&mx[c.id].done)).length;
 const cl=car.map(c=>{const dn=!!(mx[c.id]&&mx[c.id].done);return`<div class="b-ln${dn?' dn':''}">${bCb(dn,`data-bmx="${esc(c.id)}"`)}<span class="t">${bReadTxt(c.t)}<small class="b-msrc">from ${esc(c.src?bShort(c.src):'earlier')}${c.sec?' · '+esc(c.sec):''}</small></span><button type="button" class="b-mxc" data-bmxc="${esc(c.id)}" aria-label="Clear" title="Clear from this list">×</button></div>`}).join('');
 const R=bCard('slate b-mk','Murph → Kannan <em>notes for your attention</em>',nl||`<div class="b-empty">Nothing from Murph for this day.</div>`,false,'')
  // v100j: the "Carried over from earlier days" box and its note are removed from the Murph page (md.carried and mx data kept hidden); backlogs surface only in today's Inbox
  +`<div class="b-mut b-mnote">Your writing is blue; Murph’s is black.</div>`;
 return{L,R,pv:bShort(bAdd(D,-1)),nx:bShort(bAdd(D,1)),fo:bShort(D)}}
// ---------- Day ----------
function bDay(D){const t=today(),lg=bLog(D),dd=bGet(D),h=bLogH();
 const rel=D===t?'Today':D===bAdd(t,-1)?'Yesterday':D===bAdd(t,1)?'Tomorrow':'';
 const hd=`<div class="b-hd"><div class="b-title">Daily Planner<small>Hey Murph · Day page</small></div><div class="b-date"><span>Date:</span> <b>${bLong(D)}</b>${rel?`<span class="b-rel" data-brel="${rel}">${rel}</span>`:''}${D!==t?'<button type="button" class="b-today" data-btoday="1">← Back to today</button>':''}${bEdAllBtn()}<br><span class="b-clock" data-bkclock="1">${bkTime()}</span>${bGotoCtrl()}${bDots(D)}${(()=>{const l0=bLog(D),ty0=l0&&l0.type;return ty0?`<br><span class="b-hdt ${ty0}" data-bdtype="${ty0}">${esc((typeof dlName==='function'&&dlName(ty0))||ty0)}</span>`:''})()}</div></div>`;
 let ev='';
 if(lg&&(lg.type||lg.place||lg.plan))ev+=`<div class="b-ev"><time>${esc((lg.type&&typeof dlName==='function'&&dlName(lg.type))||'Note')}</time><span class="t">${esc([lg.place,lg.plan||lg.act].filter(Boolean).join(' · ')||'Day log')}</span></div>`;
 if(bIsEd('ev')){bList(dd.ev).forEach((x,k)=>{ev+=`<div class="b-ev${x.done?' dn':''}">${bCb(x.done,`data-bfree="ev" data-bi="${k}"`)}<time>${esc(x.tm||'•')}</time><textarea class="b-add" data-bfreet="ev" data-bi="${k}" maxlength="500" rows="1" enterkeyhint="done" aria-label="Event ${k+1}">${esc(x.t)}</textarea><button type="button" class="b-x" data-bfrex="ev" data-bi="${k}" aria-label="Clear">×</button></div>`});ev+=bAddLn('ev','+ add event, e.g. 10:00 Call NITC')}
 else bList(dd.ev).forEach((x,k)=>{if(x.t)ev+=`<div class="b-ev${x.done?' dn':''}">${bCb(x.done,`data-bfree="ev" data-bi="${k}"`)}<time>${esc(x.tm||'•')}</time><span class="t">${esc(x.t)}</span></div>`});
 const events=bCard('sky',D===t?(bIsEd('ev')?'Today’s events <em>calendar · or write one</em>':'Today’s events'):(bIsEd('ev')?'Events <em>calendar · or write one</em>':'Events'),ev,false,'ev');
 const pri=bPri(D),phs=['first priority — write anything','second priority — write anything','third priority — write anything'];
 const topLines=bIsEd('pri')?pri.map((p,k)=>`<div class="b-ln b-pri${p.done?' dn':''}"><span class="b-fn">${k+1}</span>${bCb(p.done,`data-bpri="${k}"`)}<textarea class="b-add" data-bprit="${k}" placeholder="${phs[k]}" maxlength="500" rows="1" enterkeyhint="done" aria-label="Priority ${k+1}">${esc(p.t)}</textarea>${p.t?`<button type="button" class="b-x" data-bprix="${k}" aria-label="Clear">×</button>`:''}</div>`).join(''):pri.map((p,k)=>p.t?`<div class="b-ln b-pri${p.done?' dn':''}"><span class="b-fn">${k+1}</span>${bCb(p.done,`data-bpri="${k}"`)}<span class="t">${esc(p.t)}</span></div>`:'').join('');
 const top=bCard('salmon','Top 3 priorities',topLines,false,'pri');
 const todayL=bCard('sage',D===t?'Today’s tasks':'Tasks',bYestTaskBlock(D)+bFreeView('tdy','tdy',dd.tdy,'+ write a task for this day'),false,'tdy');
 const pend=bCard('peach','Pending',bFreeView('pend','pend',dd.pend,'+ write a pending item'),false,'pend');
 const vs=bVisits(D),vis=vs.length?bCard('slate b-mk','Visits <em>from intranet</em>',vs.map(v=>`<div class="b-ln"><span class="b-cb nb"></span><span class="t">${bReadTxt(v.t)}</span></div>`).join(''),false,''):'';
 const L=hd+events+vis+top+todayL; // v100h: Pending box removed from the day page (data kept; shown in Archive; open items stay in the Inbox)
 let hb='';(H.habits||[]).forEach((x,k)=>{if(x.dl){const ty=lg&&lg.type||'',more=['wo','hol','leave'];
   if(bIsEd('habits')){hb+=`<div class="b-hb"><span class="nm">Day log</span><div class="b-seg">${[['local','Local'],['out',bSpread()?'Out station':'Out stn'],['office','Office']].map(([v,n])=>`<button type="button" class="${v}${ty===v?' on':''}" data-bdl="${v}" data-bh="${k}">${n}</button>`).join('')}<select data-bdlm="${k}" class="${more.includes(ty)?'on':''}" aria-label="Other day type"><option value="">More…</option>${[['wo','WO'],['hol','Holiday'],['leave','Leave']].map(([v,n])=>`<option value="${v}"${ty===v?' selected':''}>${n}</option>`).join('')}</select></div></div>
   <div class="b-hb"><span class="nm">Customer</span><input class="b-cust" data-bcust="${k}" value="${esc(lg&&lg.place||'')}" placeholder="${ty==='office'?'no visit today — or write anything':'customer / place — write anything'}" maxlength="80" enterkeyhint="done"></div>
   <div class="b-hb"><span class="nm">Remarks</span><input class="b-cust" data-bplan="${k}" value="${esc(lg&&lg.plan||'')}" placeholder="note about the day — write anything" maxlength="500" enterkeyhint="done"></div>`}
   else{if(ty)hb+=`<div class="b-hb"><span class="nm">Day log</span><span class="b-chip ${ty}">${esc((typeof dlName==='function'&&dlName(ty))||ty)}</span></div>`;
    if(lg&&lg.place)hb+=`<div class="b-hb"><span class="nm">Customer</span><span class="t">${esc(lg.place)}</span></div>`;
    if(lg&&lg.plan)hb+=`<div class="b-hb"><span class="nm">Remarks</span><span class="t">${esc(lg.plan)}</span></div>`}}
  else hb+=`<div class="b-hb"><span class="nm">${esc(x.name||'Habit')}</span>${bCb(!!(x.days||{})[D],`data-bhab="${k}"`)}${bIsEd('habits')?`<span class="b-mut">${(x.days||{})[D]?'done':'tick when done'}</span>`:((x.days||{})[D]?'<span class="b-mut">done</span>':'')}</div>`});
 const habits=bCard('mint','Habits / Day log',hb,false,'habits');
 
 const journal=bCard('ice b-jcard','Journal <em>plain text · timestamped</em>',bJournalBody(D,dd),false,'jnl');
 const R=`<div class="b-row" style="flex:none">${bkMini(D)}${D===today()?bInbox(D):''}</div>`+habits+journal;
 return{L,R,pv:bShort(bAdd(D,-1)),nx:bShort(bAdd(D,1)),fo:bShort(D)}}
// ---------- Month ----------
const BKLC={out:'Out',local:'Loc',office:'Off',wo:'WO',hol:'Hol',leave:'Lv'};
// v100i: Apple-Watch-style activity ring for the month's Out station days (live from the habits log). Lap 1 fills to the benchmark (8); above 8 a second lap fills, complete ("perfect") at 10.
function bOutRing(o){const R1=40,R2=30,C1=2*Math.PI*R1,C2=2*Math.PI*R2,p1=Math.min(o,BKOUT)/BKOUT,p2=Math.max(0,Math.min(o-BKOUT,2))/2,perfect=o>=10;
 return `<svg class="b-oring${perfect?' perfect':''}" viewBox="0 0 100 100" width="104" height="104" role="img" aria-label="${o} of ${BKOUT} Out station days"><circle cx="50" cy="50" r="${R1}" fill="none" stroke="#ffd9c4" stroke-width="9"/>${p1>0?`<circle cx="50" cy="50" r="${R1}" fill="none" stroke="#fa4d1e" stroke-width="9" stroke-linecap="round" stroke-dasharray="${(C1*p1).toFixed(2)} ${C1.toFixed(2)}" transform="rotate(-90 50 50)"/>`:''}${p2>0?`<circle cx="50" cy="50" r="${R2}" fill="none" stroke="#ffd9c4" stroke-width="7"/><circle cx="50" cy="50" r="${R2}" fill="none" stroke="${perfect?'#ffb800':'#ff7a3d'}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(C2*p2).toFixed(2)} ${C2.toFixed(2)}" transform="rotate(-90 50 50)"/>`:''}<text x="50" y="55" text-anchor="middle" class="b-oring-n">${o}/${BKOUT}</text></svg>`}
function bMonth(M){const[y,m]=M.split('-').map(Number),first=new Date(y,m-1,1),n=new Date(y,m,0).getDate(),lead=first.getDay(),t=today(),h=bLogH();
 let cells='SMTWTFS'.split('').map(x=>`<div class="dw">${x}</div>`).join('');for(let k=0;k<lead;k++)cells+='<div class="b-cd off"></div>';
 const cnt={out:0,local:0,office:0,wo:0,hol:0,leave:0};
 for(let d=1;d<=n;d++){const iso=`${M}-${String(d).padStart(2,'0')}`,lg=bLog(iso),dow=(lead+d-1)%7,ty=lg&&lg.type||(dow===0?'wo':'');if(lg&&lg.type)cnt[lg.type]=(cnt[lg.type]||0)+1;
  const ev=(bGet(iso).ev||[]),open=0;
  const lines=[lg&&lg.place,...ev.map(x=>x.t)].filter(Boolean);
  const vv=bVisits(iso),vl=vv.filter(v=>!(lg&&lg.place&&bNorm(lg.place)===bNorm(bVisCust(v.t).join(', ')))).flatMap(v=>bVisCust(v.t));
  cells+=`<button type="button" class="b-cd ${ty}${iso===t?' tdy':''}" data-bday="${iso}"${vv.length?` title="${esc(vv.map(v=>v.t).join(' · '))}"`:''}><b>${d}</b>${ty&&(lg||dow===0)?`<span class="mk">${BKLC[ty]||''}</span>`:''}${lines.slice(0,3).map(x=>`<i>${esc(x)}</i>`).join('')}${vl.slice(0,4-Math.min(3,lines.length)).map(x=>`<i class="mv">${esc(x)}</i>`).join('')}${vv.length?'<span class="mvd"></span>':''}${open?`<span class="nt${iso<t?' od':''}">${open}</span>`:''}</button>`}
 const rows=Math.ceil((lead+n)/7);for(let k=lead+n;k<rows*7;k++)cells+='<div class="b-cd off"></div>';
 const hd=`<div class="b-hd"><div class="b-title">Calendar<small>Hey Murph · month page · tap a day to open it</small></div><div class="b-date"><button type="button" class="b-mnav" data-bmm="-1" aria-label="Previous month">‹</button> <b>${bMon(M)}</b> <button type="button" class="b-mnav" data-bmm="1" aria-label="Next month">›</button>${M!==t.slice(0,7)?'<button type="button" class="b-today" data-bmnow="1">This month</button>':''}${bEdAllBtn()}</div></div>`;
 const lg='<div class="b-legend"><span style="--c:#ffb784">Out station</span><span style="--c:#bfe8c8">Local</span><span style="--c:#dfe5ff">Office</span><span style="--c:#fff3b8">WO</span><span style="--c:#ffd9a0">Holiday</span><span style="--c:#e3d4fb">Leave</span></div>';
 const ov=`<div class="b-card sky g"><h3>Month overview <em>events and Day log</em></h3><div class="b-cal" style="grid-template-rows:18px repeat(${rows},1fr)">${cells}</div>${lg}</div>`;
 const o=cnt.out,places=h?Object.keys(h.log||{}).filter(d=>d.startsWith(M)&&!h.log[d].del&&h.log[d].type==='out').sort().map(d=>`${+d.slice(8)}${h.log[d].place?' '+h.log[d].place:''}`):[];
 const ring=bOutRing(o);
 const meter=bCard('peach','Out station days <em>benchmark '+BKOUT+' · 10 is perfect</em>',`<div class="b-oring-row">${ring}<div class="b-oring-txt"><div class="b-mut" style="overflow:hidden;text-overflow:ellipsis">${esc(places.join(' · ')||'none logged yet')}</div><div class="b-mut">${o>=10?'Perfect — 10 or more':o>=BKOUT?'benchmark met · '+(10-o)+' to perfect':(BKOUT-o)+' to go'}</div><div class="b-mut b-ocounts">Local ${cnt.local} · Office ${cnt.office} · WO ${cnt.wo} · Holiday ${cnt.hol} · Leave ${cnt.leave}</div></div></div>`);
 const L=hd+ov;
 const mg=bGet(M);
 const goals=bCard('salmon','Month goals / key items',bFreeView('goals','goals',mg.goals,'+ add a goal for '+bMon(M)),false,'goals');
 const up=[];for(let d=1;d<=n;d++){const iso=`${M}-${String(d).padStart(2,'0')}`;(bGet(iso).ev||[]).forEach(x=>{if(x.t)up.push([iso,(x.tm?x.tm+' ':'')+x.t])})}
 up.sort((a,b)=>a[0].localeCompare(b[0]));const upc=up.filter(x=>x[0]>=(M===t.slice(0,7)?t:M+'-01'));
 const coming=bCard('lav','Notes',upc.map(([d,x])=>`<div class="b-ev" data-bday="${d}"><time>${+d.slice(8)} ${new Date(d+'T12:00').toLocaleDateString('en-GB',{month:'short'})}</time><span class="t">${esc(x)}</span></div>`).join('')||'<div class="b-empty">Nothing dated yet.</div>',true);
 let hm=`<div class="b-mdl">${Array.from({length:n},(_,k)=>`<span>${k+1}</span>`).join('')}</div>`;
 (H.habits||[]).forEach(x=>{hm+=`<div class="b-hname">${esc(x.dl?'Day log':(x.name||'Habit'))}</div><div class="b-mdots" style="grid-template-columns:repeat(${n},1fr)">${Array.from({length:n},(_,k)=>{const iso=`${M}-${String(k+1).padStart(2,'0')}`;let c='';if(x.dl){const e=(x.log||{})[iso];c=e&&!e.del&&e.type?e.type:''}else c=(x.days||{})[iso]?'on':'';return`<span class="${c}${iso>t?' fut':''}" title="${iso}"></span>`}).join('')}</div>`});
 const habits=bCard('mint','Habits <em>month view</em>',hm+'<div class="b-legend"><span style="--c:#ff9a3d">Out station</span><span style="--c:#7ccf8f">Local</span><span style="--c:#9fb4ff">Office</span><span style="--c:#ffe27a">WO</span><span style="--c:#2fa84f">Done</span></div>');
 const vm=[];for(let d=1;d<=n;d++){const iso=`${M}-${String(d).padStart(2,'0')}`;bVisits(iso).forEach(v=>vm.push([iso,v.t]))}
 const visc=vm.length?bCard('slate b-mk b-vlist','Visits <em>from intranet</em>',`<div class="b-vscroll">${vm.map(([d,x])=>`<div class="b-ev" data-bday="${d}"><time>${+d.slice(8)} ${new Date(d+'T12:00').toLocaleDateString('en-GB',{month:'short'})}</time><span class="t">${esc(x)}</span></div>`).join('')}</div>`,false):'';
 const R=meter+visc+coming; // v100j: the Month goals / key items box is removed too (its data mg.goals kept hidden) // v100i: the Habits month view card is removed from the Month page (habits data kept; the day-page Habits / Day log box stays)
 return{L,R,pv:bMon(bAddM(M,-1)).split(' ')[0],nx:bMon(bAddM(M,1)).split(' ')[0],fo:bMon(M)}}
// ---------- Task types ----------
function bTypePage(t,idx){const L=bOpen().filter(i=>['focus','todo'].includes(i.list)&&bTypeOf(i,t)).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||(a.created-b.created));
 const id='type-'+t.k;
 const hd=`<div class="b-hd"><div class="b-title" style="font-size:26px">${t.n}<small>Hey Murph · task type ${idx+1} of 6</small></div><div class="b-date"><span>Priority</span> <b>#${idx+1} of 6</b>${bEdAllBtn()}</div></div>`;
 const add=bIsEd(id)?bAddLn('type','+ write a To do tagged '+t.k,`data-btag="${esc(t.tag)}"`):'';
 const body=`<div class="b-desc">${t.d}</div>`+L.map(i=>bItem(i,`<span class="b-tag">${bLN[i.list]||''}${i.due?' · '+i.due.slice(8)+'/'+i.due.slice(5,7):''}</span>`)).join('')+(L.length?'':'<div class="b-empty">Nothing here. Good.</div>')+add;
 const c=bCard(t.c+' b-roomy',`${t.n} <em>${t.k} · ${L.length} open</em>`,body,false,id);
 const ord=bCard('butter','Priority order',`<div class="b-order">${BKT.map(x=>`<b class="${x.k===t.k?'on':''}">${x.k}</b>`).join('<span>→</span>')}</div>`);
 return hd+c+ord}
function bTypes(j){const a=BKT[2*j],b=BKT[2*j+1];return{L:bTypePage(a,2*j),R:bTypePage(b,2*j+1),pv:j>0?BKT[2*j-1].n:'Month',nx:j<2?BKT[2*j+2].n:'Tasks · Cold',fo:a.k+' · '+b.k}}
// ---------- Cold Storage (journal of text entries, not tasks) ----------
const bColdL=()=>items.filter(i=>i.list==='cold'&&!i.deleted).sort((a,b)=>(b.created||0)-(a.created||0));
const bColdN=()=>Math.max(1,Math.ceil((bColdL().length+1)/(BKCOLD*2)));
function bColdEntry(i){const id='cent-'+i.id,ed=bIsEd(id),when=bEntryDate(i);
 if(ed)return`<div class="b-cent ed" data-box="${id}"><div class="b-jehd">${when?`<span class="jt">${esc(when)}</span>`:'<span></span>'}${bEdBtn(id)}</div><textarea class="b-add" data-bcoldt="${i.id}" rows="1" maxlength="500" enterkeyhint="done" aria-label="Entry title">${esc(i.title||'')}</textarea><textarea class="b-ruled" data-bcoldn="${i.id}" placeholder="write the entry…">${esc(i.notes||'')}</textarea></div>`;
 return`<div class="b-cent" data-box="${id}"><div class="b-jehd">${when?`<span class="jt">${esc(when)}</span>`:'<span></span>'}${bEdBtn(id)}</div><div class="jx">${esc(i.title||'')}</div>${i.notes?`<div class="b-read">${bReadTxt(i.notes)}</div>`:''}</div>`}
function bColdPage(L,from,pg,total,last){const ed=bIsEd('cold');
 const rows=L.slice(from,from+BKCOLD).map(bColdEntry).join('');
 const hd=`<div class="b-hd"><div class="b-title">Cold Storage<small>Hey Murph · journal of entries · page ${pg} of ${total}</small></div><div class="b-date"><span>Entries:</span> <b>${L.length}</b>${bEdAllBtn()}</div></div>`;
 const neu=ed&&from===0?`<div class="b-cent-new"><textarea class="b-add" data-badd="cold" placeholder="+ new entry — title" maxlength="500" rows="1" enterkeyhint="done"></textarea><textarea class="b-ruled" data-bcoldnew="1" placeholder="write the entry…"></textarea></div>`:'';
 const body=(neu+rows)||(from?'':'<div class="b-empty">Nothing yet.</div>');
 const card=bCard('ice b-roomy',`Cold Storage <em>page ${pg} of ${total}</em>`,body,false,'cold');
 const info=bCard('butter','A journal, not a task list',`<div class="b-mut">These are text entries to keep — not tasks. They do not appear in Pending, the Focus List or the task-type pages.</div>`);
 return hd+card+info}
function bCold(s){const L=bColdL(),N=bColdN(),a=s*2*BKCOLD,last=s===N-1;
 return{L:bColdPage(L,a,2*s+1,2*N,false),R:bColdPage(L,a+BKCOLD,2*s+2,2*N,last),pv:s>0?'Cold page '+(2*s):'Thankless',nx:s<N-1?'Cold page '+(2*s+3):'',fo:'Cold Storage'}}
// ---------- v98 helpers ----------
const bkTime=()=>new Date().toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit',hour12:true});
setInterval(()=>{document.querySelectorAll('[data-bkclock]').forEach(x=>x.textContent=bkTime())},15000);
let bkMiniM=null,bkMiniFor=null;
function bkMini(D){if(bkMiniFor!==D){bkMiniFor=D;bkMiniM=D.slice(0,7)}const M=bkMiniM,[y,m]=M.split('-').map(Number),lead=new Date(y,m-1,1).getDay(),n=new Date(y,m,0).getDate(),t=today();
 let c='SMTWTFS'.split('').map(x=>`<b>${x}</b>`).join('');for(let k=0;k<lead;k++)c+='<i></i>';
 for(let d=1;d<=n;d++){const iso=`${M}-${String(d).padStart(2,'0')}`,lg=bLog(iso);c+=`<button type="button" class="${iso===t?'tdy ':''}${iso===D?'sel ':''}${lg&&lg.type?'lt-'+lg.type:''}" data-bday="${iso}">${d}</button>`}
 return`<div class="b-card sky b-mini"><div class="b-mh"><button type="button" data-bkmm="-1" aria-label="Previous month">‹</button><span>${new Date(M+'-01T12:00').toLocaleDateString('en-GB',{month:'short',year:'numeric'})}</span><button type="button" data-bkmm="1" aria-label="Next month">›</button></div><div class="b-mg">${c}</div></div>`}
// ---------- Focus List ----------
function bkFocus(){const F=openIn('focus').sort(bFocusOrder),p1=F.filter(x=>x.top).length,ed=bIsEd('focus');let rows='',addShown=false;
 for(let n=0;n<CAP;n++){const f=F[n];if(f){const ty=typeof focusType==='function'?focusType(f):'',tk={'Damage control':'DC','Preventive damage control':'PDC','Necessary task':'NT'}[ty];
   rows+=`<div class="b-ln b-fs"><span class="b-fn">${n+1}</span>${bCb(false,`data-bdone="${f.id}"`)}<span class="t" data-bview="${f.id}">${esc(f.title)}</span>${tk?`<span class="b-tag">${tk}</span>`:''}${ed?`<button type="button" class="b-p1${f.top?' on':''}" data-bkp1="${f.id}" title="Top priority (max ${TOPCAP})">P1</button><button type="button" class="b-up" data-bkcold="${f.id}" title="Send to Cold Storage">▼</button>`:(f.top?'<span class="b-tag navy">P1</span>':'')}</div>`}
  else if(ed&&!addShown){addShown=true;rows+=`<div class="b-ln b-fs"><span class="b-fn">${n+1}</span><textarea class="b-add" data-badd="focus" placeholder="+ add a Focus topic (Customer - Product - End user)" maxlength="500" rows="1" enterkeyhint="done"></textarea></div>`}
  else if(ed)rows+=`<div class="b-ln b-fs blank"><span class="b-fn">${n+1}</span><span class="t">&nbsp;</span></div>`}
 const hd=`<div class="b-hd"><div class="b-title">Focus List<small>Hey Murph · 10 topics · max ${TOPCAP} P1</small></div><div class="b-date"><span>Open:</span> <b>${F.length} / ${CAP}</b><br><span>P1:</span> <b>${p1} / ${TOPCAP}</b>${bEdAllBtn()}</div></div>`;
 const L=hd+bCard('salmon b-roomy','Focus topics',rows,false,'focus')+bCard('butter','Focus rules',`<div class="b-mut">Always 10 topics. When one is added, send one off the list (▼) if you need the room. Cold Storage is a journal of text entries, not a task list. P1 = top priority, at most ${TOPCAP}.</div>`);
 const sl=typeof idSlots==='function'?idSlots():[];
 const ids=bCard('peach','Important dates <em>shown on the Calendar and Day pages</em>',bIsEd('ids')?sl.map((x,k)=>`<div class="b-ln b-id"><span class="b-fn">${k+1}</span><input type="date" class="b-iddate" data-bkid="${k}" value="${esc(x.date)}" aria-label="Important date ${k+1}"><input class="b-add b-idtext" data-bkid="${k}" value="${esc(x.text)}" placeholder="what happens" maxlength="120" enterkeyhint="done"></div>`).join(''):sl.map((x,k)=>(x.date||x.text)?`<div class="b-ln b-id"><span class="b-fn">${k+1}</span><span class="t">${esc(x.date||'')} — ${esc(x.text||'')}</span></div>`:'').join(''),false,'ids');
 let lk='';for(const f of F){const T=openIn('todo').filter(t=>t.topic===f.id).sort(todoSort);if(T.length)lk+=`<div class="b-sub">${esc(f.title)}</div>`+T.map(t=>bItem(t,t.due?`<span class="b-tag${isOver(t)?' red':''}">${t.due.slice(8)}/${t.due.slice(5,7)}</span>`:'')).join('')}
 const linked=bCard('lav','Linked To dos <em>by Focus topic</em>',lk||'<div class="b-empty">No To dos linked yet. Link them from a topic’s Edit.</div>',true);
 return{L,R:ids+linked}}
// ---------- Tasks ----------
const BKADDT=[['','No type'],['damage control','DC'],['preventive damage control','PDC'],['necessary task','NT'],['quick wins','QW'],['thankless','TH']];
function bkTasks(){const T=openIn('todo').sort((a,b)=>(isOver(b)-isOver(a))||todoSort(a,b)),od=T.filter(isOver).length,ed=bIsEd('todo');
 const hd=`<div class="b-hd"><div class="b-title">Tasks<small>Hey Murph · To dos · Cold Storage on the other page</small></div><div class="b-date"><span>Open:</span> <b>${T.length}</b>${od?`<br><span>Overdue:</span> <b>${od}</b>`:''}${bEdAllBtn()}</div></div>`;
 const ln=T.map(i=>{const ss=subsOf(i);return bItem(i,`${ss.length?`<span class="b-tag">☑ ${ss.filter(s=>s.done).length}/${ss.length}</span>`:''}${i.due?`<span class="b-tag${isOver(i)?' red':''}">${i.due.slice(8)}/${i.due.slice(5,7)}</span>`:''}`)}).join('');
 const add=ed?`<div class="b-ln"><span class="b-cb nb"></span><textarea class="b-add" data-badd="todo" placeholder="+ add a To do" maxlength="500" rows="1" enterkeyhint="done"></textarea><select class="b-tsel" aria-label="Task type">${BKADDT.map(([v,n])=>`<option value="${v}">${n}</option>`).join('')}</select></div>`:'';
 const done=items.filter(i=>i.done&&i.list==='todo').sort((a,b)=>(b.doneAt||0)-(a.doneAt||0)).slice(0,8);
 const L=hd+bCard('sage b-roomy','To do <em>overdue first</em>',add+ln||'<div class="b-empty">All clear.</div>',false,'todo')+bCard('mint','Done recently <em>tick to undo</em>',done.map(i=>bItem(i)).join('')||'<div class="b-empty">Nothing yet.</div>',true);
 return{L,R:bColdPane(),pv:'Thankless',nx:'Delivery',fo:'Tasks · Cold'}}
function bColdPane(){const L=bColdL(),ed=bIsEd('cold');
 const hd=`<div class="b-hd"><div class="b-title">Cold Storage<small>Hey Murph · journal of entries</small></div><div class="b-date"><span>Entries:</span> <b>${L.length}</b>${bEdAllBtn()}</div></div>`;
 const neu=ed?`<div class="b-cent-new"><textarea class="b-add" data-badd="cold" placeholder="+ new entry — title" maxlength="500" rows="1" enterkeyhint="done"></textarea><textarea class="b-ruled" data-bcoldnew="1" placeholder="write the entry…"></textarea></div>`:'';
 const rows=L.map(bColdEntry).join('');
 const card=bCard('ice b-roomy','Cold Storage',neu+rows||'<div class="b-empty">Nothing yet.</div>',false,'cold');
 const info=bCard('butter','A journal, not a task list',`<div class="b-mut">These are text entries to keep — not tasks. They do not appear in Pending, the Focus List or the task-type pages. Tasks stay on the other page of this sheet.</div>`);
 return hd+card+info}
function bCm(v){if(v==null||v==='')return'';const n=+v;return Number.isFinite(n)?'₹'+n.toLocaleString('en-IN',{maximumFractionDigits:2})+' L':String(v)}
function bPOMeta(i){return[i.customer,i.cm?bCm(i.cm):'',i.stage,i.due?('Close: '+bShort(i.due)):''].filter(Boolean).join(' · ')}
function bPORow(i){const id='po-'+i.id,ed=bIsEd(id)||bIsEd('po');
 if(ed)return`<div class="b-porow ed" data-box="${id}"><div class="b-jehd"><span class="jt">${i.done?'Done':(i.pot?esc(i.pot):'PO')}</span>${bEdBtn(id)}</div>
  <textarea class="b-add" data-bpot="${i.id}" maxlength="500" rows="1" enterkeyhint="done" aria-label="Title">${esc(i.title||'')}</textarea>
  <div class="b-poflds"><label>Customer<input class="b-add" data-bpoc="${i.id}" value="${esc(i.customer||'')}" maxlength="200"></label><label>CM (L)<input class="b-add" data-bpom="${i.id}" value="${esc(i.cm||'')}" maxlength="20"></label><label>Stage<input class="b-add" data-bpos="${i.id}" value="${esc(i.stage||'')}" maxlength="80"></label><label>Close date<input type="date" class="b-add" data-bpod="${i.id}" value="${esc(i.due||'')}"></label></div></div>`;
 return`<div class="b-porow${i.done?' dn':''}" data-box="${id}"><div class="b-jehd"><span class="jt">${i.done?'Done':(i.pot?esc(i.pot):'PO')}</span>${bEdBtn(id)}</div><div class="jx">${esc(i.title||'')}</div>${bPOMeta(i)?`<div class="b-pom">${esc(bPOMeta(i))}</div>`:''}</div>`}
function bPOList(){return items.filter(i=>i.list==='po'&&!i.deleted).sort((a,b)=>(a.done-b.done)||(a.due||'9999').localeCompare(b.due||'9999')||(a.title||'').localeCompare(b.title||''))}
function bkPO(){const L=bPOList(),ed=bIsEd('po'),open=L.filter(i=>!i.done),done=L.filter(i=>i.done);
 const hd=`<div class="b-hd"><div class="b-title">PO funnel<small>Hey Murph · its own sheet</small></div><div class="b-date"><span>Open:</span> <b>${open.length}</b>${done.length?`<br><span>Done:</span> <b>${done.length}</b>`:''}${bEdAllBtn()}</div></div>`;
 const neu=ed?`<div class="b-cent-new b-ponew"><textarea class="b-add" data-badd="po" placeholder="+ new PO — title" maxlength="500" rows="1" enterkeyhint="done"></textarea>
  <div class="b-poflds"><label>Customer<input class="b-add" data-bponewc="1" maxlength="200" placeholder="customer"></label><label>CM (L)<input class="b-add" data-bponewm="1" maxlength="20" placeholder="e.g. 1.5"></label><label>Stage<input class="b-add" data-bponews="1" maxlength="80" placeholder="stage"></label><label>Close date<input type="date" class="b-add" data-bponewd="1"></label></div></div>`:'';
 const mid=Math.ceil(open.length/2)||0;
 const left=open.slice(0,mid).map(bPORow).join(''),right=open.slice(mid).map(bPORow).join('');
 const doneH=done.length?bCard('mint','Done',done.map(bPORow).join(''),true):'';
 const Lpg=hd+bCard('sky b-roomy','PO funnel',neu+left||(ed?'':'<div class="b-empty">No open POs.</div>'),false,'po');
 const Rpg=bCard('sky b-roomy','PO funnel <em>continued</em>',right||'<div class="b-empty">This half fills as you add POs.</div>',false)+doneH+bCard('butter','This sheet only',`<div class="b-mut">PO funnel items live here, not in Tasks, Focus, Pending, or the task-type pages. They do not count toward the Focus 10.</div>`);
 return{L:Lpg,R:Rpg,fo:'PO funnel'}}
function bSheetKey(sec){return'sheet-'+sec}
function bkBlankSheet(sec,title,cls){const key=bSheetKey(sec);if(bs.key!==key)bs.key=key;const dd=bGet(key),ed=bIsEd(sec);
 const hd=`<div class="b-hd"><div class="b-title">${esc(title)}<small>Hey Murph · a blank sheet to fill in</small></div><div class="b-date">${bEdAllBtn()}</div></div>`;
 const lines=bFreeView(sec,'rows',dd.rows,'+ write a line');
 const notes=bNoteView(sec+'-notes','notes',dd.notes,'write anything…');
 const L=hd+bCard(cls+' b-roomy',title,lines,false,sec);
 const R=bCard('butter','Notes',notes,false,sec+'-notes')+bCard('mint','A blank sheet',`<div class="b-mut">This page starts empty so you can write it yourself. Existing ${title.toLowerCase()} records stay in your data and still sync; they are not copied here. This sheet is not a task list.</div>`);
 return{L,R,fo:title}}
function bFlushPO(){let ch=false;
 document.querySelectorAll('#book [data-bpot]').forEach(el=>{const i=items.find(x=>x.id===el.dataset.bpot);if(!i)return;const v=el.value.trim();if(v&&v!==i.title){i.title=v;i.updatedAt=Date.now();ch=true}});
 document.querySelectorAll('#book [data-bpoc]').forEach(el=>{const i=items.find(x=>x.id===el.dataset.bpoc);if(!i)return;const v=el.value.trim();if(v!==(i.customer||'')){i.customer=v;i.updatedAt=Date.now();ch=true}});
 document.querySelectorAll('#book [data-bpom]').forEach(el=>{const i=items.find(x=>x.id===el.dataset.bpom);if(!i)return;const v=el.value.trim();if(v!==String(i.cm||'')){i.cm=v;i.updatedAt=Date.now();ch=true}});
 document.querySelectorAll('#book [data-bpos]').forEach(el=>{const i=items.find(x=>x.id===el.dataset.bpos);if(!i)return;const v=el.value.trim();if(v!==(i.stage||'')){i.stage=v;i.updatedAt=Date.now();ch=true}});
 document.querySelectorAll('#book [data-bpod]').forEach(el=>{const i=items.find(x=>x.id===el.dataset.bpod);if(!i)return;const v=el.value;if(v!==(i.due||'')){i.due=v;i.updatedAt=Date.now();ch=true}});
 if(ch)save()}
// ---------- v100 Tasks division: open pages of tick boxes and text boxes ----------
const bTkKey=id=>'tk-'+id;
function bTkBoxes(id){const a=bList(bGet(bTkKey(id)).b);return Array.from({length:BKBOX},(_,k)=>a[k]||{t:'',done:false})}
function bTkPut(id,k,ch){bPut(bTkKey(id),x=>{const a=bTkBoxes(id).map(e=>({t:e.t,done:e.done}));Object.assign(a[k],ch);x.b=a})}
function bFlushTk(el){if(!el)return;const id=el.dataset.btkt,k=+el.dataset.bi,v=el.value;if((bTkBoxes(id)[k].t||'')!==v)bTkPut(id,k,{t:v})}
function bTkPage(p){const P=BKTP[p];if(!P)return bEndPage('End of the Tasks division');const pg=`page ${p+1} of ${BKTP.length}`;
 if(P.sheet)return bSheetPage(P,pg);
 const id='tk-'+P.id,ed=bIsEd(id),B=bTkBoxes(P.id),n=B.filter(e=>e.t).length,nt=!!P.noTick,dn=nt?0:B.filter(e=>e.t&&e.done).length; // Focus List is a plain list: no tick boxes (any saved tick state is kept in the data, just not shown)
 const hd=`<div class="b-hd"><div class="b-title">${esc(P.n)}<small>Hey Murph · Tasks · ${pg}</small></div><div class="b-date"><span>Written:</span> <b>${n} / ${BKBOX}</b>${dn?`<br><span>Ticked:</span> <b>${dn}</b>`:''}${bEdAllBtn()}</div></div>`;
 const rows=B.map((e,k)=>`<div class="b-ln b-tk${e.done&&!nt?' dn':''}${nt?' nt':''}"><span class="b-fn">${k+1}</span>${nt?'':bCb(e.done,`data-btk="${P.id}" data-bi="${k}"`)}${ed?`<textarea class="b-add" data-btkt="${P.id}" data-bi="${k}" maxlength="500" rows="1" enterkeyhint="done" aria-label="${esc(P.k)} line ${k+1}" placeholder="write anything">${esc(e.t)}</textarea>`:`<span class="t">${e.t?bReadTxt(e.t):'&nbsp;'}</span>`}</div>`).join('');
 return hd+bCard(P.c+' b-roomy',`${esc(P.n)} <em>${BKBOX} open lines</em>`,`<div class="b-desc">${P.d}</div>`+rows,false,id)}
function bSheetPage(P,pg){const key='sheet-'+P.id,dd=bGet(key);
 const hd=`<div class="b-hd"><div class="b-title">${esc(P.n)}<small>Hey Murph · Tasks · ${pg} · blank sheet</small></div><div class="b-date">${bEdAllBtn()}</div></div>`;
 return`<div class="b-kw" data-bkey="${key}">`+hd+bCard(P.c+' b-roomy',esc(P.n),bFreeView('sh-'+P.id,'rows',dd.rows,'+ write a line'),false,'sh-'+P.id)+bCard('butter','Notes',bNoteView('shn-'+P.id,'notes',dd.notes,'write anything…'),false,'shn-'+P.id)+`</div>`}
function bEndPage(t){return`<div class="b-endpg"><div class="b-title">Hey Murph<small>${esc(t)}</small></div></div>`}
function bTkSpread(j){return{L:bTkPage(2*j),R:bTkPage(2*j+1),fo:'Tasks'}}
// ---------- v100 Customer Universe division: directory pages that flip like a book ----------
const bCuL=()=>{const V=window.HMVault;try{return V&&typeof V.list==='function'?V.list():[]}catch(e){return[]}};
const bCuPages=()=>1+Math.max(1,Math.ceil(bCuL().length/BKCU));
const bCuSpreads=()=>Math.ceil(bCuPages()/2);
function bCuPage(p){const L=bCuL(),P=bCuPages(),V=window.HMVault||{};
 if(p>=P)return bEndPage('End of the Customer Universe');
 if(p===0){const cfg=!!(V.configured&&V.configured()),lk=!!(V.linked&&V.linked()),m=V.meta?V.meta():{};
  const st=!cfg?'Vault key is not set up yet.':!lk?(L.length?L.length+' customers (saved copy) · vault not connected on this device':'Vault not connected on this device.'):L.length+' customers'+(m.at?' · list updated '+new Date(m.at).toLocaleDateString('en-GB',{day:'numeric',month:'short'}):'');
  const btns=`<div class="b-btns">${cfg&&!lk?'<button type="button" class="b-btn" data-bcuact="connect">🔗 Connect vault</button>':''}${lk?'<button type="button" class="b-btn" data-bcuact="refresh">⟳ Refresh list</button>':''}<button type="button" class="b-btn lite" data-bcuact="home">Search / new customer</button></div>`;
  const reg=[];L.forEach((e,i)=>{if(!reg.length||reg[reg.length-1].r!==e.r)reg.push({r:e.r,p:1+Math.floor(i/BKCU),n:0});reg[reg.length-1].n++});
  const idx=reg.map(x=>`<div class="b-ln b-cuix" data-bcupg="${x.p}"><span class="t">${esc(x.r||'Customer Universe')}</span><span class="b-tag">${x.n} · p.${x.p+1}</span></div>`).join('')||'<div class="b-empty">The customer list appears here once the vault list is loaded.</div>';
  const hd=`<div class="b-hd"><div class="b-title">Customer Universe<small>Hey Murph · the customer book · page 1 of ${P}</small></div></div>`;
  return hd+bCard('mint','The customer book',`<div class="b-mut">${esc(st)}</div>${btns}`)+(window.HMDept?HMDept.bookCard():'')+bCard('sky b-roomy','Regions <em>tap to open that page</em>',idx)}
 const chunk=L.slice((p-1)*BKCU,p*BKCU);let rows='',r=null;
 chunk.forEach(e=>{if(e.r!==r){r=e.r;rows+=`<div class="b-sub">${esc(r||'Customer Universe')}</div>`}rows+=`<div class="b-ln b-cu" data-bcu="${esc(e.l)}"><span class="t">${esc(e.n)}</span><span class="b-tag">open ›</span>${window.HMDept?HMDept.rowChip(e.n,e.l):''}</div>`});
 const hd=`<div class="b-hd"><div class="b-title">Customers<small>Hey Murph · Customer Universe · page ${p+1} of ${P}</small></div></div>`;
 return hd+bCard('mint b-roomy',`${esc(chunk[0]&&chunk[0].r||'Customers')} <em>${chunk.length} on this page</em>`,rows||'<div class="b-empty">Nothing here.</div>')}
function bCuSpread(j){return{L:bCuPage(2*j),R:bCuPage(2*j+1),fo:'Customer Universe'}}
// v100 navigation helpers
const bNavSec=()=>['day','mp','month','jr','tk','cu','daily'].includes(bs.sec); // v100l: daily
const bPageCount=()=>bs.sec==='daily'?hdCount():bs.sec==='tk'?BKTP.length:bs.sec==='cu'?bCuPages():bs.sec==='jr'?bJrCount():0;
function bCanNav(dir){if(bs.sec==='day'||bs.sec==='mp'||bs.sec==='month')return true;if(bs.sec!=='tk'&&bs.sec!=='cu'&&bs.sec!=='jr'&&bs.sec!=='daily')return false;const k=+bs.key||0;
 if(!bSpread()){const pn=2*k+(bs.side==='R'?1:0)+dir;return pn>=0&&pn<bPageCount()}const N=Math.ceil(bPageCount()/2);return k+dir>=0&&k+dir<N}
const bDivI=s=>({day:0,month:0,mp:.5,jr:.7,daily:.8,tk:1,cu:2,settings:3})[s]??1;
function bPageLab(side){if(bs.sec==='daily'){const q=2*(+bs.key||0)+(side==='R'?1:0);return q<hdCount()?'Hey Murph Magazine · p.'+(q+1):''}const k=+bs.key||0,pn=2*k+(side==='R'?1:0);if(bs.sec==='tk'){const P=BKTP[pn];return P?P.n:''}if(bs.sec==='jr')return pn<bJrCount()?'Journal · p.'+(pn+1):'';if(bs.sec==='cu')return pn<bCuPages()?'Customer Universe · p.'+(pn+1):'';return''}
// ---------- Settings ----------
function bkSettings(){const sl=($('#syncLine')||{}).textContent||'Sync status unknown';
 const hd=`<div class="b-hd"><div class="b-title">Settings<small>Hey Murph · ${typeof APPV!=='undefined'?APPV:''}</small></div></div>`;
 const sync=bCard('sky','Sync and security',`<div class="b-ln"><span class="t">${esc(sl)}</span></div><div class="b-btns"><button type="button" class="b-btn" data-bkset="sync">Sync now / connect</button><button type="button" class="b-btn lite" data-bkset="menu">PIN, sync and backups…</button></div>`);
 const hab=bCard('mint','Habits <em>rename here; tick them on the Day page</em>',(H.habits||[]).map((h,k)=>`<div class="b-ln"><span class="b-fn">${k+1}</span><input class="b-add" data-bkhab="${k}" value="${esc(h.name||'')}" maxlength="40" enterkeyhint="done">${h.dl?'<span class="b-tag navy">Day log</span>':''}</div>`).join(''));
 const tr=bCard('peach','Travel data',`<div class="b-mut">Day log types and customers for the month shown on the Calendar page.</div><div class="b-btns"><button type="button" class="b-btn" data-bkset="csv">Export month CSV</button></div>`);
 const L=hd+sync+hab+tr;
 const order=bCard('butter','How the book works',`<div class="b-mut">The book has three divisions: Calendar (day pages and the month), Tasks (Focus List, DC, PDC and Necessary — ten open lines each; Quick Wins, Overdue, Thankless, Delivery and Payment are hidden, their data kept) and Customer Universe. Every page stands alone: only tick boxes and text boxes, nothing linked, except that Events show the Day log and Notes for tomorrow appear on the next day as From yesterday. Lift the folded corner (or swipe, or press ← →) to turn the page; on the phone each page is one screen, and day pages have a second half below (swipe up at the bottom). The Murph page is the bridge between you and Murph: write for Murph’s attention on the left (your writing is blue); Murph’s notes and the lines carried over from earlier days are on the right (black) — tick or clear them there. Boxes open in a reading view; tap ✎ on a box (or Edit on the page) to write, then ✓ Done.</div>`);
 const how=bCard('lav','Bookmarks for the rest',`<div class="b-mut">Calendar, Month, the Murph page, Journal (every day's timestamped entries), each Tasks page, Customer Universe and Settings open from the 🔖 bookmark ribbon (or the B key on a computer). Each of those pages has a “← Back to today” button to return to today’s Day page. The ↻ Refresh button (with the version next to it) syncs from Dropbox and, if a newer app is waiting, updates and reloads in one tap. Open a date from the Calendar, the small month, or Go to date, and you land on that day in the flow.</div>`);
 return{L,R:order+how}}
// ---------- linear frame ----------
function bSpreadOf(){const s=bs;
 if(s.sec==='day')return bDay(s.key);if(s.sec==='mp')return bMp(s.key);if(s.sec==='month')return bMonth(s.key);if(s.sec==='settings')return bkSettings();
 if(s.sec==='daily')return hdSpread(); // v100l: Hey Murph Daily
 if(s.sec==='jr'){s.key=Math.max(0,Math.min(Math.ceil(bJrCount()/2)-1,+s.key||0));return bJrSpread(s.key)}
 if(s.sec==='cu'){s.key=Math.max(0,Math.min(bCuSpreads()-1,+s.key||0));return bCuSpread(s.key)}
 if(s.sec!=='tk'){const m={del:7,pay:8}[s.sec];s.sec='tk';s.key=m!=null?Math.floor(m/2):0;s.side=m!=null&&m%2?'R':'L'}
 s.key=Math.max(0,Math.min(BKTN-1,+s.key||0));return bTkSpread(s.key)}
function bLabel(n){if(!n)return'';if(n.sec==='day')return n.key===today()?'Today':bShort(n.key);if(n.sec==='mp')return'Murph page';if(n.sec==='jr')return'Journal';if(n.sec==='daily')return'Hey Murph Magazine';if(n.sec==='month')return'Calendar';if(n.sec==='tk')return'Tasks';if(n.sec==='cu')return'Customer Universe';return n.sec==='settings'?'Settings':''}
function bDayLab(D){const t=today();if(D===t)return'Today';if(D===bAdd(t,-1))return'Yesterday';if(D===bAdd(t,1))return'Tomorrow';return bShort(D)}
function bFeet(ph){const todayB='<span class="b-pgn b-back" data-btoday="1">← Back to today</span>';
 const pgn=(attr,lab,off)=>`<span class="b-pgn${off?' off':''}" ${attr}>${lab}</span>`;
 const fo=t=>`<span class="fo">${t}</span>`;
 if(bs.sec==='day'||bs.sec==='mp'){
  if(ph)return{L:`<div class="b-ft">${fo(`<button type="button" class="b-vnav" data-bside="1" aria-label="Other side of this day">↑</button>`)}</div>`,
               R:`<div class="b-ft">${fo(`<button type="button" class="b-vnav" data-bside="-1" aria-label="Page 1">↓</button>`)}</div>`};
  return{L:`<div class="b-ft">${fo('')}</div>`,R:`<div class="b-ft">${fo('')}</div>`}}
 const lab=bLabel(bs)||'';
 if(bs.sec==='tk'||bs.sec==='cu'||bs.sec==='jr'||bs.sec==='daily'){const pl=bPageLab;
  if(ph)return{L:`<div class="b-ft">${todayB}${fo(pl('L'))}<span class="b-pgn off"></span></div>`,R:`<div class="b-ft">${todayB}${fo(pl('R'))}<span class="b-pgn off"></span></div>`};
  return{L:`<div class="b-ft">${todayB}${fo(pl('L'))}<span class="b-pgn off"></span></div>`,R:`<div class="b-ft"><span class="b-pgn off"></span>${fo(pl('R'))}${todayB}</div>`}}
 if(ph)return{L:`<div class="b-ft">${todayB}${fo(`<button type="button" class="b-vnav" data-bside="1" aria-label="Other side">↑</button> ${lab}`)}<span class="b-pgn off"></span></div>`,
              R:`<div class="b-ft">${pgn('data-bside="-1"','↓ Page 1')}${fo(lab)}${todayB}</div>`};
 return{L:`<div class="b-ft">${todayB}${fo(lab)}<span class="b-pgn off"></span></div>`,
        R:`<div class="b-ft"><span class="b-pgn off"></span>${fo(lab)}${todayB}</div>`}}
let bkRib=false;
function bTabs(ph){const act=bs.sec==='tk'?'tk'+(2*(+bs.key||0)+(ph&&bs.side==='R'?1:0)):bs.sec;
 const R=[['day','Calendar','Cal','#ffb3a6','dv'],['month','Month','Month','#a9d4f5',''],['mp','Murph page','Murph','#c8b6ff','dv'],['jr','Journal','Jrnl','#bfe6f2',''],['daily','Magazine','Magazine','#f4efe3',''],...BKTP.map((P,i)=>['tk'+i,P.n.replace('Preventive Damage Control','PDC').replace('Damage Control','DC'),P.k,P.tc,i===0?'dv':'']),['cu','Customer Universe','Cust','#7fd3c4','dv'],['settings','Settings','⚙','#1e2a5a','']];
 const ver=typeof APPV!=='undefined'?APPV:'';
 return`<button type="button" class="b-ref" data-bkref="1" title="Refresh: sync from Dropbox, and update the app if a new version is waiting">↻ <span class="b-ref-lab">Refresh</span> <small>${esc(ver)}</small></button>
 <button type="button" class="b-rib${bkRib?' on':''}" data-bkrib="1" aria-label="Bookmarks" title="Bookmarks">🔖</button>
 <nav class="b-tabs r${bkRib?' on':''}" aria-hidden="${bkRib?'false':'true'}">${R.map(([k,n,s,c,dv])=>`<button type="button" class="b-tab${k===act?' on':''}${c==='#1e2a5a'?' app':''}${dv?' dv':''}" style="background:${c}" data-btab="${k}" tabindex="${bkRib?0:-1}">${ph?s:n}</button>`).join('')}</nav>`}
function bFolds(ph,side){if(!bNavSec())return'<span class="b-curl"></span>';
 const prev=bCanNav(-1)?`<button type="button" class="b-fold b-fold-p" data-bfold="-1" aria-label="Previous page" title="Previous page"><i></i></button>`:'';
 const next=bCanNav(1)?`<button type="button" class="b-fold b-fold-n" data-bfold="1" aria-label="Next page" title="Next page"><i></i></button>`:'';
 return ph?prev+next:(side==='L'?prev:next)}
function renderBook(force){const el=$('#book');if(!el)return;el.hidden=false;
 const ae=document.activeElement;if(ae&&el.contains(ae)&&/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)){bPend=true;return}bPend=false; // v100k: never redraw (even forced, e.g. after a sync) while a book field has focus
 const ph=!bSpread(),S=bSpreadOf();if(!ph)bs.side='L';
 const jt=$('#bJText'),keepJ=jt&&jt.value;
 const ringSvg=(w,h,d)=>`<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><defs><linearGradient id="rg${w}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#07080a"/><stop offset=".22" stop-color="#4b4f58"/><stop offset=".45" stop-color="#141519"/><stop offset=".62" stop-color="#6a6f7a"/><stop offset=".8" stop-color="#1b1c21"/><stop offset="1" stop-color="#050506"/></linearGradient><radialGradient id="hg" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#555963"/><stop offset=".5" stop-color="#16171b"/><stop offset="1" stop-color="#030304"/></radialGradient></defs><path d="${d}" fill="none" stroke="url(#rg${w})" stroke-width="4.2" stroke-linecap="round"/>`;
 const rings=Array.from({length:26},(_,k)=>`<i style="top:${20+k*40}px">${ringSvg(76,34,'M12 31 C12 8 64 8 64 31')}</svg><b class="hl"></b><b class="hr"></b></i>`).join(''),holes=Array.from({length:24},(_,k)=>`<i style="top:${24+k*56}px">${ringSvg(22,30,'M0 5 C15 5 17 25 3 25')}</svg><b class="hh"></b></i>`).join(''); // v100i: metallic black rings; each ring arcs from a punched hole on the left page into the matching hole on the right page
 const ft=bFeet(ph),goto=(bs.sec==='day'||bs.sec==='mp')?'':`<div class="b-goto-in">${bGotoCtrl()}</div>`;
 el.className=(ph?(bs.side==='R'?'b-phone b-up':'b-phone'):'b-spread')+(bkRib?' b-bm':'');
 el.innerHTML=`<div class="b-book"><div class="b-pg b-L"><div class="b-in">${S.L}</div>${ft.L}${goto}${bFolds(ph,'L')}</div><div class="b-spine">${rings}</div><div class="b-pg b-R"><div class="b-in">${S.R}</div>${ft.R}${goto}${bFolds(ph,'R')}</div><div class="b-holes">${holes}</div></div>${bTabs(ph)}`;
 if(keepJ&&$('#bJText'))$('#bJText').value=keepJ;
 if(typeof hdCheckFit==='function')hdCheckFit(); // v100l: Hey Murph Daily pages must not run into the footer
 bPenApply();
 bSwapEditors(el)}
// ---------- smooth page turn (Web Animations, transforms only) ----------
const BKDUR=700,BKEASE='cubic-bezier(.3,.08,.18,1)',BKP='perspective(2600px) ';
let bkBusy=false;
function bkStrip(g){g.setAttribute('aria-hidden','true');g.querySelectorAll('.b-rel,[data-btoday]').forEach(x=>x.setAttribute('data-bghost-ui','1'));g.querySelectorAll('[id]').forEach(x=>x.removeAttribute('id'));g.querySelectorAll('[data-bkclock]').forEach(x=>x.removeAttribute('data-bkclock'));return g}
function bkGhost(p,origin){const r=p.getBoundingClientRect(),g=bkStrip(p.cloneNode(true));g.classList.add('b-ghost');g.classList.remove('b-hide');
 Object.assign(g.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',transformOrigin:origin,transform:p.style.transform||'',visibility:''});
 const sh=document.createElement('i');sh.className='b-shade';g.appendChild(sh);return g}
function bkFace(p,back){const g=p?bkStrip(p.cloneNode(true)):document.createElement('div');if(!p)g.className='b-paper';g.classList.add('b-face','b-ghost');
 g.style.cssText='position:absolute;left:0;top:0;right:0;bottom:0;width:100%;height:100%;margin:0;visibility:visible;transform:'+(back?'rotateY(180deg)':'none');
 const sh=document.createElement('i');sh.className='b-shade';g.appendChild(sh);return g}
function bkLeaf(r,origin,front,back){const L=document.createElement('div');L.className='b-leaf';L.setAttribute('aria-hidden','true');
 Object.assign(L.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',transformOrigin:origin});L.appendChild(front);L.appendChild(back);return L}
function bkShade(face,from,to,dur){const s=face&&face.querySelector('.b-shade');if(s)s.animate([{opacity:from},{opacity:to}],{duration:dur,easing:'ease-in-out',fill:'forwards'})}
// ---------- v100c: magazine page turn ----------
// The turning page is a leaf cut into thin vertical strips that bend like paper (edge leads, spine side follows),
// hinged at the spine. Strips are plain CSS 3D transforms updated once per animation frame (no library, no canvas).
// Per strip: fold/crease shading, a moving gloss, a cast shadow on the page underneath, and the back of the page.
// The same leaf is driven by a tap/key (timed), by a finger or mouse drag (follows the pointer), and by release (settles forward or back).
const bkClamp=(x,a,b)=>x<a?a:x>b?b:x;
const bkReduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const bkIO=u=>u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2,bkOut=u=>1-Math.pow(1-u,3);
const BKLAG=.36,BKRAD=Math.PI/180;
let bkSup=0;window.bkMagStat=null;
function bkTmpl(p){const c=bkStrip(p.cloneNode(true));c.classList.remove('b-hide');c.dataset.st=((p.querySelector('.b-in')||{}).scrollTop||0);return c}
function bkMag(dir,mut){
 const el=$('#book');if(!el||el.hidden||bkReduce()||bkBusy)return null;
 const t0=performance.now(),ph=!bSpread(),s=ph?1:(dir>0?1:-1);bkBusy=true;
 const saved={sec:bs.sec,key:bs.key,side:bs.side};
 let fT,bT=null,r,hinge,g=0,stat=null,hide=null,pBack=false;
 const visSel=()=>bs.side==='R'?'.b-R':'.b-L';
 if(ph){const vis=el.querySelector(visSel());r=vis.getBoundingClientRect();hinge=r.left;
  if(dir>0){fT=bkTmpl(vis);mut();renderBook(true)}
  else{pBack=true;stat=bkGhost(vis,'center');stat.style.transform='';mut();renderBook(true);const np=el.querySelector(visSel());fT=bkTmpl(np);hide=np;np.style.visibility='hidden'}}
 else{const L0=el.querySelector('.b-L'),R0=el.querySelector('.b-R'),Lr=L0.getBoundingClientRect(),Rr=R0.getBoundingClientRect();
  const outP=dir>0?R0:L0,stayP=dir>0?L0:R0;r=outP.getBoundingClientRect();g=Math.max(0,Rr.left-Lr.right);hinge=dir>0?Rr.left:Lr.right;
  fT=bkTmpl(outP);stat=bkGhost(stayP,'center');stat.style.transform='';mut();renderBook(true);
  const inP=el.querySelector(dir>0?'.b-L':'.b-R');bT=bkTmpl(inP);hide=inP;inP.style.visibility='hidden'}
 const w=r.width,h=r.height,n=bkClamp(Math.round(w/17),16,32),sw=w/n,W=sw+1;
 const mk=(T,left)=>{const c=T.cloneNode(true);c.style.cssText=`position:absolute;left:${left}px;top:0;width:${w}px;height:${h}px;margin:0;right:auto;bottom:auto;transform:none;visibility:visible;z-index:auto;box-shadow:none;opacity:1;will-change:auto;contain:none`;c.classList.add('b-mc');return c};
 const paper=(left)=>{const c=document.createElement('div');c.className='b-mpaper';c.style.cssText=`position:absolute;left:${left}px;top:0;width:${w}px;height:${h}px`;return c};
 const M=document.createElement('div');M.className='b-mag';M.setAttribute('aria-hidden','true');
 Object.assign(M.style,{left:(ph?r.left:hinge)+'px',top:r.top+'px',width:'0px',height:h+'px',perspective:'4800px',perspectiveOrigin:(ph?w/2:0)+'px 50%'});
 const body=document.createElement('div');body.className='b-cast body';const edge=document.createElement('div');edge.className='b-cast edge';
 M.appendChild(body);M.appendChild(edge);
 const S_=[];
 for(let i=0;i<n;i++){const S=document.createElement('div');S.className='b-ms'+(i===n-1?' last':'');
  S.style.cssText=`left:${s>0?i*sw:-(i+1)*sw-1}px;width:${W}px;height:${h}px;transform-origin:${s>0?'0':'100%'} 50%`;
  const F=document.createElement('div');F.className='b-sf fr';const B=document.createElement('div');B.className='b-sf bk';
  F.appendChild(mk(fT,s>0?-i*sw:(i+1)*sw+1-w));
  const bl=s>0?(i+1)*sw+1-w:-i*sw;B.appendChild(bT?mk(bT,bl):paper(bl));
  const fd=document.createElement('i'),fg=document.createElement('i'),bd=document.createElement('i'),bg=document.createElement('i');
  fd.className=bd.className='b-sd';fg.className=bg.className='b-sg';F.appendChild(fd);F.appendChild(fg);B.appendChild(bd);B.appendChild(bg);
  S.appendChild(F);S.appendChild(B);M.appendChild(S);S_.push({S,fd,fg,bd,bg})}
 if(stat)el.appendChild(stat);el.appendChild(M);
 M.querySelectorAll('.b-mc').forEach(c=>{const st=+(c.dataset.st||0);if(st>0){const x=c.querySelector('.b-in');if(x)x.scrollTop=st}});
 const st={dir,ph,n,build:performance.now()-t0,frames:0,maxGap:0,runMs:0};window.bkMagStat=st;
 const ctrl={q:0,dead:false,st,pBack,s};
 function lay(p){let X=0,Z=0,pa=0;
  for(let i=0;i<n;i++){const f=n>1?i/(n-1):1,u=bkClamp(p*(1+BKLAG)-BKLAG*(1-f),0,1),e=u*u*(3-2*u),ang=180*e,c=Math.cos(ang*BKRAD),sn=Math.sin(ang*BKRAD),o=S_[i];
   o.S.style.transform=`translate3d(${(X-s*i*sw).toFixed(2)}px,0,${Z.toFixed(2)}px) rotateY(${(-s*ang).toFixed(2)}deg)`;
   const t1=(1-c)/2,cr=bkClamp(Math.abs(ang-pa)/9,0,1)*.13;pa=ang;
   if(ang<90){o.fd.style.opacity=(.46*t1+cr).toFixed(3);o.fg.style.opacity=(.34*Math.exp(-Math.pow((ang-48)/19,2))).toFixed(3)}
   else{o.bd.style.opacity=(.42*(1-t1)+cr).toFixed(3);o.bg.style.opacity=(.34*Math.exp(-Math.pow((132-ang)/19,2))).toFixed(3)}
   X+=s*sw*c;Z+=sw*sn}
  const sp=Math.sin(Math.PI*bkClamp(p,0,1));
  body.style.transform=`scaleX(${(X/100).toFixed(4)})`;body.style.opacity=(.3*Math.pow(sp,.8)).toFixed(3);
  edge.style.transform=`translateX(${X.toFixed(2)}px)`;edge.style.opacity=(.62*Math.pow(sp,.7)).toFixed(3);
  M.style.transform=g?`translate3d(${(-s*g*p).toFixed(2)}px,0,0)`:'';}
 ctrl.set=q=>{ctrl.q=bkClamp(q,0,1);lay(pBack?1-ctrl.q:ctrl.q)};
 ctrl.run=(to,ms,ease)=>new Promise(res=>{const from=ctrl.q;let ta=0,last=0,done=false;st.runMs=ms;
  const fin=()=>{if(done)return;done=true;res()};
  const step=now=>{if(done||ctrl.dead)return fin();if(!ta){ta=last=now}const u=bkClamp((now-ta)/ms,0,1);ctrl.set(from+(to-from)*ease(u));st.frames++;st.maxGap=Math.max(st.maxGap,now-last);last=now;if(u<1)requestAnimationFrame(step);else fin()};
  requestAnimationFrame(step);setTimeout(fin,ms+1500)});
 ctrl.finish=commit=>{if(ctrl.dead)return;ctrl.dead=true;if(commit)ctrl.set(1);if(hide)hide.style.visibility='';if(stat)stat.remove();M.remove();
  el.querySelectorAll('.b-ghost,.b-mag').forEach(x=>{if(!x.closest('.b-pg'))x.remove()});
  if(!commit){bs={sec:saved.sec,key:saved.key,side:saved.side};renderBook(true)}
  el.querySelectorAll('.b-pg').forEach(x=>{x.style.visibility=''});bkBusy=false};
 ctrl.set(0);window.bkMagLast=ctrl;
 return ctrl}
function bTurn(dir,mut,q0){const c=bkMag(dir,mut);if(!c){if(!bkBusy){mut();renderBook(true)}return}
 c.set(q0||0);c.run(1,900,bkIO).then(()=>c.finish(true));setTimeout(()=>{if(!c.dead)c.finish(true)},900+2200)}
function bTurnV100(dir,mut,a0){const el=$('#book');const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(!el||el.hidden||reduce||bkBusy){mut();renderBook(true);return}
 const ph=!bSpread();bkBusy=true;a0=a0||0;let leaf=null,stat=null,hide=null;
 const visSel=()=>ph?(bs.side==='R'?'.b-R':'.b-L'):null;
 if(ph){const vis=el.querySelector(visSel()),r=vis.getBoundingClientRect();
  if(dir>0){const front=bkFace(vis,false);vis.style.transform='';mut();renderBook(true);leaf=bkLeaf(r,'left center',front,bkFace(null,true));el.appendChild(leaf)}
  else{stat=bkGhost(vis,'center');stat.style.transform='';mut();renderBook(true);const np=el.querySelector(visSel());leaf=bkLeaf(r,'left center',bkFace(np,false),bkFace(null,true));hide=np;np.style.visibility='hidden';el.appendChild(stat);el.appendChild(leaf)}}
 else{const outP=el.querySelector(dir>0?'.b-R':'.b-L'),stayP=el.querySelector(dir>0?'.b-L':'.b-R'),r=outP.getBoundingClientRect();
  const front=bkFace(outP,false);outP.style.transform='';stat=bkGhost(stayP,'center');mut();renderBook(true);
  const inP=el.querySelector(dir>0?'.b-L':'.b-R');leaf=bkLeaf(r,dir>0?'left center':'right center',front,bkFace(inP,true));hide=inP;inP.style.visibility='hidden';el.appendChild(stat);el.appendChild(leaf)}
 const [f0,f1]=ph?(dir>0?[a0,-180]:[-180,0]):(dir>0?[a0,-180]:[a0,180]);
 const dur=Math.max(260,BKDUR*(1-Math.abs(a0)/200));
 const an=leaf.animate([{transform:BKP+`rotateY(${f0}deg)`},{transform:BKP+`rotateY(${f1}deg)`}],{duration:dur,easing:BKEASE,fill:'forwards'});
 const fr=leaf.children[0],bk2=leaf.children[1];
 if(ph&&dir<0){bkShade(fr,.6,0,dur)}else{bkShade(fr,0,.55,dur*.55);bkShade(bk2,.55,0,dur)}
 const finish=()=>{if(hide)hide.style.visibility='';if(stat)stat.remove();if(leaf)leaf.remove();leaf=stat=null;bkBusy=false};
 an.finished.catch(()=>{}).then(finish);
 setTimeout(()=>{if(leaf||stat)finish();el.querySelectorAll('.b-ghost,.b-leaf').forEach(x=>{if(!x.closest('.b-pg'))x.remove()});el.querySelectorAll('.b-pg').forEach(p=>p.style.visibility='');bkBusy=false},dur+600)}
function bkGoCust(){bkRib=false;view='customers';render();scrollTo(0,0)}
function bNavMut(dir){const ph=!bSpread();
 return()=>{if(bs.sec==='day')bs={sec:'day',key:bAdd(bs.key,dir),side:'L'};else if(bs.sec==='mp')bs={sec:'mp',key:bAdd(bs.key,dir),side:'L'};else if(bs.sec==='month')bs={sec:'month',key:bAddM(bs.key,dir),side:'L'};
  else if(ph){const pn=2*(+bs.key||0)+(bs.side==='R'?1:0)+dir;bs={sec:bs.sec,key:Math.floor(pn/2),side:pn%2?'R':'L'}}
  else bs={sec:bs.sec,key:(+bs.key||0)+dir,side:'L'}}}
function bNav(dir){if(!bNavSec()||!bCanNav(dir)){bk.querySelectorAll('.b-pg').forEach(p=>{p.style.transition='transform .25s';p.style.transform='';p.style.zIndex=''});return}
 bFlushEd();bClearEd();bTurn(dir,bNavMut(dir))}
function bCanScroll(el,dy){let n=el;while(n&&n!==bk){const st=getComputedStyle(n),oy=st.overflowY||st.overflow;
  if((oy==='auto'||oy==='scroll'||n.classList.contains('b-in')||n.classList.contains('b-ruled'))&&n.scrollHeight>n.clientHeight+2){
   if(dy<0&&n.scrollTop+n.clientHeight<n.scrollHeight-1)return true;if(dy>0&&n.scrollTop>1)return true}
  n=n.parentElement}return false}
function bSlide(dir,y0){const el=$('#book');if(bSpread()||!el)return;
 if((dir>0&&bs.side==='R')||(dir<0&&bs.side==='L'))return;
 const R=el.querySelector('.b-R');if(!R)return;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches,h=R.offsetHeight||innerHeight;
 if(reduce||bkBusy){bs.side=dir>0?'R':'L';renderBook(true);return}
 bkBusy=true;const from=y0!=null?y0:(dir>0?h:0),to=dir>0?0:h;
 R.style.willChange='transform';R.style.transition='none';R.style.transform=`translate3d(0,${from}px,0)`;
 const a=R.animate([{transform:`translate3d(0,${from}px,0)`},{transform:`translate3d(0,${to}px,0)`}],{duration:480,easing:BKEASE,fill:'forwards'});
 a.finished.catch(()=>{}).then(()=>{bs.side=dir>0?'R':'L';R.style.transition='';R.style.willChange='';renderBook(true);bkBusy=false});
 setTimeout(()=>{if(bkBusy){bs.side=dir>0?'R':'L';renderBook(true);bkBusy=false}},900)}
function bGo(sec,key,side){bkRib=false;if(sec==='cust')return bkGoCust();bFlushEd();bClearEd();const a=bDivI(bs.sec),b=bDivI(sec);let fwd=true;
 if(a!==b)fwd=b>a;else if(sec===bs.sec)fwd=(sec==='day'||sec==='mp'||sec==='month')?String(key)>=String(bs.key):(2*(+key||0)+(side==='R'?1:0))>=(2*(+bs.key||0)+(bs.side==='R'?1:0));else fwd=sec==='month';
 bTurn(fwd?1:-1,()=>{bs={sec,key,side:side||'L'}})}
function bRedraw(){renderBook(true)}
window.addEventListener('hm-murph',()=>{if(typeof view!=='undefined'&&view==='book'&&bs.sec==='mp'&&!bkBusy)renderBook()});
let bkRefBusy=false;
async function bkSwUpdate(){if(!('serviceWorker' in navigator))return false;
 const reg=await navigator.serviceWorker.getRegistration();if(!reg)return false;
 navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true});
 try{await Promise.race([reg.update(),new Promise(r=>setTimeout(r,5000))])}catch(e){}
 if(reg.waiting){reg.waiting.postMessage({type:'skipWaiting'});setTimeout(()=>location.reload(),700);return true}
 if(reg.installing){return await new Promise(res=>{const i=reg.installing,t=setTimeout(()=>res(false),5000);
  i.addEventListener('statechange',()=>{if(i.state==='installed'){if(reg.waiting)reg.waiting.postMessage({type:'skipWaiting'});clearTimeout(t);setTimeout(()=>{location.reload();res(true)},400)}
   else if(i.state==='activated'){clearTimeout(t);setTimeout(()=>location.reload(),200);res(true)}})})}
 return false}
async function bkRefresh(){if(bkRefBusy)return;bkRefBusy=true;document.querySelectorAll('[data-bkref]').forEach(x=>x.classList.add('busy'));toast('Refreshing…');
 try{if(window.HMSync&&typeof HMSync.sync==='function'){await Promise.race([HMSync.sync(),new Promise(r=>setTimeout(r,12000))])}else{const s=$('#syncBtn');if(s)s.click();await new Promise(r=>setTimeout(r,2000))}
  if(await bkSwUpdate()){toast('Updating the app…');return}
  const st=window.HMSync&&HMSync.state&&HMSync.state();
  toast(st==='off'?'Connect Dropbox to sync':st==='offline'?'Offline — will sync later':st==='error'?'Sync error — app checked':st==='nocfg'?'Sync not configured':'Refreshed');
  if(view==='book')renderBook(true);else if(typeof render==='function')render()}
 catch(e){toast('Refresh failed')}
 finally{bkRefBusy=false;document.querySelectorAll('[data-bkref]').forEach(x=>x.classList.remove('busy'))}}
function bkOpenBook(sec,key){bkRib=false;bs={sec,key,side:'L'};view='book';render()}
// customers screen keeps the old look; a small bar leads back into the book
(function(){const b=document.createElement('div');b.id='bkBar';b.innerHTML='<button type="button" data-k="cu">📖 Customer book</button><button type="button" data-k="day">← Back to today</button><button type="button" data-bkref="1">↻ Refresh <small>'+ (typeof APPV!=='undefined'?APPV:'') +'</small></button>';document.body.appendChild(b);
 b.addEventListener('click',e=>{if(e.target.closest('[data-bkref]')){bkRefresh();return}const k=(e.target.closest('[data-k]')||{}).dataset;if(!k||!k.k)return;bkOpenBook(k.k,k.k==='day'?today():0)})})();
// v100b: pens stay hidden until their block (or the calendar, for the header ✎ Edit) is touched
let bkPen=null;
function bPenApply(){const b=$('#book');if(!b)return;
 b.querySelectorAll('.b-penshow').forEach(x=>x.classList.remove('b-penshow'));if(!bkPen)return;
 if(bkPen==='cal'){b.querySelectorAll('.b-hd').forEach(h=>h.classList.add('b-penshow'));return}
 b.querySelectorAll('.b-card .b-ed').forEach(x=>{if(x.dataset.bed===bkPen)x.closest('.b-card').classList.add('b-penshow')})}
function bPenPick(t){if(!t||!t.closest)return null;if(t.closest('[data-bed],[data-bedall]'))return bkPen;
 if(t.closest('[data-bside],[data-bnav]'))return bkPen; // phone ‹ › page switch keeps the revealed pen
 const m=t.closest('.b-mini,.b-cal');if(m)return 'cal';
 const c=t.closest('.b-card');if(c&&c.querySelector('.b-ed'))return c.querySelector('.b-ed').dataset.bed;return null}
// ---------- events ----------
const bk=$('#book');
bk.addEventListener('pointerdown',e=>{const n=bPenPick(e.target);if(n!==bkPen){bkPen=n;bPenApply()}},true);
document.addEventListener('pointerdown',e=>{if(bkPen&&!e.target.closest('#book')){bkPen=null;bPenApply()}},true);
bk.addEventListener('click',e=>{const q=s=>e.target.closest(s),D=bKeyOf(e.target);let b;
 if(b=q('[data-bkref]')){bkRefresh();return}
 if(b=q('[data-beo]')){e.stopPropagation();return bEdOpen(JSON.parse(b.dataset.beo))}
 if(b=q('[data-bkrib]')){bkRib=!bkRib;return bRedraw()}
 if(b=q('[data-bed]')){e.stopPropagation();bFlushEd();const id=b.dataset.bed;bkEd[id]=!bkEd[id];return bRedraw()}
 if(b=q('[data-bedall]')){e.stopPropagation();bFlushEd();bkEdAll=!bkEdAll;if(!bkEdAll)bkEd=Object.create(null);return bRedraw()}
 if(bkRib&&!q('.b-tabs')&&!q('.b-ref')&&!q('.b-goto')&&!q('[data-bed]')&&!q('[data-bedall]')){bkRib=false;bRedraw();return}
 if(b=q('[data-bfold]'))return; // pointer handler turns the page from the fold
 if(b=q('[data-bnav]'))return bNav(+b.dataset.bnav);
 if(b=q('[data-byt]')){const k=+b.dataset.byt,D=bs.key,n=bYestLines(D).length;bPut(D,x=>{const a=Array.from({length:n},(_,i)=>!!(Array.isArray(x.yt)?(x.yt[i]&&typeof x.yt[i]==='object'?x.yt[i].done:x.yt[i]):0));a[k]=!a[k];x.yt=a});return bRedraw()}
 if(b=q('[data-bside]'))return bSlide(+b.dataset.bside);
 if(b=q('[data-bcold]')){const d=+b.dataset.bcold,k=bs.key+d,N=bColdN();if(k<0||k>=N)return;return bTurn(d,()=>{bs={sec:'cold',key:k,side:'L'}})}
 if(b=q('[data-btab]')){const k=b.dataset.btab;if(k==='day')return bGo('day',today());if(k==='month')return bGo('month',today().slice(0,7));if(k==='mp')return bGo('mp',today());if(k==='jr')return bGo('jr',0);if(k==='daily')return bGo('daily',0);if(k==='cu')return bGo('cu',0);if(k==='settings')return bGo('settings',0);if(k.startsWith('tk')){const pn=+k.slice(2);return bGo('tk',Math.floor(pn/2),bSpread()?'L':(pn%2?'R':'L'))}return}
 if(b=q('[data-btk]')){const id=b.dataset.btk,k=+b.dataset.bi;bTkPut(id,k,{done:!bTkBoxes(id)[k].done});return bRedraw()}
 if(b=q('[data-bcu]')){const V=window.HMVault;if(V&&V.open)V.open(b.dataset.bcu);return}
 if(b=q('[data-bcupg]')){const pn=+b.dataset.bcupg;return bGo('cu',Math.floor(pn/2),bSpread()?'L':(pn%2?'R':'L'))}
 if(b=q('[data-bcuact]')){const V=window.HMVault||{},a=b.dataset.bcuact;if(a==='connect'&&V.connect)V.connect();else if(a==='refresh'&&V.refresh){toast('Refreshing the customer list…');Promise.resolve(V.refresh()).then(bRedraw)}else if(a==='home'&&V.home)V.home();else bkGoCust();return}
 if(!b&&e.target.closest('.b-ilist label')){const lb=e.target.closest('.b-ilist label'),ci=lb.querySelector('input[data-binb]');if(ci){e.preventDefault();bInboxTick(ci.dataset.binb);return bRedraw()}}
 if(b=q('[data-binb]')){bInboxTick(b.dataset.binb);return bRedraw()}
 if(b=q('[data-bmx]')){const id=b.dataset.bmx,D=bs.key;bPut(D,x=>{x.mx=Object.assign({},x.mx);const c=x.mx[id]||{};x.mx[id]=c.done?{ts:Date.now()}:{done:1,ts:Date.now()}});return bRedraw()}
 if(b=q('[data-bmxc]')){const id=b.dataset.bmxc,D=bs.key;bPut(D,x=>{x.mx=Object.assign({},x.mx);x.mx[id]={clr:1,ts:Date.now()}});return bRedraw()}
 if(b=q('[data-btoday]'))return bGo(bs.sec==='mp'?'mp':'day',today());
 if(b=q('[data-bmnow]'))return bGo('month',today().slice(0,7));
 if(b=q('[data-bmm]')){const d=+b.dataset.bmm;return bTurn(d,()=>{bs.key=bAddM(bs.key,d)})}
 if(b=q('[data-bkmm]')){bkMiniM=bAddM(bkMiniM,+b.dataset.bkmm);return bRedraw()}
 if(b=q('[data-bday]'))return bGo('day',b.dataset.bday);
 if(b=q('[data-bdone]')){toggleDone(b.dataset.bdone);return bRedraw()}
 if(b=q('[data-bview]'))return openView(b.dataset.bview);
 if(b=q('[data-bkpo]')){if(typeof openPO==='function')openPO(b.dataset.bkpo);else openView(b.dataset.bkpo);return}
 if(b=q('[data-bkp1]')){const i=items.find(x=>x.id===b.dataset.bkp1);if(!i)return;if(!i.top&&openIn('focus').filter(x=>x.top).length>=TOPCAP){toast('Only '+TOPCAP+' P1 topics at a time. Clear one first.');return}i.top=!i.top;save();return bRedraw()}
 if(b=q('[data-bkcold]')){const i=items.find(x=>x.id===b.dataset.bkcold);if(!i||!confirm('Move "'+i.title+'" to Cold Storage as a journal entry?'))return;i.list='cold';i.top=false;if(!i.kind)i.kind='entry';i.updatedAt=Date.now();save();toast('Moved to Cold Storage. Focus '+openIn('focus').length+'/'+CAP);return bRedraw()}
 if(b=q('[data-bkset]')){const k=b.dataset.bkset;if(k==='menu')$('#menuBtn').click();else if(k==='sync'){const s=$('#syncBtn');if(s)s.click();setTimeout(bRedraw,1500)}else if(k==='csv'&&typeof dlCsv==='function'&&typeof dlHi==='function'&&dlHi()!==null){dlMon=today().slice(0,7);dlCsv(dlHi())}return}
 if(b=q('[data-bpromo]')){const id=b.dataset.bpromo;if(!canIn('focus'))return;const i=items.find(x=>x.id===id);if(!i)return;i.list='focus';i.top=false;save();toast('Moved to Focus List ('+openIn('focus').length+'/'+CAP+')');return bRedraw()}
 if(b=q('[data-bfree]')){const key=b.dataset.bfree,k=+b.dataset.bi,cur=bList(bGet(key==='goals'?bs.key:D)[key])[k];if(cur)bListPut(key==='goals'?bs.key:D,key,k,{done:!cur.done});return bRedraw()}
 if(b=q('[data-bfrex]')){const key=b.dataset.bfrex,k=+b.dataset.bi,K=key==='goals'?bs.key:D;bPut(K,x=>{(x[key]||[]).splice(k,1)});return bRedraw()}
 if(b=q('[data-bpri]')){const k=+b.dataset.bpri;bPriPut(D,k,{done:!bPri(D)[k].done});return bRedraw()}
 if(b=q('[data-bprix]')){const k=+b.dataset.bprix;bPriPut(D,k,{t:'',done:false});return bRedraw()}
 if(b=q('[data-bdl]'))return bSetLog(+b.dataset.bh,{type:b.dataset.bdl});
 if(b=q('[data-bhab]')){const h=H.habits[+b.dataset.bhab];h.days=h.days||{};h.ts=h.ts||{};h.days[D]=h.days[D]?0:1;h.ts[D]=Date.now();H.updatedAt=Date.now();hsave();return bRedraw()}
 if(b=q('[data-bjt]')){e.stopPropagation();return jtoTask(b.dataset.bjt)}
 if(b=q('[data-bjn]')){e.stopPropagation();jtoNote(b.dataset.bjn);return bRedraw()}
 if(b=q('[data-bj]'))return jopen(b.dataset.bj);
 if(b=q('[data-bjsave]'))return bJSave()});
function bJSave(){const ta=$('#bJText'),t=ta&&ta.value.trim();if(!t){toast('Write something first');return}const D=bs.key,now=Date.now();
 const created=D===today()?now:new Date(D+'T12:00').getTime();J.push(jnorm({text:t,created}));jsave();ta.value='';ta.blur();toast('Saved to journal');bRedraw()}
function bSetLog(k,ch){const h=H.habits[k];if(!h)return;const D=bs.key,now=Date.now();h.log=h.log||{};h.ts=h.ts||{};h.days=h.days||{};
 const cur=h.log[D]&&!h.log[D].del?h.log[D]:{type:'',place:'',plan:'',act:''};const n=Object.assign({},cur,ch,{ts:now});
 if(ch.type!==undefined&&cur.type===ch.type&&!('place' in ch))n.type='';
 h.log[D]=n;if(D<=today()){const on=['local','out','wo'].includes(n.type)?1:0;if((h.days[D]?1:0)!==on){h.days[D]=on;h.ts[D]=now}}
 H.updatedAt=now;hsave();bRedraw()}
bk.addEventListener('change',e=>{const g=e.target.closest('[data-bgoto]');if(g){if(g.value){const v=g.value;g.blur();bGo(bs.sec==='mp'?'mp':'day',v)}return}
 const s=e.target.closest('[data-bdlm]');if(s){bSetLog(+s.dataset.bdlm,{type:s.value});return}
});
bk.addEventListener('keydown',e=>{if(e.key!=='Enter')return;if(e.shiftKey&&e.target.closest&&e.target.closest('[data-badd="jl"],[data-bjlt]'))return;const a=e.target.closest('[data-badd]'),c=e.target.closest('[data-bcust],[data-bplan],[data-bkid],[data-bkhab],[data-bprit],[data-bfreet],[data-btkt]');if(c){e.preventDefault();c.blur();return}if(!a)return;e.preventDefault();
 const v=a.value.trim(),D=bKeyOf(a),kind=a.dataset.badd;if(!v)return;a.value='';a.blur();
 if(kind==='task'||kind==='tdy')bPut(D,x=>{(x.tdy=x.tdy||[]).push({t:v,done:false})});
 else if(kind==='pend')bPut(D,x=>{(x.pend=x.pend||[]).push({t:v,done:false})});
 else if(kind==='todo'){const sel=a.parentNode.querySelector('.b-tsel'),tg=sel&&sel.value;if(add(v,'todo')&&tg){const i=items[items.length-1];if(!i.tags.includes(tg))i.tags.push(tg);save()}}
 else if(kind==='focus')add(v,'focus');
 else if(kind==='cold'){const body=((a.parentNode.querySelector('[data-bcoldnew]')||{}).value||'').trim();add(v,'cold',{notes:body})}
 else if(kind==='po'){const box=a.closest('.b-ponew')||a.parentNode;const customer=((box.querySelector('[data-bponewc]')||{}).value||'').trim(),cm=((box.querySelector('[data-bponewm]')||{}).value||'').trim(),stage=((box.querySelector('[data-bponews]')||{}).value||'').trim(),due=(box.querySelector('[data-bponewd]')||{}).value||'';add(v,'po',{customer,cm,stage,due});}
 else if(kind==='rows')bPut(D,x=>{(x.rows=x.rows||[]).push({t:v,done:false})});
 else if(kind==='type'){if(add(v,'todo')){const i=items[items.length-1];const tg=a.dataset.btag;if(tg&&!i.tags.includes(tg))i.tags.push(tg);save()}}
 else if(kind==='call'||kind==='calls')bPut(D,x=>{(x.calls=x.calls||[]).push({t:v,done:false})});
 else if(kind==='goal'||kind==='goals')bPut(D,x=>{(x.goals=x.goals||[]).push({t:v,done:false})});
 else if(kind==='jl')bJlAdd(D,v);
 else if(kind==='ev'){const m=v.match(/^(\d{1,2}[:.]\d{2})\s*(.*)$/);bPut(D,x=>{(x.ev=x.ev||[]).push(m?{tm:m[1].replace('.',':'),t:m[2]||v}:{tm:'',t:v});x.ev.sort((p,q)=>(p.tm||'99').localeCompare(q.tm||'99'))})}
 bRedraw()});
let bNoteT=null;
function bFlushFree(el){if(!el)return;const D=bKeyOf(el),key=el.dataset.bfreet,k=+el.dataset.bi,v=el.value;const cur=(bList(bGet(D)[key])[k]||{}).t||'';if(cur!==v)bListPut(D,key,k,{t:v})}
bk.addEventListener('input',e=>{if(e.target.matches&&e.target.matches('textarea.b-ruled,textarea.b-add'))bGrow(e.target)}); // v100k: no autosave while typing; text is saved only by Save in the edit view
bk.addEventListener('focusout',()=>{setTimeout(()=>{if(bPend&&view==='book'&&!(document.activeElement&&bk.contains(document.activeElement)&&/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)))renderBook(true)},50)}); // v100k: leaving a field no longer saves text
// swipe: horizontal (days, follow the finger + page-flip); vertical on phone (right page slides up from below). Card scrolling is not hijacked.
let bTX=null;
function bResetTx(p){if(!p)return;p.style.transition='';p.style.transform='';p.style.zIndex='';p.style.willChange=''}
bk.addEventListener('touchstart',e=>{if(e.target.closest('[data-bfold]')){bTX=null;return}if(e.touches.length!==1||bkBusy){bTX=null;return}const t=e.touches[0];bTX={x:t.clientX,y:t.clientY,ts:performance.now(),f:/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)||!!e.target.closest('.b-tabs,.b-goto,.b-ref'),axis:0,p:null,target:e.target,tg:e.target};e.target.addEventListener('touchmove',bTM,{passive:false});e.target.addEventListener('touchend',bTE);e.target.addEventListener('touchcancel',bTC)},{passive:true});
function bTM(e){if(e.currentTarget!==bk&&bk.contains(e.target))return;if(!bTX||bTX.f)return;const t=e.touches[0],dx=t.clientX-bTX.x,dy=t.clientY-bTX.y;
 if(!bTX.axis){if(Math.abs(dx)<10&&Math.abs(dy)<10)return;
  if(Math.abs(dy)>Math.abs(dx)){if(bSpread()||bs.sec==='tk'||bs.sec==='cu'||bs.sec==='jr'||bCanScroll(bTX.target,dy)||(dy<0&&bs.side==='R')||(dy>0&&bs.side==='L')){bTX.f=true;return}
   bTX.axis='v';bTX.p=bk.querySelector('.b-R');if(bTX.p){bTX.p.style.willChange='transform';bTX.p.style.transition='none';if(e.cancelable)e.preventDefault()}}
  else{if(!bNavSec()){bTX.f=true;return}const dir=dx<0?1:-1;if(!bCanNav(dir)||bkBusy){bTX.f=true;return}bTX.axis='h';bTX.dir=dir;bTX.D=bkDragBegin(dir,bTX.x,bTX.y,'touch')}}
 if(bTX.axis==='v'){if(e.cancelable)e.preventDefault();const R=bTX.p,h=R.offsetHeight||innerHeight;let y=bs.side==='R'?Math.min(h,Math.max(0,dy)):Math.min(h,Math.max(0,h+dy));bTX.y=y;R.style.transform=`translate3d(0,${y}px,0)`;bTX.dy=dy;return}
 if(bTX.D)bkDragMove(bTX.D,t.clientX,t.clientY)}
bk.addEventListener('touchmove',bTM,{passive:false});
function bTE(e){if(e.currentTarget!==bk&&bk.contains(e.target))return;if(!bTX)return;const T=bTX;bTX=null;bTUn(T);if(T.f||!T.axis)return;
 if(T.axis==='v'){const h=(T.p&&T.p.offsetHeight)||innerHeight,dt=performance.now()-T.ts,dy=T.dy||0,fast=Math.abs(dy)/dt>.5;
  const goingUp=bs.side==='L',go=goingUp?((T.y!=null&&T.y<h*.78)||(fast&&dy<-30)):((T.y!=null&&T.y>h*.22)||(fast&&dy>30));
  if(go)bSlide(goingUp?1:-1,T.y);else if(T.p){T.p.style.transition='transform .28s cubic-bezier(.2,.8,.2,1)';T.p.style.transform=goingUp?`translate3d(0,${h}px,0)`:'translate3d(0,0,0)';setTimeout(()=>bResetTx(T.p),300)}
  return}
 if(T.D){bkSup=performance.now()+450;bkDragEnd(T.D)}}
bk.addEventListener('touchend',bTE,{passive:true});
function bTC(e){if(e&&e.currentTarget!==bk&&bk.contains(e.target))return;const T=bTX;if(T){bTUn(T);if(T.p)bResetTx(T.p);if(T.D)bkDragEnd(T.D,true)}bTX=null}
bk.addEventListener('touchcancel',bTC,{passive:true});
// touch events stay on the element where the touch began; the leaf re-renders the page, so also listen on that (possibly detached) element
function bTUn(T){const g=T&&T.tg;if(g){g.removeEventListener('touchmove',bTM);g.removeEventListener('touchend',bTE);g.removeEventListener('touchcancel',bTC)}}
// ---- magazine drag: the leaf follows the finger/mouse; release settles it forward or back ----
const bFoldPage=dir=>bSpread()?bk.querySelector(dir>0?'.b-R':'.b-L'):bk.querySelector(bs.side==='R'?'.b-R':'.b-L');
function bkDragBegin(dir,x0,y0,src){const D={dir,x0,y0,src,ph:!bSpread(),ts:performance.now(),started:false,ctrl:null,hinge:0,w:400,pts:[[x0,performance.now()]],lx:x0};
 const pg=bFoldPage(dir);if(pg){const r=pg.getBoundingClientRect();D.w=r.width||400;
  if(!D.ph){const Lr=bk.querySelector('.b-L').getBoundingClientRect(),Rr=bk.querySelector('.b-R').getBoundingClientRect();D.hinge=dir>0?Rr.left:Lr.right}}
 if(src==='touch'){D.started=true;if(!bkReduce()){bFlushEd();bClearEd();D.ctrl=bkMag(dir,bNavMut(dir))}}
 return D}
function bkQ(D,x){if(D.ph){const d=D.dir>0?D.x0-x:x-D.x0;return bkClamp(d/(D.w*.8),0,1)}
 const sg=D.dir>0?1:-1,c0=bkClamp(sg*(D.x0-D.hinge)/D.w,-1,1),c=bkClamp(c0+sg*(x-D.x0)/D.w,-1,1),t0=Math.acos(c0),t=Math.acos(c);
 return bkClamp((t-t0)/(Math.PI-t0||1),0,1)}
function bkDragMove(D,x,y){const now=performance.now();D.lx=x;D.pts.push([x,now]);if(D.pts.length>8)D.pts.shift();
 if(!D.started){if(Math.abs(x-D.x0)<5)return;D.started=true;if(!bkReduce()){bFlushEd();bClearEd();D.ctrl=bkMag(D.dir,bNavMut(D.dir))}}
 if(D.ctrl)D.ctrl.set(bkQ(D,x))}
function bkDragEnd(D,cancel){
 if(!D.started){if(D.src==='fold'&&!cancel)bNav(D.dir);return}
 const c=D.ctrl,dx=D.lx-D.x0,now=performance.now();
 if(!c){const go=!cancel&&Math.abs(dx)>D.w*.2&&Math.sign(-dx)===D.dir;if(go&&bCanNav(D.dir)){bFlushEd();bClearEd();bTurn(D.dir,bNavMut(D.dir))}return}
 let v=0;const rc=D.pts.filter(p=>now-p[1]<110);if(rc.length>=2){const a=rc[0],b=rc[rc.length-1];if(b[1]>a[1])v=(b[0]-a[0])/(b[1]-a[1])}v*=(D.dir>0?-1:1);
 const q=c.q,go=!cancel&&!(v<-.4)&&(q>.25||(v>.45&&q>.02));
 c.run(go?1:0,go?300+560*(1-q):230+300*q,bkOut).then(()=>c.finish(go));
 setTimeout(()=>{if(!c.dead)c.finish(go)},go?2600:2000)}
let bFD=null;
const bFMove=e=>{if(!bFD||e.pointerId!==bFD.id)return;if(e.cancelable)e.preventDefault();bkDragMove(bFD,e.clientX,e.clientY)};
const bFUp=e=>{if(!bFD||e.pointerId!==bFD.id)return;const D=bFD;bFD=null;removeEventListener('pointermove',bFMove);removeEventListener('pointerup',bFUp);removeEventListener('pointercancel',bFCan);bkSup=performance.now()+450;bkDragEnd(D)};
const bFCan=e=>{if(!bFD||e.pointerId!==bFD.id)return;const D=bFD;bFD=null;removeEventListener('pointermove',bFMove);removeEventListener('pointerup',bFUp);removeEventListener('pointercancel',bFCan);bkDragEnd(D,true)};
bk.addEventListener('pointerdown',e=>{const f=e.target.closest('[data-bfold]');if(!f||!bNavSec()||bkBusy)return;if(e.pointerType==='mouse'&&e.button!==0)return;
 const dir=+f.dataset.bfold;if(!bCanNav(dir))return;if(e.cancelable)e.preventDefault();
 const D=bkDragBegin(dir,e.clientX,e.clientY,'fold');D.id=e.pointerId;bFD=D;
 addEventListener('pointermove',bFMove,{passive:false});addEventListener('pointerup',bFUp);addEventListener('pointercancel',bFCan)});
bk.addEventListener('click',e=>{if(performance.now()<bkSup){e.stopPropagation();e.preventDefault()}},true);
document.addEventListener('keydown',e=>{if(view!=='book'||document.querySelector('dialog[open]')||document.documentElement.classList.contains('locked'))return;const a=document.activeElement;if(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))return;
 if(e.key==='ArrowRight'){e.preventDefault();if(bNavSec())bNav(1)}else if(e.key==='ArrowLeft'){e.preventDefault();if(bNavSec())bNav(-1)}
 else if(e.key==='ArrowUp'||e.key==='ArrowDown'){const wantUp=e.key==='ArrowUp',d=wantUp?-80:80;
  const sc=!bSpread()?document.querySelector('#book.b-up .b-R > .b-in, #book.b-phone:not(.b-up) .b-L > .b-in'):null;
  if(!bSpread()){if(sc&&sc.scrollHeight>sc.clientHeight+2){if((wantUp&&sc.scrollTop>1)||(!wantUp&&sc.scrollTop+sc.clientHeight<sc.scrollHeight-1)){e.preventDefault();sc.scrollBy({top:d,behavior:'smooth'});return}}
   e.preventDefault();bSlide(wantUp?1:-1)}else{let did=false;document.querySelectorAll('#book .b-in').forEach(n=>{if(n.scrollHeight>n.clientHeight+2){n.scrollBy({top:d,behavior:'smooth'});did=true}});if(did)e.preventDefault()}}
 else if(e.key==='Escape'&&bkRib){bkRib=false;bRedraw()}else if(e.key==='b'||e.key==='B'){bkRib=!bkRib;bRedraw()}});
let bWasSpread=bSpread();addEventListener('resize',()=>{const s=bSpread();if(s!==bWasSpread){bWasSpread=s;if(view==='book')renderBook(true)}});
let bLastDay=today();
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible')return;const t=today();if(t!==bLastDay){bLastDay=t;if(view==='book'){bs={sec:'day',key:t,side:'L'};renderBook()}}});
if(view==='book')render();

// ---------- v100k: proper edit view. Inline text fields become tap-to-open buttons; a dedicated editor dialog saves only on Save, Cancel discards. ----------
const bEOAttr=d=>`data-beo="${esc(JSON.stringify(d))}"`;
function bMkOpen(src,d,text,ph,multi){const b=document.createElement('button');b.type='button';
 b.className='b-eo'+(multi?' b-eo-multi':'')+(String(text||'').trim()?'':' b-eo-ph');
 b.setAttribute('data-beo',JSON.stringify(d));b.textContent=String(text||'').trim()?text:(ph||'tap to write');b.setAttribute('aria-label',(ph||'Edit')+' (tap to open the editor)');
 src.replaceWith(b);return b}
function bSwapEditors(el){if(!el)return;
 // Cold Storage entries / new entry: title + body open one editor
 el.querySelectorAll('[data-bcoldt]').forEach(t=>{const box=t.closest('.b-cent')||t.parentNode,id=t.dataset.bcoldt,n=box.querySelector('[data-bcoldn]');
  const b=document.createElement('button');b.type='button';b.className='b-eo b-eo-multi b-eo-cold';b.setAttribute('data-beo',JSON.stringify({k:'cold',id}));
  b.innerHTML=`<span class="jx">${esc(t.value||'')}</span>${n&&n.value?`<span class="b-read">${bReadTxt(n.value)}</span>`:''}`;
  t.replaceWith(b);if(n)n.remove()});
 el.querySelectorAll('[data-bcoldnew]').forEach(n=>{const box=n.closest('.b-cent-new')||n.parentNode,t=box.querySelector('[data-badd="cold"]');if(t)bMkOpen(t,{k:'coldnew'},'',t.placeholder,false);n.remove()});
 el.querySelectorAll('[data-badd="cold"]').forEach(t=>bMkOpen(t,{k:'coldnew'},'',t.placeholder,false));
 // PO funnel rows / new PO
 el.querySelectorAll('[data-bpot]').forEach(t=>{const box=t.closest('.b-porow')||t.parentNode,id=t.dataset.bpot,g=a=>{const x=box.querySelector(`[data-${a}]`);return x?x.value:''};
  const meta=[g('bpoc'),g('bpom'),g('bpos'),g('bpod')].filter(Boolean).join(' · ');
  const b=document.createElement('button');b.type='button';b.className='b-eo b-eo-multi';b.setAttribute('data-beo',JSON.stringify({k:'po',id}));
  b.innerHTML=`<span class="jx">${esc(t.value||'')}</span>${meta?`<span class="b-pom">${esc(meta)}</span>`:''}`;
  t.replaceWith(b);box.querySelectorAll('[data-bpoc],[data-bpom],[data-bpos],[data-bpod]').forEach(x=>(x.closest('label')||x).remove())});
 el.querySelectorAll('.b-ponew').forEach(box=>{const t=box.querySelector('[data-badd="po"]');if(t)bMkOpen(t,{k:'ponew'},'',t.placeholder,false);box.querySelectorAll('.b-poflds').forEach(x=>x.remove())});
 // Important dates rows (hidden page): date + text
 el.querySelectorAll('input.b-idtext[data-bkid]').forEach(t=>{const row=t.closest('.b-id'),k=+t.dataset.bkid,dd=row&&row.querySelector('.b-iddate'),dv=dd?dd.value:'';
  bMkOpen(t,{k:'ids',i:k},[dv,t.value].filter(Boolean).join(' — '),'date — what happens',false);if(dd)dd.remove()});
 el.querySelectorAll('textarea, input').forEach(t=>{if(!el.contains(t))return;const ds=t.dataset,D=bKeyOf(t);
  if(ds.badd!=null){const d={k:'add',kind:ds.badd,D};if(ds.btag)d.tag=ds.btag;if(ds.badd==='todo'){const sel=t.parentNode.querySelector('.b-tsel');if(sel)d.sel=1}
   const b=bMkOpen(t,d,'',ds.badd==='jl'?'+ add a journal entry':t.placeholder,ds.badd==='jl');return}
  if(ds.bjlt!=null)return void bMkOpen(t,{k:'jl',D,id:ds.bjlt},t.value,'Journal entry',true);
  if(ds.bprit!=null)return void bMkOpen(t,{k:'pri',D:bs.key,i:+ds.bprit},t.value,t.placeholder,false);
  if(ds.bfreet!=null)return void bMkOpen(t,{k:'free',D,key:ds.bfreet,i:+ds.bi},t.value,'Line '+(+ds.bi+1),false);
  if(ds.btkt!=null)return void bMkOpen(t,{k:'tk',id:ds.btkt,i:+ds.bi},t.value,t.placeholder,false);
  if(ds.bnote!=null)return void bMkOpen(t,{k:'note',D,f:ds.bnote},t.value,t.placeholder,true);
  if(ds.bcust!=null)return void bMkOpen(t,{k:'cust',i:+ds.bcust},t.value,t.placeholder,false);
  if(ds.bplan!=null)return void bMkOpen(t,{k:'plan',i:+ds.bplan},t.value,t.placeholder,false);
  if(ds.bkhab!=null)return void bMkOpen(t,{k:'hab',i:+ds.bkhab},t.value,'Habit name',false);
  if(t.id==='bJText')return;
  if(t.tagName==='TEXTAREA')bMkOpen(t,{k:'none'},t.value,t.placeholder,true)});
 // Read-view entries: tap to open in the editor
 el.querySelectorAll('.b-jle[data-bjl] > span.t').forEach(s=>{const box=s.closest('[data-bkey]'),D=box?box.dataset.bkey:bs.key;s.classList.add('b-eo-rd');s.setAttribute('data-beo',JSON.stringify({k:'jl',D:s.parentNode.dataset.bjld||D,id:s.parentNode.dataset.bjl}));s.setAttribute('role','button')});
 el.querySelectorAll('.b-jcard .b-read').forEach(s=>{const box=s.closest('[data-bkey]'),D=box?box.dataset.bkey:bs.key;s.classList.add('b-eo-rd');s.setAttribute('data-beo',JSON.stringify({k:'note',D,f:'jnl'}));s.setAttribute('role','button')});
 el.querySelectorAll('.b-card.b-kb .b-read').forEach(s=>{const box=s.closest('[data-bkey]'),D=box?box.dataset.bkey:bs.key;s.classList.add('b-eo-rd');s.setAttribute('data-beo',JSON.stringify({k:'note',D,f:'km'}));s.setAttribute('role','button')});
}
let bEdCur=null;
function bEdDlg(){let d=$('#bEdDlg');if(d)return d;d=document.createElement('dialog');d.id='bEdDlg';d.className='b-eddlg';document.body.appendChild(d);
 d.addEventListener('cancel',e=>{e.preventDefault();bEdCancel()});
 d.addEventListener('click',e=>{if(e.target===d)return;const b=e.target.closest('[data-bede]');if(!b)return;if(b.dataset.bede==='save')bEdSave();else bEdCancel()});
 d.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();bEdSave()}});
 return d}
const bEdF=(n,label,val,o={})=>o.input?`<label class="b-edl">${esc(label)}<input name="${n}" type="${o.type||'text'}" value="${esc(val||'')}" ${o.max?`maxlength="${o.max}"`:''} autocomplete="off"></label>`
 :`<label class="b-edl">${label?esc(label):''}<textarea name="${n}" rows="${o.rows||6}" ${o.max?`maxlength="${o.max}"`:''} placeholder="${esc(o.ph||'')}">${esc(val||'')}</textarea></label>`;
function bEdSpec(d){const D=d.D,dd=D?bGet(D):{};
 switch(d.k){
  case 'jl':{if(d.id){const e=bJRaw(dd.jl).find(x=>x.id===d.id);return{title:'Edit journal entry',fields:[bEdF('t','',e?e.t:'',{rows:8,max:4000})],v:{t:e?e.t:''}}}return{title:'New journal entry',fields:[bEdF('t','',d.pre||'',{rows:8,max:4000,ph:'Write the journal entry…'})],v:{t:d.pre||''}}}
  case 'note':{const v=String(dd[d.f]||'');return{title:d.f==='km'?'Kannan → Murph':d.f==='jnl'?'Journal note':'Notes',fields:[bEdF('t','',v,{rows:9})],v:{t:v}}}
  case 'pri':{const v=bPri(D)[d.i].t;return{title:'Priority '+(d.i+1),fields:[bEdF('t','',v,{rows:3,max:500})],v:{t:v}}}
  case 'free':{const e=bList(dd[d.key])[d.i]||{},pre=d.key==='ev'&&e.tm?e.tm+' ':'';const v=pre+(e.t||'');return{title:'Edit line',fields:[bEdF('t','',v,{rows:3,max:500})],v:{t:v}}}
  case 'tk':{const v=bTkBoxes(d.id)[d.i].t||'';return{title:'Line '+(d.i+1),fields:[bEdF('t','',v,{rows:3,max:500})],v:{t:v}}}
  case 'cust':{const lg=bLog(bs.key);const v=(lg&&lg.place)||'';return{title:'Day log · Customer',fields:[bEdF('t','',v,{input:1,max:80})],v:{t:v}}}
  case 'plan':{const lg=bLog(bs.key);const v=(lg&&lg.plan)||'';return{title:'Day log · Remarks',fields:[bEdF('t','',v,{rows:3,max:500})],v:{t:v}}}
  case 'hab':{const h=H.habits[d.i]||{};return{title:'Habit name',fields:[bEdF('t','',h.name||'',{input:1,max:40})],v:{t:h.name||''}}}
  case 'ids':{const x=idSlots()[d.i]||{date:'',text:''};return{title:'Important date '+(d.i+1),fields:[bEdF('d','Date',x.date,{input:1,type:'date'}),bEdF('t','What happens',x.text,{input:1,max:120})],v:{d:x.date,t:x.text}}}
  case 'cold':{const i=items.find(x=>x.id===d.id)||{};return{title:'Cold Storage entry',fields:[bEdF('t','Title',i.title||'',{rows:2,max:500}),bEdF('n','Entry',i.notes||'',{rows:7})],v:{t:i.title||'',n:i.notes||''}}}
  case 'coldnew':return{title:'New Cold Storage entry',fields:[bEdF('t','Title','',{rows:2,max:500}),bEdF('n','Entry','',{rows:7})],v:{t:'',n:''}}
  case 'po':{const i=items.find(x=>x.id===d.id)||{};const v={t:i.title||'',c:i.customer||'',m:i.cm||'',s:i.stage||'',d:i.due||''};return{title:'PO funnel entry',fields:[bEdF('t','Title',v.t,{rows:2,max:500}),bEdF('c','Customer',v.c,{input:1,max:200}),bEdF('m','CM (L)',v.m,{input:1,max:20}),bEdF('s','Stage',v.s,{input:1,max:80}),bEdF('d','Close date',v.d,{input:1,type:'date'})],v}}
  case 'ponew':return{title:'New PO funnel entry',fields:[bEdF('t','Title','',{rows:2,max:500}),bEdF('c','Customer','',{input:1,max:200}),bEdF('m','CM (L)','',{input:1,max:20}),bEdF('s','Stage','',{input:1,max:80}),bEdF('d','Close date','',{input:1,type:'date'})],v:{t:'',c:'',m:'',s:'',d:''}}
  case 'add':{const names={jl:'New journal entry',tdy:'New task',task:'New task',ev:'New event',pend:'New pending item',rows:'New line',calls:'New call',call:'New call',goals:'New goal',goal:'New goal',focus:'New Focus topic',todo:'New To do',type:'New To do'};
   const f=[bEdF('t','',d.pre||'',{rows:d.kind==='jl'?8:3,max:d.kind==='jl'?4000:500,ph:d.kind==='ev'?'e.g. 10:00 Call NITC':'Write here…'})];
   if(d.sel)f.push(`<label class="b-edl">Task type<select name="tg">${BKADDT.map(([v,n])=>`<option value="${v}">${n}</option>`).join('')}</select></label>`);
   return{title:names[d.kind]||'New entry',fields:f,v:{t:d.pre||''}}}
 }
 return null}
function bEdOpen(d){const sp=bEdSpec(d);if(!sp)return;const dlg=bEdDlg();bEdCur={d,v0:sp.v};
 dlg.innerHTML=`<form method="dialog" onsubmit="return false"><div class="b-edh">${esc(sp.title)}</div>${sp.fields.join('')}<div class="b-edn">Saved only when you tap Save. Cancel discards changes.</div><div class="btns b-edb"><button type="button" data-bede="cancel">Cancel</button><button type="button" class="primary" data-bede="save">Save</button></div></form>`;
 dlg.showModal();const f=dlg.querySelector('textarea, input');if(f){f.focus();try{const n=f.value.length;if(f.setSelectionRange&&f.type!=='date')f.setSelectionRange(n,n)}catch(e){}}}
function bEdVals(){const dlg=bEdDlg(),o={};dlg.querySelectorAll('[name]').forEach(x=>o[x.name]=x.value);return o}
function bEdDirty(){if(!bEdCur)return false;const v=bEdVals();return Object.keys(v).some(k=>String(v[k]||'')!==String((bEdCur.v0||{})[k]||''))||(bEdCur.d.pre&&false)}
function bEdClose(){const dlg=bEdDlg();bEdCur=null;if(dlg.open)dlg.close();bPend=true;setTimeout(()=>{if(view==='book')renderBook(true)},0)}
function bEdCancel(){if(bEdDirty()&&!confirm('Discard what you wrote?'))return;bEdClose()}
function bEdSave(){if(!bEdCur)return;const d=bEdCur.d,v=bEdVals(),D=d.D,t=String(v.t||'').trim();
 switch(d.k){
  case 'jl':
   if(!d.id){if(!t){toast('Write something first');return}bJlAdd(D,String(v.t).replace(/\s+$/,'').replace(/^\s+/,''))}
   else{if(!t){toast('A journal entry cannot be empty');return}const cur=bJRaw(bGet(D).jl).find(e=>e.id===d.id);if(cur&&cur.t!==v.t)bPut(D,x=>{x.jl=bJRaw(x.jl).map(e=>e.id===d.id?Object.assign(e,{t:v.t,ed:bIsoIST(Date.now())}):e)})}
   break;
  case 'note':if(String(bGet(D)[d.f]||'')!==v.t)bPut(D,x=>{x[d.f]=v.t});break;
  case 'pri':if(bPri(D)[d.i].t!==v.t)bPriPut(D,d.i,{t:v.t});break;
  case 'free':{const e=bList(bGet(D)[d.key])[d.i];if(!e)break;
   if(d.key==='ev'){const m=t.match(/^(\d{1,2}[:.]\d{2})\s+(.*)$/);const nt=m?m[2]:t,tm=m?m[1].replace('.',':'):(e.tm||'');
    if(nt!==e.t||tm!==(e.tm||'')){bListPut(D,'ev',d.i,{t:nt,tm});bPut(D,x=>{(x.ev||[]).sort((p,q)=>((p&&p.tm)||'99').localeCompare((q&&q.tm)||'99'))})}}
   else if((e.t||'')!==v.t)bListPut(D,d.key,d.i,{t:v.t});break}
  case 'tk':if((bTkBoxes(d.id)[d.i].t||'')!==v.t)bTkPut(d.id,d.i,{t:v.t});break;
  case 'cust':{const lg=bLog(bs.key);if(((lg&&lg.place)||'')!==t)bSetLog(d.i,{place:t});break}
  case 'plan':{const lg=bLog(bs.key);if(((lg&&lg.plan)||'')!==t)bSetLog(d.i,{plan:t});break}
  case 'hab':{const h=H.habits[d.i];if(h&&t&&t!==h.name){h.name=t;H.updatedAt=Date.now();hsave();toast('Habit renamed')}break}
  case 'ids':{if(typeof idSlots!=='function')break;const sl=idSlots();sl[d.i]={date:v.d||'',text:String(v.t||'').trim()};idSave(sl);break}
  case 'cold':{const i=items.find(x=>x.id===d.id);if(!i)break;let ch=false;if(t&&t!==i.title){i.title=t;ch=true}if((i.notes||'')!==v.n){i.notes=v.n;ch=true}if(ch){i.updatedAt=Date.now();save()}break}
  case 'coldnew':if(!t){toast('Write a title first');return}add(t,'cold',{notes:String(v.n||'').trim()});break;
  case 'po':{const i=items.find(x=>x.id===d.id);if(!i)break;if(t)i.title=t;i.customer=String(v.c||'').trim();i.cm=String(v.m||'').trim();i.stage=String(v.s||'').trim();i.due=v.d||'';i.updatedAt=Date.now();save();break}
  case 'ponew':if(!t){toast('Write a title first');return}add(t,'po',{customer:String(v.c||'').trim(),cm:String(v.m||'').trim(),stage:String(v.s||'').trim(),due:v.d||''});break;
  case 'add':{const kind=d.kind;if(!t){toast('Write something first');return}const raw=String(v.t).trim();
   if(kind==='task'||kind==='tdy')bPut(D,x=>{(x.tdy=x.tdy||[]).push({t:raw,done:false})});
   else if(kind==='pend')bPut(D,x=>{(x.pend=x.pend||[]).push({t:raw,done:false})});
   else if(kind==='todo'){const tg=v.tg;if(add(raw,'todo')&&tg){const i=items[items.length-1];if(!i.tags.includes(tg))i.tags.push(tg);save()}}
   else if(kind==='focus')add(raw,'focus');
   else if(kind==='rows')bPut(D,x=>{(x.rows=x.rows||[]).push({t:raw,done:false})});
   else if(kind==='type'){if(add(raw,'todo')){const i=items[items.length-1];const tg=d.tag;if(tg&&!i.tags.includes(tg))i.tags.push(tg);save()}}
   else if(kind==='call'||kind==='calls')bPut(D,x=>{(x.calls=x.calls||[]).push({t:raw,done:false})});
   else if(kind==='goal'||kind==='goals')bPut(D,x=>{(x.goals=x.goals||[]).push({t:raw,done:false})});
   else if(kind==='jl')bJlAdd(D,raw);
   else if(kind==='ev'){const m=raw.match(/^(\d{1,2}[:.]\d{2})\s*(.*)$/);bPut(D,x=>{(x.ev=x.ev||[]).push(m?{tm:m[1].replace('.',':'),t:m[2]||raw}:{tm:'',t:raw});x.ev.sort((p,q)=>(p.tm||'99').localeCompare(q.tm||'99'))})}
   break}
 }
 toast('Saved');bEdClose()}

setTimeout(()=>{try{if(bPlaceDayJournal()&&typeof view!=='undefined'&&view==='book'&&!bkBusy)renderBook(true)}catch(e){console.warn('day journal',e)}},0);
