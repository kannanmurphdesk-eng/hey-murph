'use strict';
// ===== v97: Journal book — Day / Month / task-type / Cold Storage pages =====
// UI over existing data (items, habits day log, journal, meta.importantDates).
// New day-page fields are additive in meta.book.d[key] (key = YYYY-MM-DD or YYYY-MM): {calls:[{t,done}], notes, tmr, ev:[{tm,t}], goals:[{t,done}], updatedAt}.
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
const bIso=dt=>new Date(dt-dt.getTimezoneOffset()*6e4).toISOString().slice(0,10);
const bAdd=(d,n)=>{const x=new Date(d+'T12:00');x.setDate(x.getDate()+n);return bIso(x)};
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
// ---------- small builders ----------
const bCard=(cls,title,body,g)=>`<div class="b-card ${cls}${g?' g':''}"><h3>${title}</h3><div class="b-body">${body}</div></div>`;
const bCb=(on,attr)=>`<button type="button" class="b-cb${on?' ck':''}" ${attr} aria-label="${on?'Undo':'Done'}"></button>`;
function bItem(i,extra=''){const tg=(i.tags||[]).map(t=>BKSHORT[t]).filter(Boolean)[0];
 return`<div class="b-ln${i.done?' dn':''}">${bCb(i.done,`data-bdone="${i.id}"`)}<span class="t" data-bview="${i.id}">${esc(i.title)}</span>${extra}${tg?`<span class="b-tag">${tg}</span>`:''}</div>`}
