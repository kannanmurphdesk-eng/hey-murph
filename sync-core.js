'use strict';
// Pure sync helpers (no DOM) — shared by the browser and node tests.
(function(root){
const hashOf=o=>{const c=Object.assign({},o);delete c.updatedAt;return JSON.stringify(c)};
// Stamp updatedAt on changed/new items and create tombstones for removed ones.
// arr: current live items; shadow: {id:hash} from last stamp; tombs: {id:updatedAt}
function stampList(arr,shadow,tombs,now){const seen={},next={};let changed=false;
 for(const it of arr){if(!it||!it.id)continue;seen[it.id]=1;const h=hashOf(it);
  if(shadow[it.id]===undefined){if(!it.updatedAt){it.updatedAt=shadow.__init?now:(it.created||now);changed=true}}
  else if(shadow[it.id]!==h){it.updatedAt=Math.max(now,(it.updatedAt||0)+1);changed=true}
  next[it.id]=h;delete tombs[it.id]}
 for(const id in shadow){if(id!=='__init'&&!seen[id]){tombs[id]=now;changed=true}}
 next.__init=1;return{shadow:next,changed}}
function stampObj(obj,shadowHash,now){const h=hashOf(obj);if(shadowHash!==undefined&&shadowHash!==h){obj.updatedAt=now;}else if(!obj.updatedAt)obj.updatedAt=shadowHash===undefined?0:now;return hashOf(obj)}
// Merge two lists of items (incl. tombstones {id,deleted:true,updatedAt}) by id, newest updatedAt wins; ties keep local.
function mergeList(local,remote){const m=new Map();for(const it of local||[])if(it&&it.id)m.set(it.id,it);
 for(const r of remote||[]){if(!r||!r.id)continue;const l=m.get(r.id);if(!l||(r.updatedAt||0)>(l.updatedAt||0))m.set(r.id,r)}return[...m.values()]}
// Habits: merge per habit, per day (newest tick/untick wins; ties keep the tick) so no history is lost.
function mergeHabits(l,r){if(!r||!Array.isArray(r.habits))return l;if(!l||!Array.isArray(l.habits))return r;const newer=(r.updatedAt||0)>(l.updatedAt||0)?r:l;
 const n=Math.max(l.habits.length,r.habits.length),hs=[];
 for(let k=0;k<n;k++){const a=l.habits[k],b=r.habits[k];if(!a||!b){hs.push(JSON.parse(JSON.stringify(a||b)));continue}
  const base=newer===r?b:a,days={},ts={},at=a.ts||{},bt=b.ts||{};
  for(const d of new Set([...Object.keys(a.days||{}),...Object.keys(b.days||{})])){const ta=at[d]||0,tb=bt[d]||0,va=a.days&&a.days[d],vb=b.days&&b.days[d];
   const v=ta>tb?va:tb>ta?vb:(va||vb);if(v)days[d]=1;else days[d]=0;if(ta||tb)ts[d]=Math.max(ta,tb)}
  const la=a.log||{},lb=b.log||{},log={};for(const d of new Set([...Object.keys(la),...Object.keys(lb)])){const x=la[d],y=lb[d];log[d]=!x?y:!y?x:((y.ts||0)>(x.ts||0)?y:x)}
  const dn=n=>!n||/^Habit \d+$/.test(n),other=base===a?b:a,extra={};if(dn(base.name)&&!dn(other.name))extra.name=other.name;if(base.dl===undefined&&other.dl&&/duty/i.test(other.name||base.name||''))extra.dl=true;
  hs.push(Object.assign({},base,extra,{days,ts},Object.keys(log).length?{log}:{}))}
 return{habits:hs,updatedAt:Math.max(l.updatedAt||0,r.updatedAt||0)}}
function mergeObj(l,r){if(!r)return l;if(!l)return r;return(r.updatedAt||0)>(l.updatedAt||0)?r:l}
// v91: meta merges as a whole (newest wins) but meta.importantDates keeps its own newest copy.
function mergeMeta(l,r){let m=mergeObj(l,r);if(!m)return m;const a=l&&l.importantDates,b=r&&r.importantDates;const n=!a?b:!b?a:((b.updatedAt||0)>(a.updatedAt||0)?b:a);if(n&&m.importantDates!==n)m=Object.assign({},m,{importantDates:n});
 const bk=mergeBook(l&&l.book,r&&r.book);if(bk&&m.book!==bk)m=Object.assign({},m,{book:bk});return mergeMetaCU(l,r,m)}
// v100s: meta.cu = Customer Universe department mapping {orgs:{orgId:{id,name,vault,aliases,notes,depts:{deptId:{...}},updatedAt,deleted}}}.
// Organisations merge by id and, inside each, departments merge by id; newest updatedAt wins per record, so a department added on one device is never lost by another.
function mergeCU(a,b){if(!a||!a.orgs)return b&&b.orgs?b:a;if(!b||!b.orgs)return a;const orgs={};
 for(const k of new Set([...Object.keys(a.orgs),...Object.keys(b.orgs)])){const x=a.orgs[k],y=b.orgs[k];
  if(!x||!y){orgs[k]=x||y;continue}
  const w=(y.updatedAt||0)>(x.updatedAt||0)?y:x,depts={},xd=x.depts||{},yd=y.depts||{};
  for(const j of new Set([...Object.keys(xd),...Object.keys(yd)])){const p=xd[j],q=yd[j];depts[j]=!p?q:!q?p:((q.updatedAt||0)>(p.updatedAt||0)?q:p)}
  orgs[k]=Object.assign({},w,{depts})}
 return{orgs,updatedAt:Math.max(a.updatedAt||0,b.updatedAt||0)}}
function mergeMetaCU(l,r,m){const cu=mergeCU(l&&l.cu,r&&r.cu);return cu&&m&&m.cu!==cu?Object.assign({},m,{cu}):m}
// v97: meta.book.d holds journal-book day/month entries keyed YYYY-MM-DD / YYYY-MM; each key merges on its own updatedAt (newest wins).
// v100g: day entries merge newest-wins, but journal entries (jl) from both copies are kept (union by id; the later-edited text wins per id).
function mergeDay(x,y){const w=(y.updatedAt||0)>(x.updatedAt||0)?y:x,l=w===x?y:x;
 if(!Array.isArray(l.jl)||!l.jl.length)return w;const m={},ord=[];
 for(const e of[...(Array.isArray(w.jl)?w.jl:[]),...l.jl]){if(!e||!e.id)continue;const o=m[e.id];if(!o){m[e.id]=e;ord.push(e.id)}else if(String(e.ed||e.at||'')>String(o.ed||o.at||''))m[e.id]=e}
 const jl=ord.map(id=>m[id]).sort((p,q)=>String(p.at||'').localeCompare(String(q.at||'')));
 return JSON.stringify(jl)===JSON.stringify(w.jl||[])?w:Object.assign({},w,{jl})}
function mergeBook(a,b){if(!a||!a.d)return b&&b.d?b:a;if(!b||!b.d)return a;const d={};for(const k of new Set([...Object.keys(a.d),...Object.keys(b.d)])){const x=a.d[k],y=b.d[k];d[k]=!x?y:!y?x:mergeDay(x,y)}return{d,updatedAt:Math.max(a.updatedAt||0,b.updatedAt||0)}}
// Business Journal entries get a stable id (legacy rows: date + text hash) so edits merge per row and are not wiped.
function bjHash(s){let h=0x811c9dc5;for(const ch of String(s||'')){h^=ch.charCodeAt(0);h=Math.imul(h,0x01000193)>>>0}return h.toString(36)}
function normBiz(arr){const seen={};return(arr||[]).filter(e=>e).map(e=>{if(e.deleted){if(!e.id)return null;seen[e.id]=1;return{id:e.id,deleted:true,updatedAt:e.updatedAt||0}}
 let id=e.id;if(!id){const base='bj-'+String(e.date||'')+'-'+bjHash(e.text||'');id=base;let n=1;while(seen[id]){n++;id=base+'-'+n}}seen[id]=1;
 return{id,date:String(e.date||''),text:String(e.text==null?'':e.text),tag:String(e.tag||''),status:String(e.status||''),done:!!e.done,updatedAt:e.updatedAt||0}}).filter(Boolean)}
const withTombs=(arr,tombs)=>arr.concat(Object.keys(tombs).filter(id=>!arr.some(x=>x.id===id)).map(id=>({id,deleted:true,updatedAt:tombs[id]})));
const split=list=>({live:list.filter(x=>!x.deleted),tombs:Object.fromEntries(list.filter(x=>x.deleted).map(x=>[x.id,x.updatedAt||0]))});
// Full doc merge. Doc = {items, habits, journal, flow, meta, businessJournal, updatedAt}
function mergeDoc(L,R){R=R||{};const items=mergeList(L.items,R.items),journal=mergeList(L.journal,R.journal),flow=mergeList(L.flow,R.flow),habits=mergeHabits(L.habits,R.habits),meta=mergeMeta(L.meta,R.meta),businessJournal=mergeList(normBiz(L.businessJournal),normBiz(R.businessJournal));
 const ts=[...items,...journal,...flow,...businessJournal].map(x=>x.updatedAt||0).concat((habits&&habits.updatedAt)||0,(meta&&meta.updatedAt)||0,R.updatedAt||0,L.updatedAt||0);
 return{app:'hey-murph',version:2,updatedAt:Math.max(...ts),items,habits,journal,flow,meta:meta||{lastReviewAt:0,updatedAt:0},businessJournal}}
function sameDoc(a,b){if(!a||!b)return false;const sig=l=>JSON.stringify((l||[]).map(x=>[x.id,x.updatedAt||0,!!x.deleted]).sort());
 return sig(a.items)===sig(b.items)&&sig(a.journal)===sig(b.journal)&&sig(a.flow)===sig(b.flow)&&JSON.stringify(a.habits||{})===JSON.stringify(b.habits||{})&&((a.meta||{}).updatedAt||0)===((b.meta||{}).updatedAt||0)&&JSON.stringify((a.meta||{}).importantDates||null)===JSON.stringify((b.meta||{}).importantDates||null)&&JSON.stringify((a.meta||{}).book||null)===JSON.stringify((b.meta||{}).book||null)&&JSON.stringify((a.meta||{}).cu||null)===JSON.stringify((b.meta||{}).cu||null)&&sig(a.businessJournal)===sig(b.businessJournal)}
// Murph notes (v100d): immutable files written by Murph into /murph-notes; merged additively, never deleted.
function textHash(s){s=String(s||'').replace(/\r\n?/g,'\n').trim();let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}return h.toString(16).padStart(8,'0')}
function mergeMurph(c,doc){let ch=false;if(!c||!doc||typeof doc!=='object')return ch;c.days=c.days||{};c.acks=c.acks||{};
 const D=doc.days&&typeof doc.days==='object'?doc.days:{};
 for(const k of Object.keys(D)){if(!/^\d{4}-\d{2}-\d{2}$/.test(k)||!D[k])continue;const t=c.days[k]=c.days[k]||{notes:[],carried:[]};t.notes=t.notes||[];t.carried=t.carried||[];
  for(const n of(D[k].notes||[]))if(n&&n.id&&typeof n.t==='string'&&!t.notes.some(x=>x.id===n.id)){t.notes.push({id:String(n.id),ts:+n.ts||0,t:n.t});ch=true}
  for(const n of(D[k].carried||[]))if(n&&n.id&&typeof n.t==='string'&&!t.carried.some(x=>x.id===n.id)){t.carried.push({id:String(n.id),src:String(n.src||''),sec:String(n.sec||''),t:n.t,kind:String(n.kind||'')});ch=true}
  // v100f: visits lines for any day page (shown in Murph's ink as "Visits (from intranet)")
  t.visits=t.visits||[];for(const n of(D[k].visits||[]))if(n&&n.id&&typeof n.t==='string'&&!t.visits.some(x=>x.id===n.id)){t.visits.push({id:String(n.id),ts:+n.ts||0,t:n.t});ch=true}}
 // v100f: done marks — tick a specific day-page line (date + section tdy/pri/calls/pend/ev + text)
 c.done=c.done||[];const nm=s=>String(s||'').trim().replace(/\s+/g,' ').toLowerCase();
 for(const m of(Array.isArray(doc.done)?doc.done:[]))if(m&&/^\d{4}-\d{2}-\d{2}$/.test(m.date||'')&&['tdy','pri','calls','pend','ev'].includes(m.sec)&&typeof m.t==='string'&&m.t.trim()&&!c.done.some(x=>x.date===m.date&&x.sec===m.sec&&nm(x.t)===nm(m.t))){c.done.push({date:m.date,sec:m.sec,t:m.t,ts:+m.ts||0});ch=true}
 const A=doc.acks&&typeof doc.acks==='object'?doc.acks:{};
 for(const k of Object.keys(A)){const a=A[k];if(a&&typeof a.h==='string'&&(!c.acks[k]||(+a.ts||0)>(+c.acks[k].ts||0))){c.acks[k]={h:a.h,ts:+a.ts||0};ch=true}}
 return ch}
const api={textHash,mergeMurph,mergeMeta,mergeCU,mergeBook,mergeHabits,sameDoc,hashOf,stampList,stampObj,mergeList,mergeObj,normBiz,bjHash,mergeDoc,withTombs,split};
if(typeof module!=='undefined')module.exports=api;else root.SyncCore=api})(this);
