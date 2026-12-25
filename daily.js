'use strict';
// ===== v100l draft: Hey Murph Daily — a read-only newspaper built from the app's own book data (meta.book.d). =====
// Official work only. Done/ticked lines are never shown. Nothing here writes to the data.
const HD_FY_END='2027-03-30';
const HD_Q=(()=>{const q=new URLSearchParams(location.search).get('daily');return /^\d{4}-\d{2}-\d{2}$/.test(q||'')?q:null})();
const hdEd=()=>HD_Q||today();
const hdDayDiff=(a,b)=>Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/864e5);
const hdDate=D=>new Date(D+'T12:00:00Z');
const hdLong=D=>hdDate(D).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const hdDayMonth=D=>hdDate(D).toLocaleDateString('en-GB',{day:'numeric',month:'long',timeZone:'UTC'});
const hdWeekday=D=>hdDate(D).toLocaleDateString('en-GB',{weekday:'long',timeZone:'UTC'});
const hdNum=n=>['no','one','two','three','four','five','six','seven','eight','nine','ten'][n]||String(n);
const hdCap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const hdJoin=(a,sep=', ')=>a.length<=1?(a[0]||''):a.slice(0,-1).join(sep)+(sep===', '?' and ':(a.length>2?'; and ':(sep===' '?'; and ':' and ')))+a[a.length-1];
const hdList=a=>hdJoin(a,a.some(x=>x.includes(', '))||a.length>=5?'; ':', ');
const hdNorm=s=>String(s||'').replace(/\s+/g,' ').trim();
const hdLc=w=>/^[A-Z][a-z]/.test(w)?w.charAt(0).toLowerCase()+w.slice(1):w;
function hdDetail(d){d=hdNorm(d).replace(/\s*\?\s*$/,'').replace(/\s*&\s*/g,' and ');if(!d)return '';
 const k=d.toLowerCase().replace(/[.]+$/,'');
 if(k==='visit required')return 'where a visit is required';
 if(k==='visit required and senthil')return 'where a visit is required, and Senthil';
 if(k==='feedback and next action')return 'on feedback and the next action';
 if(k==='purchase contact')return 'on the purchase contact';
 if(k==='issuance date')return 'on the issuance date';
 if(k==='issuance plan')return 'on the issuance plan';
 if(k==='purchase plan')return 'on the purchase plan';
 if(k==='next action')return 'on the next action';
 if(k==='delivery')return 'on delivery';
 return 'on '+hdLc(d)}
function hdPhrase(t){let s=hdNorm(t);
 s=s.replace(/\bAcess\b/g,'Access').replace(/\bcoloumn\b/gi,'column').replace(/\bnpol\b/gi,'NPOL').replace(/\bgem\b/gi,'GeM').replace(/\bDr\.\s*/g,'Dr ').replace(/\btempos\b/g,'Tempos').replace(/\bsasi kumar\b/gi,'Sasi Kumar').replace(/\blpse\b/gi,'LPSE');
 if(/^check with\b/i.test(s))s=s.charAt(0).toLowerCase()+s.slice(1);
 // "Name - detail - detail" → "Name, on detail and the detail". Name parts joined by a hyphen ("NIT C- Pario", "LGCG - Tempos") stay in the name.
 const parts=s.split(/\s+-\s*|\s*-\s+/).map(x=>x.replace(/[,;]\s*$/,'').trim()).filter(Boolean);
 if(parts.length<2)return parts[0]||'';
 const isDet=x=>/^(purchase|issuance|delivery|feedback|next|visit|follow|status|plan|closure)\b/i.test(x);
 let i=1;while(i<parts.length&&!isDet(parts[i]))i++;
 const name=parts.slice(0,i).join(' '),rest=parts.slice(i);
 if(!rest.length)return name;
 let det=rest.map(hdDetail);
 if(det.length>1&&det.every(x=>x.startsWith('on ')))det=[det[0],'and '+det.slice(1).map(x=>x.slice(3)).join(' and the ')];
 return name+', '+(det.length===2&&det[1].startsWith('and ')?det[0]+' '+det[1]:det.join(', '))}