const bBlank=n=>Array.from({length:Math.max(0,n)},()=>`<div class="b-ln blank"><span class="b-cb nb"></span><span class="t">&nbsp;</span></div>`).join('');
const bAddLn=(kind,ph,extra='')=>`<div class="b-ln"><span class="b-cb nb"></span><input class="b-add" data-badd="${kind}" ${extra} placeholder="${esc(ph)}" maxlength="200" enterkeyhint="done"></div>`;
const bDots=d=>{const w=new Date(d+'T12:00').getDay();return`<span class="b-dots">${'SMTWTFS'.split('').map((x,k)=>`<u class="${k===w?'on':''}">${x}</u>`).join('')}</span>`};
function bFoot(side,pv,nx,fo){return`<div class="b-ft"><span class="b-pgn b-pv${pv?'':' off'}" data-bnav="-1">‹ ${esc(pv||'')}</span><span class="fo">${esc(fo)}</span><span class="b-pgn b-nx${nx?'':' off'}" data-bnav="1">${esc(nx||'')} ›</span></div>`}
// ---------- Day ----------
function bDay(D){const t=today(),lg=bLog(D),dd=bGet(D),h=bLogH();
 const hd=`<div class="b-hd"><div class="b-title">Daily Planner<small>Hey Murph · Day page</small></div><div class="b-date"><span>Date:</span> <b>${bLong(D)}</b>${D!==t?'<button type="button" class="b-today" data-btoday="1">Today</button>':''}<br>${bDots(D)}</div></div>`;
 let ev='';for(const x of(typeof idOn==='function'?idOn(D):[]))ev+=`<div class="b-ev"><time>★</time><span class="t">${esc(x.text||'Important date')}</span></div>`;
 if(lg&&(lg.type||lg.place||lg.plan))ev+=`<div class="b-ev"><time>${esc(typeof dlName==='function'?dlName(lg.type):lg.type)}</time><span class="t">${esc([lg.place,lg.plan||lg.act].filter(Boolean).join(' · ')||'Day log')}</span></div>`;
 (dd.ev||[]).forEach((x,k)=>{ev+=`<div class="b-ev"><time>${esc(x.tm||'•')}</time><span class="t">${esc(x.t)}</span><button type="button" class="b-x" data-bevx="${k}" aria-label="Remove">×</button></div>`});
 const due=items.filter(x=>x.list!=='focus'&&x.due===D&&!x.deleted&&!FLOWV.includes(x.list));
 const events=bCard('sky','Today’s events <em>Hey Murph calendar</em>',(ev||'<div class="b-empty">No events.</div>')+bAddLn('ev','+ add event, e.g. 10:00 Call NITC'));
 const foc=bOpen().filter(x=>x.list==='focus').sort(bFocusOrder).slice(0,3);
 const top=bCard('salmon','Top 3 priorities <em>Focus List</em>',foc.map(x=>bItem(x,x.top?'<span class="b-tag red">P1</span>':'')).join('')+bBlank(3-foc.length),true);
 const todayL=bCard('sage','Today’s tasks',due.sort((a,b)=>(a.done-b.done)||(a.created-b.created)).map(x=>bItem(x)).join('')+bAddLn('task','+ add task for this day'),true);
 const pen=items.filter(x=>!x.done&&!x.deleted&&x.due&&x.due<D&&x.list!=='focus'&&!FLOWV.includes(x.list)).sort((a,b)=>a.due.localeCompare(b.due));
 const days=d=>Math.round((new Date(D+'T12:00')-new Date(d+'T12:00'))/864e5);
 const pend=bCard('peach','Pending tasks <em>overdue / carried over</em>',pen.map(x=>bItem(x,`<span class="b-tag red">${days(x.due)}d over</span>`)).join('')||'<div class="b-empty">Nothing carried over.</div>',true);
 const L=hd+events+top+todayL+pend;
 const calls=bCard('lav','Calls and emails',(dd.calls||[]).map((c,k)=>`<div class="b-ln${c.done?' dn':''}">${bCb(c.done,`data-bcall="${k}"`)}<span class="t">${esc(c.t)}</span><button type="button" class="b-x" data-bcallx="${k}" aria-label="Remove">×</button></div>`).join('')+bAddLn('call','+ call or email, e.g. Email: IISc – data sheets'));
 let hb='';(H.habits||[]).forEach((x,k)=>{if(x.dl){const ty=lg&&lg.type||'',more=['wo','hol','leave'];
   hb+=`<div class="b-hb"><span class="nm">Day log</span><div class="b-seg">${[['local','Local'],['out',bSpread()?'Out station':'Out stn'],['office','Office']].map(([v,n])=>`<button type="button" class="${v}${ty===v?' on':''}" data-bdl="${v}" data-bh="${k}">${n}</button>`).join('')}<select data-bdlm="${k}" class="${more.includes(ty)?'on':''}" aria-label="Other day type"><option value="">More…</option>${[['wo','WO'],['hol','Holiday'],['leave','Leave']].map(([v,n])=>`<option value="${v}"${ty===v?' selected':''}>${n}</option>`).join('')}</select></div></div>
   <div class="b-hb"><span class="nm">Customer</span><input class="b-cust" data-bcust="${k}" value="${esc(lg&&lg.place||'')}" placeholder="${ty==='office'?'no visit today':'customer / place'}" maxlength="80" enterkeyhint="done"></div>`}
  else hb+=`<div class="b-hb"><span class="nm">${esc(x.name||'Habit')}</span>${bCb(!!(x.days||{})[D],`data-bhab="${k}"`)}<span class="b-mut">${(x.days||{})[D]?'done':'tick when done'}</span></div>`});
 const habits=bCard('mint','Habits',hb||'<div class="b-empty">No habits yet.</div>');
 const y=bGet(bAdd(D,-1)).tmr;
 const notes=`<div class="b-row g">${bCard('butter','Notes',`${y?`<div class="b-from">From yesterday: ${esc(y)}</div>`:''}<textarea class="b-ruled" data-bnote="notes" placeholder="write…">${esc(dd.notes||'')}</textarea>`,true)}${bCard('pink','Notes for tomorrow',`<textarea class="b-ruled" data-bnote="tmr" placeholder="for tomorrow…">${esc(dd.tmr||'')}</textarea>`,true)}</div>`;
 const je=J.filter(e=>jday(e.created)===D).sort((a,b)=>a.created-b.created);
 const jl=je.map(e=>`<div class="b-je" data-bj="${e.id}"><span class="jb"><button type="button" data-bjt="${e.id}">✓ task</button><button type="button" data-bjn="${e.id}">📝 note</button></span><span class="jt">${jtime(e.created)}</span>${e.type?`<span class="b-tag">${esc(e.type)}</span> `:''}<span class="jx">${esc(jtitle(e))}</span></div>`).join('');
 const journal=bCard('ice','Journal <em>capture</em>',`${jl}<div class="b-cap"><textarea class="b-ruled" id="bJText" placeholder="capture a thought, idea or decision…"></textarea><div class="b-capbar"><button type="button" class="b-btn" data-bjsave="1">Save to journal</button></div></div>`,true);
 const R=calls+habits+notes+journal;
 return{L,R,pv:bShort(bAdd(D,-1)),nx:bShort(bAdd(D,1)),fo:bShort(D)}}
