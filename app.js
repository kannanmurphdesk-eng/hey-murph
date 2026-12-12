'use strict';
const TAGS=['damage control','preventive damage control','overdue','quick wins','delegation','necessary task'];
const TC={'damage control':'#ff6b5e','preventive damage control':'#ffb547','overdue':'#ff4fb4','quick wins':'#3ddc84','delegation':'#2fd3e0','necessary task':'#a66bff'};
const CAP=10,TOPCAP=3,KEY='heymurph.v1';
const FTAGS=['damage control','preventive damage control','quick wins','necessary task'];
const LN={focus:'Focus',todo:'To do',cold:'Cold Storage',po:'PO funnel',del:'Delivery cases',pay:'Payment pending'},CAPPED=['focus'],FLOWV=['po','del','pay'];
const fmon=m=>{if(!m)return'';const[y,mo]=m.split('-');return new Date(+y,+mo-1,1).toLocaleString('en-IN',{month:'short',year:'numeric'})};
const dmon=d=>d?new Date(d.slice(0,7)+'-01T00:00').toLocaleString('en-US',{month:'short',year:'numeric'}):'',fcm=v=>v?'₹'+(+v).toLocaleString('en-IN',{maximumFractionDigits:2})+' L':'';
let fview='po';
const VIS=['board','focus','todo','cold'];
let items=load(),view='book',tview='focus',hview='habits',jview='journal',fedit=false;
const SEG=v=>v==='customers'?'customers':(v==='habits'||v==='travel')?'habits':'tasks';
const TSEG=['focus','todo','cold'],TSL={focus:'Focus',todo:'To do',cold:'Cold Storage'};
const $=s=>document.querySelector(s);
function load(){try{return JSON.parse(localStorage.getItem(KEY))||[]}catch(e){return[]}}
function save(){localStorage.setItem(KEY,JSON.stringify(items))}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const IST='Asia/Calcutta';
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:IST});
const istDay=(dt,n=0)=>{const x=dt instanceof Date?new Date(dt.getTime()):new Date();if(n)x.setTime(x.getTime()+n*864e5);return x.toLocaleDateString('en-CA',{timeZone:IST})};
const istAdd=(d,n)=>{const x=new Date(d+'T12:00:00+05:30');x.setTime(x.getTime()+n*864e5);return x.toLocaleDateString('en-CA',{timeZone:IST})};
const openIn=l=>items.filter(i=>!i.done&&i.list===l);
const isOver=i=>!i.done&&i.due&&i.due<today();
function toast(m){const t=$('#toast');t.textContent=m;t.style.display='block';clearTimeout(toast.h);toast.h=setTimeout(()=>t.style.display='none',2800)}
function canIn(l){if(CAPPED.includes(l)&&openIn(l).length>=CAP){toast(LN[l]+' is full (10). Move or finish something first.');return false}return true}
const canFocus=()=>canIn('focus');
const subsOf=o=>{const a=Array.isArray(o.subs)?o.subs:Array.isArray(o.subtasks)?o.subtasks:[];return a.map(s=>typeof s==='string'?{t:s,done:false}:{t:String(s.t||s.title||''),done:!!s.done}).filter(s=>s.t)};
function mk(title,list,o={}){return{id:uid(),title:title.trim(),list,tags:(o.tags||[]).filter(t=>TAGS.includes(t)),due:o.due||'',customer:(o.customer||'').trim(),top:!!o.top&&list==='focus',done:!!o.done,created:Date.now(),doneAt:o.done?Date.now():null,...(subsOf(o).length?{subs:subsOf(o)}:{}),...(o.important?{important:true}:{}),...(o.urgent?{urgent:true}:{}),...(o.topic?{topic:String(o.topic)}:{}),...(o.cm?{cm:String(o.cm)}:{}),...(o.month?{month:String(o.month)}:{}),...(o.col?{col:String(o.col)}:{})}}
function add(title,list,extra={}){if(!title.trim())return false;if(!canIn(list))return false;const i=mk(title,list,extra);if(list==='focus'){const ty=FTYPEMAP[extra.taskType]||extra.taskType;if(FTYPE.includes(ty))i.taskType=ty;if(FSTAT.includes(extra.status)){i.status=extra.status;if(i.status==='Done'){i.done=true;i.doneAt=Date.now()}}}if(list==='cold'){i.kind='entry';const n=String(extra.notes||extra.text||extra.body||'').trim();if(n)i.notes=n}if(list==='po'){if(extra.cm!=null&&extra.cm!=='')i.cm=String(extra.cm);if(extra.stage)i.stage=String(extra.stage)}items.push(i);save();render();return true}
function move(id,to){const i=items.find(x=>x.id===id);if(i&&i.list==='focus'&&!i.done&&to!=='focus')return render();if(!to||to===i.list||!canIn(to))return render();i.list=to;if(to!=='focus')i.top=false;save();render()}
function toggleDone(id){const i=items.find(x=>x.id===id);if(i.done&&!canIn(i.list))return;i.done=!i.done;i.doneAt=i.done?Date.now():null;if(i.done)i.top=false;if(i.list==='focus')i.status=i.done?'Done':'Yet to start';save();render()}
function esc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
// v81: 11-stage ribbon for Flow items (po, del, pay). item.stage stays free text until a listed stage is picked.
// v82: read-only Business Journal view (Journal sub-tab).
// v83: editable Business Journal; original journal sub-tab labelled Quick capture.
// v84: UI shows only Focus, To do, Cold storage and a minimal Habits tick/log. Hidden lists and journals stay in the data and sync.
// v85: Focus type/status dropdowns; Customers (Customer Universe) tab restored.
// v86: Travel tab restored (Habits › Travel), as before v84.
// v87: Focus display/edit views; full task type names; type/status on add.
// v88: Dashboard board (Focus 10 slots + kanban To do columns, drag between columns, sub-tasks) replaces the task screen; Travel gets its own tab.
// v89: fonts like the Claude Business journal board (Permanent Marker headings, Kalam text), self-hosted in fonts/.
// v90: Murph ops can update existing tasks (upd: title, list, col, forder, addSubs) and create with fixed ids; Focus slot order (forder).
// v91: Important dates (meta.importantDates, 5 slots), Dashboard clock + mini month + Tasks/Calendar toggle; Travel tab is now the one Calendar (travel day log + important dates + due tasks).
// v92: Calendar tab shows the month list only (month grid and its toggle removed).
// v93: reversed: Calendar tab shows the month grid only (list view and toggle removed).
// v94: light theme; calendar grid filled by travel type (Out station blue, Local green, softer Office/WO/Holiday/Leave) with a legend.
// v95: Dashboard mini month uses the same travel-type fills.
// v100: One book with three divisions (Calendar, Tasks, Customer Universe). Pages are open tick/text boxes only; old task items stay in storage but are not shown.
// v99g: PO funnel, Delivery and Payment are their own bookmark sheets (flow items stay out of task views). Tasks and Cold Storage share one bookmark. Notes for tomorrow show clearly on the next day as “From yesterday”.
// v99f: The Today/Yesterday/Tomorrow label is only on those three Day pages. Jump controls say “Back to today”, not “Today”. Dates use Asia/Calcutta, not UTC. Mini-calendar highlights only the current local date.
// v99e: Notes for tomorrow carry to the next day's Today's tasks (ticks only on D+1). Day folds replace yesterday/tomorrow chips. Yesterday/Today/Tomorrow labels only for those three dates. Cold Storage is a journal of text entries.
// v99d: Day and book boxes default to a clean reading view; ✎ opens edit view for that box. Boxes grow with content (no clipping). Phone: the page half scrolls; up/down swipe between halves only at the scroll ends.
// v99c: Day page starts blank except Pending (auto overdue) and Today's events (calendar + Day log). Days are the swipe/←→ flow (including tomorrow). Phone: right page slides up from below. Other sections open from bookmarks.
// v99: Day page boxes have free write-in lines stored per day in meta.book (Top 3, today's/pending extras, calls, events, notes). Auto-filled tasks and calendar events still show. Top 3 is not auto-filled from the Focus List.
// v98: the whole app is a book of linear pages (Day, Focus List, Tasks, task types, Cold Storage, Calendar, Settings); bookmarks hidden until 🔖; Go to date; smooth page turns. Only Customer Universe keeps the old screen.
// v97: Journal book: opens on today's Day page (spread on desktop, one page at a time on phone, page-turn); Month, task-type and Cold Storage pages; day-page fields in meta.book (additive). Focus List, Calendar, Customers, Habits unchanged.
// v96: board type groups are dropdowns, collapsed until tapped; open/closed remembered in localStorage only.
const STAGES=['Cold calls','Customer inquiry / Product pitch','Data sheet submission','Technical review','Quote submission','Purchase process','Negotiations','PO issuance','Delivery','Installation','Payment'];
const stageIdx=s=>STAGES.indexOf(String(s||'').trim());
const stageListOf=s=>{const i=stageIdx(s);return i<0?null:i<=7?'po':i<=9?'del':'pay'};
function applyStagePick(i,s){s=String(s||'').trim();if(stageIdx(s)<0||s===String(i.stage||'').trim())return false;i.stage=s;const l=stageListOf(s);if(l&&i.list!==l)i.list=l;return true}
function stagePicker(i){const cur=String(i.stage||'').trim(),known=stageIdx(cur)>=0;
 return`<label>Stage<select name="stage"><option value="">${known?'— select stage —':cur?esc(cur)+' (current)':'— select stage —'}</option>${STAGES.map((s,n)=>`<option value="${esc(s)}"${known&&s===cur?' selected':''}>${n+1}/11 · ${esc(s)}</option>`).join('')}</select></label>`}
