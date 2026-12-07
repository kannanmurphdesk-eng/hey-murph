'use strict';
// ===== v98: The whole app is a book (linear pages). Only Customer Universe keeps the old screen. =====
// v97 introduced Day / Month / task-type / Cold Storage pages.
// UI over existing data (items, habits day log, journal, meta.importantDates).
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
const BKCOLD=12,BKOUT=8;
let bs={sec:'day',key:today(),side:'L'},bPend=false,bDir=0;
let bkEd=Object.create(null),bkEdAll=false;
const bIsEd=id=>!!(bkEdAll||(id&&bkEd[id]));
const bEdBtn=id=>{if(!id)return'';const ed=bIsEd(id);return`<button type="button" class="b-ed${ed?' on':''}" data-bed="${id}" aria-label="${ed?'Done':'Edit'}">${ed?'✓ Done':'✎'}</button>`};
const bEdAllBtn=()=>`<button type="button" class="b-ed-all${bkEdAll?' on':''}" data-bedall="1">${bkEdAll?'✓ Done':'✎ Edit'}</button>`;
function bClearEd(){bkEd=Object.create(null);bkEdAll=false}
function bFlushEd(){clearTimeout(bNoteT);
 document.querySelectorAll('#book [data-bnote]').forEach(n=>{const f=n.dataset.bnote,v=n.value,D=bs.key;if((bGet(D)[f]||'')!==v)bPut(D,x=>{x[f]=v})});
 document.querySelectorAll('#book [data-bprit]').forEach(p=>{const k=+p.dataset.bprit,v=p.value,D=bs.key;if(((bPri(D)[k]||{}).t||'')!==v)bPriPut(D,k,{t:v})});
 document.querySelectorAll('#book [data-bfreet]').forEach(bFlushFree);
 document.querySelectorAll('#book [data-bcust]').forEach(c=>{const v=c.value.trim(),cur=bLog(bs.key);if((cur&&cur.place||'')!==v)bSetLog(+c.dataset.bcust,{place:v})});
 document.querySelectorAll('#book [data-bplan]').forEach(pl=>{const v=pl.value.trim(),cur=bLog(bs.key);if((cur&&cur.plan||'')!==v)bSetLog(+pl.dataset.bplan,{plan:v})});
 bFlushCold();bFlushPO()}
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
function bGotoCtrl(){const v=bs.sec==='day'?bs.key:today();return`<label class="b-goto" title="Go to date">${bBinoc}<input type="date" data-bgoto="1" value="${v}" aria-label="Go to date"></label>`}
// ---------- Day ----------
function bDay(D){const t=today(),lg=bLog(D),dd=bGet(D),h=bLogH();
 const rel=D===t?'Today':D===bAdd(t,-1)?'Yesterday':D===bAdd(t,1)?'Tomorrow':'';
 const hd=`<div class="b-hd"><div class="b-title">Daily Planner<small>Hey Murph · Day page</small></div><div class="b-date"><span>Date:</span> <b>${bLong(D)}</b>${rel?`<span class="b-rel" data-brel="${rel}">${rel}</span>`:''}${D!==t?'<button type="button" class="b-today" data-btoday="1">← Back to today</button>':''}${bEdAllBtn()}<br><span class="b-clock" data-bkclock="1">${bkTime()}</span>${bGotoCtrl()}${bDots(D)}</div></div>`;
 let ev='';for(const x of(typeof idOn==='function'?idOn(D):[]))ev+=`<div class="b-ev"><time>★</time><span class="t">${esc(x.text||'Important date')}</span></div>`;
 if(lg&&(lg.type||lg.place||lg.plan))ev+=`<div class="b-ev"><time>${esc((lg.type&&typeof dlName==='function'&&dlName(lg.type))||'Note')}</time><span class="t">${esc([lg.place,lg.plan||lg.act].filter(Boolean).join(' · ')||'Day log')}</span></div>`;
 if(bIsEd('ev')){bList(dd.ev).forEach((x,k)=>{ev+=`<div class="b-ev${x.done?' dn':''}">${bCb(x.done,`data-bfree="ev" data-bi="${k}"`)}<time>${esc(x.tm||'•')}</time><textarea class="b-add" data-bfreet="ev" data-bi="${k}" maxlength="500" rows="1" enterkeyhint="done" aria-label="Event ${k+1}">${esc(x.t)}</textarea><button type="button" class="b-x" data-bfrex="ev" data-bi="${k}" aria-label="Clear">×</button></div>`});ev+=bAddLn('ev','+ add event, e.g. 10:00 Call NITC')}
 else bList(dd.ev).forEach((x,k)=>{if(x.t)ev+=`<div class="b-ev${x.done?' dn':''}">${bCb(x.done,`data-bfree="ev" data-bi="${k}"`)}<time>${esc(x.tm||'•')}</time><span class="t">${esc(x.t)}</span></div>`});
 const events=bCard('sky',D===t?(bIsEd('ev')?'Today’s events <em>calendar · or write one</em>':'Today’s events'):(bIsEd('ev')?'Events <em>calendar · or write one</em>':'Events'),ev,false,'ev');
 const pri=bPri(D),phs=['first priority — write anything','second priority — write anything','third priority — write anything'];
 const topLines=bIsEd('pri')?pri.map((p,k)=>`<div class="b-ln b-pri${p.done?' dn':''}"><span class="b-fn">${k+1}</span>${bCb(p.done,`data-bpri="${k}"`)}<textarea class="b-add" data-bprit="${k}" placeholder="${phs[k]}" maxlength="500" rows="1" enterkeyhint="done" aria-label="Priority ${k+1}">${esc(p.t)}</textarea>${p.t?`<button type="button" class="b-x" data-bprix="${k}" aria-label="Clear">×</button>`:''}</div>`).join(''):pri.map((p,k)=>p.t?`<div class="b-ln b-pri${p.done?' dn':''}"><span class="b-fn">${k+1}</span>${bCb(p.done,`data-bpri="${k}"`)}<span class="t">${esc(p.t)}</span></div>`:'').join('');
 const top=bCard('salmon','Top 3 priorities',topLines,false,'pri');
 const todayL=bCard('sage',D===t?'Today’s tasks':'Tasks',bYestTaskBlock(D)+bFreeView('tdy','tdy',dd.tdy,'+ write a task for this day'),false,'tdy');
 const pen=items.filter(x=>!x.done&&!x.deleted&&x.due&&x.due<D&&x.list!=='focus'&&x.list!=='cold'&&!FLOWV.includes(x.list)).sort((a,b)=>a.due.localeCompare(b.due));
 const days=d=>Math.round((new Date(D+'T12:00')-new Date(d+'T12:00'))/864e5);
 const pend=bCard('peach','Pending tasks <em>overdue / carried over</em>',pen.map(x=>bItem(x,`<span class="b-tag red">${days(x.due)}d over</span>`)).join('')+bFreeView('pend','pend',dd.pend,'+ write a pending item'),false,'pend');
 const L=hd+events+top+todayL+pend;
 const calls=bCard('lav','Calls and emails',bFreeView('calls','calls',dd.calls,'+ call or email, e.g. Email: IISc – data sheets'),false,'calls');
 let hb='';(H.habits||[]).forEach((x,k)=>{if(x.dl){const ty=lg&&lg.type||'',more=['wo','hol','leave'];
   if(bIsEd('habits')){hb+=`<div class="b-hb"><span class="nm">Day log</span><div class="b-seg">${[['local','Local'],['out',bSpread()?'Out station':'Out stn'],['office','Office']].map(([v,n])=>`<button type="button" class="${v}${ty===v?' on':''}" data-bdl="${v}" data-bh="${k}">${n}</button>`).join('')}<select data-bdlm="${k}" class="${more.includes(ty)?'on':''}" aria-label="Other day type"><option value="">More…</option>${[['wo','WO'],['hol','Holiday'],['leave','Leave']].map(([v,n])=>`<option value="${v}"${ty===v?' selected':''}>${n}</option>`).join('')}</select></div></div>
   <div class="b-hb"><span class="nm">Customer</span><input class="b-cust" data-bcust="${k}" value="${esc(lg&&lg.place||'')}" placeholder="${ty==='office'?'no visit today — or write anything':'customer / place — write anything'}" maxlength="80" enterkeyhint="done"></div>
   <div class="b-hb"><span class="nm">Remarks</span><input class="b-cust" data-bplan="${k}" value="${esc(lg&&lg.plan||'')}" placeholder="note about the day — write anything" maxlength="500" enterkeyhint="done"></div>`}
   else{if(ty)hb+=`<div class="b-hb"><span class="nm">Day log</span><span class="b-chip ${ty}">${esc((typeof dlName==='function'&&dlName(ty))||ty)}</span></div>`;
    if(lg&&lg.place)hb+=`<div class="b-hb"><span class="nm">Customer</span><span class="t">${esc(lg.place)}</span></div>`;
    if(lg&&lg.plan)hb+=`<div class="b-hb"><span class="nm">Remarks</span><span class="t">${esc(lg.plan)}</span></div>`}}
  else hb+=`<div class="b-hb"><span class="nm">${esc(x.name||'Habit')}</span>${bCb(!!(x.days||{})[D],`data-bhab="${k}"`)}${bIsEd('habits')?`<span class="b-mut">${(x.days||{})[D]?'done':'tick when done'}</span>`:((x.days||{})[D]?'<span class="b-mut">done</span>':'')}</div>`});
 const habits=bCard('mint','Habits / Day log',hb,false,'habits');
 const notes=`<div class="b-row">${bCard('butter','Notes',bYestNoteBlock(D)+bNoteView('notes','notes',dd.notes,'write…'),false,'notes')}${bCard('pink','Notes for tomorrow',bNoteView('tmr','tmr',dd.tmr,'for tomorrow…'),false,'tmr')}</div>`;
 const je=J.filter(e=>jday(e.created)===D).sort((a,b)=>a.created-b.created);
 const jl=je.map(e=>`<div class="b-je" data-bj="${e.id}"><span class="jb"><button type="button" data-bjt="${e.id}">✓ task</button><button type="button" data-bjn="${e.id}">📝 note</button></span><span class="jt">${jtime(e.created)}</span>${e.type?`<span class="b-tag">${esc(e.type)}</span> `:''}<span class="jx">${esc(jtitle(e))}</span></div>`).join('');
 const cap=bIsEd('journal')?`<div class="b-cap"><textarea class="b-ruled" id="bJText" placeholder="capture a thought, idea or decision…"></textarea><div class="b-capbar"><button type="button" class="b-btn" data-bjsave="1">Save to journal</button></div></div>`:'';
 const journal=bCard('ice','Journal',jl+cap,false,'journal');
 const R=`<div class="b-row" style="flex:none">${bkMini(D)}${calls}</div>`+habits+notes+journal;
 return{L,R,pv:bShort(bAdd(D,-1)),nx:bShort(bAdd(D,1)),fo:bShort(D)}}