function hdTask(t,inf){const s=hdPhrase(t).replace(/, on /g,', ');return inf&&/^(check|follow up)\b/i.test(s)?'to '+s.charAt(0).toLowerCase()+s.slice(1):s}
function hdOpen(key){const e=bD()[key];const a=e&&Array.isArray(e.b)?e.b:[];return a.filter(x=>x&&!x.done&&hdNorm(x.t)).map(x=>hdNorm(x.t))}
// Extra tasks noted by Kannan outside Hey Murph. Shown in the newspaper only, on that edition's date; never written to the data.
const HD_EXTRA={'2026-12-24':['Follow up with Schwing Stetter Chinraj']};
function hdDayTasks(D){const e=bD()[D];const a=e&&Array.isArray(e.tdy)?e.tdy:[];const T=a.filter(x=>x&&!x.done&&hdNorm(x.t)).map(x=>hdNorm(x.t));
 const seen=new Set(T.map(t=>t.toLowerCase().replace(/[.\s]+$/,'')));
 (HD_EXTRA[D]||[]).forEach(t=>{if(!seen.has(t.toLowerCase().replace(/[.\s]+$/,'')))T.push(t)});return T}
function hdJournal(D){const d=bD(),keys=Object.keys(d).filter(k=>/^\d{4}-\d{2}-\d{2}$/.test(k)&&k<D).sort().reverse();
 for(const k of keys){const e=d[k]||{};const out=[];
  if(Array.isArray(e.jl))e.jl.forEach(j=>{if(j&&hdNorm(j.t))out.push(hdNorm(j.t))});
  if(!out.length&&hdNorm(e.jnl))out.push(hdNorm(e.jnl).replace(/^-\s*/,''));
  if(out.length)return{date:k,items:out}}
 return null}
function hdData(D){return{D,tasks:hdDayTasks(D),focus:hdOpen('tk-focus'),dc:hdOpen('tk-dc'),pdc:hdOpen('tk-pdc'),nt:hdOpen('tk-nt'),jr:hdJournal(D),left:hdDayDiff(D,HD_FY_END)}}
function hdCountPhrase(n){const end=`${hdDayMonth(HD_FY_END)} ${HD_FY_END.slice(0,4)}`;return n>0?`There are ${n} ${n===1?'day':'days'} to the financial year ending on ${end}`:n===0?`Today is the financial year ending, ${end}`:`The financial year ended on ${end}`}
function hdHead(x){const W=hdWeekday(x.D),n=x.tasks.length;
 if(n===0)return `No tasks are written yet for ${W}'s official work`;
 if(n===1)return `One task leads ${W}'s official work`;
 return `${hdCap(hdNum(n))} tasks lead ${W}'s official work`}
function hdLead(x){const W=hdWeekday(x.D),p=[],T=x.tasks.map(t=>hdTask(t).replace(/^Follow up\b/,'follow up'));
 const X=(HD_EXTRA[x.D]||[]).map(t=>hdNorm(t).replace(/[.\s]+$/,'').toLowerCase());
 const base=x.tasks.filter(t=>!X.includes(hdNorm(t).replace(/[.\s]+$/,'').toLowerCase())).length, extra=T.length-base;
 if(T.length&&extra)p.push(`${W}'s official work has ${hdNum(T.length)} tasks: ${T.length===2?T.join(', and '):T.length>2?T.slice(0,-1).join(', ')+', and '+T[T.length-1]:T[0]}.`);
 else if(T.length)p.push(`${W}'s day page in Hey Murph lists ${hdNum(T.length)} ${T.length===1?'task':'tasks'}: ${T.length===2?T.join(', and '):hdJoin(T)}.`);
 else p.push(`${W}'s day page in Hey Murph has no open tasks written yet.`);
 const f=x.focus.length,dc=x.dc.length;
 const fl=f?`${hdNum(f)} ${f===1?'topic is':'topics are'} open on the Focus List`:'the Focus List has nothing open';
 const dl=dc?`Damage Control now has ${hdNum(dc)} open ${dc===1?'item':'items'}`:'Damage Control has nothing open';
 p.push(`${T.length?'Alongside them,':'Meanwhile,'} ${fl}, and ${dl}.`);
 if(x.left>=0)p.push(hdCountPhrase(x.left)+'.');
 return p.join(' ')}