// ---------- Month ----------
const BKLC={out:'Out',local:'Loc',office:'Off',wo:'WO',hol:'Hol',leave:'Lv'};
function bMonth(M){const[y,m]=M.split('-').map(Number),first=new Date(y,m-1,1),n=new Date(y,m,0).getDate(),lead=first.getDay(),t=today(),h=bLogH();
 let cells='SMTWTFS'.split('').map(x=>`<div class="dw">${x}</div>`).join('');for(let k=0;k<lead;k++)cells+='<div class="b-cd off"></div>';
 const cnt={out:0,local:0,office:0,wo:0,hol:0,leave:0};
 for(let d=1;d<=n;d++){const iso=`${M}-${String(d).padStart(2,'0')}`,lg=bLog(iso),dow=(lead+d-1)%7,ty=lg&&lg.type||(dow===0?'wo':'');if(lg&&lg.type&&iso<=t)cnt[lg.type]=(cnt[lg.type]||0)+1;
  const im=typeof idOn==='function'?idOn(iso):[],ev=(bGet(iso).ev||[]),open=items.filter(x=>!x.done&&!x.deleted&&x.due===iso&&!FLOWV.includes(x.list)).length;
  const lines=[lg&&lg.place,...im.map(x=>x.text),...ev.map(x=>x.t)].filter(Boolean);
  cells+=`<button type="button" class="b-cd ${ty}${iso===t?' tdy':''}" data-bday="${iso}"><b>${d}</b>${ty&&(lg||dow===0)?`<span class="mk">${BKLC[ty]||''}</span>`:''}${lines.slice(0,3).map(x=>`<i>${esc(x)}</i>`).join('')}${open?`<span class="nt${iso<t?' od':''}">${open}</span>`:''}</button>`}
 const rows=Math.ceil((lead+n)/7);for(let k=lead+n;k<rows*7;k++)cells+='<div class="b-cd off"></div>';
 const hd=`<div class="b-hd"><div class="b-title">Monthly Planner<small>Hey Murph · Month page</small></div><div class="b-date"><span>Month:</span> <b>${bMon(M)}</b>${M!==t.slice(0,7)?'<button type="button" class="b-today" data-bmnow="1">This month</button>':''}</div></div>`;
 const lg='<div class="b-legend"><span style="--c:#ffb784">Out station</span><span style="--c:#bfe8c8">Local</span><span style="--c:#dfe5ff">Office</span><span style="--c:#fff3b8">WO</span><span style="--c:#ffd9a0">Holiday</span><span style="--c:#f7c6e0">Leave</span></div>';
 const ov=`<div class="b-card sky g"><h3>Month overview <em>events and Day log</em></h3><div class="b-cal" style="grid-template-rows:18px repeat(${rows},1fr)">${cells}</div>${lg}</div>`;
 const o=cnt.out,places=h?Object.keys(h.log||{}).filter(d=>d.startsWith(M)&&!h.log[d].del&&h.log[d].type==='out'&&d<=t).sort().map(d=>`${+d.slice(8)}${h.log[d].place?' '+h.log[d].place:''}`):[];
 const meter=bCard('peach',`Out station days <em>benchmark ${BKOUT} · 10 is perfect</em>`,`<div class="b-meter"><u style="width:${Math.min(100,o*10)}%"></u><s style="left:80%"></s></div><div class="b-hb"><span style="font:700 20px Kalam">${o} of ${BKOUT}</span><span class="b-mut" style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(places.join(' · ')||'none logged yet')}</span><span class="b-tag">${o>=BKOUT?'benchmark met':(BKOUT-o)+' to go'}</span></div><div class="b-mut">Local ${cnt.local} · Office ${cnt.office} · WO ${cnt.wo} · Holiday ${cnt.hol} · Leave ${cnt.leave}</div>`);
 const L=hd+ov+meter;
 const mg=bGet(M);
 const goals=bCard('salmon','Month goals / key items',(mg.goals||[]).map((g,k)=>`<div class="b-ln${g.done?' dn':''}">${bCb(g.done,`data-bgoal="${k}"`)}<span class="t">${esc(g.t)}</span><button type="button" class="b-x" data-bgoalx="${k}" aria-label="Remove">×</button></div>`).join('')+bAddLn('goal','+ add a goal for '+bMon(M)),true);
 const up=[];for(let d=1;d<=n;d++){const iso=`${M}-${String(d).padStart(2,'0')}`;(typeof idOn==='function'?idOn(iso):[]).forEach(x=>up.push([iso,'★ '+(x.text||'Important date')]));(bGet(iso).ev||[]).forEach(x=>up.push([iso,(x.tm?x.tm+' ':'')+x.t]))}
 items.filter(x=>!x.done&&!x.deleted&&x.due&&x.due.startsWith(M)&&x.due>=t&&!FLOWV.includes(x.list)).forEach(x=>up.push([x.due,'☐ '+x.title]));
 up.sort((a,b)=>a[0].localeCompare(b[0]));const upc=up.filter(x=>x[0]>=(M===t.slice(0,7)?t:M+'-01'));
 const coming=bCard('lav','Coming up',upc.map(([d,x])=>`<div class="b-ev" data-bday="${d}"><time>${+d.slice(8)} ${new Date(d+'T12:00').toLocaleDateString('en-GB',{month:'short'})}</time><span class="t">${esc(x)}</span></div>`).join('')||'<div class="b-empty">Nothing dated yet.</div>',true);
 let hm=`<div class="b-mdl">${Array.from({length:n},(_,k)=>`<span>${k+1}</span>`).join('')}</div>`;
 (H.habits||[]).forEach(x=>{hm+=`<div class="b-hname">${esc(x.dl?'Day log':(x.name||'Habit'))}</div><div class="b-mdots" style="grid-template-columns:repeat(${n},1fr)">${Array.from({length:n},(_,k)=>{const iso=`${M}-${String(k+1).padStart(2,'0')}`;let c='';if(x.dl){const e=(x.log||{})[iso];c=e&&!e.del&&e.type?e.type:''}else c=(x.days||{})[iso]?'on':'';return`<span class="${c}${iso>t?' fut':''}" title="${iso}"></span>`}).join('')}</div>`});
 const habits=bCard('mint','Habits <em>month view</em>',hm+'<div class="b-legend"><span style="--c:#ff9a3d">Out station</span><span style="--c:#7ccf8f">Local</span><span style="--c:#9fb4ff">Office</span><span style="--c:#ffe27a">WO</span><span style="--c:#2fa84f">Done</span></div>');
 const R=goals+coming+habits;
 return{L,R,pv:bMon(bAddM(M,-1)).split(' ')[0],nx:bMon(bAddM(M,1)).split(' ')[0],fo:bMon(M)}}
