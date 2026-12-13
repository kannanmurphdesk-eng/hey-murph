const test=require('node:test'),assert=require('node:assert');const C=require('../sync-core.js');
const T=(id,u,x={})=>Object.assign({id,title:id,updatedAt:u},x);
test('newest updatedAt wins per id',()=>{const m=C.mergeList([T('a',5,{title:'L'}),T('b',1)],[T('a',9,{title:'R'}),T('b',0,{title:'old'}),T('c',3)]);
 const by=Object.fromEntries(m.map(x=>[x.id,x]));assert.equal(by.a.title,'R');assert.equal(by.b.title,'b');assert.ok(by.c)});
test('tie keeps local',()=>{assert.equal(C.mergeList([T('a',5,{title:'L'})],[T('a',5,{title:'R'})])[0].title,'L')});
test('tombstone beats older edit, newer edit beats tombstone',()=>{
 assert.ok(C.mergeList([T('a',5)],[{id:'a',deleted:true,updatedAt:6}])[0].deleted);
 assert.ok(!C.mergeList([T('a',7)],[{id:'a',deleted:true,updatedAt:6}])[0].deleted)});
test('stamp: lazy migration, edits, deletions',()=>{let items=[{id:'a',title:'x',created:100},{id:'b',title:'y',created:200}],tombs={};
 let r=C.stampList(items,{},tombs,1000);assert.equal(items[0].updatedAt,100);assert.equal(items[1].updatedAt,200);
 items[0].title='edited';r=C.stampList(items,r.shadow,tombs,2000);assert.equal(items[0].updatedAt,2000);assert.equal(items[1].updatedAt,200);
 items.push({id:'c',title:'new',created:2500});r=C.stampList(items,r.shadow,tombs,3000);assert.equal(items[2].updatedAt,3000);
 items=items.filter(x=>x.id!=='b');r=C.stampList(items,r.shadow,tombs,4000);assert.deepEqual(tombs,{b:4000});
 const w=C.withTombs(items,tombs);assert.equal(w.length,3);assert.deepEqual(C.split(w).tombs,{b:4000});assert.equal(C.split(w).live.length,2)});
test('mergeDoc: habits LWW, legacy remote without updatedAt, sameDoc',()=>{const L={items:[T('a',5)],journal:[{id:'j',text:'hi',updatedAt:3}],habits:{habits:[{name:'L'}],updatedAt:10}};
 const R={items:[{id:'a',title:'legacy'},{id:'z',title:'murph'}],habits:{habits:[{name:'R'}],updatedAt:20}};
 const m=C.mergeDoc(L,R);assert.equal(m.habits.habits[0].name,'R');assert.equal(m.items.find(x=>x.id==='a').updatedAt,5);assert.ok(m.items.find(x=>x.id==='z'));assert.equal(m.journal.length,1);
 assert.equal(m.updatedAt,20);assert.ok(!C.sameDoc(R,m));assert.ok(C.sameDoc(m,C.mergeDoc(m,m)));assert.ok(!C.sameDoc(null,m))});
test('two devices converge',()=>{const A={items:[T('a',1),T('b',1)],journal:[],habits:{habits:[],updatedAt:0}};const B=JSON.parse(JSON.stringify(A));
 A.items[0]=T('a',10,{title:'A edit'});B.items=[T('a',1),{id:'b',deleted:true,updatedAt:12},T('c',11)];
 const r1=C.mergeDoc(A,null),r2=C.mergeDoc(B,r1),r3=C.mergeDoc(A,r2);assert.ok(C.sameDoc(r2,r3));
 const by=Object.fromEntries(r3.items.map(x=>[x.id,x]));assert.equal(by.a.title,'A edit');assert.ok(by.b.deleted);assert.ok(by.c)});