function hdTasks(x){const dm=`${hdWeekday(x.D)}, ${hdDayMonth(x.D)}`,T=x.tasks.map(hdPhrase),n=T.length;
 if(!n)return `No open tasks are written for ${dm}.`;
 if(n===1)return `One task is written for ${dm}. It is ${T[0]}. It is not ticked yet.`;
 const I=x.tasks.map(t=>hdTask(t,true));
 if(n===2)return `Two tasks are written for ${dm}. One is ${I[0]}. The other is ${I[1]}. Neither is ticked yet.`;
 if(n===3)return `Three tasks are written for ${dm}. One is ${I[0]}. Another is ${I[1]}. The third is ${I[2]}. None is ticked yet.`;
 return `${hdCap(hdNum(n))} tasks are written for ${dm}. They are ${hdList(I)}. None is ticked yet.`}
function hdFocus(x){const F=x.focus.map(hdPhrase),n=F.length;
 if(!n)return 'Nothing is open on the Focus List.';
 if(n===1)return `One topic is open on the Focus List. It is ${F[0]}.`;
 if(n<=4)return `${hdCap(hdNum(n))} topics are open on the Focus List. They are ${hdList(F)}.`;
 return `${hdCap(hdNum(n))} topics are open on the Focus List. They are ${hdJoin(F.slice(0,4),'; ')}. The list continues with ${hdJoin(F.slice(4),'; ')}.`}
function hdDC(x){const A=x.dc.map(hdPhrase),n=A.length;
 if(!n)return 'No Damage Control item is open.';
 if(n===1)return `One Damage Control item is still open: ${A[0]}.`;
 return `${hdCap(hdNum(n))} Damage Control items are still open: ${hdList(A)}.`;}
function hdPdcPhrase(t){let s=hdNorm(t).replace(/\bDr\.\s*/g,'Dr ').replace(/\bgem\b/gi,'GeM').replace(/\btempos\b/gi,'Tempos').replace(/\bicar\b/gi,'ICAR').replace(/\bcicr\b/gi,'CICR');
 let m=s.match(/^(.*?status update) on (?:the )?(offline|GeM) tender\s*-\s*(.+)$/i);
 if(m)return hdLc(m[1]).replace(/\bStatus\b/g,'status').replace(/\bUpdate\b/g,'update')+' on the '+(m[2]==='offline'?'offline':'GeM')+' tender for '+m[3];
 return s.replace(/\s*-\s*/g,' ').replace(/\bFeedback\b/g,'feedback')}
function hdPDC(x){const A=x.pdc.map(t=>{const s=hdPdcPhrase(t);return /^(the|a|an)\b/i.test(s)||!/status update/i.test(s)?s:'the '+(/^[A-Z][a-z]/.test(s)?s.charAt(0).toLowerCase()+s.slice(1):s)}),n=A.length;
 if(!n)return 'No Preventive Damage Control item is open.';
 if(n===1)return `One Preventive Damage Control item remains open. It is ${A[0]}.`;
 return `${hdCap(hdNum(n))} Preventive Damage Control items remain open. They are ${A.length>2?A.slice(0,-1).join(', ')+', and '+A[A.length-1]:hdJoin(A)}.`}
function hdNT(x){const A=x.nt.map(t=>hdPhrase(t).replace(/^Anna univ\b/i,'Anna University').replace(/^Anna University inquiry medical physics$/i,'Anna University inquiry, medical physics')),n=A.length;
 if(!n)return 'No Necessary item is open.';
 if(n===1)return `One Necessary item is open: ${A[0]}.`;
 return `${hdCap(hdNum(n))} Necessary items are open: ${n===2&&A[1].includes(', ')?A[0]+', and '+A[1]:hdList(A)}.`}