// ---------- Task types ----------
function bTypePage(t,idx){const L=bOpen().filter(i=>['focus','todo','cold'].includes(i.list)&&bTypeOf(i,t)).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||(a.created-b.created));
 const hd=`<div class="b-hd"><div class="b-title" style="font-size:26px">${t.n}<small>Hey Murph · task type ${idx+1} of 6</small></div><div class="b-date"><span>Priority</span> <b>#${idx+1} of 6</b></div></div>`;
 const body=`<div class="b-desc">${t.d}</div>`+L.map(i=>bItem(i,`<span class="b-tag">${bLN[i.list]||''}${i.due?' · '+i.due.slice(8)+'/'+i.due.slice(5,7):''}</span>`)).join('')+(L.length?'':'<div class="b-empty">Nothing here. Good.</div>')+bAddLn('type','+ add a To do tagged '+t.k,`data-btag="${esc(t.tag)}"`);
 const c=`<div class="b-card ${t.c} g b-roomy"><h3>${t.n} <em>${t.k} · ${L.length} open</em></h3><div class="b-body">${body}</div></div>`;
 const ord=bCard('butter','Priority order',`<div class="b-order">${BKT.map(x=>`<b class="${x.k===t.k?'on':''}">${x.k}</b>`).join('<span>→</span>')}</div>`);
 return hd+c+ord}