function stageRibbon(i,compact){const cur=String(i.stage||'').trim(),idx=stageIdx(cur),known=idx>=0;
 const dots=STAGES.map((s,n)=>`<i class="${known&&n<idx?'done':known&&n===idx?'cur':''}" title="${esc(s)}"></i>`).join('');
 const lab=known?`${idx+1}/11 · ${esc(cur)}`:cur?esc(cur):'';
 if(compact)return`<div class="src"><span class="srb">${dots}</span>${lab?`<span class="srl">${lab}</span>`:''}</div>`;
 const nxt=String(i.nxt||'').trim();
 let next='';if(nxt)next=`<div class="srnx">Next: ${esc(nxt)}</div>`;else if(known&&idx<STAGES.length-1)next=`<div class="srnx hint">Next: ${esc(STAGES[idx+1])}</div>`;
 return`<div class="srv"><div class="srb full">${dots}</div>${lab?`<div class="srl">${lab}</div>`:''}${next}</div>`}
// v65: Under radar and Next action are retired; anything still there (old data or ops) goes to Cold storage.
function legacyMove(){let c=0;for(const i of items)if(i.list==='next'||i.list==='radar'){i.list='cold';i.top=false;i.updatedAt=Date.now();c++}if(c)save()}
// v65 one-time: open Focus tasks become topics (no tag) and their action goes to To do. Deterministic ids so it is safe to run on more than one device.
const V65T={mvor0n2bdv159:'NIT Calicut - Pario',mvmrzfi9ps583:'IIT Dharwad - Tempos',mvm34e7ado6yq:'ICAR-CICR - Atmos 41',mve8wcaxz4zdc:'IIT Palakkad - Hyprop 3',mvvpxntccgcbq:'BITS Pilani - DAQ',mvojuzk5ijutn:'ideaForge - Requirements',mvclmoz0umm3o:'NCESS - Hyprop',mv80tj7e9636n:'IIT Palakkad - Quote feedback',mvk4r2xk74jbn:'JTEKT - Torque',mvktkj5bmf2ru:'SRM - DT80'};
// v73: merge duplicate PO cards once (keep <- drop); drop goes Not active, nothing deleted
const V73M=[['mvgw5ekegfk6o','mv6ukfsqnfad3'],['mvgw5ekeey6p6','mv7s3u1rbmm81'],['mvgw5ekeaw7om','mv7rhqkopencx'],['mvgw5ekfd0pia','mv8abdqxkaqp8']];
function v79drop(){const it=items.find(x=>x.id==='mvgw5ekegfk6o');if(!it||it.v79)return;it.active=false;it.v79=1;const r='Dropped 9 Nov 2026: not participating (no METER MAF).';if(!String(it.nxt||'').includes('Dropped 9 Nov'))it.nxt=(it.nxt?it.nxt+' ':'')+r;it.updatedAt=Date.now();save()}
function v73merge(){let c=0;const now=Date.now(),bl=v=>v==null||String(v).trim()==='';
 for(const[k,x]of V73M){const a=items.find(i=>i.id===k),b=items.find(i=>i.id===x);if(!a||!b||b.mrg)continue;
  for(const f of['customer','pot','cost','quoted','prob','due','principal','model','eu','nxt','notes','stage','month','cm'])if(bl(a[f])&&!bl(b[f]))a[f]=b[f];
  for(const f of['swS','swW','swO','swT']){if(bl(a[f])&&!bl(b[f]))a[f]=b[f];else if(!bl(b[f])&&a[f]!==b[f])a[f]=b[f]+' · '+a[f]}
  if(!bl(b.cm)&&!bl(a.cm)&&String(a.cm)!==String(b.cm))a.nxt=(a.nxt?a.nxt+' ':'')+'(Merged card had CM '+b.cm+' L.)';
  a.tags=[...new Set([...(a.tags||[]),...(b.tags||[])])];
  for(const i of items)if(i.po===x){i.po=k;i.updatedAt=now}
  b.active=false;b.mrg=k;a.updatedAt=now;b.updatedAt=now;c++}
 if(c)save()}