test('meta (lastReviewAt) newest updatedAt wins and affects sameDoc',()=>{const L={items:[],journal:[],habits:{habits:[],updatedAt:0},meta:{lastReviewAt:100,updatedAt:100}};
 const R={items:[],journal:[],habits:{habits:[],updatedAt:0},meta:{lastReviewAt:200,updatedAt:200}};
 assert.equal(C.mergeDoc(L,R).meta.lastReviewAt,200);assert.equal(C.mergeDoc(R,L).meta.lastReviewAt,200);
 assert.equal(C.mergeDoc({items:[],journal:[]},{}).meta.lastReviewAt,0);assert.ok(!C.sameDoc(L,R))});

test('mergeDoc keeps businessJournal and does not strip it',()=>{
 const e=[{date:'2026-11-17',text:'Share Atmos 51',tag:'',status:'Yet to start',done:false}];
 const L={items:[],journal:[],habits:{habits:[],updatedAt:0},businessJournal:e,updatedAt:10};
 const R={items:[],journal:[],habits:{habits:[],updatedAt:0},updatedAt:5};
 const m=C.mergeDoc(L,R);assert.equal(m.businessJournal.length,1);assert.equal(m.businessJournal[0].text,'Share Atmos 51');assert.ok(m.businessJournal[0].id);
 const m2=C.mergeDoc({items:[],journal:[],habits:{habits:[],updatedAt:0}}, {items:[],journal:[],businessJournal:e,updatedAt:20});
 assert.equal(m2.businessJournal[0].text,'Share Atmos 51');
 assert.ok(!C.sameDoc(m,Object.assign({},m,{businessJournal:[]})));
 assert.ok(C.sameDoc(m,C.mergeDoc(m,m)));
});
test('legacy businessJournal rows get the same stable id and local edits are kept',()=>{
 const seed={date:'2026-11-17',text:'Share Atmos 51',tag:'',status:'Yet to start',done:false};
 const a=C.normBiz([seed])[0],b=C.normBiz([seed])[0];
 assert.equal(a.id,b.id);
 const local=[{...a,status:'In progress',updatedAt:50}];
 const remote=[{...b,updatedAt:10}];
 const m=C.mergeDoc({items:[],journal:[],businessJournal:local,updatedAt:0},{items:[],journal:[],businessJournal:remote,updatedAt:99});
 assert.equal(m.businessJournal.length,1);assert.equal(m.businessJournal[0].status,'In progress');
 const newer=C.mergeDoc({items:[],journal:[],businessJournal:[{...a,status:'In progress',updatedAt:20}]},{items:[],journal:[],businessJournal:[{...a,status:'Done',done:true,updatedAt:40}]});
 assert.equal(newer.businessJournal[0].status,'Done');
 assert.equal(C.mergeDoc({items:[],journal:[],habits:{habits:[],updatedAt:0},businessJournal:local},{items:[],journal:[],habits:{habits:[],updatedAt:1}}).businessJournal[0].status,'In progress');
});
test('v91: meta.importantDates keeps its newest copy whichever meta wins',()=>{
 const idA={slots:[{date:'2026-12-01',text:'A'}],updatedAt:50},idB={slots:[{date:'2026-12-02',text:'B'}],updatedAt:90};
 let m=C.mergeMeta({lastReviewAt:1,updatedAt:100,importantDates:idA},{lastReviewAt:2,updatedAt:60,importantDates:idB});assert.equal(m.lastReviewAt,1);assert.equal(m.importantDates.slots[0].text,'B');
 m=C.mergeMeta({updatedAt:10},{updatedAt:5,importantDates:idA});assert.equal(m.importantDates.slots[0].text,'A');
 const d=C.mergeDoc({items:[],meta:{updatedAt:100}},{items:[],meta:{updatedAt:100,importantDates:idA}});assert.equal(d.meta.importantDates.text,undefined);assert.ok(!C.sameDoc({items:[],meta:{updatedAt:100}},d))});