function bTypes(j){const a=BKT[2*j],b=BKT[2*j+1];return{L:bTypePage(a,2*j),R:bTypePage(b,2*j+1),pv:j>0?BKT[2*j-1].n:'Month',nx:j<2?BKT[2*j+2].n:'Cold Storage',fo:a.k+' · '+b.k}}
// ---------- Cold Storage ----------
const bColdL=()=>openIn('cold').sort((a,b)=>(a.created||0)-(b.created||0));
const bColdN=()=>Math.max(1,Math.ceil((bColdL().length+1)/(BKCOLD*2)));
function bColdPage(L,from,pg,total,last){const f=openIn('focus').length;
 const rows=L.slice(from,from+BKCOLD).map(i=>{const tg=(i.tags||[]).map(t=>BKSHORT[t]).filter(Boolean)[0];return`<div class="b-ln">${bCb(false,`data-bdone="${i.id}"`)}<span class="t" data-bview="${i.id}">${esc(i.title)}</span>${tg?`<span class="b-tag">${tg}</span>`:''}<button type="button" class="${f<CAP?'b-promo':'b-up'}" data-bpromo="${i.id}" title="Promote to Focus">▲${f<CAP?' Focus':''}</button></div>`}).join('');
 const hd=`<div class="b-hd"><div class="b-title">Cold Storage<small>Hey Murph · undated tasks · page ${pg} of ${total}</small></div><div class="b-date"><span>Parked:</span> <b>${L.length} task${L.length===1?'':'s'}</b></div></div>`;
 const card=`<div class="b-card ice g b-roomy"><h3>Cold Storage <em>page ${pg} of ${total}</em></h3><div class="b-body">${rows||(from?'':'<div class="b-empty">Cold Storage is empty.</div>')}${last?bAddLn('cold','+ park a new task here'):''}</div></div>`;
 const info=bCard('butter','Promote to Focus',`<div class="b-hb"><span class="b-tag navy">Focus ${f} / ${CAP}</span><span class="b-mut" style="flex:1">${f<CAP?'Tap ▲ Focus on a line to move it to the Focus List.':'Full. Finish or send one back to Cold Storage before promoting.'}</span></div>`);
 return hd+card+info}
function bCold(s){const L=bColdL(),N=bColdN(),a=s*2*BKCOLD,last=s===N-1;
 return{L:bColdPage(L,a,2*s+1,2*N,false),R:bColdPage(L,a+BKCOLD,2*s+2,2*N,last),pv:s>0?'Cold page '+(2*s):'Thankless',nx:s<N-1?'Cold page '+(2*s+3):'',fo:'Cold Storage'}}