function v65mig(){let c=0;
 for(const i of items.filter(x=>x.list==='focus'&&!x.done&&!x.v65&&V65T[x.id])){const tid='td_'+i.id;
  if(!items.some(x=>x.id===tid)){const t=mk(i.title,'todo',{due:i.due,subs:i.subs,important:i.tags.includes('damage control'),urgent:i.tags.includes('damage control'),topic:i.id,customer:i.customer});t.id=tid;t.updatedAt=Date.now();if(i.notes)t.notes=i.notes;if(i.jid)t.jid=i.jid;items.push(t)}
  i.title=V65T[i.id];i.tags=[];i.due='';delete i.subs;i.top=false;i.v65=2;i.updatedAt=Date.now();c++}
 for(const i of items)if(i.v65===1&&V65T[i.id]&&i.list==='focus'){i.title=V65T[i.id];i.v65=2;i.updatedAt=Date.now();c++}

 const V69P={mvor0n2bdv159:'mvpario003696',mvmrzfi9ps583:'mvgw5ekegfk6o',mve8wcaxz4zdc:'mvgw5ekeu3yrx',mvvpxntccgcbq:'mvgw5ekfe5oq7',mvclmoz0umm3o:'mvgw5ekf9i8bu',mv80tj7e9636n:'mvgw5ekf0osmu'};
 for(const i of items)if(i.list==='focus'&&V69P[i.id]&&!i.poSet){if(!i.po)i.po=V69P[i.id];i.poSet=1;i.updatedAt=Date.now();c++}
 if(c)save()}
const todoRank=i=>(isOver(i)?0:10)+(i.important&&i.urgent?0:i.important?1:i.urgent?2:3);
const todoSort=(a,b)=>todoRank(a)-todoRank(b)||(a.due||'9999').localeCompare(b.due||'9999')||a.created-b.created;
function render(){
 legacyMove();v65mig();v73merge();v79drop();if(typeof fmigrate==='function')fmigrate();
 if(view!=='book'&&view!=='customers')view='book';
 document.body.classList.toggle('bookv',view==='book');document.body.classList.toggle('custv',view==='customers');const bkEl=document.getElementById('book');if(bkEl&&view!=='book')bkEl.hidden=true;
 if(view==='book'){if(typeof renderBook==='function')renderBook();return}
 if(!VIS.includes(view)&&view!=='habits'&&view!=='travel'&&view!=='customers')view='board';
 const flv=false;
 const sg=SEG(view);if(sg==='tasks')tview=view;else if(sg==='habits')hview=view;
 const hv=sg!=='tasks'||view==='board';
 $('#home').hidden=true;$('#board').hidden=view!=='board';document.body.classList.toggle('boardv',view==='board');$('#journal').hidden=true;$('#biz').hidden=true;$('#flow').hidden=true;
 $('#habits').hidden=view!=='habits';$('#travel').hidden=view!=='travel';if(view==='travel'&&typeof renderTravel==='function')renderTravel();['#filters','#count','#list'].forEach(q=>$(q).hidden=hv);if(view==='habits')renderHabits();
 const fv=CAPPED.includes(view);document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.v===(view==='travel'?'travel':sg==='habits'?'habits':(view==='focus'||view==='todo')?'board':view)));
 const sb=$('#sub');sb.hidden=true;sb.classList.toggle('two',sg==='habits');
 sb.innerHTML=sg==='habits'?[['habits','🔥 Habits'],['travel','🧳 Travel']].map(([k,n])=>`<button data-s="${k}" class="${view===k?'on':''}">${n}</button>`).join(''):'';
 const so=sb.querySelector('.on');if(so&&(so.offsetLeft<sb.scrollLeft||so.offsetLeft+so.offsetWidth>sb.scrollLeft+sb.clientWidth))sb.scrollLeft=so.offsetLeft-12;
 const tf=$('#tagFilter').value;
 let L=hv?[]:view==='done'?items.filter(i=>i.done):openIn(view);
 if(tf)L=L.filter(i=>i.tags.includes(tf));
 if(view==='done')L.sort((a,b)=>b.doneAt-a.doneAt);else if(view==='po')L.sort((a,b)=>(a.due||'9999-99-99').localeCompare(b.due||'9999-99-99')||((+b.cm||0)-(+a.cm||0)));else L.sort((a,b)=>(b.top-a.top));
 const f=openIn('focus').length;
 if(view==='focus')$('#count').innerHTML=`${f}/${CAP} topics<button type="button" id="fMode" class="fmode">${fedit?'Done':'Edit'}</button>`;
 else $('#count').textContent=view==='todo'?`${L.length} to do${L.filter(isOver).length?' · '+L.filter(isOver).length+' overdue':''}`:fv?`${openIn(view).length}/${CAP} open`:flv?`${LN[view]} · ${L.length} open`:`${L.length} item(s)`;
 $('#quote').style.display='none';
 $('#add').style.display=(VIS.includes(view)&&view!=='board'&&(view!=='focus'||fedit))?'flex':'none';
 $('#add').classList.toggle('addf-on',view==='focus'&&fedit);document.body.classList.toggle('addf-pad',view==='focus'&&fedit);
 const af=$('#addFocus');if(af)af.hidden=!(view==='focus'&&fedit);
 $('#addInput').placeholder='Quick add to '+(LN[view]||'list')+'…';
 $('#filters').hidden=true;
 if(view==='board'){if(typeof renderBoard==='function')renderBoard();return}if(view==='focus'){renderTopics();return}if(view==='todo'){renderTodo();return}
 let pm=null;$('#list').innerHTML=L.map(i=>`${view==='po'&&(i.due||'').slice(0,7)!==pm?(pm=(i.due||'').slice(0,7),`<li class="mhd">${pm?dmon(i.due):'No date'} · ₹${+L.filter(x=>(x.due||'').slice(0,7)===pm).reduce((a,x)=>a+(+x.cm||0),0).toLocaleString('en-IN',{maximumFractionDigits:2})}L</li>`):''}<li class="${i.top?'top':''}" data-id="${i.id}" style="--stripe:${i.tags[0]?TC[i.tags[0]]:i.top?'#f5c96a':'#8f6bff'}"><button class="chk${i.done?' on':''}" data-a="done" aria-label="${i.done?'Undo':'Done'}">${i.done?'✓':''}</button>
 <div class="body" data-a="edit"><div class="t">${esc(i.title)}${i.done&&typeof hasInsight==='function'&&hasInsight(i.id)?' <span class="insm" title="Has insight">💡</span>':''}</div><div class="m">${i.tags.map(t=>`<span class="tag" style="--c:${TC[t]||'#8f6bff'}">${esc(t)}</span>`).join('')}${i.list==='po'&&(i.cm||i.month)?`<span class="fpo">${[fcm(i.cm),fmon(i.month)].filter(Boolean).join(' · ')}</span> `:''}${i.subs&&i.subs.length?`☑ ${i.subs.filter(s=>s.done).length}/${i.subs.length} `:''}${i.notes?'📝 ':''}${i.jid?'📓 ':''}${i.list==='po'?(i.due?`<span class="fpo">Expected: ${dmon(i.due)}</span>`:''):i.due?`<span class="${isOver(i)?'od':''}">📅 ${i.due}${isOver(i)?' · overdue':''}</span>`:''}${view==='done'?' · '+(LN[i.list]||''):''}</div>${FLOWV.includes(i.list)?stageRibbon(i,true):''}</div>
 ${i.done?(typeof hasInsight==='function'?`<button class="mv ins${hasInsight(i.id)?' has':''}" data-a="insight">${hasInsight(i.id)?'💡':'💡 Insight'}</button>`:''):`<select class="mv" data-mv aria-label="Move to"><option value="">Move ▾</option>${VIS.filter(l=>l!==i.list&&LN[l]).map(l=>`<option value="${l}">→ ${LN[l]}</option>`).join('')}</select>`}</li>`).join('')||'<li class="empty">Nothing here. Clear skies.</li>';
}
const tagChip=t=>t?`<span class="tag" style="--c:${TC[t]||'#8f6bff'}">${esc(t)}</span>`:'';
function renderTopics(){$('#list').innerHTML=openIn('focus').sort(typeof fOrd==='function'?fOrd:(a,b)=>b.top-a.top).map(topicRow).join('')||'<li class="empty">No topics yet.</li>'}
// menu-card rows: customer, principal (+ model if known), end user
const mcKnown=v=>v&&!/^(tbd|\?)$/i.test(String(v).trim())?String(v).trim():'';
const mcCust=i=>(i.title||'').split(' - ')[0].trim()||i.customer||'';
const mcEU=t=>{const p=(t||'').split(' - ');return p.length>2?p[p.length-1].trim():''};
function mcPO(i){const f=i.list==='focus'?i:i.topic&&items.find(x=>x.id===i.topic);return f&&f.po&&items.find(p=>p.id===f.po)||null}
function mcEndUser(i){if(i.eu)return i.eu;const po=mcPO(i);if(po&&po.eu)return po.eu;if(i.list==='todo')return mcEU(i.title);const t=openIn('todo').find(x=>x.topic===i.id);return t&&mcEU(t.title)||po&&mcEU(po.title)||''}
function mcLine(i){const po=mcPO(i),pr=po&&mcKnown(po.principal),md=po&&mcKnown(String(po.model||'').replace(/\s*\([^)]*\)/g,'').trim()),eu=mcEndUser(i);
 return {pr:[pr,md].filter(Boolean).join(' · '),eu}}