// ---------- Month ----------
const BKLC={out:'Out',local:'Loc',office:'Off',wo:'WO',hol:'Hol',leave:'Lv'};
function bMonth(M){const[y,m]=M.split('-').map(Number),first=new Date(y,m-1,1),n=new Date(y,m,0).getDate(),lead=first.getDay(),t=today(),h=bLogH();
 let cells='SMTWTFS'.split('').map(x=>`<div class="dw">${x}</div>`).join('');for(let k=0;k<lead;k++)cells+='<div class="b-cd off"></div>';
 const cnt={out:0,local:0,office:0,wo:0,hol:0,leave:0};
 for(let d=1;d<=n;d++){const iso=`${M}-${String(d).padStart(2,'0')}`,lg=bLog(iso),dow=(lead+d-1)%7,ty=lg&&lg.type||(dow===0?'wo':'');if(lg&&lg.type&&iso<=t)cnt[lg.type]=(cnt[lg.type]||0)+1;
  const im=typeof idOn==='function'?idOn(iso):[],ev=(bGet(iso).ev||[]),open=items.filter(x=>!x.done&&!x.deleted&&x.due===iso&&x.list!=='cold'&&!FLOWV.includes(x.list)).length;
  const lines=[lg&&lg.place,...im.map(x=>x.text),...ev.map(x=>x.t)].filter(Boolean);
  cells+=`<button type="button" class="b-cd ${ty}${iso===t?' tdy':''}" data-bday="${iso}"><b>${d}</b>${ty&&(lg||dow===0)?`<span class="mk">${BKLC[ty]||''}</span>`:''}${lines.slice(0,3).map(x=>`<i>${esc(x)}</i>`).join('')}${open?`<span class="nt${iso<t?' od':''}">${open}</span>`:''}</button>`}
 const rows=Math.ceil((lead+n)/7);for(let k=lead+n;k<rows*7;k++)cells+='<div class="b-cd off"></div>';
 const hd=`<div class="b-hd"><div class="b-title">Calendar<small>Hey Murph · month page · tap a day to open it</small></div><div class="b-date"><button type="button" class="b-mnav" data-bmm="-1" aria-label="Previous month">‹</button> <b>${bMon(M)}</b> <button type="button" class="b-mnav" data-bmm="1" aria-label="Next month">›</button>${M!==t.slice(0,7)?'<button type="button" class="b-today" data-bmnow="1">This month</button>':''}${bEdAllBtn()}</div></div>`;
 const lg='<div class="b-legend"><span style="--c:#ffb784">Out station</span><span style="--c:#bfe8c8">Local</span><span style="--c:#dfe5ff">Office</span><span style="--c:#fff3b8">WO</span><span style="--c:#ffd9a0">Holiday</span><span style="--c:#f7c6e0">Leave</span></div>';
 const ov=`<div class="b-card sky g"><h3>Month overview <em>events and Day log</em></h3><div class="b-cal" style="grid-template-rows:18px repeat(${rows},1fr)">${cells}</div>${lg}</div>`;
 const o=cnt.out,places=h?Object.keys(h.log||{}).filter(d=>d.startsWith(M)&&!h.log[d].del&&h.log[d].type==='out'&&d<=t).sort().map(d=>`${+d.slice(8)}${h.log[d].place?' '+h.log[d].place:''}`):[];
 const meter=bCard('peach',`Out station days <em>benchmark ${BKOUT} · 10 is perfect</em>`,`<div class="b-meter"><u style="width:${Math.min(100,o*10)}%"></u><s style="left:80%"></s></div><div class="b-hb"><span style="font:700 20px Kalam">${o} of ${BKOUT}</span><span class="b-mut" style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(places.join(' · ')||'none logged yet')}</span><span class="b-tag">${o>=BKOUT?'benchmark met':(BKOUT-o)+' to go'}</span></div><div class="b-mut">Local ${cnt.local} · Office ${cnt.office} · WO ${cnt.wo} · Holiday ${cnt.hol} · Leave ${cnt.leave}</div>`);
 const L=hd+ov;
 const mg=bGet(M);
 const goals=bCard('salmon','Month goals / key items',bFreeView('goals','goals',mg.goals,'+ add a goal for '+bMon(M)),false,'goals');
 const up=[];for(let d=1;d<=n;d++){const iso=`${M}-${String(d).padStart(2,'0')}`;(typeof idOn==='function'?idOn(iso):[]).forEach(x=>up.push([iso,'★ '+(x.text||'Important date')]));(bGet(iso).ev||[]).forEach(x=>up.push([iso,(x.tm?x.tm+' ':'')+x.t]))}
 items.filter(x=>!x.done&&!x.deleted&&x.due&&x.due.startsWith(M)&&x.due>=t&&x.list!=='cold'&&!FLOWV.includes(x.list)).forEach(x=>up.push([x.due,'☐ '+x.title]));
 up.sort((a,b)=>a[0].localeCompare(b[0]));const upc=up.filter(x=>x[0]>=(M===t.slice(0,7)?t:M+'-01'));
 const coming=bCard('lav','Coming up',upc.map(([d,x])=>`<div class="b-ev" data-bday="${d}"><time>${+d.slice(8)} ${new Date(d+'T12:00').toLocaleDateString('en-GB',{month:'short'})}</time><span class="t">${esc(x)}</span></div>`).join('')||'<div class="b-empty">Nothing dated yet.</div>',true);
 let hm=`<div class="b-mdl">${Array.from({length:n},(_,k)=>`<span>${k+1}</span>`).join('')}</div>`;
 (H.habits||[]).forEach(x=>{hm+=`<div class="b-hname">${esc(x.dl?'Day log':(x.name||'Habit'))}</div><div class="b-mdots" style="grid-template-columns:repeat(${n},1fr)">${Array.from({length:n},(_,k)=>{const iso=`${M}-${String(k+1).padStart(2,'0')}`;let c='';if(x.dl){const e=(x.log||{})[iso];c=e&&!e.del&&e.type?e.type:''}else c=(x.days||{})[iso]?'on':'';return`<span class="${c}${iso>t?' fut':''}" title="${iso}"></span>`}).join('')}</div>`});
 const habits=bCard('mint','Habits <em>month view</em>',hm+'<div class="b-legend"><span style="--c:#ff9a3d">Out station</span><span style="--c:#7ccf8f">Local</span><span style="--c:#9fb4ff">Office</span><span style="--c:#ffe27a">WO</span><span style="--c:#2fa84f">Done</span></div>');
 const R=meter+goals+coming+habits;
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
 return{L,R:bColdPane(),pv:'Thankless',nx:'PO funnel',fo:'Tasks · Cold'}}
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
// ---------- Settings ----------
function bkSettings(){const sl=($('#syncLine')||{}).textContent||'Sync status unknown';
 const hd=`<div class="b-hd"><div class="b-title">Settings<small>Hey Murph · ${typeof APPV!=='undefined'?APPV:''}</small></div></div>`;
 const sync=bCard('sky','Sync and security',`<div class="b-ln"><span class="t">${esc(sl)}</span></div><div class="b-btns"><button type="button" class="b-btn" data-bkset="sync">Sync now / connect</button><button type="button" class="b-btn lite" data-bkset="menu">PIN, sync and backups…</button></div>`);
 const hab=bCard('mint','Habits <em>rename here; tick them on the Day page</em>',(H.habits||[]).map((h,k)=>`<div class="b-ln"><span class="b-fn">${k+1}</span><input class="b-add" data-bkhab="${k}" value="${esc(h.name||'')}" maxlength="40" enterkeyhint="done">${h.dl?'<span class="b-tag navy">Day log</span>':''}</div>`).join(''));
 const tr=bCard('peach','Travel data',`<div class="b-mut">Day log types and customers for the month shown on the Calendar page.</div><div class="b-btns"><button type="button" class="b-btn" data-bkset="csv">Export month CSV</button></div>`);
 const L=hd+sync+hab+tr;
 const order=bCard('butter','The day flow',`<div class="b-mut">The book itself is your days. Lift the folded corner at the bottom of the page (or swipe, or press ← →) to turn to yesterday or tomorrow — future days included. The words Yesterday, Today and Tomorrow appear beside the date only for those three days. On the phone, each page scrolls to fit its boxes; swipe up at the bottom to bring that day’s other page up from below (habits, notes, journal), and swipe down at the top to go back. Boxes open in a reading view; tap ✎ on a box (or Edit on the page) to write, then ✓ Done. What you write in Notes for tomorrow appears on the next day’s Notes and Today’s tasks, clearly labelled From yesterday. Tasks and Cold Storage share one bookmark (tasks on one page, the journal on the other). PO funnel, Delivery and Payment each have their own sheet; they are not mixed into Tasks.</div>`);
 const how=bCard('lav','Bookmarks for the rest',`<div class="b-mut">Focus List, Tasks · Cold, the type pages, PO funnel, Delivery, Payment, Calendar, Customer Universe and Settings open from the 🔖 bookmark ribbon (or the B key on a computer). Each of those pages has a “← Back to today” button to return to today’s Day page. The ↻ Refresh button (with the version next to it) syncs from Dropbox and, if a newer app is waiting, updates and reloads in one tap. Open a date from the Calendar, the small month, or Go to date, and you land on that day in the flow.</div>`);
 return{L,R:order+how}}