// ---------- book frame ----------
function bSpreadOf(){if(bs.sec==='day')return bDay(bs.key);if(bs.sec==='month')return bMonth(bs.key);if(bs.sec==='types')return bTypes(bs.key);bs.key=Math.min(bs.key,bColdN()-1);return bCold(bs.key)}
function bTabs(ph){const act=bs.sec==='types'?'t'+(2*bs.key+(ph&&bs.side==='R'?1:0)):bs.sec;
 const R=[['day','Today','Today','#ffb3a6'],['month','Month','Month','#a9d4f5'],...BKT.map((t,k)=>['t'+k,t.n.replace('Preventive Damage Control','PDC').replace('Damage Control','DC'),t.k,t.tc]),['cold','Cold Storage','Cold','#a8dcec']];
 const A=[['board','Focus List','Focus'],['travel','Calendar','Cal'],['customers','Customers','Cust'],['habits','Habits','Habits']];
 return`<nav class="b-tabs r">${R.map(([k,n,s,c])=>`<button type="button" class="b-tab${k===act||(k==='day'&&bs.sec==='day')?' on':''}${k==='cold'?' wide':''}" style="background:${c}" data-btab="${k}">${ph?s:n}</button>`).join('')}${A.slice(0,3).map(([v,n,s])=>`<button type="button" class="b-tab app" data-bapp="${v}">${s}</button>`).join('')}<button type="button" class="b-tab app" data-bapp="menu" aria-label="Settings">⚙</button></nav>
 <nav class="b-tabs l">${A.map(([v,n])=>`<button type="button" class="b-tab app" data-bapp="${v}">${n}</button>`).join('')}<button type="button" class="b-tab app gear" data-bapp="menu" aria-label="Settings">⚙</button></nav>`}
function renderBook(force){const el=$('#book');if(!el)return;el.hidden=false;
 const ae=document.activeElement;if(!force&&ae&&el.contains(ae)&&/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)){bPend=true;return}bPend=false;
 const ph=!bSpread(),S=bSpreadOf();if(!ph)bs.side='L';
 const jt=$('#bJText'),keepJ=jt&&jt.value;
 const rings=Array.from({length:24},(_,k)=>`<i style="top:${24+k*40}px"></i>`).join(''),holes=Array.from({length:24},(_,k)=>`<i style="top:${26+k*56}px"></i>`).join('');
 const pvL=S.pv,nxR=S.nx;
 el.className=(ph?'b-phone':'b-spread')+(bDir?' b-in':'');
 el.innerHTML=`<div class="b-book"><div class="b-pg b-L${ph&&bs.side==='R'?' b-hide':''}">${S.L}${bFoot('L',pvL,ph?'Page 2':'',ph?'Page 1 of 2 · '+S.fo:S.fo)}<span class="b-curl"></span></div><div class="b-spine">${rings}</div><div class="b-pg b-R${ph&&bs.side==='L'?' b-hide':''}">${S.R}${bFoot('R',ph?'Page 1':'',nxR,ph?'Page 2 of 2 · '+S.fo:S.fo)}<span class="b-curl"></span></div><div class="b-holes">${holes}</div></div>${bTabs(ph)}`;
 if(keepJ&&$('#bJText'))$('#bJText').value=keepJ;bDir=0}