const FTYPE=['Damage control','Preventive damage control','Necessary task'],FTYPEC={'Damage control':'#ff6b5e','Preventive damage control':'#ffb547','Necessary task':'#a66bff',PDC:'#ffb547',NS:'#a66bff'};
const FSTAT=['Yet to start','In progress','Done'],FSTATC={'Yet to start':'#8aa0c8','In progress':'#ffb547',Done:'#3ddc84'};
const TAG2FTYPE={'damage control':'Damage control','preventive damage control':'Preventive damage control','necessary task':'Necessary task'};
const FTYPEMAP={PDC:'Preventive damage control',NS:'Necessary task'};
function focusType(i){const ty=FTYPEMAP[i.taskType]||i.taskType;if(FTYPE.includes(ty))return ty;const t=(i.tags||[]).find(x=>TAG2FTYPE[x]);return t?TAG2FTYPE[t]:''}
function focusStatus(i){if(i.done||i.status==='Done')return'Done';return FSTAT.includes(i.status)?i.status:'Yet to start'}
function fsel(opts,cur,empty){return(empty!==undefined?`<option value="">${empty}</option>`:'')+opts.map(o=>`<option value="${esc(o)}"${o===cur?' selected':''}>${esc(o)}</option>`).join('')}
function patchFocus(id,patch){const i=items.find(x=>x.id===id);if(!i)return;
 if('taskType' in patch)i.taskType=patch.taskType;
 if('status' in patch){i.status=patch.status;if(i.status==='Done'){if(!i.done){i.done=true;i.doneAt=Date.now()}i.top=false}else if(i.done){i.done=false;i.doneAt=null}}
 i.updatedAt=Date.now();save();render()}
function topicRow(i){const eu=mcEndUser(i),tg=(i.tags||[]).find(x=>FTAGS.includes(x)),t=(i.title||'').trim();
  const full=eu&&!t.toLowerCase().includes(eu.toLowerCase())?t+' - '+eu:t,ty=focusType(i),st=focusStatus(i);
  const meta=fedit?`<div class="bizm"><select data-ff="taskType" aria-label="Task type" style="--c:${FTYPEC[ty]||'#8aa0c8'}">${fsel(FTYPE,ty,'None')}</select><select data-ff="status" aria-label="Status" style="--c:${FSTATC[st]||'#8aa0c8'}">${fsel(FSTAT,st)}</select></div>`:`<div class="bizm flabs">${ty?`<span class="flab" style="--c:${FTYPEC[ty]}">${esc(ty)}</span>`:''}<span class="flab" style="--c:${FSTATC[st]||'#8aa0c8'}">${esc(st)}</span></div>`;
  return `<li class="ftop mc mc1" data-id="${i.id}"><div class="body"${fedit?' data-a="edit"':''}><div class="mcr">${tg?`<span class="mdot" title="${esc(tg)}"></span>`:''}<b>${esc(full)}</b></div></div>${meta}</li>`}
function todoRow(i){const {pr,eu}=mcLine(i),p=(i.title||'').split(' - '),act=p.length>2?p.slice(1,-1).join(' - '):p.slice(1).join(' - ');
 return `<li class="tdo mc" data-id="${i.id}" style="--stripe:${i.important&&i.urgent?'#ff6b5e':i.important?'#ffb547':i.urgent?'#ff4fb4':'#8f6bff'}"><button class="chk${i.done?' on':''}" data-a="done" aria-label="${i.done?'Undo':'Done'}">${i.done?'✓':''}</button><div class="body" data-a="edit"><div class="mcr"><b>${esc(mcCust(i))}</b>${pr?`<i></i><span>${esc(pr)}</span>`:''}</div>${act?`<div class="mca">${esc(act)}</div>`:''}<div class="mcs">${eu?'👤 '+esc(eu)+' ':''}${i.important?'<span class="mki">Important</span>':''}${i.urgent?'<span class="mku">Urgent</span>':''}${i.due?`<span class="${isOver(i)?'od':''}">📅 ${i.due}${isOver(i)?' · overdue':''}</span>`:''}</div></div></li>`}