// ---------- linear frame ----------
function bSpreadOf(){const s=bs;if(s.sec==='cold'){s.sec='tasks';s.side=s.side||'R'}if(s.sec==='day')return bDay(s.key);if(s.sec==='focus')return bkFocus();if(s.sec==='tasks')return bkTasks();if(s.sec==='po')return bkPO();if(s.sec==='del')return bkBlankSheet('del','Delivery','peach');if(s.sec==='pay')return bkBlankSheet('pay','Payment','pink');if(s.sec==='month')return bMonth(s.key);if(s.sec==='types')return bTypes(s.key);if(s.sec==='settings')return bkSettings();s.sec='tasks';return bkTasks()}
function bLabel(n){if(!n)return'';if(n.sec==='day')return n.key===today()?'Today':bShort(n.key);return{focus:'Focus List',tasks:'Tasks · Cold',cold:'Tasks · Cold',po:'PO funnel',del:'Delivery',pay:'Payment',month:'Calendar',cust:'Customers',settings:'Settings'}[n.sec]||(n.sec==='types'?BKT[2*n.key].k+' · '+BKT[2*n.key+1].k:'')}
function bDayLab(D){const t=today();if(D===t)return'Today';if(D===bAdd(t,-1))return'Yesterday';if(D===bAdd(t,1))return'Tomorrow';return bShort(D)}
function bFeet(ph){const todayB='<span class="b-pgn b-back" data-btoday="1">← Back to today</span>';
 const pgn=(attr,lab,off)=>`<span class="b-pgn${off?' off':''}" ${attr}>${lab}</span>`;
 const fo=t=>`<span class="fo">${t}</span>`;
 if(bs.sec==='day'){
  if(ph)return{L:`<div class="b-ft">${fo(`<button type="button" class="b-vnav" data-bside="1" aria-label="Other side of this day">↑</button>`)}</div>`,
               R:`<div class="b-ft">${fo(`<button type="button" class="b-vnav" data-bside="-1" aria-label="Page 1">↓</button>`)}</div>`};
  return{L:`<div class="b-ft">${fo('')}</div>`,R:`<div class="b-ft">${fo('')}</div>`}}
 const lab=bLabel(bs)||'';
 if(ph)return{L:`<div class="b-ft">${todayB}${fo(`<button type="button" class="b-vnav" data-bside="1" aria-label="Other side">↑</button> ${lab}`)}<span class="b-pgn off"></span></div>`,
              R:`<div class="b-ft">${pgn('data-bside="-1"','↓ Page 1')}${fo(lab)}${todayB}</div>`};
 return{L:`<div class="b-ft">${todayB}${fo(lab)}<span class="b-pgn off"></span></div>`,
        R:`<div class="b-ft"><span class="b-pgn off"></span>${fo(lab)}${todayB}</div>`}}