function bTurn(dir,mut){const el=$('#book');let g=null;
 if(el&&!el.hidden&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const ph=!bSpread(),p=ph?el.querySelector('.b-pg:not(.b-hide)'):el.querySelector(dir>0?'.b-R':'.b-L');
  if(p){const r=p.getBoundingClientRect();g=p.cloneNode(true);g.classList.add('b-ghost',dir>0?'n':'p');g.removeAttribute('id');g.querySelectorAll('[id]').forEach(x=>x.removeAttribute('id'));Object.assign(g.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'})}}
 mut();bDir=dir;renderBook(true);if(g){el.appendChild(g);const rm=()=>g.remove();g.addEventListener('animationend',rm);setTimeout(rm,900)}}
function bMove(dir){const s=bs;
 if(s.sec==='day')return{sec:'day',key:bAdd(s.key,dir)};
 if(s.sec==='month')return{sec:'month',key:bAddM(s.key,dir)};
 if(s.sec==='types'){const k=s.key+dir;if(k<0)return{sec:'month',key:today().slice(0,7)};if(k>2)return{sec:'cold',key:0};return{sec:'types',key:k}}
 const k=s.key+dir;if(k<0)return{sec:'types',key:2};if(k>=bColdN())return null;return{sec:'cold',key:k}}
function bNav(dir){const ph=!bSpread();
 if(ph&&dir>0&&bs.side==='L')return bTurn(1,()=>{bs.side='R'});
 if(ph&&dir<0&&bs.side==='R')return bTurn(-1,()=>{bs.side='L'});
 const n=bMove(dir);if(!n){toast('Last page');return}bTurn(dir,()=>{bs={...n,side:dir>0?'L':'R'}})}
function bGo(sec,key,side){bTurn(1,()=>{bs={sec,key,side:side||'L'}})}
function bRedraw(){renderBook(true)}
// ---------- events ----------
const bk=$('#book');
bk.addEventListener('click',e=>{const q=s=>e.target.closest(s),D=bs.key;let b;
 if(b=q('[data-bnav]'))return bNav(+b.dataset.bnav);
 if(b=q('[data-btab]')){const k=b.dataset.btab;if(k==='day')return bGo('day',today());if(k==='month')return bGo('month',today().slice(0,7));if(k==='cold')return bGo('cold',0);const n=+k.slice(1);return bGo('types',Math.floor(n/2),n%2?'R':'L')}
 if(b=q('[data-bapp]')){const v=b.dataset.bapp;if(v==='menu'){$('#menuBtn').click();return}view=v;if(v==='travel'&&typeof dlMon!=='undefined')dlMon=today().slice(0,7);render();scrollTo(0,0);return}
 if(b=q('[data-btoday]'))return bGo('day',today());
 if(b=q('[data-bmnow]'))return bGo('month',today().slice(0,7));
 if(b=q('[data-bday]'))return bGo('day',b.dataset.bday);
 if(b=q('[data-bdone]')){toggleDone(b.dataset.bdone);return bRedraw()}
 if(b=q('[data-bview]'))return openView(b.dataset.bview);
 if(b=q('[data-bpromo]')){const id=b.dataset.bpromo;if(!canIn('focus'))return;const i=items.find(x=>x.id===id);if(!i)return;i.list='focus';i.top=false;save();toast('Moved to Focus List ('+openIn('focus').length+'/'+CAP+')');render();return bRedraw()}
 if(b=q('[data-bcall]')){const k=+b.dataset.bcall;bPut(D,x=>{x.calls=x.calls||[];if(x.calls[k])x.calls[k].done=!x.calls[k].done});return bRedraw()}
 if(b=q('[data-bcallx]')){const k=+b.dataset.bcallx;bPut(D,x=>{(x.calls||[]).splice(k,1)});return bRedraw()}
 if(b=q('[data-bgoal]')){const k=+b.dataset.bgoal;bPut(D,x=>{x.goals=x.goals||[];if(x.goals[k])x.goals[k].done=!x.goals[k].done});return bRedraw()}
 if(b=q('[data-bgoalx]')){const k=+b.dataset.bgoalx;bPut(D,x=>{(x.goals||[]).splice(k,1)});return bRedraw()}
 if(b=q('[data-bevx]')){const k=+b.dataset.bevx;bPut(D,x=>{(x.ev||[]).splice(k,1)});return bRedraw()}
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
bk.addEventListener('change',e=>{const s=e.target.closest('[data-bdlm]');if(s){bSetLog(+s.dataset.bdlm,{type:s.value});return}
 const c=e.target.closest('[data-bcust]');if(c){const v=c.value.trim(),cur=bLog(bs.key);if((cur&&cur.place||'')!==v){c.blur();bSetLog(+c.dataset.bcust,{place:v})}}});
bk.addEventListener('keydown',e=>{if(e.key!=='Enter')return;const a=e.target.closest('[data-badd]'),c=e.target.closest('[data-bcust]');if(c){e.preventDefault();c.blur();return}if(!a)return;e.preventDefault();
 const v=a.value.trim(),D=bs.key,kind=a.dataset.badd;if(!v)return;a.value='';a.blur();
 if(kind==='task'){if(add(v,'todo')){const i=items[items.length-1];i.due=D;save()}}
 else if(kind==='cold')add(v,'cold');
 else if(kind==='type'){if(add(v,'todo')){const i=items[items.length-1];const tg=a.dataset.btag;if(tg&&!i.tags.includes(tg))i.tags.push(tg);save()}}
 else if(kind==='call')bPut(D,x=>{(x.calls=x.calls||[]).push({t:v,done:false})});
 else if(kind==='goal')bPut(D,x=>{(x.goals=x.goals||[]).push({t:v,done:false})});
 else if(kind==='ev'){const m=v.match(/^(\d{1,2}[:.]\d{2})\s*(.*)$/);bPut(D,x=>{(x.ev=x.ev||[]).push(m?{tm:m[1].replace('.',':'),t:m[2]||v}:{tm:'',t:v});x.ev.sort((p,q)=>(p.tm||'99').localeCompare(q.tm||'99'))})}
 bRedraw()});
let bNoteT=null;
bk.addEventListener('input',e=>{const n=e.target.closest('[data-bnote]');if(!n)return;const f=n.dataset.bnote,v=n.value,D=bs.key;clearTimeout(bNoteT);bNoteT=setTimeout(()=>bPut(D,x=>{x[f]=v}),700)});
bk.addEventListener('focusout',e=>{const n=e.target.closest('[data-bnote]');if(n){clearTimeout(bNoteT);const f=n.dataset.bnote,v=n.value,D=bs.key;if((bGet(D)[f]||'')!==v)bPut(D,x=>{x[f]=v})}
 setTimeout(()=>{if(bPend&&view==='book'&&!(document.activeElement&&bk.contains(document.activeElement)&&/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)))renderBook(true)},50)});
let bTX=null;
bk.addEventListener('touchstart',e=>{if(e.touches.length!==1){bTX=null;return}const t=e.touches[0];bTX={x:t.clientX,y:t.clientY,ts:Date.now(),f:/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)}},{passive:true});
bk.addEventListener('touchend',e=>{if(!bTX||bTX.f)return;const t=e.changedTouches[0],dx=t.clientX-bTX.x,dy=t.clientY-bTX.y;bTX=null;if(Math.abs(dx)>55&&Math.abs(dx)>1.6*Math.abs(dy))bNav(dx<0?1:-1)},{passive:true});
document.addEventListener('keydown',e=>{if(view!=='book'||document.querySelector('dialog[open]')||document.documentElement.classList.contains('locked'))return;const a=document.activeElement;if(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))return;
 if(e.key==='ArrowRight'){e.preventDefault();bNav(1)}else if(e.key==='ArrowLeft'){e.preventDefault();bNav(-1)}});
let bWasSpread=bSpread();addEventListener('resize',()=>{const s=bSpread();if(s!==bWasSpread){bWasSpread=s;if(view==='book')renderBook(true)}});
let bLastDay=today();
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible')return;const t=today();if(t!==bLastDay){bLastDay=t;if(view==='book'){bs={sec:'day',key:t,side:'L'};renderBook()}}});
if(view==='book')render();