test('v97 meta.book merges per key, newest wins, keeps both sides',()=>{const L={lastReviewAt:5,updatedAt:50,book:{d:{'2026-12-07':{notes:'L',updatedAt:40},'2026-12':{goals:[{t:'g'}],updatedAt:30}},updatedAt:40}};
 const R={lastReviewAt:9,updatedAt:60,book:{d:{'2026-12-07':{notes:'R old',updatedAt:20},'2026-12-08':{tmr:'x',updatedAt:55}},updatedAt:55}};
 const m=C.mergeMeta(L,R);assert.equal(m.lastReviewAt,9);assert.equal(m.book.d['2026-12-07'].notes,'L');assert.ok(m.book.d['2026-12']);assert.ok(m.book.d['2026-12-08']);
 assert.equal(C.mergeMeta({updatedAt:1},R).book.d['2026-12-08'].tmr,'x');assert.ok(!C.mergeMeta({updatedAt:1},{updatedAt:2}).book)});
test('v99 meta.book pri (Top 3) is additive and survives per-key merge',()=>{
 const L={updatedAt:50,book:{d:{'2026-12-06':{pri:[{t:'Call NITC',done:false},{t:'',done:false},{t:'',done:false}],tdy:[{t:'Draft weekly plan',done:false}],pend:[{t:'Chase a quote',done:false}],notes:'keep',updatedAt:40}},updatedAt:40}};
 const R={updatedAt:60,book:{d:{'2026-12-06':{pri:[{t:'old',done:true}],notes:'old',updatedAt:20},'2026-12-07':{pri:[{t:'Other',done:true}],updatedAt:55}},updatedAt:55}};
 const m=C.mergeMeta(L,R);
 assert.equal(m.book.d['2026-12-06'].pri[0].t,'Call NITC');
 assert.equal(m.book.d['2026-12-06'].pri[0].done,false);
 assert.equal(m.book.d['2026-12-06'].notes,'keep');
 assert.equal(m.book.d['2026-12-06'].tdy[0].t,'Draft weekly plan');
 assert.equal(m.book.d['2026-12-06'].pend[0].t,'Chase a quote');
 assert.equal(m.book.d['2026-12-07'].pri[0].t,'Other');
 assert.ok(!C.mergeMeta({updatedAt:1},{updatedAt:2}).book)});
test('v100 task pages (tk-*), sheets (sheet-*) and day jnl merge per key and keep old data',()=>{
 const box=t=>[{t,done:true},...Array.from({length:9},()=>({t:'',done:false}))];
 const L={updatedAt:50,book:{d:{'tk-focus':{b:box('L focus'),updatedAt:40},'sheet-po':{rows:[{t:'po row',done:false}],notes:'n',updatedAt:30},'2026-12-12':{jnl:'journal',tmr:'x',updatedAt:45}},updatedAt:45}};
 const R={updatedAt:60,items:[{id:'a'}],book:{d:{'tk-focus':{b:box('old'),updatedAt:10},'tk-dc':{b:box('R dc'),updatedAt:55}},updatedAt:55}};
 const m=C.mergeMeta(L,R);
 assert.equal(m.book.d['tk-focus'].b[0].t,'L focus');assert.equal(m.book.d['tk-focus'].b.length,10);
 assert.equal(m.book.d['tk-dc'].b[0].t,'R dc');assert.equal(m.book.d['sheet-po'].notes,'n');
 assert.equal(m.book.d['2026-12-12'].jnl,'journal');assert.equal(m.book.d['2026-12-12'].tmr,'x')});
test('v100d: Murph page fields km/mx live inside the per-day entry and merge by updatedAt',()=>{
 const mk=(d,u)=>({updatedAt:u,items:[],book:{d,updatedAt:u}});
 const L=mk({'2026-12-12':{km:'hello',mx:{c1:{done:1,ts:5}},updatedAt:50}},50),R=mk({'2026-12-12':{km:'old',updatedAt:10},'2026-12-11':{pend:[{t:'x',done:false}],updatedAt:9}},60);
 const m=C.mergeMeta(L,R);assert.equal(m.book.d['2026-12-12'].km,'hello');assert.deepEqual(m.book.d['2026-12-12'].mx,{c1:{done:1,ts:5}});assert.ok(m.book.d['2026-12-11'])});