let bkRib=false;
function bTabs(ph){const act=bs.sec==='types'?'t'+(2*bs.key+(ph&&bs.side==='R'?1:0)):bs.sec;
 const R=[['day','Day','Day','#ffb3a6'],['focus','Focus List','Focus','#ffd0a6'],['tasks','Tasks · Cold','T·Cold','#c9ecb8'],...BKT.map((t,k)=>['t'+k,t.n.replace('Preventive Damage Control','PDC').replace('Damage Control','DC'),t.k,t.tc]),['po','PO funnel','PO','#a8dcec'],['del','Delivery','Del','#ffe0bd'],['pay','Payment','Pay','#fbd0e4'],['month','Calendar','Cal','#a9d4f5'],['cust','Customers','Cust','#1e2a5a'],['settings','Settings','⚙','#1e2a5a']];
 const ver=typeof APPV!=='undefined'?APPV:'';
 return`<button type="button" class="b-ref" data-bkref="1" title="Refresh: sync from Dropbox, and update the app if a new version is waiting">↻ <span class="b-ref-lab">Refresh</span> <small>${esc(ver)}</small></button>
 <button type="button" class="b-rib${bkRib?' on':''}" data-bkrib="1" aria-label="Bookmarks" title="Bookmarks">🔖</button>
 <nav class="b-tabs r${bkRib?' on':''}" aria-hidden="${bkRib?'false':'true'}">${R.map(([k,n,s,c])=>`<button type="button" class="b-tab${k===act?' on':''}${c==='#1e2a5a'?' app':''}" style="background:${c}" data-btab="${k}" tabindex="${bkRib?0:-1}">${ph?s:n}</button>`).join('')}</nav>`}
function bFolds(ph,side){if(bs.sec!=='day')return'<span class="b-curl"></span>';
 const prev=`<button type="button" class="b-fold b-fold-p" data-bfold="-1" aria-label="Previous day" title="Previous day"><i></i></button>`;
 const next=`<button type="button" class="b-fold b-fold-n" data-bfold="1" aria-label="Next day" title="Next day"><i></i></button>`;
 return ph?prev+next:(side==='L'?prev:next)}