function renderTodo(){const L=openIn('todo').sort(todoSort);$('#list').innerHTML=L.map(todoRow).join('')||'<li class="empty">Nothing to do. Clear skies.</li>'}
$('#list').addEventListener('click',e=>{if(e.target.closest('[data-ff]')){e.stopPropagation();return}const a=e.target.closest('[data-a]');if(!a)return;const id=a.dataset.tid||a.closest('li').dataset.id;
 if(a.dataset.a==='po'){return}if(a.dataset.a==='done')toggleDone(id);else if(a.dataset.a==='move')move(id);else if(a.dataset.a==='insight')openInsight(id);else openEdit(id)});
$('#list').addEventListener('change',e=>{const s=e.target.closest('[data-mv]');if(s){move(s.closest('li').dataset.id,s.value);return}const f=e.target.closest('[data-ff]'),row=e.target.closest('[data-id]');if(f&&row){const p={};p[f.dataset.ff]=f.value;patchFocus(row.dataset.id,p)}});
$('#tabs').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(b){view=b.dataset.v;render();scrollTo(0,0)}});
$('#sub').addEventListener('click',e=>{const b=e.target.closest('[data-s]');if(b){view=b.dataset.s;render()}});
$('#tagFilter').onchange=render;
$('#tagFilter').innerHTML+=TAGS.map(t=>`<option>${t}</option>`).join('');
$('#count').addEventListener('click',e=>{if(e.target.closest('#fMode')){fedit=!fedit;render()}});
$('#addType').innerHTML=fsel(FTYPE,'','None');$('#addStatus').innerHTML=fsel(FSTAT,'Yet to start');
$('#add').addEventListener('submit',e=>{e.preventDefault();const extra=view==='focus'?{taskType:$('#addType').value,status:$('#addStatus').value}:{};if(add($('#addInput').value,LN[view]?view:'focus',extra)){$('#addInput').value='';$('#addType').value='';$('#addStatus').value='Yet to start'}});
$('#tagBox').innerHTML+=TAGS.map(t=>`<label style="--c:${TC[t]}"><input type="checkbox" name="tag" value="${t}"><span>${t}</span></label>`).join('');

// ===== habits (separate key) =====
const HKEY='heymurph.habits.v1',HCOL=['#ff8a3d','#2fd3e0'];
function hload(){try{const h=JSON.parse(localStorage.getItem(HKEY));if(h&&Array.isArray(h.habits))return h}catch(e){}return{habits:[{name:'Habit 1',color:HCOL[0],days:{}},{name:'Habit 2',color:HCOL[1],days:{}}]}}
let H=hload();const hsave=()=>localStorage.setItem(HKEY,JSON.stringify(H));
const dAgo=n=>istAdd(today(),-n);
const hoff=(h,d)=>!!(h.dl&&h.log&&h.log[d]&&!h.log[d].del&&['hol','leave','office'].includes(h.log[d].type)&&!h.days[d]);
function hstats(h){let cur=0;let n=h.days[dAgo(0)]||hoff(h,dAgo(0))?0:1;for(let g=0;g<400;g++){const d=dAgo(n);if(h.days[d])cur++;else if(!hoff(h,d))break;n++}
 const ks=Object.keys(h.days).filter(k=>h.days[k]).sort();let best=0,run=0,prev=null;
 for(const k of ks){let p=false;if(prev){let x=new Date(prev+'T00:00');for(let g=0;g<60;g++){x.setDate(x.getDate()+1);const xd=new Date(x-x.getTimezoneOffset()*6e4).toISOString().slice(0,10);if(xd===k){p=true;break}if(!hoff(h,xd))break}}run=p?run+1:1;best=Math.max(best,run);prev=k}
 let c=0,tot=0;for(let i=0;i<30;i++){const d=dAgo(i);if(hoff(h,d))continue;tot++;if(h.days[d])c++}return{cur,best,pct:tot?Math.round(c/tot*100):0}}
function strip(h,hi){let o='';for(let i=29;i>=0;i--){const x=(29-i)*11,on=h.days[dAgo(i)],ed=i<7;
 o+=`<rect x="${x}" y="0" width="9" height="28" rx="2.5" fill="${on||hoff(h,dAgo(i))?h.color:'rgba(255,255,255,.07)'}" ${ed?`data-h="${hi}" data-d="${dAgo(i)}" class="ed${i===0?' td':''}"`:''}><title>${dAgo(i)}</title></rect>`}
 return `<svg viewBox="0 0 329 28" class="strip" role="img" aria-label="30 day history">${o}</svg><div class="sl"><span>30 days ago</span><span>tap last 7 to edit</span><span>today</span></div>`}
function weekly(){const W=8,w=300,hh=90;let bars='',lab='';
 for(let k=W-1;k>=0;k--){const x=(W-1-k)*(w/W);H.habits.forEach((h,j)=>{let c=0;for(let i=0;i<7;i++)if(h.days[dAgo(k*7+i)])c++;const bh=c/7*(hh-14);
  bars+=`<rect x="${x+6+j*15}" y="${hh-12-bh}" width="13" height="${Math.max(bh,1.5)}" rx="3" fill="${h.color}"><title>${esc(h.name)}: ${c}/7</title></rect>`});
  lab+=`<text x="${x+20}" y="${hh}" text-anchor="middle">${k?'-'+k+'w':'now'}</text>`}
 return `<svg viewBox="0 0 ${w} ${hh+2}" class="wk" role="img" aria-label="Weekly completion">${[0,.5,1].map(f=>`<line x1="0" x2="${w}" y1="${hh-12-f*(hh-14)}" y2="${hh-12-f*(hh-14)}"/>`).join('')}${bars}${lab}</svg>`}
function hdlFix(){const on=H.habits.map((h,i)=>h.dl?i:-1).filter(i=>i>=0);if(on.length<2)return;const keep=on.find(i=>/duty/i.test(H.habits[i].name))??on[0];on.forEach(i=>{if(i!==keep)delete H.habits[i].dl});H.updatedAt=Date.now();hsave()}
function renderHabits(){hdlFix();const t=dAgo(0);$('#habits').innerHTML='<div class="bizh">Habits</div>'+H.habits.map((h,i)=>{const on=h.days[t],lg=h.dl&&h.log&&h.log[t]&&!h.log[t].del&&h.log[t].type?dlName(h.log[t].type):'';
 return `<div class="hcard" style="--c:${h.color}"><div class="hhead"><span class="hname static">${esc(h.name)}</span></div>
 <button class="hbig${on?' on':''}" data-ht="${i}">${h.dl?(on?'✓ Logged today':'Log today')+(lg?' · '+lg:''):(on?'✓ Done today':'Mark today done')}</button></div>`}).join('')||'<div class="empty">No habits yet.</div>'}
$('#habits').addEventListener('click',e=>{if(e.target.closest('.dlp,.dltg'))return;const b=e.target.closest('[data-ht],[data-hn],[data-d]');if(!b)return;
 if(b.dataset.hn){const h=H.habits[b.dataset.hn],n=prompt('Habit name',h.name);if(n&&n.trim())h.name=n.trim().slice(0,40)}
 else if(!htick(+(b.dataset.ht??b.dataset.h),b.dataset.d||dAgo(0)))return;
 hsave();renderHabits()});