function hdJr(x){if(!x.jr)return 'No journal note has been written yet.';
 const W=hdWeekday(x.jr.date),Q=x.jr.items.map(t=>`“${esc(t.replace(/[\s.]*$/,''))}”`);
 if(Q.length===1)return `${W}'s journal note reads: ${Q[0]}.`;
 return `${W}'s journal notes read: ${hdJoin(Q)}.`}
function hdWritten(D){
 const E=HD_EDITIONS[D]; if(!E) return null;
 const n=hdDayDiff(D,HD_FY_END);
 const mast=`<div class="hd-head"><div class="hd-mast">Hey Murph Daily</div><div class="hd-date">${esc(E.date)}</div><div class="hd-strip"><div class="hd-count"><span class="hd-count-k">Countdown</span><span class="hd-count-n">${n>0?n:0}</span><span class="hd-count-l">days to the financial year ending ${hdDayMonth(HD_FY_END)} ${HD_FY_END.slice(0,4)}</span></div></div></div><div class="hd-rule"></div>`;
 const run=`<div class="hd-run"><span class="hd-run-n">Hey Murph Daily</span><span>${esc(E.date)}</span></div><div class="hd-rule"></div>`;
 const blocks=E.blocks.map(b=>{
  if(b.s) return `<section class="hd-sec hd-band"><h2>${esc(b.s)}</h2></section>`;
  if(b.k) return `<div class="hd-kicker">${esc(b.k)}</div><h1 class="hd-lead">${esc(b.h)}</h1><div class="hd-deck">${(b.p||[]).map(t=>`<p>${esc(t)}</p>`).join('')}${b.m?`<p class="hd-mission"><b>The mission:</b> ${esc(b.m)}</p>`:''}</div>`;
  const paras=(b.p||[]).map(t=>`<p>${esc(t)}</p>`).join('');
  const next=b.n?`<p class="hd-next"><b>Next move:</b> ${esc(b.n)}</p>`:'';
  const note=b.f?`<p class="hd-note">${esc(b.f)}</p>`:'';
  return `<section class="hd-sec hd-story"><h2>${esc(b.h)}</h2>${paras}${next}${note}</section>`;
 });
 return {mast,run,blocks};
}
function hdBlocks(D){
 const W=hdWritten(D); if(W) return W;
const x=hdData(D),n=x.left,end=`${hdDayMonth(HD_FY_END)} ${HD_FY_END.slice(0,4)}`;
 const count=`<div class="hd-count"><span class="hd-count-k">Countdown</span><span class="hd-count-n">${n>0?n:0}</span><span class="hd-count-l">days to the financial year ending ${hdDayMonth(HD_FY_END)} ${HD_FY_END.slice(0,4)}</span></div>`;
 const mast=`<div class="hd-head"><div class="hd-mast">Hey Murph Daily</div><div class="hd-sub">Official work · From Hey Murph</div></div><div class="hd-date">${esc(hdLong(D))}</div><div class="hd-strip">${count}</div><div class="hd-rule"></div>`;
 const run=`<div class="hd-run"><span class="hd-run-n">Hey Murph Daily</span><span>${esc(hdLong(D))}</span></div><div class="hd-rule"></div>`;
 const sec=(h,p,raw)=>`<section class="hd-sec"><h2>${h}</h2><p>${raw?p:esc(p)}</p></section>`;
 return{mast,run,blocks:[
  `<div class="hd-kicker">The Day Ahead</div><h1 class="hd-lead">${esc(hdHead(x))}</h1><p class="hd-deck">${esc(hdLead(x))}</p>`,
  sec("Today's tasks",hdTasks(x)),
  sec('Focus List',hdFocus(x)),
  sec('Damage Control',hdDC(x)),
  sec('Preventive Damage Control',hdPDC(x)),
  sec('Necessary',hdNT(x)),
  sec('From the journal',hdJr(x),true)
 ]}}