function renderBook(force){const el=$('#book');if(!el)return;el.hidden=false;
 const ae=document.activeElement;if(!force&&ae&&el.contains(ae)&&/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)){bPend=true;return}bPend=false;
 const ph=!bSpread(),S=bSpreadOf();if(!ph)bs.side='L';
 const jt=$('#bJText'),keepJ=jt&&jt.value;
 const rings=Array.from({length:26},(_,k)=>`<i style="top:${24+k*40}px"></i>`).join(''),holes=Array.from({length:24},(_,k)=>`<i style="top:${26+k*56}px"></i>`).join('');
 const ft=bFeet(ph),goto=bs.sec==='day'?'':`<div class="b-goto-in">${bGotoCtrl()}</div>`;
 el.className=(ph?(bs.side==='R'?'b-phone b-up':'b-phone'):'b-spread')+(bkRib?' b-bm':'');
 el.innerHTML=`<div class="b-book"><div class="b-pg b-L"><div class="b-in">${S.L}</div>${ft.L}${goto}${bFolds(ph,'L')}</div><div class="b-spine">${rings}</div><div class="b-pg b-R"><div class="b-in">${S.R}</div>${ft.R}${goto}${bFolds(ph,'R')}</div><div class="b-holes">${holes}</div></div>${bTabs(ph)}`;
 if(keepJ&&$('#bJText'))$('#bJText').value=keepJ;
 el.querySelectorAll('textarea.b-ruled, textarea.b-add').forEach(bGrow)}