// v80: month habit tracker grid (tick habits only; the day-log habit is a typed log and stays on its own card). Cells reuse htick so they sync.
let hgM=dAgo(0).slice(0,7);
function hgrid(){const[y,m]=hgM.split('-').map(Number),n=new Date(y,m,0).getDate(),t=dAgo(0),HB=H.habits.map((h,i)=>[h,i]).filter(([h])=>!h.dl),pd=d=>hgM+'-'+String(d).padStart(2,'0');
 const ml=new Date(y,m-1,1).toLocaleDateString('en-IN',{month:'long',year:'numeric'}),cur=hgM===t.slice(0,7);let hd='<th class="h">Habit</th>';for(let d=1;d<=n;d++)hd+=`<th class="${pd(d)===t?'today':''}">${d}</th>`;hd+='<th class="s">Done</th>';
 const rows=HB.map(([h,i])=>{let c=0,r=`<td class="h" style="color:${h.color}">${esc(h.name)}</td>`;for(let d=1;d<=n;d++){const k=pd(d),on=!!h.days[k];if(on)c++;r+=`<td class="${k===t?'today':''}">${k>t?'<span class="hgf"></span>':`<button class="hgc${on?' on':''}" data-h="${i}" data-d="${k}" style="--c:${h.color}" aria-label="${esc(h.name)} ${k}">${on?'✓':''}</button>`}</td>`}return `<tr>${r}<td class="s">${c}/${n}</td></tr>`}).join('');
 return `<div class="hcard hgc0" style="--c:#2fd3e0"><div class="hhead"><span class="hname static">Habit tracker</span><span class="hgnav"><button data-hgm="-1" aria-label="Previous month">‹</button><b>${ml}</b><button data-hgm="1" aria-label="Next month"${cur?' disabled':''}>›</button></span></div><div class="hgs"><table class="hgt"><tr>${hd}</tr>${rows||`<tr><td class="h">No tick habits</td></tr>`}</table></div></div>`}
$('#habits').addEventListener('click',e=>{const b=e.target.closest('[data-hgm]');if(!b)return;e.stopPropagation();const[y,m]=hgM.split('-').map(Number),x=new Date(y,m-1+(+b.dataset.hgm),1);hgM=x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0');if(hgM>dAgo(0).slice(0,7))hgM=dAgo(0).slice(0,7);renderHabits()},true);
{const _hgR=renderHabits;renderHabits=function(){_hgR.apply(this,arguments);const s=document.querySelector('.hgs'),c=s&&s.querySelector('th.today');if(c)s.scrollLeft=Math.max(0,c.offsetLeft-s.clientWidth/2)}}
// tick/untick a habit day (shared by Habits and Home); a day-log habit opens the day log instead of ticking. Returns false if the dialog was opened.
function htick(i,d){const h=H.habits[i];if(h.dl&&!h.days[d]){dlOpen(i,d);return false}h.days[d]=h.days[d]?0:1;h.ts=h.ts||{};h.ts[d]=Date.now();return true}
let editing=null;
let esubs=[];
function drawSubs(){$('#eSubs').innerHTML=esubs.map((s,k)=>`<div class="fsub"><input type="checkbox" data-si="${k}"${s.done?' checked':''}><span class="${s.done?'dn':''}">${esc(s.t)}</span><button type="button" data-sd="${k}" aria-label="Delete">✕</button></div>`).join('')}
(function(){const f=$('#editForm'),n=f.notes.closest('label');const po=document.createElement('div');po.id='ePo';po.className='fpog';po.innerHTML='<label>Expected CM (₹ lakh)<input name="cm" type="number" step="0.01" min="0" inputmode="decimal" placeholder="e.g. 2.5"></label><label>Expected month<input name="month" type="month"></label>';
 const sb=document.createElement('div');sb.id='eSubBox';sb.innerHTML='<div class="fsl">Sub-tasks</div><div id="eSubs"></div><div class="fsadd"><input id="eSubIn" placeholder="Add sub-task…"><button type="button" id="eSubBtn">+</button></div>';
 const td=document.createElement('div');td.id='eTodo';td.className='etd';td.innerHTML='<label class="row"><input type="checkbox" name="imp"> Important</label><label class="row"><input type="checkbox" name="urg"> Urgent</label>';
 const ls=document.createElement('label');ls.id='eListL';ls.innerHTML='List<select name="list">'+VIS.filter(l=>LN[l]).map(l=>`<option value="${l}">${LN[l]}</option>`).join('')+'</select>';
 f.title.closest('label').after(ls);ls.after(po);po.after(td);n.before(sb);
 const addS=()=>{const v=$('#eSubIn').value.trim();if(!v)return;esubs.push({t:v,done:false});$('#eSubIn').value='';drawSubs()};
 $('#eSubBtn').onclick=addS;$('#eSubIn').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();addS()}};
 $('#eSubs').onclick=e=>{const d=e.target.closest('[data-sd]');if(d){esubs.splice(+d.dataset.sd,1);drawSubs()}};
 $('#eSubs').onchange=e=>{const c=e.target.closest('[data-si]');if(c){esubs[+c.dataset.si].done=c.checked;drawSubs()}};
 f.list.onchange=()=>{po.hidden=f.list.value!=='po';dueMode(f,f.list.value==='po');editMode(f,f.list.value)}})();
