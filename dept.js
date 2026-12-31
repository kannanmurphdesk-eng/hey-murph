'use strict';
// ===== v100s: Customer Universe — department mapping. Each organisation can hold departments, each with:
// what it is, professors, products to pitch, research areas, notes + last updated.
// Stored in META.cu (synced in heymurph-data.json; merged per organisation and per department in sync-core.js).
(function(){
const E=s=>typeof esc==='function'?esc(s):String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s||'').toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').trim();
const slug=s=>norm(s).replace(/ /g,'-').slice(0,60)||('x'+Date.now().toString(36));
const uid2=p=>p+'-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const cu=()=>{if(typeof META==='undefined')return{orgs:{}};if(!META.cu||typeof META.cu!=='object')META.cu={orgs:{},updatedAt:0};if(!META.cu.orgs||typeof META.cu.orgs!=='object')META.cu.orgs={};return META.cu};
const saveCu=()=>{const c=cu(),now=Date.now();c.updatedAt=now;META.updatedAt=now;msave()};
const liveOrgs=()=>Object.values(cu().orgs).filter(o=>o&&!o.deleted).sort((a,b)=>String(a.name||'').localeCompare(String(b.name||'')));
const liveDepts=o=>Object.values((o&&o.depts)||{}).filter(d=>d&&!d.deleted).sort((a,b)=>(a.order||0)-(b.order||0)||String(a.name||'').localeCompare(String(b.name||'')));
// Find the organisation record for a vault customer note (by vault path, then by name / alias).
function orgFor(name,vaultL){const n=norm(name),vl=String(vaultL||'').toLowerCase();
 return liveOrgs().find(o=>vl&&String(o.vault||'').toLowerCase()===vl)||liveOrgs().find(o=>norm(o.name)===n||(o.aliases||[]).some(a=>norm(a)===n))||null}
const fmt=t=>t?new Date(t).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Calcutta'}):'—';
const paras=s=>String(s||'').split(/\n+/).map(x=>x.trim()).filter(Boolean);
const listHtml=s=>{const L=paras(s);if(!L.length)return'<div class="dp-empty">Not filled yet.</div>';
 if(L.length===1&&!/^[-•*]\s/.test(L[0]))return'<p class="dp-p">'+E(L[0])+'</p>';
 return '<ul class="dp-ul">'+L.map(x=>'<li>'+E(x.replace(/^[-•*]\s*/,''))+'</li>').join('')+'</ul>'};
const textHtml=s=>{const L=paras(s);return L.length?L.map(x=>'<p class="dp-p">'+E(x)+'</p>').join(''):'<div class="dp-empty">Not filled yet.</div>'};
// ---------- book: card on the Customer Universe first page, and a Departments chip on mapped customer rows
function bookCard(){const O=liveOrgs();
 const rows=O.map(o=>{const D=liveDepts(o);return '<div class="b-ln b-cu dp-orow" data-dp-org="'+E(o.id)+'"><span class="t">'+E(o.name)+'</span><span class="b-tag">'+D.length+' dept'+(D.length===1?'':'s')+' ›</span></div>'}).join('');
 return '<div class="b-card mint dp-bcard" data-box=""><h3><span class="b-ht">Department mapping <em>tap an organisation</em></span></h3><div class="b-body">'+(rows||'<div class="b-empty">No departments mapped yet.</div>')+'<div class="b-btns"><button type="button" class="b-btn lite" data-dp-neworg="1">＋ Add organisation</button></div></div></div>'}
function rowChip(name,vaultL){const o=orgFor(name,vaultL),n=o?liveDepts(o).length:0;
 return '<button type="button" class="dp-chip'+(n?' has':'')+'" data-dp-cust="'+E(name)+'" data-dp-vault="'+E(vaultL||'')+'" title="Departments">'+(n?'🏛 '+n:'🏛')+'</button>'}
// ---------- panel
let V=null; // {org, dept, edit:false|'dept'|'org'|'newdept'|'neworg', draft}
let panel=null;
function ensure(){if(panel)return panel;panel=document.createElement('div');panel.id='dpPanel';panel.hidden=true;document.body.appendChild(panel);
 panel.addEventListener('click',onClick);return panel}
function open(orgId,deptId){V={org:orgId||null,dept:deptId||null,edit:false};draw();scrollTo(0,0)}
function close(){V=null;if(panel)panel.hidden=true;document.body.classList.remove('dp-open')}
function profHtml(p){const bits=[p.designation,p.specialization].filter(Boolean).map(E).join(' · ');
 return '<li class="dp-prof"><b>'+E(p.name)+'</b>'+(bits?'<span>'+bits+'</span>':'')+(p.email?'<a href="mailto:'+E(p.email)+'">'+E(p.email)+'</a>':'')+'</li>'}
function deptView(o,d){
 if(V.edit==='dept'){const x=V.draft;const P=x.professors||[];
  const pf=P.map((p,i)=>'<div class="dp-pf" data-i="'+i+'"><div class="dp-pfh"><b>Professor '+(i+1)+'</b><button type="button" class="dp-x" data-dp-prm="'+i+'" aria-label="Remove professor">✕</button></div>'+
   [['name','Name'],['designation','Designation'],['specialization','Specialization'],['email','Email']].map(([k,l])=>'<label>'+l+'<input data-dpf="p.'+i+'.'+k+'" value="'+E(p[k]||'')+'"></label>').join('')+'</div>').join('');
  return '<label class="dp-l">Department name<input data-dpf="name" value="'+E(x.name||'')+'"></label>'+
   '<label class="dp-l">What it is<textarea data-dpf="about" rows="5">'+E(x.about||'')+'</textarea></label>'+
   '<div class="dp-l">Professors'+pf+'<button type="button" class="dp-btn lite" data-dp-pra="1">＋ Add professor</button></div>'+
   '<label class="dp-l">Products to pitch <small>one per line</small><textarea data-dpf="products" rows="6">'+E(x.products||'')+'</textarea></label>'+
   '<label class="dp-l">Research areas <small>one per line</small><textarea data-dpf="research" rows="6">'+E(x.research||'')+'</textarea></label>'+
   '<label class="dp-l">Notes<textarea data-dpf="notes" rows="4">'+E(x.notes||'')+'</textarea></label>'+
   '<div class="dp-acts"><button type="button" class="dp-btn" data-dp-save="1">✓ Save</button><button type="button" class="dp-btn lite" data-dp-cancel="1">Cancel</button></div>'}
 const P=(d.professors||[]).filter(p=>p&&p.name);
 return '<div class="dp-sec"><h3>What it is</h3>'+textHtml(d.about)+'</div>'+
  '<div class="dp-sec"><h3>Professors</h3>'+(P.length?'<ul class="dp-profs">'+P.map(profHtml).join('')+'</ul>':'<div class="dp-empty">Not filled yet.</div>')+'</div>'+
  '<div class="dp-sec"><h3>Products to pitch</h3>'+listHtml(d.products)+'</div>'+
  '<div class="dp-sec"><h3>Research areas</h3>'+listHtml(d.research)+'</div>'+
  '<div class="dp-sec"><h3>Notes</h3>'+textHtml(d.notes)+'<div class="dp-upd">Last updated: '+E(fmt(d.updatedAt))+'</div></div>'+
  '<div class="dp-acts"><button type="button" class="dp-btn" data-dp-edit="1">✎ Edit</button><button type="button" class="dp-btn lite" data-dp-del="1">Remove department</button></div>'}
function orgView(o){const D=liveDepts(o);
 if(V.edit==='org'){const x=V.draft;return '<label class="dp-l">Organisation name<input data-dpf="name" value="'+E(x.name||'')+'"></label><label class="dp-l">Notes<textarea data-dpf="notes" rows="4">'+E(x.notes||'')+'</textarea></label><div class="dp-acts"><button type="button" class="dp-btn" data-dp-save="1">✓ Save</button><button type="button" class="dp-btn lite" data-dp-cancel="1">Cancel</button></div>'}
 const rows=D.map(d=>'<button type="button" class="dp-row" data-dp-dept="'+E(d.id)+'"><span class="dp-rn">'+E(d.name)+'</span><span class="dp-rs">'+E(((d.professors||[]).filter(p=>p&&p.name).map(p=>p.name).join(', '))||'No professors yet')+'</span><span class="dp-ch">›</span></button>').join('');
 return (o.notes?'<div class="dp-sec"><h3>Notes</h3>'+textHtml(o.notes)+'</div>':'')+
  '<div class="dp-sec"><h3>Departments <small>'+D.length+'</small></h3>'+(rows||'<div class="dp-empty">No departments yet. Add the first one below.</div>')+'</div>'+
  '<div class="dp-acts"><button type="button" class="dp-btn" data-dp-newdept="1">＋ Add department</button><button type="button" class="dp-btn lite" data-dp-editorg="1">✎ Edit organisation</button></div>'}
function draw(){const p=ensure();if(!V){p.hidden=true;return}
 const c=cu();let h='',title='',sub='';
 if(V.edit==='neworg'){h='<label class="dp-l">Organisation name<input data-dpf="name" value="'+E(V.draft.name||'')+'" placeholder="e.g. NIFTEM (Thanjavur)"></label><div class="dp-acts"><button type="button" class="dp-btn" data-dp-save="1">✓ Add</button><button type="button" class="dp-btn lite" data-dp-cancel="1">Cancel</button></div>';title='Add organisation';sub='Department mapping'}
 else if(!V.org){const O=liveOrgs();h='<div class="dp-sec"><h3>Organisations <small>'+O.length+'</small></h3>'+(O.map(o=>'<button type="button" class="dp-row" data-dp-org="'+E(o.id)+'"><span class="dp-rn">'+E(o.name)+'</span><span class="dp-rs">'+liveDepts(o).length+' departments</span><span class="dp-ch">›</span></button>').join('')||'<div class="dp-empty">No organisations mapped yet.</div>')+'</div><div class="dp-acts"><button type="button" class="dp-btn" data-dp-neworg="1">＋ Add organisation</button></div>';title='Department mapping';sub='Customer Universe'}
 else{const o=c.orgs[V.org];if(!o||o.deleted){V.org=null;V.dept=null;return draw()}
  if(V.edit==='newdept'){h='<label class="dp-l">Department name<input data-dpf="name" value="'+E(V.draft.name||'')+'" placeholder="e.g. Food Engineering"></label><div class="dp-acts"><button type="button" class="dp-btn" data-dp-save="1">✓ Add</button><button type="button" class="dp-btn lite" data-dp-cancel="1">Cancel</button></div>';title='Add department';sub=o.name}
  else if(V.dept){const d=(o.depts||{})[V.dept];if(!d||d.deleted){V.dept=null;return draw()}h=deptView(o,d);title=V.edit==='dept'?'Edit · '+d.name:d.name;sub=o.name+' · department'}
  else{h=orgView(o);title=o.name;sub='Customer Universe · departments'}}
 const back=V.edit?'‹ Cancel':V.dept||V.edit==='newdept'?'‹ Departments':V.org?'‹ Customer Universe':'‹ Close';
 p.innerHTML='<div class="dp-top"><button type="button" class="dp-back" data-dp-back="1">'+back+'</button><button type="button" class="dp-close" data-dp-close="1" aria-label="Close">✕</button></div>'+
  '<div class="dp-hd"><div class="dp-kicker">🏛 '+E(sub)+'</div><h2>'+E(title)+'</h2></div><div class="dp-body">'+h+'</div>';
 p.hidden=false;document.body.classList.add('dp-open')}
function readDraft(){if(!V||!V.draft||!panel)return;panel.querySelectorAll('[data-dpf]').forEach(el=>{const k=el.dataset.dpf,m=k.match(/^p\.(\d+)\.(\w+)$/);
  if(m){V.draft.professors=V.draft.professors||[];V.draft.professors[+m[1]]=V.draft.professors[+m[1]]||{};V.draft.professors[+m[1]][m[2]]=el.value}else V.draft[k]=el.value})}
function goBack(){if(!V)return;if(V.edit){V.edit=false;V.draft=null;if(!V.org&&V.wasNew){close();return}return draw()}
 if(V.dept){V.dept=null;return draw()}if(V.org){close();return redrawBook()}close()}
function redrawBook(){try{if(typeof view!=='undefined'&&view==='book'&&typeof bRedraw==='function')bRedraw()}catch(e){}}
function onClick(e){const q=s=>e.target.closest(s);let b;
 if(q('[data-dp-close]')){close();return redrawBook()}
 if(q('[data-dp-back]')){const was=V&&V.edit;goBack();if(!V)redrawBook();return}
 if(b=q('[data-dp-org]')){V.org=b.dataset.dpOrg;V.dept=null;V.edit=false;return draw()}
 if(b=q('[data-dp-dept]')){V.dept=b.dataset.dpDept;V.edit=false;return draw()}
 if(q('[data-dp-neworg]')){V={org:null,dept:null,edit:'neworg',draft:{name:''},wasNew:true};return draw()}
 if(q('[data-dp-newdept]')){V.edit='newdept';V.draft={name:''};return draw()}
 if(q('[data-dp-editorg]')){const o=cu().orgs[V.org];V.edit='org';V.draft={name:o.name||'',notes:o.notes||''};return draw()}
 if(q('[data-dp-edit]')){const d=cu().orgs[V.org].depts[V.dept];V.edit='dept';V.draft=JSON.parse(JSON.stringify({name:d.name||'',about:d.about||'',professors:d.professors||[],products:d.products||'',research:d.research||'',notes:d.notes||''}));return draw()}
 if(b=q('[data-dp-prm]')){readDraft();V.draft.professors.splice(+b.dataset.dpPrm,1);return draw()}
 if(q('[data-dp-pra]')){readDraft();V.draft.professors=V.draft.professors||[];V.draft.professors.push({name:'',designation:'',specialization:'',email:''});draw();const ins=panel.querySelectorAll('.dp-pf input');if(ins.length)ins[ins.length-4].focus();return}
 if(q('[data-dp-cancel]')){return goBack()}
 if(q('[data-dp-save]'))return saveDraft();
 if(q('[data-dp-del]')){const o=cu().orgs[V.org],d=o.depts[V.dept];if(!confirm('Remove the department "'+d.name+'" from '+o.name+'?'))return;d.deleted=true;d.updatedAt=Date.now();saveCu();V.dept=null;toast('Department removed');return draw()}}
function saveDraft(){readDraft();const c=cu(),now=Date.now(),x=V.draft,nm=String(x.name||'').trim();
 if(!nm){toast('Write a name first');return}
 if(V.edit==='neworg'){let id=slug(nm),k=1;while(c.orgs[id]&&!c.orgs[id].deleted){k++;id=slug(nm)+'-'+k}
  const old=c.orgs[id];c.orgs[id]={id,name:nm,vault:'',aliases:[],notes:'',depts:(old&&old.depts)||{},updatedAt:now};saveCu();V={org:id,dept:null,edit:false};toast('Organisation added');return draw()}
 const o=c.orgs[V.org];
 if(V.edit==='newdept'){o.depts=o.depts||{};let id=slug(nm);if(o.depts[id]&&!o.depts[id].deleted)id=id+'-'+now.toString(36);
  o.depts[id]={id,name:nm,about:'',professors:[],products:'',research:'',notes:'',order:liveDepts(o).length+1,updatedAt:now};o.updatedAt=now;saveCu();V.edit=false;V.dept=id;V.draft=null;toast('Department added');return draw()}
 if(V.edit==='org'){o.name=nm;o.notes=String(x.notes||'').trim();o.updatedAt=now;saveCu();V.edit=false;V.draft=null;toast('Saved');return draw()}
 if(V.edit==='dept'){const d=o.depts[V.dept];d.name=nm;d.about=String(x.about||'').trim();d.products=String(x.products||'').trim();d.research=String(x.research||'').trim();d.notes=String(x.notes||'').trim();
  d.professors=(x.professors||[]).map(p=>({name:String(p.name||'').trim(),designation:String(p.designation||'').trim(),specialization:String(p.specialization||'').trim(),email:String(p.email||'').trim()})).filter(p=>p.name);
  d.updatedAt=now;saveCu();V.edit=false;V.draft=null;toast('Saved');return draw()}}
// book clicks: department card rows, chips, add organisation
document.addEventListener('click',e=>{const t=e.target;if(!t||!t.closest)return;let b;
 if(panel&&panel.contains(t))return;
 if(b=t.closest('[data-dp-cust]')){e.preventDefault();e.stopPropagation();const o=orgFor(b.dataset.dpCust,b.dataset.dpVault);
  if(o)return open(o.id,null);
  const c=cu(),now=Date.now(),nm=b.dataset.dpCust;let id=slug(nm);if(c.orgs[id]&&!c.orgs[id].deleted)id=id+'-'+now.toString(36);
  c.orgs[id]={id,name:nm,vault:b.dataset.dpVault||'',aliases:[],notes:'',depts:{},updatedAt:now};saveCu();return open(id,null)}
 if(b=t.closest('[data-dp-org]')){e.preventDefault();e.stopPropagation();return open(b.dataset.dpOrg,null)}
 if(t.closest('[data-dp-neworg]')){e.preventDefault();e.stopPropagation();V={org:null,dept:null,edit:'neworg',draft:{name:''},wasNew:true};return draw()}
 if(b=t.closest('[data-dp-note]')){e.preventDefault();const o=orgFor(b.dataset.dpNote,b.dataset.dpVault);if(o)open(o.id,null);return}
},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&V){close();redrawBook()}});
// vault customer note (old Customers screen): a Departments button under the note title
function noteBtn(){const cuEl=document.querySelector('#customers');if(!cuEl||cuEl.hidden)return;const t=cuEl.querySelector('.cutitle');if(!t||cuEl.querySelector('.dp-notebtn'))return;
 const nm=t.textContent.trim();let vl='';try{const sm=cuEl.querySelector('.cumod small');vl=''}catch(x){}
 const o=orgFor(nm,vl),n=o?liveDepts(o).length:0;const btn=document.createElement('button');btn.type='button';btn.className='dp-notebtn';btn.dataset.dpNote=nm;
 btn.textContent='🏛 Departments'+(n?' ('+n+')':'')+' ›';if(!o){btn.dataset.dpCreate='1'}
 t.after(btn);
 if(!o){btn.onclick=ev=>{ev.preventDefault();const c=cu(),now=Date.now();let id=slug(nm);if(c.orgs[id]&&!c.orgs[id].deleted)id=id+'-'+now.toString(36);c.orgs[id]={id,name:nm,vault:'',aliases:[],notes:'',depts:{},updatedAt:now};saveCu();open(id,null)}}}