// ---------- smooth page turn (Web Animations, transforms only) ----------
const BKDUR=560,BKEASE='cubic-bezier(.33,.0,.2,1)';
let bkBusy=false;
function bkGhost(p,origin){const r=p.getBoundingClientRect(),g=p.cloneNode(true);g.classList.add('b-ghost');g.classList.remove('b-hide');g.setAttribute('aria-hidden','true');g.querySelectorAll('.b-rel,[data-btoday]').forEach(x=>x.setAttribute('data-bghost-ui','1'));g.querySelectorAll('[id]').forEach(x=>x.removeAttribute('id'));
 g.querySelectorAll('[data-bkclock]').forEach(x=>x.removeAttribute('data-bkclock'));Object.assign(g.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',transformOrigin:origin,transform:p.style.transform||''});
 const sh=document.createElement('i');sh.className='b-shade';g.appendChild(sh);return g}
function bTurn(dir,mut,a0){const el=$('#book');const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(!el||el.hidden||reduce||bkBusy){mut();renderBook(true);return}
 const ph=!bSpread();bkBusy=true;const P='perspective(2200px) ';const done=[];
 const vis=ph?el.querySelector(bs.side==='R'?'.b-R':'.b-L'):null;
 if(ph){if(dir>0){const g=bkGhost(vis,'left center');mut();renderBook(true);el.appendChild(g);
    done.push(g.animate([{transform:P+`rotateY(${a0||0}deg)`},{transform:P+'rotateY(-180deg)'}],{duration:BKDUR*(1-Math.abs(a0||0)/180)+120,easing:BKEASE,fill:'forwards'}),g.querySelector('.b-shade').animate([{opacity:Math.abs(a0||0)/90},{opacity:1}],{duration:BKDUR*.5,fill:'forwards'}))}
  else{const old=bkGhost(vis,'left center');old.style.transform='';mut();renderBook(true);const np=el.querySelector('.b-L'),g=bkGhost(np,'left center');np.style.visibility='hidden';el.appendChild(old);el.appendChild(g);
    const a=g.animate([{transform:P+'rotateY(-180deg)'},{transform:P+'rotateY(0deg)'}],{duration:BKDUR+80,easing:BKEASE,fill:'forwards'});g.querySelector('.b-shade').animate([{opacity:1},{opacity:0}],{duration:BKDUR+80,fill:'forwards'});
    done.push(a);a.finished.then(()=>{np.style.visibility='';old.remove()})}}
 else{const outP=el.querySelector(dir>0?'.b-R':'.b-L'),stayP=el.querySelector(dir>0?'.b-L':'.b-R');
  const g1=bkGhost(outP,dir>0?'left center':'right center'),g0=bkGhost(stayP,'center');mut();renderBook(true);
  const inP=el.querySelector(dir>0?'.b-L':'.b-R'),g2=bkGhost(inP,dir>0?'right center':'left center');inP.style.visibility='hidden';
  el.appendChild(g0);el.appendChild(g1);el.appendChild(g2);g2.style.transform=P+`rotateY(${dir>0?90:-90}deg)`;
  const h=BKDUR/2;
  const a1=g1.animate([{transform:P+'rotateY(0deg)'},{transform:P+`rotateY(${dir>0?-90:90}deg)`}],{duration:h,easing:'cubic-bezier(.45,0,.9,.6)',fill:'forwards'});
  g1.querySelector('.b-shade').animate([{opacity:0},{opacity:.9}],{duration:h,fill:'forwards'});
  a1.finished.then(()=>{g1.remove();g0.remove();const a2=g2.animate([{transform:P+`rotateY(${dir>0?90:-90}deg)`},{transform:P+'rotateY(0deg)'}],{duration:h,easing:'cubic-bezier(.1,.4,.55,1)',fill:'forwards'});
   g2.querySelector('.b-shade').animate([{opacity:.9},{opacity:0}],{duration:h,fill:'forwards'});a2.finished.then(()=>{inP.style.visibility='';g2.remove()})});
  done.push(a1)}
 Promise.all(done.map(a=>a.finished)).catch(()=>{}).then(()=>{setTimeout(()=>{el.querySelectorAll('.b-ghost').forEach(x=>{if(!x.getAnimations().some(a=>a.playState==='running'))x.remove()});bkBusy=false},ph&&dir<0?0:20)});
 setTimeout(()=>{bkBusy=false;el.querySelectorAll('.b-ghost').forEach(x=>x.remove());el.querySelectorAll('.b-pg').forEach(p=>p.style.visibility='')},BKDUR*2+400)}
function bkGoCust(){bkRib=false;view='customers';render();scrollTo(0,0)}
function bNav(dir,a0){if(bs.sec!=='day'){const p=$('#book .b-L, #book .b-R');if(p){p.style.transition='transform .25s';p.style.transform='';}return}
 bFlushEd();bClearEd();bTurn(dir,()=>{bs={sec:'day',key:bAdd(bs.key,dir),side:'L'}},a0)}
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
function bGo(sec,key,side){bkRib=false;if(sec==='cust')return bkGoCust();bFlushEd();bClearEd();const fwd=!(sec==='day'&&bs.sec==='day'&&key<bs.key);bTurn(fwd?1:-1,()=>{bs={sec,key,side:side||'L'}})}
function bRedraw(){renderBook(true)}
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
(function(){const b=document.createElement('div');b.id='bkBar';b.innerHTML='<button type="button" data-k="month">‹ Calendar</button><button type="button" data-k="day">← Back to today</button><button type="button" data-k="settings">Settings ›</button><button type="button" data-bkref="1">↻ Refresh <small>'+ (typeof APPV!=='undefined'?APPV:'') +'</small></button>';document.body.appendChild(b);
 b.addEventListener('click',e=>{if(e.target.closest('[data-bkref]')){bkRefresh();return}const k=(e.target.closest('[data-k]')||{}).dataset;if(!k||!k.k)return;bkOpenBook(k.k,k.k==='day'?today():k.k==='month'?today().slice(0,7):0)})})();
// ---------- events ----------
const bk=$('#book');
bk.addEventListener('click',e=>{const q=s=>e.target.closest(s),D=bs.key;let b;
 if(b=q('[data-bkref]')){bkRefresh();return}
 if(b=q('[data-bkrib]')){bkRib=!bkRib;return bRedraw()}
 if(b=q('[data-bed]')){e.stopPropagation();bFlushEd();const id=b.dataset.bed;bkEd[id]=!bkEd[id];return bRedraw()}
 if(b=q('[data-bedall]')){e.stopPropagation();bFlushEd();bkEdAll=!bkEdAll;if(!bkEdAll)bkEd=Object.create(null);return bRedraw()}
 if(bkRib&&!q('.b-tabs')&&!q('.b-ref')&&!q('.b-goto')&&!q('[data-bed]')&&!q('[data-bedall]')){bkRib=false;bRedraw();return}
 if(b=q('[data-bfold]'))return; // pointer handler turns the page from the fold
 if(b=q('[data-bnav]'))return bNav(+b.dataset.bnav);
 if(b=q('[data-byt]')){const k=+b.dataset.byt,D=bs.key,n=bYestLines(D).length;bPut(D,x=>{const a=Array.from({length:n},(_,i)=>!!(Array.isArray(x.yt)?(x.yt[i]&&typeof x.yt[i]==='object'?x.yt[i].done:x.yt[i]):0));a[k]=!a[k];x.yt=a});return bRedraw()}
 if(b=q('[data-bside]'))return bSlide(+b.dataset.bside);
 if(b=q('[data-bcold]')){const d=+b.dataset.bcold,k=bs.key+d,N=bColdN();if(k<0||k>=N)return;return bTurn(d,()=>{bs={sec:'cold',key:k,side:'L'}})}
 if(b=q('[data-btab]')){const k=b.dataset.btab;if(k==='day')return bGo('day',today());if(k==='month')return bGo('month',today().slice(0,7));if(k==='cold')return bGo('tasks',0,'R');if(['focus','tasks','settings','po'].includes(k))return bGo(k,0);if(k==='del')return bGo('del',bSheetKey('del'));if(k==='pay')return bGo('pay',bSheetKey('pay'));if(k==='cust')return bkGoCust();const n=+k.slice(1);return bGo('types',Math.floor(n/2),n%2?'R':'L')}
 if(b=q('[data-btoday]'))return bGo('day',today());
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
bk.addEventListener('change',e=>{const g=e.target.closest('[data-bgoto]');if(g){if(g.value){const v=g.value;g.blur();bGo('day',v)}return}
 const s=e.target.closest('[data-bdlm]');if(s){bSetLog(+s.dataset.bdlm,{type:s.value});return}
 const idr=e.target.closest('[data-bkid]');if(idr&&typeof idSlots==='function'){const k=+idr.dataset.bkid,sl=idSlots(),row=idr.closest('.b-id');sl[k]={date:row.querySelector('.b-iddate').value,text:row.querySelector('.b-idtext').value.trim()};idSave(sl);return}
 const hb=e.target.closest('[data-bkhab]');if(hb){const h=H.habits[+hb.dataset.bkhab],v=hb.value.trim();if(h&&v&&v!==h.name){h.name=v;H.updatedAt=Date.now();hsave();toast('Habit renamed')}return}
 const c=e.target.closest('[data-bcust]');if(c){const v=c.value.trim(),cur=bLog(bs.key);if((cur&&cur.place||'')!==v){c.blur();bSetLog(+c.dataset.bcust,{place:v})}return}
 const pl=e.target.closest('[data-bplan]');if(pl){const v=pl.value.trim(),cur=bLog(bs.key);if((cur&&cur.plan||'')!==v){pl.blur();bSetLog(+pl.dataset.bplan,{plan:v})}}});
bk.addEventListener('keydown',e=>{if(e.key!=='Enter')return;const a=e.target.closest('[data-badd]'),c=e.target.closest('[data-bcust],[data-bplan],[data-bkid],[data-bkhab],[data-bprit],[data-bfreet]');if(c){e.preventDefault();c.blur();return}if(!a)return;e.preventDefault();
 const v=a.value.trim(),D=bs.key,kind=a.dataset.badd;if(!v)return;a.value='';a.blur();
 if(kind==='task'||kind==='tdy')bPut(D,x=>{(x.tdy=x.tdy||[]).push({t:v,done:false})});
 else if(kind==='pend')bPut(D,x=>{(x.pend=x.pend||[]).push({t:v,done:false})});
 else if(kind==='todo'){const sel=a.parentNode.querySelector('.b-tsel'),tg=sel&&sel.value;if(add(v,'todo')&&tg){const i=items[items.length-1];if(!i.tags.includes(tg))i.tags.push(tg);save()}}
 else if(kind==='focus')add(v,'focus');
 else if(kind==='cold'){const body=((a.parentNode.querySelector('[data-bcoldnew]')||{}).value||'').trim();add(v,'cold',{notes:body})}
 else if(kind==='po'){const box=a.closest('.b-ponew')||a.parentNode;const customer=((box.querySelector('[data-bponewc]')||{}).value||'').trim(),cm=((box.querySelector('[data-bponewm]')||{}).value||'').trim(),stage=((box.querySelector('[data-bponews]')||{}).value||'').trim(),due=(box.querySelector('[data-bponewd]')||{}).value||'';add(v,'po',{customer,cm,stage,due});}
 else if(kind==='rows')bPut(bs.key,x=>{(x.rows=x.rows||[]).push({t:v,done:false})});
 else if(kind==='type'){if(add(v,'todo')){const i=items[items.length-1];const tg=a.dataset.btag;if(tg&&!i.tags.includes(tg))i.tags.push(tg);save()}}
 else if(kind==='call'||kind==='calls')bPut(D,x=>{(x.calls=x.calls||[]).push({t:v,done:false})});
 else if(kind==='goal'||kind==='goals')bPut(D,x=>{(x.goals=x.goals||[]).push({t:v,done:false})});
 else if(kind==='ev'){const m=v.match(/^(\d{1,2}[:.]\d{2})\s*(.*)$/);bPut(D,x=>{(x.ev=x.ev||[]).push(m?{tm:m[1].replace('.',':'),t:m[2]||v}:{tm:'',t:v});x.ev.sort((p,q)=>(p.tm||'99').localeCompare(q.tm||'99'))})}
 bRedraw()});
let bNoteT=null;
function bFlushFree(el){if(!el)return;const D=bs.key,key=el.dataset.bfreet,k=+el.dataset.bi,v=el.value;const cur=(bList(bGet(D)[key])[k]||{}).t||'';if(cur!==v)bListPut(D,key,k,{t:v})}
bk.addEventListener('input',e=>{if(e.target.matches&&e.target.matches('textarea.b-ruled,textarea.b-add'))bGrow(e.target);const ct=e.target.closest('[data-bcoldt],[data-bcoldn]');if(ct){clearTimeout(bNoteT);bNoteT=setTimeout(bFlushCold,700)}const po=e.target.closest('[data-bpot],[data-bpoc],[data-bpom],[data-bpos],[data-bpod]');if(po){clearTimeout(bNoteT);bNoteT=setTimeout(bFlushPO,700)}const n=e.target.closest('[data-bnote]');if(n){const f=n.dataset.bnote,v=n.value,D=bs.key;clearTimeout(bNoteT);bNoteT=setTimeout(()=>bPut(D,x=>{x[f]=v}),700);return}
 const p=e.target.closest('[data-bprit]');if(p){const k=+p.dataset.bprit,v=p.value,D=bs.key;clearTimeout(bNoteT);bNoteT=setTimeout(()=>bPriPut(D,k,{t:v}),700);return}
 const f=e.target.closest('[data-bfreet]');if(!f)return;clearTimeout(bNoteT);const el=f;bNoteT=setTimeout(()=>bFlushFree(el),700)});
bk.addEventListener('focusout',e=>{const n=e.target.closest('[data-bnote]');if(n){clearTimeout(bNoteT);const f=n.dataset.bnote,v=n.value,D=bs.key;if((bGet(D)[f]||'')!==v)bPut(D,x=>{x[f]=v})}
 const p=e.target.closest('[data-bprit]');if(p){clearTimeout(bNoteT);const k=+p.dataset.bprit,v=p.value,D=bs.key;if(((bPri(D)[k]||{}).t||'')!==v)bPriPut(D,k,{t:v})}
 const f=e.target.closest('[data-bfreet]');if(f){clearTimeout(bNoteT);bFlushFree(f)}
 const ct=e.target.closest('[data-bcoldt],[data-bcoldn]');if(ct){clearTimeout(bNoteT);bFlushCold()}
 const po=e.target.closest('[data-bpot],[data-bpoc],[data-bpom],[data-bpos],[data-bpod]');if(po){clearTimeout(bNoteT);bFlushPO()}
 setTimeout(()=>{if(bPend&&view==='book'&&!(document.activeElement&&bk.contains(document.activeElement)&&/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)))renderBook(true)},50)});
// swipe: horizontal (days, follow the finger + page-flip); vertical on phone (right page slides up from below). Card scrolling is not hijacked.
let bTX=null;
function bResetTx(p){if(!p)return;p.style.transition='';p.style.transform='';p.style.zIndex='';p.style.willChange=''}
bk.addEventListener('touchstart',e=>{if(e.target.closest('[data-bfold]')){bTX=null;return}if(e.touches.length!==1||bkBusy){bTX=null;return}const t=e.touches[0];bTX={x:t.clientX,y:t.clientY,ts:performance.now(),f:/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)||!!e.target.closest('.b-tabs,.b-goto,.b-ref'),axis:0,p:null,target:e.target}},{passive:true});
bk.addEventListener('touchmove',e=>{if(!bTX||bTX.f)return;const t=e.touches[0],dx=t.clientX-bTX.x,dy=t.clientY-bTX.y;
 if(!bTX.axis){if(Math.abs(dx)<10&&Math.abs(dy)<10)return;
  if(Math.abs(dy)>Math.abs(dx)){if(bSpread()||bCanScroll(bTX.target,dy)||(dy<0&&bs.side==='R')||(dy>0&&bs.side==='L')){bTX.f=true;return}
   bTX.axis='v';bTX.p=bk.querySelector('.b-R');if(bTX.p){bTX.p.style.willChange='transform';bTX.p.style.transition='none';if(e.cancelable)e.preventDefault()}}
  else{if(bs.sec!=='day'){bTX.f=true;return}bTX.axis='h';bTX.dir=dx<0?1:-1;bTX.p=bSpread()?bk.querySelector(dx<0?'.b-R':'.b-L'):bk.querySelector(bs.side==='R'?'.b-R':'.b-L');
   if(bTX.p){bTX.p.style.willChange='transform';bTX.p.style.transition='none';bTX.p.style.transformOrigin=bTX.dir>0?'left center':'right center';bTX.p.style.zIndex=6}}}
 if(bTX.axis==='v'){if(e.cancelable)e.preventDefault();const R=bTX.p,h=R.offsetHeight||innerHeight;let y=bs.side==='R'?Math.min(h,Math.max(0,dy)):Math.min(h,Math.max(0,h+dy));bTX.y=y;R.style.transform=`translate3d(0,${y}px,0)`;bTX.dy=dy;return}
 if(!bTX.p)return;const w=bTX.p.offsetWidth||400;bTX.dx=dx;
 if(bTX.dir>0){const a=Math.max(-170,Math.min(0,dx/w*180));bTX.a=a;bTX.p.style.transform=`perspective(2200px) rotateY(${a}deg)`}
 else{const a=Math.min(40,Math.max(0,dx/w*60));bTX.a=a;bTX.p.style.transform=`perspective(2200px) rotateY(${a}deg)`}},{passive:false});
bk.addEventListener('touchend',e=>{if(!bTX)return;const T=bTX;bTX=null;if(T.f||!T.axis)return;
 if(T.axis==='v'){const h=(T.p&&T.p.offsetHeight)||innerHeight,dt=performance.now()-T.ts,dy=T.dy||0,fast=Math.abs(dy)/dt>.5;
  const goingUp=bs.side==='L',go=goingUp?((T.y!=null&&T.y<h*.78)||(fast&&dy<-30)):((T.y!=null&&T.y>h*.22)||(fast&&dy>30));
  if(go)bSlide(goingUp?1:-1,T.y);else if(T.p){T.p.style.transition='transform .28s cubic-bezier(.2,.8,.2,1)';T.p.style.transform=goingUp?`translate3d(0,${h}px,0)`:'translate3d(0,0,0)';setTimeout(()=>bResetTx(T.p),300)}
  return}
 if(!T.p||!T.dir)return;const dt=performance.now()-T.ts,dx=T.dx||0,w=T.p.offsetWidth||400,fast=Math.abs(dx)/dt>.5;
 const go=(Math.abs(dx)>w*.22||(fast&&Math.abs(dx)>30))&&Math.sign(-dx)===T.dir;
 if(go){if(T.dir>0){const a=T.a||0;bNav(1,a)}else{T.p.style.transform='';T.p.style.zIndex='';bNav(-1)}}
 else{T.p.style.transition='transform .28s cubic-bezier(.2,.8,.2,1)';T.p.style.transform='perspective(2200px) rotateY(0deg)';setTimeout(()=>bResetTx(T.p),300)}},{passive:true});
bk.addEventListener('touchcancel',()=>{if(bTX&&bTX.p)bResetTx(bTX.p);bTX=null},{passive:true});
let bFD=null;
const bFoldPage=dir=>bSpread()?bk.querySelector(dir>0?'.b-R':'.b-L'):bk.querySelector(bs.side==='R'?'.b-R':'.b-L');
bk.addEventListener('pointerdown',e=>{const f=e.target.closest('[data-bfold]');if(!f||bs.sec!=='day'||bkBusy)return;if(e.pointerType==='mouse'&&e.button!==0)return;
 const dir=+f.dataset.bfold,p=bFoldPage(dir);if(!p)return;if(e.cancelable)e.preventDefault();try{f.setPointerCapture(e.pointerId)}catch(x){}
 p.style.willChange='transform';p.style.transition='none';p.style.transformOrigin=dir>0?'left center':'right center';p.style.zIndex=6;
 bFD={dir,p,x:e.clientX,y:e.clientY,ts:performance.now(),dx:0,a:0,id:e.pointerId}});
bk.addEventListener('pointermove',e=>{if(!bFD||e.pointerId!==bFD.id)return;if(e.cancelable)e.preventDefault();
 const dx=e.clientX-bFD.x,w=bFD.p.offsetWidth||400;bFD.dx=dx;
 if(bFD.dir>0){const a=Math.max(-170,Math.min(0,dx/w*180));bFD.a=a;bFD.p.style.transform=`perspective(2200px) rotateY(${a}deg)`}
 else{const a=Math.min(40,Math.max(0,dx/w*60));bFD.a=a;bFD.p.style.transform=`perspective(2200px) rotateY(${a}deg)`}});
bk.addEventListener('pointerup',e=>{if(!bFD||e.pointerId!==bFD.id)return;const T=bFD;bFD=null;
 const dt=performance.now()-T.ts,dx=T.dx||0,w=T.p.offsetWidth||400,fast=Math.abs(dx)/dt>.5,dragged=Math.abs(dx)>12;
 const go=!dragged||((Math.abs(dx)>w*.18||(fast&&Math.abs(dx)>24))&&Math.sign(-dx)===T.dir);
 if(go){if(T.dir>0)bNav(1,T.a||0);else{T.p.style.transform='';T.p.style.zIndex='';bNav(-1)}}
 else{T.p.style.transition='transform .28s cubic-bezier(.2,.8,.2,1)';T.p.style.transform='perspective(2200px) rotateY(0deg)';setTimeout(()=>bResetTx(T.p),300)}});
bk.addEventListener('pointercancel',e=>{if(!bFD||e.pointerId!==bFD.id)return;const T=bFD;bFD=null;if(T.p)bResetTx(T.p)});
document.addEventListener('keydown',e=>{if(view!=='book'||document.querySelector('dialog[open]')||document.documentElement.classList.contains('locked'))return;const a=document.activeElement;if(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))return;
 if(e.key==='ArrowRight'){e.preventDefault();if(bs.sec==='day')bNav(1)}else if(e.key==='ArrowLeft'){e.preventDefault();if(bs.sec==='day')bNav(-1)}
 else if(e.key==='ArrowUp'||e.key==='ArrowDown'){const wantUp=e.key==='ArrowUp',d=wantUp?-80:80;
  const sc=!bSpread()?document.querySelector('#book.b-up .b-R > .b-in, #book.b-phone:not(.b-up) .b-L > .b-in'):null;
  if(!bSpread()){if(sc&&sc.scrollHeight>sc.clientHeight+2){if((wantUp&&sc.scrollTop>1)||(!wantUp&&sc.scrollTop+sc.clientHeight<sc.scrollHeight-1)){e.preventDefault();sc.scrollBy({top:d,behavior:'smooth'});return}}
   e.preventDefault();bSlide(wantUp?1:-1)}else{let did=false;document.querySelectorAll('#book .b-in').forEach(n=>{if(n.scrollHeight>n.clientHeight+2){n.scrollBy({top:d,behavior:'smooth'});did=true}});if(did)e.preventDefault()}}
 else if(e.key==='Escape'&&bkRib){bkRib=false;bRedraw()}else if(e.key==='b'||e.key==='B'){bkRib=!bkRib;bRedraw()}});
let bWasSpread=bSpread();addEventListener('resize',()=>{const s=bSpread();if(s!==bWasSpread){bWasSpread=s;if(view==='book')renderBook(true)}});
let bLastDay=today();
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible')return;const t=today();if(t!==bLastDay){bLastDay=t;if(view==='book'){bs={sec:'day',key:t,side:'L'};renderBook()}}});
if(view==='book')render();