let hdPages=null;
function hdPaginate(host,D){const B=hdBlocks(D),W=host.clientWidth,H=host.clientHeight;
 const m=document.createElement('div');m.className='hd-paper hd-measure';m.style.width=W+'px';host.appendChild(m);
 const pages=[];let cur=null,first=true;
 const newPage=()=>{m.innerHTML=(first?B.mast:B.run)+'<div class="hd-body"></div><footer class="hd-foot"><span>x</span><span>Page 1 of 1</span></footer>';cur={first,html:[]};first=false;pages.push(cur)};
 const body=()=>m.querySelector('.hd-body');
 const fits=()=>m.scrollHeight<=H-hdShrink*12+1;
 newPage();
 B.blocks.forEach(b=>{const w=document.createElement('div');w.className='hd-blk';w.innerHTML=b;body().appendChild(w);
  if(!fits()&&cur.html.length){body().removeChild(w);newPage();body().appendChild(w)}
  cur.html.push(b)});
 m.remove();
 const N=pages.length;
 return pages.map((p,i)=>`<div class="hd-paper">${p.first?B.mast:B.run}<div class="hd-body">${p.html.map(b=>`<div class="hd-blk">${b}</div>`).join('')}</div><footer class="hd-foot"><span>${hdHint(i,N)}</span><span>Page ${i+1} of ${N}</span></footer></div>`)}
const hdCount=()=>Math.max(1,hdPages?hdPages.length:1);
let hdLastSig='';
function hdSpread(){const D=hdEd(),ref=bk.querySelector('.b-in');
 const W=ref?ref.clientWidth:Math.min(innerWidth,420)-16,H=ref?ref.clientHeight:innerHeight-60;
 const sig=D+'|'+W+'|'+H+'|'+innerWidth;if(sig!==hdLastSig){hdLastSig=sig;if(!hdReflow)hdShrink=0}
 const probe=document.createElement('div');probe.style.cssText=`position:absolute;left:-9999px;top:0;width:${W}px;height:${H}px;visibility:hidden;padding:0;display:block;box-sizing:border-box`;probe.className=(ref&&ref.closest('.b-L')?'hd-in-L ':'')+(bSpread()?'hd-spread':'hd-phone');bk.appendChild(probe);
 const pages=hdPaginate(probe,D);probe.remove();hdPages=pages;
 const k=Math.max(0,Math.min(Math.ceil(pages.length/2)-1,+bs.key||0));bs.key=k;
 const pg=i=>i<pages.length?pages[i]:'';
 return{L:pg(2*k),R:pg(2*k+1)}}
// Phone: pages run 1, 2 (swipe up), then 3, 4 (swipe left) and so on. Desktop shows two pages side by side.
function hdHint(i,N){if(i===N-1)return 'Built from Hey Murph. Official work only.';if(bSpread())return 'Continued on the next page.';return i%2===0?'Swipe up for the next page.':'Swipe left for the next page.'}
let hdShrink=0,hdReflow=false;
function hdCheckFit(){if(bs.sec!=='daily'||hdReflow)return;const bad=[...bk.querySelectorAll('.hd-paper:not(.hd-measure)')].some(P=>{const f=P.querySelector('.hd-foot'),b=P.querySelector('.hd-body');if(!f||!b)return false;const last=b.lastElementChild;return !!last&&last.getBoundingClientRect().bottom>f.getBoundingClientRect().top-2});
 if(bad&&hdShrink<6){hdShrink++;hdReflow=true;try{renderBook(true)}finally{hdReflow=false}}}