function editMode(f,l){const fo=l==='focus';$('#eTodo').hidden=l!=='todo';$('#tagBox').hidden=l==='todo';f.top.closest('label').hidden=true;
 f.due.closest('label').hidden=fo;f.notes.closest('label').hidden=fo;$('#eSubBox').hidden=fo;$('#eListL').hidden=fo;
 let lk=$('#eLinks');if(!lk){lk=document.createElement('fieldset');lk.id='eLinks';lk.className='elk';$('#tagBox').after(lk)}lk.hidden=!fo;let pw=$('#ePoL');if(!pw){pw=document.createElement('label');pw.id='ePoL';pw.innerHTML='PO card<select name="pocard"></select>';$('#tagBox').before(pw)}pw.hidden=true;if(fo){const cur=editing&&editing.po||'';f.pocard.innerHTML='<option value="">— none —</option>'+items.filter(p=>p.list==='po'&&!p.done&&!p.deleted&&(p.active!==false||p.id===cur)).sort((a,b)=>a.title.localeCompare(b.title)).map(p=>`<option value="${p.id}"${p.id===cur?' selected':''}>${esc(p.title)}</option>`).join('')}
 if(fo){const T=openIn('todo').sort(todoSort),me=editing&&editing.id,lnk=T.filter(t=>t.topic===me),fr=T.filter(t=>t.topic!==me);
  lk.innerHTML='<legend>Linked to-dos</legend>'+lnk.map(t=>`<label class="row"><input type="checkbox" name="lk" value="${t.id}" checked> ${esc(t.title)}</label>`).join('')+(fr.length?`<select id="eLkAdd"><option value="">+ Link a to-do</option>${fr.map(t=>`<option value="${t.id}">${esc(t.title)}</option>`).join('')}</select>`:'');
  const ad=$('#eLkAdd');if(ad)ad.onchange=()=>{const o=ad.selectedOptions[0];if(!ad.value)return;const l=document.createElement('label');l.className='row';l.innerHTML=`<input type="checkbox" name="lk" value="${ad.value}" checked> ${esc(o.textContent)}`;ad.before(l);o.remove();ad.value=''}}
 f.querySelectorAll('[name=tag]').forEach(c=>{c.closest('label').hidden=l==='focus'&&!FTAGS.includes(c.value)});
 let st=$('#eStage');if(!st){st=document.createElement('div');st.id='eStage';$('#eListL').after(st)}
 const fl=l==='del'||l==='pay';st.hidden=!fl;if(fl){const it=editing||{};st.innerHTML=stagePicker(it)+`<label>Next action<input name="nxt" value="${esc(it.nxt||'')}"></label>`}else st.innerHTML='';
}
function dueMode(f,po){const v=f.due.value;if(po===(f.due.type==='month'))return;f.due.type=po?'month':'date';f.due.value=po?v.slice(0,7):v?v+'-01':'';$('#eDueL').textContent=po?'Expected close month':'Due'}
function editItem(id){editing=items.find(x=>x.id===id);const f=$('#editForm');f.title.value=editing.title;f.due.type='date';$('#eDueL').textContent='Due';f.due.value=editing.due;dueMode(f,editing.list==='po');f.top.checked=editing.top;f.notes.value=editing.notes||'';
 f.list.value=editing.list;f.cm.value=editing.cm||'';f.month.value=editing.month||'';$('#ePo').hidden=true;esubs=JSON.parse(JSON.stringify(editing.subs||[]));drawSubs();$('#eSubIn').value='';
 f.querySelectorAll('[name=tag]').forEach(c=>c.checked=editing.tags.includes(c.value));f.imp.checked=!!editing.important;f.urg.checked=!!editing.urgent;editMode(f,editing.list);$('#edit').showModal()}
$('#edit').addEventListener('close',()=>{const r=$('#edit').returnValue,f=$('#editForm'),i=editing;if(!i)return;editing=null;
 if(r==='delete'){if(confirm('Delete "'+i.title+'"?')){items=items.filter(x=>x!==i);save();render()}return}
 if(r!=='save')return;
 if(f.list.value!==i.list&&i.list!=='focus'){if(!i.done&&!canIn(f.list.value))return;i.list=f.list.value;if(i.list!=='focus')i.top=false}
 if(esubs.length||i.subs)i.subs=esubs;if(i.list==='todo'){i.important=f.imp.checked;i.urgent=f.urg.checked}if(i.list==='focus'){const on=new Set([...f.querySelectorAll('[name=lk]:checked')].map(c=>c.value)),now=Date.now();for(const t of openIn('todo')){if(on.has(t.id)&&t.topic!==i.id){t.topic=i.id;t.updatedAt=now}else if(!on.has(t.id)&&t.topic===i.id){t.topic='';t.updatedAt=now}}}if(i.list==='po'){if(f.cm.value||i.cm)i.cm=f.cm.value;if(f.month.value||i.month)i.month=f.month.value}
 if(f.stage){if(applyStagePick(i,f.stage.value))i.updatedAt=Date.now()}
 if(f.nxt&&(f.nxt.value.trim()||i.nxt)){const nv=f.nxt.value.trim();if((i.nxt||'')!==nv)i.updatedAt=Date.now();i.nxt=nv}
 if(f.top.checked&&!i.top){if(i.list!=='focus'||i.done)toast('Top priority only applies to open Focus items.');else if(items.filter(x=>x.top&&!x.done).length>=TOPCAP)toast('Max 3 top priority items.');else i.top=true}else if(!f.top.checked)i.top=false;
 i.title=f.title.value.trim()||i.title;i.due=f.due.type==='month'?(!f.due.value?'':(i.due||'').slice(0,7)===f.due.value?i.due:f.due.value+'-01'):f.due.value;if(f.notes.value.trim()||i.notes)i.notes=f.notes.value;i.tags=[...f.querySelectorAll('[name=tag]:checked')].map(c=>c.value);save();render()});
// export/import
function toMd(){const sec=(n,l)=>`## ${n}\n`+items.filter(i=>i.list===l).map(i=>`- [${i.done?'x':' '}] ${i.title.replace(/\[/g,'(').replace(/\]/g,')')}`+(i.tags.length?` [tags: ${i.tags.join(', ')}]`:'')+(i.due?` [due: ${i.due}]`:'')+(i.top?' [top]':'')).join('\n');
 return `# Hey Murph Export\n\n`+Object.keys(LN).map(l=>sec(l==='focus'?'Focus List':LN[l],l)).join('\n\n')+'\n'}
function parseMd(txt){let list=null;const out=[];for(const line of txt.split(/\r?\n/)){const h=line.match(/^#{1,6}\s*(.+)/);if(h){const n=h[1].toLowerCase();list=n.includes('focus')?'focus':n.includes('next')?'next':n.includes('radar')?'radar':n.includes('cold')?'cold':n.includes('po funnel')?'po':n.includes('delivery')?'del':n.includes('payment')?'pay':list;continue}
 const m=line.match(/^\s*[-*]\s*\[( |x|X)\]\s*(.+)$/);if(!m||!list)continue;let rest=m[2];const o={done:m[1]!==' '};
 rest=rest.replace(/\s*\[(tags|due|customer):\s*([^\]]*)\]/gi,(_,k,v)=>{k=k.toLowerCase();if(k==='tags')o.tags=v.split(',').map(s=>s.trim().toLowerCase());else o[k]=v.trim();return''}).replace(/\s*\[top\]/i,()=>{o.top=true;return''}).trim();
 if(rest)out.push(mk(rest,list,o))}return out}
function merge(newItems){let moved=0;for(const i of newItems){if(CAPPED.includes(i.list)&&!i.done&&openIn(i.list).length>=CAP){i.list='cold';i.top=false;moved++}
 if(i.top&&items.filter(x=>x.top&&!x.done).length>=TOPCAP)i.top=false;items.push(i)}save();render();toast(`Imported ${newItems.length}`+(moved?`; ${moved} sent to Cold Storage (Focus full)`:''))}
async function share(name,text,type){const file=new File([text],name,{type});
 try{if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:name});return}}catch(e){if(e.name==='AbortError')return}
 const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