const cuEl=document.querySelector('#customers');if(cuEl)new MutationObserver(()=>noteBtn()).observe(cuEl,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
window.addEventListener('hm-synced',()=>{if(V&&!V.edit&&panel&&!panel.hidden)draw()});
// v100t: one-time seed of the NIFTEM Thanjavur department mapping, only if that organisation is not stored yet (never overwrites, never revives a removed one).
const SEED=[{"op": "dept", "orgId": "niftem-thanjavur", "orgName": "NIFTEM (Thanjavur)", "aliases": ["NIFTEM", "NIFTEM Thanjavur", "NIFTEM-T", "IIFPT"], "vault": "/murph desk/murph vault/customer universe/tamil nadu/trichy/niftem (thanjavur).md", "id": "food-engineering", "name": "Food Engineering", "order": 1, "updatedAt": 1798696800000, "about": "The ideas generated by other departments are given a shape in the Food Engineering department. It has modern fabrication facilities with manufacturing machines and tools, and works on its own or jointly with other departments to create new machines and processes for food processing industries.\nIt also works towards commercialisation: equipment for large-scale production is designed and production processes are optimised for adoption by the food industry, with quality control protocols built into the processes.\nTechnologies developed here include the multi-purpose yard drying implement (MYDI), continuous rice puffing unit, thermal disinfestation unit of paddy, low friction huller, improved parboiling unit, rice degermer, husk fired stove, small scale pulse dehusker and pedal operated winnower.", "professors": [{"name": "Dr N. Venkatachalapathy", "designation": "Professor and Head", "specialization": "Food Process Engineering", "email": "venkat@iifpt.edu.in"}, {"name": "Dr Sunil C.K", "designation": "Associate Professor", "specialization": "Food Process Engineering", "email": "sunil.ck@iifpt.edu.in"}, {"name": "Dr P. Krishnakumar", "designation": "Teaching Faculty (C)", "specialization": "Food Process Engineering", "email": "krishnakumar@iifpt.edu.in"}], "products": "UEI high-speed DAQ: fast signals on pilot rigs and machines, such as pressure, vibration, motor current and force during extrusion, milling, puffing or pumping trials.\nApplied Measurements load cells: force and weight measurement in pressing, cutting, hulling, conveying and drying-implement test rigs.\nDataTaker loggers: multi-channel temperature and humidity logging during drying, parboiling, heating, cooling and storage runs.", "research": "Department: design and development of machines and processes for food processing, farm-level gadgets, and commercialisation of these technologies.\nDr N. Venkatachalapathy: problems of farmers and primary processors at farm level, gadgets for value addition, cold storage and drying of farm produce.\nDr Sunil C.K: advances in food process engineering, unit operations in food processing, and development of low-cost technologies for food processing.\nDr P. Krishnakumar: food processing and post-harvest processing.", "notes": "Sources: niftem-t.ac.in/food_engineering.php and faculty profiles niftem-t.ac.in/profile/venkatachalapathy.php, sunil.php, krishnakumar.php (read 31 Dec 2026). Kannan's contacts at NIFTEM: Venkatachalapathy, K Harini, Sinija V R. NIFTEM-T also lists a separate Food Process Engineering department (Head: Dr V.R. Sinija), still to be mapped."}, {"op": "dept", "orgId": "niftem-thanjavur", "orgName": "NIFTEM (Thanjavur)", "id": "food-process-technology", "name": "Food Process Technology", "order": 2, "updatedAt": 1798696800000, "about": "", "professors": [{"name": "Dr R. Mahendran", "designation": "Professor and Head", "specialization": "Non thermal food processing technologies", "email": "mahendran@niftem-t.ac.in"}], "products": "", "research": "Advanced food processing technologies, particularly non-thermal processing (cold plasma and high-pressure processing), food structure and 4D food printing, supercritical CO₂ extraction, sustainable food processing, and value addition of agricultural commodities.", "notes": "Stub: Kannan met Dr R. Mahendran on 30 Dec 2026. Source: niftem-t.ac.in/profile/mahendran.php (read 31 Dec 2026). To be completed department-wise."}];
function seedOnce(){try{if(typeof META==='undefined'||typeof msave!=='function')return;const c=META.cu;if(c&&c.orgs&&c.orgs['niftem-thanjavur'])return;if(typeof HMApplyOp!=='function')return;SEED.forEach((o,i)=>HMApplyOp(o,{file:'seed-niftem',i}))}catch(e){console.warn('dept seed',e)}}
seedOnce();
window.HMDept={bookCard,rowChip,open,close,orgFor,data:cu};
})();