// Written edition for 25 Dec 2026. Shown instead of the automatic task pages on that date only.
const HD_EDITIONS={
'2026-12-25':{
 date:'Friday, 25 December 2026 · Christmas Day',
 blocks:[
  {k:'Front page',h:'Four local days to clear the desk before January',p:['Christmas is a holiday. Next week, 28 to 31 December, stays local, and the outstation visits move to early January.','The biggest case does not need a visit. LPSC Bangalore, at ₹24 L CM, is waiting on an internal costing step.'],m:'Finish what is under way, get the status of submitted quotes, and give every January visit one clear objective.'},
  {s:'The big ticket'},
  {h:'LPSC Bangalore | The next move is internal',p:['Leak test DAQ, POT134752. The revised quotation is submitted and the budget is available. On 24 December, Sasi Kumar asked for the costing sheet and advised a 5% discount. The postponed LPSC call does not hold up this step.'],n:'Share the costing sheet with Sasi Kumar and decide on the 5% discount.'},
  {h:'NIT Puducherry | A rework holding up the next projects',p:['The soil column supplied last year was not installed successfully and still needs rework. The flume, POT117809 at ₹4.11 L CM, is affected. The coconut plantation project, POT134441 at ₹11.5 L CM, is still to be checked on the visit.'],n:'Get the service team’s rework and delivery update, and plan the January visit to Dr Senthil Kumar.'},
  {h:'Amrita | The civil team holds the update',p:['Access IO, POT139376, ₹3.9 L CM. The budgetary quotation is submitted. The civil department is handling the project.'],n:'Ask the civil department for the latest status.'},
  {h:'NPOL | A large inquiry waiting on inputs',p:['The turnkey inquiry needs substantial inputs from the NVH department and is on hold. How to take it forward is for the next national team discussion.'],n:'Put NPOL, and the pending weekly plan, on the office-day agenda.'},
  {s:'Quotations under the spotlight'},
  {h:'NIT Calicut | Two tenders, no answer yet',p:['Pario, POT139223, and Tempos, POT126680, were both submitted as tenders. Neither has had feedback. Dr Pratik Negi has not been responding.'],n:'Call the NIT Calicut purchase landline and ask for the status and expected decision date of both tenders.',f:'CM differs by record: Pario is ₹3.75 L on the sheet and ₹2.1 L in the records; Tempos is ₹4.65 L and ₹2.75 L.'},
  {h:'ICAR-CICR | Budget known, reply missing',p:['Dr Raja, POT139225 at ₹4.4 L CM and POT126682. He mentioned a budget of about ₹12 L, and on 22 December said he would call back. No later reply is recorded.'],n:'Follow up with Dr Raja and confirm whether the purchase will be direct or by tender.',f:'POT126682 is Atmos 41 and ZL6 at ₹2.10 L on the sheet, and a SPAD meter at ₹1.5 L in the funnel.'},
  {h:'IISc | The decision waits on a competitor’s demo',p:['Dr Muddu Sekar, Atmos 51 and ZL6, POT138292, ₹2.60 L CM. He is interested, but Campbell Scientific demo units are already in his field, and his decision depends on them. The call is postponed.'],n:'When the call is taken up, ask how the demo units are performing and when he expects to decide.'},
  {h:'VIT Vellore | Due at year end, status unknown',p:['Structural lab DAQ, Dr Karthik Reddy, POT127598, ₹8.5 L CM. The quotation is submitted and the case is due 31 December. The VIT day next week is tentative.'],n:'If the VIT day happens, establish the quotation status, the budget and the purchase route.'},
  {h:'CSIR-CLRI | A visit already marked as needed',p:['Load cell, POT133152, ₹1.52 L CM. The quotation is submitted, and the funnel marks a visit as required. CLRI is planned with IIT Madras next week.'],n:'On that day, get the customer’s feedback on the quotation and what is holding the decision.'},
  {s:'Orders to chase'},
  {h:'LCGC | Waiting on their purchase plan',p:['Tempos. The quotation has gone to this private customer, and regular follow-up is needed. No POT number is recorded.'],n:'Ask LCGC for their decision and expected order date.'},
  {h:'CUTN | One visit, five openings',p:['Dr Senthil Kumar has four quoted cases, about ₹8.65 L CM together: Atmos 41, TDR350, the soil compaction meter and RT1. Ms Anjali Vijayan is looking for a water quality meter, and it is not known whether that comes this financial year or next. The visit is still to be fixed for early January.'],n:'Fix the CUTN visit and use it to establish budget, purchase route and timing for all five.'},
  {h:'NCESS | January is the moment',p:['Hyprop, Dr Sreelash, POT138171, ₹5.89 L CM. He asked for price proof for a single-vendor purchase, which has been given, and said he would take it forward in January.'],n:'Meet Dr Sreelash on the Thiruvananthapuram visit and confirm the purchase route and timing.'},
  {h:'Voltas | Three cases, one call',p:['Manoj. The reliability lab DAQ, POT127642 at ₹0.55 L CM; the existing ELT lab buzzer, POT127402; and the new ELT lab, POT140432 at ₹10 L CM. A follow-up visit is needed, and a call first would help.'],n:'Call Manoj for the status of all three, then plan the visit.',f:'POT127402 is ₹75,000 CM on the sheet and ₹1.15 L in the funnel.'},
  {h:'Brakes India | Next week’s visit',p:['Load cell with Lemo connector, POT136704, ₹0.3 L CM. The quotation is submitted, and a visit is marked as required.'],n:'On the Brakes India day, get the quotation status, the budget and the purchase route.'},
  {s:'New business'},
  {h:'CSIR-CECRI | Still before quotation',p:['Dynamic DAQ, Ashok. They need a logger for strain gauge displacement, similar to the DAQ supplied to SRM University.'],n:'Make the technical visit and settle the requirement so a quotation can be prepared.'},
  {h:'IIT Madras | Leads still with the civil team',p:['The civil department hosted the IGC event and holds the lead capture forms.'],n:'Collect the forms on the IIT Madras day and pick out the DAQ leads.'},
  {h:'Schwing Stetter | A reference to follow up',p:['Chinraj’s team. The visit is to see whether there is scope for load cells or other products.'],n:'Arrange the meeting with Chinraj’s team.'},
  {h:'Manipal | Know the budget first',p:['Heat flux on concrete. A visit is worthwhile, but the budget should be known before it.'],n:'Call to establish the budget.'},
  {h:'Anna University | No reply yet',p:['Medical physics, Harini Loganathan.'],n:'Send a WhatsApp follow-up, and visit if needed.'},
  {h:'NITK Surathkal | Interest in a low-cost logger',p:['Dr Anupam is interested in a low-cost data logger.'],n:'Plan a visit.'},
  {s:'The local week'},
  {h:'28 to 31 December | Dates not yet fixed',p:['Office day: LPSC costing sheet, the weekly plan and NPOL, the NIT Calicut purchase call, LCGC, Amrita, the NIT Puducherry service update, ICAR-CICR, Manipal and Anna University.','IIT Madras and CSIR-CLRI: collect the IGC lead forms and get the CLRI quotation status.','VIT Vellore, tentative: quotation status, budget and purchase route.','Brakes India: quotation status, budget and purchase route.']},
  {s:'January journeys'},
  {h:'Outstation visits | One objective each',p:['Thiruvananthapuram: NCESS, and IISER, whose purpose is not yet recorded.','CUTN: Dr Senthil Kumar and Ms Anjali Vijayan.','NIT Puducherry: soil column rework, the flume and the coconut plantation project.','CSIR-CECRI: settle the dynamic DAQ requirement.','Schwing Stetter: meet Chinraj’s team.','Voltas: follow up after the call with Manoj.']},
  {s:'On hold'},
  {h:'Postponed calls',p:['Dr Muddu Sekar, KHRI, VSSC, LPSC and IIST.']},
  {h:'Royal Enfield | Little scope for now',p:['On 24 December, Ms Deepika said there is no current requirement. The visit was to the tank line fabrication department, where the scope is very limited.']},
  {h:'IIT Dharwad | Closure not confirmed',p:['Tempos, POT138570, ₹1.16 L CM. The order went to NextGen, but it is not confirmed whether their purchase order was issued.']},
  {s:'Editorial'},
  {h:'Clear the desk before the road',p:['The local week is for the work that does not need travel: the LPSC costing sheet, the NIT Calicut purchase call, and the updates from the civil and service teams.','Each January visit should come back with one answer: the status, the budget or the purchase route.']}
 ]
}
};