test('v100d: mergeMurph is additive, de-duplicates ids and keeps the newest ack',()=>{
 const c={};
 assert.ok(C.mergeMurph(c,{days:{'2026-12-12':{notes:[{id:'n1',ts:1,t:'hi'}],carried:[{id:'c1',src:'2026-12-08',sec:'Pending',t:'x'}]}},acks:{'2026-12-11':{h:'aa',ts:5}}}));
 assert.ok(!C.mergeMurph(c,{days:{'2026-12-12':{notes:[{id:'n1',ts:1,t:'changed'}],carried:[{id:'c1',t:'changed'}]}},acks:{'2026-12-11':{h:'bb',ts:4}}}));
 assert.equal(c.days['2026-12-12'].notes.length,1);assert.equal(c.days['2026-12-12'].notes[0].t,'hi');assert.equal(c.days['2026-12-12'].carried[0].t,'x');assert.equal(c.acks['2026-12-11'].h,'aa');
 assert.ok(C.mergeMurph(c,{days:{'2026-12-12':{carried:[{id:'c2',t:'y'}]},'bad':{notes:[{id:'z',t:'no'}]}},acks:{'2026-12-11':{h:'cc',ts:9}}}));
 assert.equal(c.days['2026-12-12'].carried.length,2);assert.ok(!c.days.bad);assert.equal(c.acks['2026-12-11'].h,'cc')});
test('v100d: textHash ignores trailing whitespace and CRLF',()=>{assert.equal(C.textHash('Hello\r\n'),C.textHash('Hello'));assert.notEqual(C.textHash('a'),C.textHash('b'))});
test('v100f: mergeMurph takes visits lines and done marks additively, de-duplicated, with validation',()=>{
 const c={};
 assert.ok(C.mergeMurph(c,{days:{'2026-11-02':{visits:[{id:'v1',t:'HL Mando (Sriperumbudur)'}]},'2026-11-03':{visits:[{id:'v2',t:'Flender'}]}},done:[{date:'2026-12-11',sec:'pend',t:'Raichur claim'}]}));
 assert.ok(!C.mergeMurph(c,{days:{'2026-11-02':{visits:[{id:'v1',t:'changed'}]}},done:[{date:'2026-12-11',sec:'pend',t:'  raichur   CLAIM '}]}));
 assert.equal(c.days['2026-11-02'].visits.length,1);assert.equal(c.days['2026-11-02'].visits[0].t,'HL Mando (Sriperumbudur)');assert.equal(c.done.length,1);
 assert.ok(C.mergeMurph(c,{done:[{date:'2026-12-08',sec:'pri',t:'Raichr Claim'},{date:'bad',sec:'pri',t:'x'},{date:'2026-12-08',sec:'nope',t:'x'}]}));
 assert.equal(c.done.length,2)});
test('v100g: journal entries d[date].jl are unioned by id across devices; newest edit wins; other fields still newest-wins',()=>{
 const mk=(d,u)=>({updatedAt:u,items:[],book:{d,updatedAt:u}});
 const L=mk({'2026-12-13':{jl:[{id:'a',t:'phone 1',at:'2026-12-13T10:00:00+05:30'},{id:'b',t:'old',at:'2026-12-13T11:00:00+05:30'}],updatedAt:50}},50);
 const R=mk({'2026-12-13':{jl:[{id:'b',t:'edited',at:'2026-12-13T11:00:00+05:30',ed:'2026-12-13T12:00:00+05:30'},{id:'c',t:'laptop',at:'2026-12-13T09:00:00+05:30'}],tmr:'x',updatedAt:40}},60);
 const m=C.mergeMeta(L,R),jl=m.book.d['2026-12-13'].jl;
 assert.deepEqual(jl.map(e=>e.id),['c','a','b']);assert.equal(jl[2].t,'edited');assert.equal(m.book.d['2026-12-13'].updatedAt,50);
 const m2=C.mergeMeta(R,L);assert.deepEqual(m2.book.d['2026-12-13'].jl.map(e=>e.id),['c','a','b'])});