$('#menuBtn').onclick=()=>$('#menu').showModal();
$('#menu').addEventListener('close',()=>{const r=$('#menu').returnValue,d=today();
 if(r==='md')share(`hey-murph-${d}.md`,toMd(),'text/markdown');
 if(r==='json')share(`hey-murph-backup-${d}.json`,JSON.stringify({app:'hey-murph',version:1,exported:new Date().toISOString(),items,habits:H,journal:typeof J!=='undefined'?J:[],flow:typeof F!=='undefined'?F:[],meta:typeof META!=='undefined'?META:undefined,businessJournal:typeof BJ!=='undefined'?BJ:[]},null,1),'application/json');
 if(r==='importJson')$('#fileIn').click();if(r==='importMd'){$('#pasteText').value='';$('#paste').showModal()}});
$('#paste').addEventListener('close',()=>{if($('#paste').returnValue==='ok'){const n=parseMd($('#pasteText').value);n.length?merge(n):toast('No items found in Markdown.')}});
$('#fileIn').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const d=JSON.parse(await f.text());const arr=Array.isArray(d)?d:d.items;if(!Array.isArray(arr))throw 0;
 if(!confirm(`Replace all current data with ${arr.length} items from backup?`))return;items=arr.map(x=>Object.assign(mk(x.title||'',LN[x.list]?x.list:'focus',x),{id:x.id||uid(),created:x.created||Date.now(),doneAt:x.doneAt||null},Array.isArray(x.subs)?{subs:x.subs}:{},x.cm?{cm:x.cm}:{},x.month?{month:x.month}:{},x.notes?{notes:String(x.notes)}:{},x.jid?{jid:x.jid}:{}));if(d&&Array.isArray(d.journal)&&typeof jImport==='function')jImport(d.journal);if(d&&d.habits&&Array.isArray(d.habits.habits)){H=d.habits;hsave()}if(d&&d.meta&&typeof META!=='undefined'){META=d.meta;msave()}if(d&&Array.isArray(d.flow)&&typeof F!=='undefined'){F=d.flow;fsave()}if(d&&Array.isArray(d.businessJournal)&&typeof bjImport==='function')bjImport(d.businessJournal);save();render();toast('Backup restored')}catch(_){toast('Not a valid Hey Murph backup.')}};
const QUOTES=[
"Life is a trade-off. Choose what you trade, and what you get for it. Trade wisely.",
"Your focus is like a boat with only ten seats. Choose who sits there carefully.",
"First stop the damage in front of you. Then make sure it doesn't happen again.",
"Not now doesn't mean never. Cold Storage is where good tasks wait.",
"Your list works for you. You don't work for your list.",
"Win one small thing now. It powers the next big thing.",
"Chaos and calm are both options. The choice is yours.",
"Busy isn't progress. Direction is.",
"Ignoring a small leak today will make you fight a flood tomorrow. Small misses grow into big storms, so catch them early.",
"Be the shark that keeps others moving and alive."];
let qi=(Math.floor(Date.now()/864e5)+Math.floor(Math.random()*QUOTES.length))%QUOTES.length;
function showQuote(){const b=$('#qText');b.classList.remove('in');void b.offsetWidth;b.textContent=QUOTES[qi];$('#quote').style.setProperty('--h',(qi*47)%360);b.classList.add('in')}
function nextQuote(){qi=(qi+1)%QUOTES.length;showQuote()}
$('#quote').addEventListener('click',nextQuote);$('#quote').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();nextQuote()}});
function greet(){const d=new Date(),h=d.getHours();$('#greet').textContent=(h<5?'Good night':h<12?'Good morning':h<17?'Good afternoon':'Good evening')+', sir';
 $('#dateLine').innerHTML=esc(d.toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'}))+'<span class="tagl"> · One mind. One target.</span>'}
const APPV='v100b';$('#appVer').textContent=APPV;greet();showQuote();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();
render();

// v71: read-only view for Focus topics and To do items (like PO); Edit opens the edit screen.
function openEdit(id){const i=items.find(x=>x.id===id);if(i&&(i.list==='focus'||i.list==='todo'||i.list==='del'||i.list==='pay'))openView(id);else editItem(id)}
function openView(id){const i=items.find(x=>x.id===id);if(!i)return;let d=$('#tView');if(!d){d=document.createElement('dialog');d.id='tView';d.className='poed';document.body.appendChild(d);
  d.addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;const k=b.dataset.v,x=b.dataset.x;if(k==='close')d.close();else if(k==='edit'){d.close();editItem(x)}else if(k==='done'){d.close();toggleDone(x)}else if(k==='po'){d.close();openPO(x)}else if(k==='open')openView(x)})}
 const row=(n,v)=>`<div class="pdr"><small>${n}</small><div>${v||'<span class="pbl">—</span>'}</div></div>`;let h=`<div class="pdh">${esc(i.title)}</div>`;
 if(i.list==='focus'){const t=(i.tags||[]).find(x=>FTAGS.includes(x)),po=i.po&&items.find(p=>p.id===i.po),td=openIn('todo').filter(x=>x.topic===i.id).sort(todoSort);
  h+=`<div class="pdg">${row('Tag',t?tagChip(t):'')}${row('PO card',po?`<a class="fpo" data-v="po" data-x="${po.id}">${esc(po.title)} ›</a>`:'')}</div>
  <div class="jlab">To do</div>${td.map(x=>`<div class="ftd" data-v="open" data-x="${x.id}">${esc(x.title)}</div>`).join('')||'<div class="pbl">None linked</div>'}`}
 else if(i.list==='todo'){const tp=i.topic&&items.find(x=>x.id===i.topic&&x.list==='focus'),ss=subsOf(i);
  h+=`<div class="pdg">${row('Important',i.important?'<span class="mki">Important</span>':'')}${row('Urgent',i.urgent?'<span class="mku">Urgent</span>':'')}${row('Due',i.due?`<span class="${isOver(i)?'od':''}">${esc(i.due)}${isOver(i)?' · overdue':''}</span>`:'')}${row('Focus topic',tp?`<a class="fpo" data-v="open" data-x="${tp.id}">${esc(tp.title)}</a>`:'')}</div>
  ${ss.length?`<div class="jlab">Sub-tasks</div>${ss.map(x=>`<div class="ftd">${x.done?'☑':'☐'} ${esc(x.t)}</div>`).join('')}`:''}${(i.notes||'').trim()?`<div class="jlab">Notes</div><div class="pdn">${esc(i.notes)}</div>`:''}`}
 else{h+=stageRibbon(i,false)+((i.notes||'').trim()?`<div class="jlab">Notes</div><div class="pdn">${esc(i.notes)}</div>`:'')}
 h+=`<div class="btns"><button type="button" data-v="close">Close</button>${i.list==='todo'?`<button type="button" data-v="done" data-x="${i.id}">${i.done?'Undo done':'Done'}</button>`:''}<button type="button" class="primary" data-v="edit" data-x="${i.id}">Edit</button></div>`;
 d.innerHTML=h;if(!d.open)d.showModal()}
