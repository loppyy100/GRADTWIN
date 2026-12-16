// Signed-in pages share a small, encrypted student workspace.
const sections={
  home:['Home','home'],twin:['TOBULUS','quill'],planner:['Planner','calendar'],grades:['Grades','book'],
  library:['Learning Library','paper'],roadmap:['Roadmap','cap'],
  career:['Career Radar','radar'],resume:['Living Résumé','paper'],panel:['Blind Panel','users'],
  interview:['Interview Prep','briefcase'],campus:['Campus','school'],admissions:['Admissions','cap'],profile:['My profile','user']
};
const seats=[
  ['ats','ATS reviewer','Keywords & structure','list'],
  ['hr','Recruiter','Clarity & relevance','users'],
  ['technical','Technical lead','Depth & evidence','book'],
  ['manager','Hiring manager','Impact & ownership','briefcase'],
  ['industry','Industry specialist','Skills & opportunities','radar']
];
const esc=v=>escapeHTML(v);
const dateFormat=(d,fmt)=>new Date(d).toLocaleDateString('en-US',fmt);
const dateLabel=k=>dateFormat(k+'T12:00',{weekday:'long',month:'short',day:'numeric'});
const firstName=()=>profile.name.trim().split(/\s+/)[0];
const byDate=()=>[...profile.work.tasks].sort((a,b)=>a.when.localeCompare(b.when));
const onDay=d=>profile.work.tasks.filter(t=>t.when.startsWith(d)).sort((a,b)=>a.when.localeCompare(b.when));
const isFile=()=>window.location?.protocol==='file:';
const pageURL=key=>isFile()?'#/'+key:'/'+key;
function currentRoute(){
  const path=window.location;
  const fragment=path?.hash?.startsWith('#/')?path.hash.slice(2):path?.pathname?.slice(1);
  const key=fragment?.replace(/\/+$/,'');
  return Object.hasOwn(sections,key)?key:'home';
}
let sampleMode=false,route='home',selectedDay=dayKey(),saving=Promise.resolve(),saveError=false;
let kimi={configured:false},chatInput='',chatPending='',chatError='',running=false;
let panelErrors={},runningSeat='',reviewDraft='',saveSequence=0,pendingReviews=null;
let sampleEvidence='',examplesOpen=false;
let generation=0,toastTimer,jobDraft=null,comparedJob=null,resumeDraft=null;
const pinged=new Set();

function resetPages(){
  generatedSubject=null;shownCareers=[];
  admissionsState={};
  deskMinute='';
  tourStep=-1;setupTheme='night';
  generation++;sampleMode=false;pathOpen=true;resetDiscovery();resetReview();resetRoom();resetFeed();gradeTerm='';resetStudy();resetRoad();resetInterview();resetLibrary();scenario={};
  running=false;runningSeat='';panelErrors={};reviewDraft='';pendingReviews=null;
  sampleEvidence='';examplesOpen=false;
  resumeDraft=jobDraft=comparedJob=null;chatError=chatInput=chatPending='';
  saveError=false;pinged.clear();selectedDay=dayKey();
  $('#toast').hidden=true;
}
function toast(text){
  const el=$('#toast');
  el.textContent=text;el.hidden=false;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>el.hidden=true,4200);
}
const guestKey='gradtwin.guest.v1';
let guestId='';
function restoreGuest(){
  if(!local||isFile())return false;
  try{
    const saved=JSON.parse(localStorage.getItem(guestKey));
    if(!saved?.id||typeof saved.id!=='string')return false;
    const restored=readProfile(saved.profile);
    if(!restored?.work)return false;
    resetPages();profile=restored;guest=true;session=null;guestId=saved.id;
    sampleMode=saved.sample===true;
    if(sampleMode&&saved.original===sourceHash(blindText(profile)))sampleEvidence=blindText(profile);
    return true;
  }catch{return false;}
}
function rememberGuest(){
  if(!local||isFile())return;
  try{
    const prior=JSON.parse(localStorage.getItem(guestKey));
    if(guestId&&prior?.id!==guestId)throw Error('Guest session changed');
    const id=guestId||newRecordId();
    const stored=window.indexedDB?profile:{...profile,work:{...profile.work,materials:[]}};
    const payload=JSON.stringify({id,profile:stored,sample:sampleMode,original:sampleMode?sourceHash(sampleEvidence):''});
    try{localStorage.setItem(guestKey,payload);}
    catch{localStorage.removeItem(sourceCacheKey);localStorage.setItem(guestKey,payload);}
    if(!guestId)for(const [key,blob] of guestFiles)libraryDB('put',id+':'+key,blob).catch(()=>{});
    guestId=id;saveError=false;
  }catch{saveError=true;}
  updateSave();
}
function forgetGuest(){
  if(!guestId)return;
  const id=guestId;
  if(JSON.parse(localStorage.getItem(guestKey))?.id===id)localStorage.removeItem(guestKey);
  guestId='';
  for(const m of profile?.work?.materials||[])libraryDB('delete',id+':'+m.id).catch(()=>{});
  try{
    const cached=savedSources().filter(s=>s.id!==deskSources?.id);
    if(cached.length)localStorage.setItem(sourceCacheKey,JSON.stringify(cached));
    else localStorage.removeItem(sourceCacheKey);
    if(generatedSubject)localStorage.removeItem('gradtwin.subject.v1.'+generatedSubject.id);
  }catch{}
}
window.addEventListener('storage',event=>{
  if(!guestId||!guest||event.key!==guestKey&&event.key!==null)return;
  if(event.newValue&&JSON.parse(event.newValue)?.id===guestId)return;
  guestId='';dialog.close();resetPages();profile=null;guest=false;editing=false;draft=fresh();
  if(locked)signIn();else showStep(0);
});
function persist(){
  if (!profile) return;
  if(generatedSubject)prepareSubject();
  if (guest)return rememberGuest();
  const value=structuredClone(profile), key=session, seq=++saveSequence;
  const g=generation;
  saving=saving.then(async()=>{
    if(local) await saveDevice(value,key);
    else await account('PUT',value);
    if(g===generation && seq===saveSequence){saveError=false;updateSave();}
  }).catch(()=>{
    if(g===generation){saveError=true;updateSave();toast('Changes could not be saved. Keep this tab open and retry.');}
  });
}
function updateSave(){
  const slot=$('#storage-note');
  if(slot)slot.innerHTML=saveNotice();
}
function saveNotice(){
  if(saveError)return '<button class="error" data-action="retrySave">Save failed · Retry</button>';
  if(sampleMode)return 'Sample workspace';
  if(!guest)return '';
  return 'Guest session'+(deviceAvailable&&!locked?' · <button class="inline" data-action="saveLater">Save profile</button>':'');
}
let aiProbe;
async function probeAI(){
  if(isFile()||!window.location)return;
  if(aiProbe)return aiProbe;
  aiProbe=(async()=>{
    const key='gradtwin.ai-status.v1';
    try{
      const status=JSON.parse(localStorage.getItem(key));
      if(status?.configured===true&&status.checkedAt<=Date.now()&&status.checkedAt>Date.now()-sourceLifetime){
        kimi={configured:true};return;
      }
    }catch{}
    try{
      const res=await fetch('/api/kimi',{cache:'no-store',signal:AbortSignal.timeout(5000)});
      if(res.ok)kimi=await res.json();
      if(kimi.configured)try{localStorage.setItem(key,JSON.stringify({configured:true,checkedAt:Date.now()}));}catch{}
    }catch{kimi={configured:false};}
  })();
  try{await aiProbe;}finally{aiProbe=null;}
  if(profile&&!editing&&$('#ai-status'))$('#ai-status').textContent=aiStatus();
}
const aiStatus=()=>isFile()?'TOBULUS preview':kimi.configured?'TOBULUS ready':'TOBULUS unavailable';
async function askKimi(payload){
  if(!kimi.configured){await probeAI();if(!kimi.configured)throw new Error('TOBULUS is unavailable. Try again in a moment.');}
  let result;
  try{
    const res=await fetch('/api/kimi',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(72000)});
    result=await res.json();
  }catch{throw new Error('GradTwin lost the connection. Check your internet connection and retry.');}
  if(!result.text&&!result.data)throw new Error(result.error||'TOBULUS could not reply. Please try again.');
  return result;
}
function aiHelp(){
  if(isFile())return modal('TOBULUS preview',`<p>You can plan, review flashcards and draft messages here. For live answers and panel reviews, open GradTwin online. Your draft stays in this tab.</p>
    <a class="primary" href="https://gradtwin.vercel.app/home" target="_blank" rel="noopener noreferrer">Open GradTwin online</a>`);
  modal(kimi.configured?'About TOBULUS':'TOBULUS unavailable',`<p>${kimi.configured?'TOBULUS uses Kimi for tutoring and feedback. Check important details against your course materials.':'Live answers are unavailable right now. Your draft is safe in this tab. Try again in a moment.'}</p>
    <p>Leave private details out of chat and review anything you share.</p>
    <button class="primary" data-action="close">Got it</button>`);
}
function link(key,text=sections[key][0],css='inline'){
  return `<a href="${pageURL(key)}" data-action="nav" data-key="${key}" class="${css}">${text}</a>`;
}
function navigate(next,replace=false){
  if(!profile||!Object.hasOwn(sections,next))return;
  if(window.history && window.location) {
    const url=pageURL(next);
    if(currentRoute()!==next || !window.location.pathname?.match(/^\/[a-z]+$/) && !isFile()) {
      try{window.history[replace?'replaceState':'pushState']({},'',url);}
      catch{window.location.hash='/'+next;}
    }
  }
  route=next;render();
  window.scrollTo(0,0);
  content.querySelector('h1')?.focus({preventScroll:true});
}
function dashboard(){
  editing=false;
  deskMinute=localMinute(new Date());
  profile.work??=newWork();
  if(guest)persist();
  prepareSources();
  warmSources();
  prepareSubject();
  if(!editing&&!showAnswer)cardNumber=cardQueue(currentDeck()[2],profile.work.recalls)[0]?.i??0;
  pathOpen=profile.work.showPath??(sampleMode&&!window.matchMedia?.('(max-width:775px)').matches);
  navigate(currentRoute(),true);
}
const navGroups=[
  ['My Study Desk',['planner','grades','library','roadmap']],
  ['Career Prep',['career','resume','panel','interview','admissions']],
  ['Campus Life',['campus']]
];
const mobileTabs=['home','planner','roadmap','career','profile'];
function navItem(key,css='',body=''){
  const [label,mark]=sections[key];
  const text=body||icon(mark,19)+'<span>'+(key==='profile'?'Profile':label)+'</span>';
  return `<a href="${pageURL(key)}" data-action="nav" data-key="${key}"${css?' class="'+css+'"':''}${route===key?' aria-current="page"':''}>${text}</a>`;
}
function groupedLinks(more=false){
  return navGroups.map(([title,keys])=>{
    const items=keys.filter(key=>!more||!mobileTabs.includes(key));
    return `<div class="nav-group"><h2 class="nav-heading">${title}</h2>${items.map(key=>navItem(key)).join('')}</div>`;
  }).join('');
}
function authorCredit(){
  return '<a class="credit" href="https://github.com/loppyy100/GRADTWIN" rel="noopener noreferrer" target="_blank">GradTwin by Tobi Adepoju <span>GitHub ↗</span></a>';
}
function siteFooter(){
  return `<footer class="site-credit">${authorCredit()}<button class="inline" data-action="about">About</button>
    <button class="inline" data-action="privacy">Privacy</button></footer>`;
}
function workspaceNav(){
  const logo=$('#mark').content?.querySelector('svg')?.outerHTML||'';
  const name=firstName();
  const identity=`<span class="initial">${esc(name[0].toUpperCase())}</span><span>${esc(name)}<small>My profile</small></span><span id="profile-pin">${pinBadge()}</span>`;
  return `${navItem('twin','brand',logo+'<span>TOBULUS</span>')}
    <button class="open-menu${mobileTabs.includes(route)||route==='twin'?'':' current-group'}" data-action="menu" aria-haspopup="dialog">${icon('menu',19)}Menu</button>
    <nav class="desk-nav" aria-label="Pages">${navItem('home')}${groupedLinks()}<div class="desk-credit">${authorCredit()}<button class="inline" data-action="about">About</button></div></nav>
    <div class="side-foot">${navItem('profile','identity',identity)}
      <button data-action="aiHelp">${icon('spark',16)}<span id="ai-status">${aiStatus()}</span></button>
    </div>
    <nav class="mobile-tabs" aria-label="Main pages">${mobileTabs.map(key=>navItem(key)).join('')}</nav>`;
}
function render(){
  if (!profile||editing)return;
  if(tourStep<0){
    const kind=route==='career'?'jobs':route==='campus'?campusMode:route==='admissions'?'admissions':'';
    if(kind&&deskSources?.defaults[kind]===(kind==='admissions'?admissionsState:discoveries[kind]))
      warmSources(false,[kind]);
    if(generatedSubject&&['career','planner','grades','library','roadmap','resume','panel','interview'].includes(route))
      prepareGuidance(generatedSubject,studyContext(),true);
  }
  root.classList.add('inside');
  root.querySelector('.workspace').setAttribute('aria-label',sections[route][0]);
  document.title=sections[route][0]+' · GradTwin';
  utility.innerHTML=workspaceNav();
  const views={home:homePage,twin:twinPage,planner:plannerPage,grades:gradesPage,roadmap:roadmapPage,interview:interviewPage,library:libraryPage,career:careerPage,resume:resumePage,panel:panelPage,campus:campusPage,admissions:admissionsPage,profile:profilePage};
  const add=route==='home'||route==='planner';
  content.innerHTML=`<div class="page ${route}-page">
    <header class="page-head">
      <div class="page-title"><h1 tabindex="-1">${route==='home'?'My study desk':sections[route][0]}</h1>
        <div class="dateline"><span class="topdate">${dateFormat(new Date(),{weekday:'long',month:'long',day:'numeric'})}</span>
        <span id="storage-note">${saveNotice()}</span></div></div>
      <div class="head-actions">${themeButton()}${roomMenu()}
        ${add?`<button class="${route==='planner'?'secondary':'primary'} compact" data-action="add">${icon('plus',17)} Add item</button>`:''}
        ${route==='planner'?`<button class="primary compact timetable-import" data-action="importSchedule" aria-haspopup="dialog">${icon('upload',19)}Import timetable PDF</button>`:''}</div>
    </header>
    ${views[route]()}${siteFooter()}</div>`;
  if(route==='twin'){
    const log=$('#messages');log.scrollTop=log.scrollHeight;
  }
  applyTheme();
  if(tourStep<0){
    if(route==='home')loadFeed();
    if(route==='campus')loadCampusPhotos();
  }
  $('.desk-nav [aria-current]')?.scrollIntoView?.({block:'nearest',inline:'nearest'});
}

function profilePage(){
  const fields=[['Full name',profile.name],['Country of study',profile.country],['Age',profile.age||'Private'],['University',profile.school],['Major',profile.major],['Program','Year '+profile.year+' of '+profile.duration],['Target role',profile.role||'Exploring']];
  return `<div class="columns"><section class="card"><div class="row"><h2>Student details</h2>
    <button class="inline" data-action="edit">${icon('edit',17)} Edit profile</button></div>
    <dl>${fields.map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl></section>
    <section class="card stack"><h2>Account</h2><p>${guest?isFile()?'Offline guest changes last while this page is open.':'This browser keeps your guest workspace until you end the session. End it before sharing this device.':local?'Your profile and workspace are encrypted in this browser.':'Your workspace is saved to your signed-in account.'}</p>
    ${local&&session?'<button class="secondary" data-action="export">Export encrypted profile</button>':''}
    <button class="secondary" data-action="privacy">Privacy</button>
    <button class="secondary" data-action="feedSettings">Daily feed · ${esc(regionalName()||profile.country)}</button>
    <button class="secondary" data-action="aiHelp">TOBULUS settings</button>
    <button class="secondary" data-action="studyLog">${icon('award',17)}Study log & awards</button>
    <button class="secondary" data-action="tourStart">Take the app tour</button>
    <button class="secondary" data-action="intro">Replay paper intro</button>
    ${local||sampleMode?`<button class="primary" data-action="out">${guest?'End guest session':'Sign out'}</button>`:'<a class="primary" href="/signout-with-chatgpt?return_to=%2F" target="_top">Sign out</a>'}
    ${!guest?'<button class="remove" data-action="delete">Delete profile</button>':''}</section></div>`;
}
function agendaMarkup(){
  const today=dayKey(),items=onDay(selectedDay);
  const completed=items.filter(t=>t.done).length;
  const dayTitle=selectedDay===today?'Today’s plan':dateLabel(selectedDay);
  const next=byDate().find(t=>!t.done&&t.when.slice(0,10)>selectedDay);
  return `<div class="row agenda-heading"><h2>${dayTitle}</h2>
    <div class="pager"><button data-action="previous" aria-label="Previous week">${icon('left',16)}</button>
    <button data-action="today" aria-label="Go to today">Today</button>
    <button data-action="next" aria-label="Next week">${icon('right',16)}</button></div></div>
    ${weekStrip(selectedDay)}
    <div class="agenda-list">${taskList(items)}</div>
    ${!items.length&&next?`<button class="next inline" data-day="${next.when.slice(0,10)}" data-action="day">Next · ${esc(next.title)} · ${dateLabel(next.when.slice(0,10))}</button>`:''}
    <div class="row agenda-foot">
      <small aria-live="polite">${items.length?completed+' of '+items.length+' complete':dateLabel(selectedDay)}</small>
      ${link('planner','Full planner')}</div>`;
}
function refreshAgenda(focus){
  if(route!=='home'){render();return;}
  const slot=$('#home-agenda');
  slot.innerHTML=agendaMarkup();
  if($('#up-next'))$('#up-next').innerHTML=nowRibbon();
  updatePath();drawFeed();
  if(focus)slot.querySelector(focus)?.focus({preventScroll:true});
}
function homePage(){
  const p=profile;
  return `<section class="welcome">
    <div class="night-scene" role="img" aria-label="A student studying with her hamster and sleeping cat."></div>
    <div class="hello">
    <h2>Hi, ${esc(firstName())}!<span id="greeting-light">${icon('moon',29)}</span></h2>
    <div class="eyebrow">Year ${p.year} of ${p.duration} &nbsp;·&nbsp; ${esc(p.major)}</div>
    <form id="quick-chat"><label class="sr" for="quick">Ask TOBULUS</label>${icon('quill',21)}
    <input id="quick" placeholder="Ask TOBULUS anything…" maxlength="4000" autocomplete="off">
    <button aria-label="Open conversation">${icon('send',18)}</button></form>
    <div id="up-next">${nowRibbon()}</div></div>
    <span id="desk-pin">${deskPin()}</span>
  </section>
  ${gradeStrip()}
  ${pathBoard()}
  <div class="columns home-grid">
    <section id="home-agenda" class="card agenda">${agendaMarkup()}</section>
    <section id="review-deck" class="card review-deck">${reviewMarkup()}</section>
    ${feedSection()}
  </div>`;
}

function weekStrip(day){
  const first=shiftDay(day,-((new Date(day+'T12:00').getDay()+6)%7));
  return `<div class="week">${Array.from({length:7},(_,i)=>{
    const d=shiftDay(first,i);
    const items=onDay(d);
    return `<button data-action="day" data-day="${d}" ${d===day?'aria-current="date"':''} aria-label="${dateLabel(d)} · ${items.length} scheduled">
      <span>${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][i]}</span>${Number(d.slice(-2))}<i class="${items.some(t=>!t.done)?'booked':''}"></i></button>`;
  }).join('')}</div>`;
}
function taskList(list){
  if(!list.length)return `<div class="empty">${icon('calendar',29)}<h3>Your schedule is clear</h3>
    <button class="inline" data-action="add">${icon('plus',16)}Add a class or task</button></div>`;
  return list.map(t=>`<div class="task ${t.done?'done':''}" data-kind="${t.kind}">
    <time datetime="${t.when}">${t.when.slice(11)}</time>
    <button class="task-edit" data-action="editTask" data-id="${t.id}"><strong>${esc(t.title)}</strong>
      <small>${esc([t.kind,t.course,t.number,t.room,t.teacher,t.end?'until '+t.end:'',t.week?'Week '+t.week:'',t.attendance,t.remind&&!t.end?t.remind+' min reminder':''].filter(Boolean).join(' · '))}</small></button>
    ${t.kind==='Study'&&!t.done?`<button class="inline" data-action="startBlock" data-id="${t.id}" aria-label="Study ${esc(t.title)}">${icon('play',16)}</button>`:''}
    <button class="tick" data-action="complete" data-id="${t.id}" aria-pressed="${t.done}" aria-label="Toggle ${esc(t.title)}">${icon('check',15)}</button>
  </div>`).join('');
}

function plannerPage(){
  const upcoming=byDate().filter(t=>!t.done&&t.when.slice(0,10)>selectedDay).slice(0,5);
  return `<div class="columns"><section class="card">
    <div class="row term-tools"><button class="inline" data-action="findTime">${icon('clock',16)}Find study time</button>${termPicker()}</div>
    <div class="row"><h2>${dateLabel(selectedDay)}</h2><div class="pager">
      <button data-action="previous" aria-label="Previous week">${icon('left',18)}</button>
      <button data-action="today">Today</button>
      <button data-action="next" aria-label="Next week">${icon('right',18)}</button></div></div>
    ${guidanceSlot('planner')}
    ${weekStrip(selectedDay)}${taskList(onDay(selectedDay))}${weeklyAgenda()}
    </section><div class="stack"><section class="card"><h2>Coming up</h2>${upcoming.length?upcoming.map(t=>
    `<button class="later" data-action="day" data-day="${t.when.slice(0,10)}">${esc(t.title)}<small>${dateLabel(t.when.slice(0,10))} · ${t.when.slice(11)}</small></button>`).join(''):'<p>No upcoming items after this date.</p>'}</section>
    ${courseTracker()}<section class="card"><h2>${icon('bell',19)} Class reminders</h2><p>Keep this tab open for in-app reminders. Open an item to download it for your calendar.</p>
    <button class="inline" data-action="notify">Enable desktop alerts</button>
    ${profile.work.tasks.some(t=>t.kind==='Class')?'<button class="inline undo-schedule" data-action="allClasses">Download all classes (.ics)</button>':''}
    ${profile.work.tasks.some(t=>t.batch)?'<button class="inline undo-schedule" data-action="undoSchedule">Undo last timetable import</button>':''}</section></div></div>`;
}
function taskEditor(item=null,title='',kind='Task',suggestion={}){
  const d=new Date(Date.now()+3600000);
  const date=item?.when.slice(0,10)||suggestion.date||(['home','planner'].includes(route)&&selectedDay>dayKey(d)?selectedDay:dayKey(d));
  const time=item?.when.slice(11)||suggestion.time||String(d.getHours()).padStart(2,'0')+':00';
  const options=(items,selected)=>items.map(([v,t])=>`<option value="${v}" ${selected===v?'selected':''}>${t}</option>`).join('');
  modal(item?'Edit item':'Add to planner',`<form id="task-form" class="stack data-form" data-id="${item?.id||''}">
    <label>Title<input name="title" maxlength="150" value="${esc(item?.title||title.slice(0,150))}" placeholder="e.g. Machine learning lecture" required></label>
    <div class="pair"><label>Type<select name="kind">${options(['Class','Task','Study','Assignment','Exam'].map(x=>[x,x]),item?.kind||kind)}</select></label>
    <label>Reminder<select name="remind">${options([0,5,10,15,30,60].map(n=>[n,n?n+' min before':'Off']),item?.remind??10)}</select></label></div>
    <div class="pair"><label>Date<input type="date" name="date" min="${item?'2000-01-01':dayKey()}" max="2099-12-31" value="${esc(date)}" required></label>
    <label>Time<input name="time" type="time" value="${time}" required></label></div>
    <label>Course (optional)<input name="course" maxlength="90" list="course-options" value="${esc(item?.course||'')}" placeholder="Choose or type a course"><datalist id="course-options">${courseNames().map(n=>`<option value="${esc(n)}"></option>`).join('')}</datalist></label>
    ${item?.kind==='Class'?`<label>Attendance<select name="attendance">${options([['','Unmarked'],['Present','Present'],['Absent','Absent'],['Excused','Excused']],item.attendance)}</select></label>`:''}
    <details ${item?.end||item?.room||item?.number||item?.teacher?'open':''}><summary>Class details</summary><div class="pair">
      <label>Class number<input name="number" maxlength="50" value="${esc(item?.number||'')}"></label>
      <label>Room<input name="room" maxlength="90" value="${esc(item?.room||'')}"></label></div>
      <label>Teacher<input name="teacher" maxlength="90" value="${esc(item?.teacher||'')}"></label>
      <label>End time<input type="time" name="end" value="${item?.end||''}"></label></details>
    ${item?`<div class="row"><button type="button" class="inline" data-action="calendar" data-id="${item.id}">${icon('save',16)} Calendar file</button><button type="button" class="remove" data-action="removeTask" data-id="${item.id}">Delete</button></div>`:
      `<label>Repeat<select name="repeat">${options([[1,'Once'],[4,'Weekly for 4 weeks'],[8,'Weekly for 8 weeks'],[12,'Weekly for 12 weeks'],[16,'Weekly for 16 weeks']],1)}</select></label>`}
    <p class="error" role="alert" hidden></p>
    <label class="scale-check" id="task-override" hidden><input type="checkbox" name="allowOverlap">Keep overlapping items</label>
    <button class="primary">${item?'Save changes':'Add to planner'}</button></form>`);
}
function taskConflicts(items,tasks,id){
  const overlaps=[];
  for(const item of items){
    const [from,to]=intervalFor(item);
    for(const other of tasks){
      if(other.done||id&&other.id===id||item.when.slice(0,10)!==other.when.slice(0,10))continue;
      const [start,end]=intervalFor(other);
      if(from<end&&start<to)overlaps.push(other);
    }
  }
  return overlaps.sort((a,b)=>a.when.localeCompare(b.when));
}
function saveTask(form){
  const values=Object.fromEntries(new FormData(form));
  const tasks=profile.work.tasks;
  const id=form.dataset.id;
  const current=id&&tasks.find(t=>t.id===id);
  const when=values.date+'T'+values.time;
  const show=msg=>message(form.querySelector('.error'),msg);
  if(!values.title.trim())return show('Add a title.');
  if(!/^20\d\d-\d\d-\d\d$/.test(values.date)||shiftDay(values.date,0)!==values.date||!clockTime(values.time)||
    localMinute(new Date(when))!==when)return show('Choose a valid date and time.');
  if(when!==current?.when&&when<localMinute(new Date()))return show('Choose a future date and time.');
  if(values.end&&values.end<=values.time)return show('End time must be after start time.');
  const items=buildSchedule({...values,title:values.title.trim(),count:Number(values.repeat||1),remind:Number(values.remind)});
  if(!id && tasks.length+items.length>plannerLimit)return show('Remove an older item to make room.');
  const changed=!current||current.when!==when||current.kind!==values.kind||(current.end||'')!==(values.end||'');
  const conflicts=changed?taskConflicts(items,tasks,id):[];
  if(conflicts.length){
    const signature=JSON.stringify([when,values.end,values.kind,items.length,conflicts.map(t=>[t.id,t.when,t.end])]);
    if(!values.allowOverlap||form.dataset.conflicts!==signature){
      form.dataset.conflicts=signature;
      const check=form.querySelector('#task-override');
      check.hidden=false;check.querySelector('input').checked=false;
      const first=conflicts[0];
      show('Overlaps '+first.title+' on '+first.when.replace('T',' at ')+(conflicts.length>1?' and '+(conflicts.length-1)+' more.':'.')+' Change the time or confirm below.');
      check.querySelector('input').focus();
      return;
    }
  }
  if(id){
    const week=semesterWeek(values.date);
    const attendance=values.kind==='Class'&&values.attendance;
    tasks[tasks.indexOf(current)]={...items[0],id,done:current.done,...current.week&&week?{week}:{},...attendance?{attendance}:{}};
  }else tasks.push(...items);
  selectedDay=values.date;
  dialog.close();persist();
  if(route==='planner'||route==='home')refreshAgenda();
  toast('Saved to planner · '+dateLabel(values.date));
  checkReminders();
}
function checkReminders(){
  if(!profile?.work||editing)return;
  const now=Date.now();
  for(const task of profile.work.tasks){
    const diff=Date.parse(task.when)-now;
    const key=task.id+task.when+task.remind;
    if(!task.remind||task.done||diff<0||diff>task.remind*60000||pinged.has(key))continue;
    pinged.add(key);
    const text=task.title+' starts at '+task.when.slice(11);
    toast(text);
    if(window.Notification?.permission==='granted')try{new Notification('GradTwin',{body:text});}catch{}
  }
}

function readable(text){
  return esc(cleanSnippet(text,true)).replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>').replace(/^- /gm,'• ');
}
function twinPage(){
  const w=profile.work;
  const prompts=['Quiz me on a topic','Help with homework','Plan my week','Build a career roadmap'];
  const chatLines=w.messages.map(({content,role},i)=>`<div class="bubble ${role}"><b>${role==='user'?'You':'TOBULUS'}</b><div>${role==='user'?esc(content):readable(content)}</div>
    ${role==='assistant'?`<button class="inline" data-action="chatTask" data-index="${i}">${icon('plus',15)}Add a follow-up task</button>`:''}</div>`).join('');
  return `<div class="chat-card card">
    <div class="row"><button class="status-link" data-action="aiHelp">${icon('spark',18)} ${aiStatus()}</button>
    <button class="inline" data-action="clearChat" ${chatPending||!w.messages.length?'disabled':''}>Clear conversation</button></div>
    <div id="messages" aria-live="polite" role="log">
    ${!chatLines&&!chatPending?`<div class="chat-hi"><div class="tutor-seal">${icon('quill',32)}</div><h2>What’s on your mind, ${esc(firstName())}?</h2>
    <p>Bring a problem from class, plan your next week or explore ${esc(profile.role||profile.major)}.</p>
    <div class="suggest">${prompts.map((text,i)=>`<button data-action="prompt" data-index="${i}">${icon(['book','quill','calendar','briefcase'][i],17)}${text}</button>`).join('')}</div></div>`:''}
    ${chatLines}${chatPending?`<div class="bubble user">${esc(chatPending)}</div><div class="thinking">TOBULUS is thinking…</div>`:''}</div>
    ${chatError?`<p role="alert" class="error">${esc(chatError)}</p>`:''}
    <form id="chat-form"><label for="chat-text" class="sr">Message TOBULUS</label><textarea rows="3" id="chat-text" maxlength="16000" placeholder="Ask about a lecture, assignment or career goal…" ${chatPending?'disabled':''}>${esc(chatInput)}</textarea>
      <div class="row"><small>TOBULUS uses this chat, your study details, goals, skills and upcoming tasks. <button type="button" class="inline" data-action="privacy">Privacy</button></small>
      <button class="primary compact" ${chatPending?'disabled':''}>${icon('send',17)}Send</button></div></form></div>`;
}
function draftChat(text){
  if(chatPending){toast('Wait for the current reply first.');return;}
  chatInput=text.slice(0,16000);chatError='';navigate('twin');
  $('#chat-text').focus();
}
async function submitChat(input){
  if(!input||chatPending)return;
  const fromStudy=inStudy, current=profile, g=generation;
  if(!kimi.configured){
    await probeAI();
    if(g!==generation||profile!==current)return;
    if(!kimi.configured){
      if(fromStudy){if(inStudy)studyUnavailable();}
      else aiHelp();
      return;
    }
  }
  if(!profile||chatPending)return;
  const user={role:'user',content:input,sentOn:dayKey()};
  const messages=[...current.work.messages.slice(-12),user].map(({role,content})=>({role,content}));
  const context=JSON.stringify({
    field:profile.major,year:profile.year,duration:profile.duration,focus:profile.goals,
    role:profile.role,skills:profile.work.skills,localDate:dayKey(),
    upcoming:byDate().filter(t=>!t.done&&t.when.slice(0,10)>=dayKey()).slice(0,7).map(({title,when})=>({title,when}))
  });
  chatPending=input;chatError='';
  if(fromStudy)studyDraft='';else chatInput='';
  syncStudy();
  if(route==='twin')render();
  try{
    const {text}=await askKimi({messages,context});
    if(g!==generation||profile!==current)return;
    current.work.messages=[...current.work.messages.slice(-22),user,{role:'assistant',content:text}];
    persist();
    if(route!=='twin'&&!inStudy)toast('TOBULUS replied.');
  }catch(e){
    if(g!==generation)return;
    chatError=e.message;
    if(fromStudy)studyDraft=input;else chatInput=input;
  }finally{
    if(g===generation){
      chatPending='';
      updatePath();
      syncStudy();
      if(route==='twin'&&!editing){render();if(!inStudy)$('#chat-text').focus();}
    }
  }
}
// A comparison belongs to this tab. The reviewed résumé and interview brief use profile.work only.
function comparisonWork(){
  return comparedJob?{...profile.work,job:comparedJob.job}:profile.work;
}
function compareJob(){
  const job=$('#job-text').value.trim();
  if(!job){$('#job-text').focus();toast('Paste a job description first.');return;}
  jobDraft=comparedJob={job,role:$('#role-input').value.trim()};
  const section=$('#job-comparison');
  section.innerHTML=jobComparison();
  section.focus();
}
function careerPage(){
  const w=profile.work;
  return `<section class="card job-search"><div class="row"><h2>Find opportunities in ${esc(discoveries.jobs?.country||profile.country)}</h2>
    <button class="inline" data-action="rankCareers">${icon('radar',16)} Explore career matches</button></div>
    ${guidanceSlot('career')}
    ${discoveryForm('jobs')}<div id="search-results" aria-live="polite">${searchCards('jobs')}</div></section>
    <div class="columns balanced">
    <form class="card data-form stack" id="job-form">
      <h2>Compare a job posting</h2>
      <label>Posting role<input name="role" id="role-input" maxlength="90" placeholder="e.g. Algorithm engineer" value="${esc(jobDraft?.role??profile.role)}"></label>
      <label>Job description<textarea id="job-text" name="job" maxlength="6000" rows="10" required placeholder="Paste a listing, including skills and requirements…">${esc(jobDraft?.job??w.job)}</textarea></label>
      <p>Compare English and Chinese skill terms with your résumé. Your career goal and review briefs stay unchanged.</p>
      <button class="primary">Compare</button></form>
    <section class="card results" id="job-comparison" tabindex="-1" aria-live="polite">${jobComparison()}</section></div>`;
}
function jobComparison(){
  const w=comparisonWork(),{present,missing}=skillGaps(w);
  return `<h2>Skill comparison</h2>
      ${comparedJob?.role?`<strong>${esc(comparedJob.role)}</strong>`:''}
      ${w.job?`<p>${present.length} of ${present.length+missing.length} recognized terms appear on your résumé.</p>
        <h3>In your résumé</h3><div class="tags">${present.map(t=>`<span>${esc(t)}</span>`).join('')||'<p>No matched terms yet.</p>'}</div>
        <h3>Worth checking</h3>
        ${missing.map((t,i)=>`<div class="row gap-item"><span>${esc(t)}</span><button class="inline" data-action="learn" data-index="${i}">${icon('plus',15)}Plan study</button></div>`).join('')||'<p>No additional terms found. Review the posting for other requirements.</p>'}
        <button class="secondary full" data-action="jobChat">${icon('spark',17)} Discuss with TOBULUS</button>`:
        `<div class="empty">${icon('radar',40)}<h3>Start with a real listing</h3><p>Compare a posting to see matches and plan a study session for each gap.</p></div>`}
      <div class="links">${link('resume','Edit résumé')}${link('panel','Open Blind Panel')}${link('interview','Practice interview')}${link('roadmap','Build a learning plan')}</div>`;
}
const resumeKeys=[['summary','Summary','Your focus and what you want to work on',3,1000],
  ['skills','Skills','e.g. Python, SQL, PyTorch',2,1000],
  ['projects','Projects','Project name, what you built and what changed',5,3600],
  ['experience','Experience & achievements','Internships, volunteering, awards or leadership',5,3600]];
function resumePreview(w){
  return `<h2>${esc(profile.name)}</h2><p>${esc(profile.role)}</p>
    ${w.summary?`<p class="preserve">${esc(w.summary)}</p>`:''}
    <h3>Education</h3><strong>${esc(profile.school)}</strong>
    <p>${esc(profile.major)} · Year ${profile.year} of ${profile.duration}</p>
    ${resumeKeys.slice(1).filter(([key])=>w[key].trim()).map(([key,label])=>`<h3>${label}</h3><p class="preserve">${esc(w[key])}</p>`).join('')}`;
}
function resumePage(){
  const w=resumeDraft||profile.work;
  return `<div class="columns balanced"><form class="card stack data-form" id="resume-form">
    <div class="row"><h2>Build your résumé</h2>${link('profile','Education details')}</div>
    ${guidanceSlot('resume')}
    ${resumeKeys.map(([key,label,placeholder,rows,max])=>`<label>${label}<textarea name="${key}" placeholder="${placeholder}" rows="${rows}" maxlength="${max}">${esc(w[key])}</textarea></label>`).join('')}
    <button class="primary">Save résumé</button><button class="inline" type="button" data-action="polish">${icon('spark',18)}Improve a project with TOBULUS</button>
    </form><div class="stack">
      <div class="row"><h2>Preview</h2><button class="inline" data-action="print">${icon('print',17)} Print / Save PDF</button></div>
      <div class="card" id="resume-analysis">${analysisMarkup(w)}</div>
      <div class="cv" id="cv">${resumePreview(w)}</div>
      <button class="secondary" data-action="reviewSaved">Save and open Blind Panel</button>
      <p>Education comes from your profile. Changing résumé evidence resets previous panel scores.</p></div></div>`;
}
function saveResume(){
  const before=blindText(profile);
  if(resumeDraft) Object.assign(profile.work,resumeDraft);
  if(before!==blindText(profile))trackResume();
  resumeDraft=null;
  invalidateReviews(before);
  persist();
}
function invalidateReviews(before){
  if(before!==blindText(profile)){
    clearReviews(profile.work);
    if(practice?.setup)resetInterview();
  }
}
function clearReviews(work){
  const completed=Object.values(work.reviews);
  if(completed.length===seats.length)work.lastPanelScore=Math.round(completed.reduce((n,r)=>n+r.score,0)/completed.length);
  work.reviews={};panelErrors={};reviewDraft='';examplesOpen=false;
}
// Illustrative notes stay out of the student's reviews, scores and saved profile.
const exampleNotes={
  ats:'Strength: Python, SQL and Git match the posting.\nGap: The project does not name its data structures.\nNext step: Name the graph representation you used and explain why it fit.',
  hr:'Strength: The campus route planner is easy to picture.\nGap: The summary gives no example of your work.\nNext step: Lead with the Python tool and the routes it compares.',
  technical:'Strength: The planner solves a concrete shortest-path problem.\nGap: How did you check that each route was shortest?\nNext step: Test three routes by hand and compare the distances with the program.',
  manager:'Strength: The tool addresses a familiar campus problem.\nGap: The project gives no evidence of user feedback.\nNext step: Ask a classmate to try a route and record one point of confusion.',
  industry:'Strength: Python and NumPy give you a starting point for model evaluation.\nGap: The posting mentions PyTorch, but the résumé gives no example.\nNext step: Train a small PyTorch model and compare training and validation errors.'
};
function canShowExamples(){
  return sampleMode&&!running&&!Object.keys(profile.work.reviews).length&&sampleEvidence===blindText(profile);
}
function panelFeedback(id){
  if(examplesOpen&&canShowExamples())return exampleNotes[id];
  return (pendingReviews||profile.work.reviews)[id]?.text;
}
function feedbackMarkup(text){
  return text.split(/\r?\n/).filter(line=>line.trim()).map(line=>
    '<div>'+readable(line.trim()).replace(/^(Strength|Gap|Next step)[:：]\s*/i,'<strong>$1</strong> ')+'</div>'
  ).join('');
}
function panelPage(){
  const w=profile.work;
  const shown=pendingReviews||w.reviews,reviews=Object.values(shown);
  const available=canShowExamples(),examples=available&&examplesOpen;
  const avg=reviews.length===5?Math.round(reviews.reduce((n,item)=>n+item.score,0)/5):null;
  const problem=reviewProblem(blindText(profile));
  return `<section class="card panel-summary">
    <div><h2>${esc(profile.role||profile.major)}</h2>
    ${guidanceSlot('resume')}
    <p>${examples?'These five examples use Alex’s original résumé. They are prewritten and carry no AI scores.':'One AI model reviews your résumé from five perspectives. Each review uses a separate prompt and the same text. Scores are for coaching.'}</p>
    <div class="links">${link('resume','Edit résumé')}${link('career','Compare a posting')}${link('interview','Practice interview')}</div></div>
    <div>${examples?'<strong class="example-label">Example feedback</strong>':avg!==null?`<strong class="average">${avg}<small>/100</small></strong>`:`<strong>${reviews.length} of 5 reviews</strong>`}
    ${available?`<button class="${!kimi.configured&&!examples?'primary compact':'inline'}" data-action="panelExamples" aria-pressed="${examples}" aria-controls="panel-cards">${examples?'Hide examples':'View example reviews'}</button>`:''}
    <button class="${available&&!kimi.configured?'inline':'primary compact'}" data-action="prepareReview" ${running||problem?'disabled':''}>${running?'Reviewing…':reviews.length?'Review again':available&&!kimi.configured?'About live reviews':'Preview & review'}</button>
    ${problem?`<small>${esc(problem)}</small>`:''}
    ${!running&&Object.keys(panelErrors).length?`<p role="alert" class="error">The review was incomplete. ${reviews.length?'Your previous feedback is still shown.':'No scores were saved.'} Please retry.</p>`:''}</div></section>
    <div id="panel-cards" class="review-grid">${seats.map(([id,label,focus,mark])=>{
      const review=shown[id],text=panelFeedback(id);
      return `<section class="card judge"><div class="row"><span class="tile">${icon(mark,22)}</span>
      ${review?`<strong>${review.score}/100</strong>`:examples?'<small class="example-label">Example</small>':''}</div><h2>${label}</h2><p>${focus}</p>
      ${text?`<div class="feedback">${feedbackMarkup(text)}</div><div class="links"><button class="inline" data-action="practiceGap" data-id="${id}">${icon('quill',16)}Practice this gap</button><button class="inline" data-action="follow" data-id="${id}">${icon('plus',16)}Plan next step</button></div>`:
        runningSeat===id?'<p class="thinking">Review in progress…</p>':panelErrors[id]?`<p class="error">${esc(panelErrors[id])}</p>`:''}
      </section>`;
    }).join('')}</div>`;
}
function prepareReview(){
  if(running)return;
  const problem=reviewProblem(blindText(profile));
  if(problem)return toast(problem);
  if(!kimi.configured)return aiHelp();
  modal('Check the review text',`<form class="data-form stack" id="review-form"><p>Names, school and contact fields are omitted or masked automatically. Check for identifying details in your own text. Edits here apply only to this review.</p>
    <label>Text for all five AI reviews<textarea id="evidence" rows="10" maxlength="19000" required>${esc(reviewDraft||blindText(profile))}</textarea></label>
    <p>One model runs five reviews. Your saved scores change only when all five finish.</p>
    <p id="review-error" class="error" role="alert" hidden></p>
    <button class="primary">Run five reviews</button></form>`);
}
async function runPanel(evidence){
  if(running)return;
  const problem=reviewProblem(blindText(profile))||reviewProblem(evidence);
  if(problem){
    const error=$('#review-error');
    if(error){message(error,problem);$('#evidence')?.focus();}
    else toast(problem);
    return;
  }
  const g=generation;
  const current=profile,original=blindText(current);
  reviewDraft=evidence;examplesOpen=false;
  const staged={};
  dialog.close();running=true;panelErrors={};pendingReviews=staged;
  for(const [id] of seats){
    if(g!==generation||current!==profile||blindText(profile)!==original)break;
    runningSeat=id;
    if(route==='panel')render();
    try{
      const result=await askKimi({judge:id,evidence});
      if(g!==generation||current!==profile||blindText(profile)!==original)break;
      if(!Number.isInteger(result.score)||result.score<0||result.score>100||!result.text?.trim())throw new Error('Incomplete review.');
      staged[id]=result;updatePath();
    }catch(e){
      if(g!==generation||current!==profile||blindText(profile)!==original)break;
      panelErrors[id]=e.message;
    }
  }
  if(g===generation){
    const complete=Object.keys(staged).length===seats.length&&current===profile&&blindText(profile)===original;
    if(complete){
      current.work.reviews=staged;delete current.work.lastPanelScore;persist();
    }
    running=false;pendingReviews=null;runningSeat='';updatePath();
    if(route==='panel')render();
    else toast(complete?'Blind Panel finished. Open the panel to see results.':'Review incomplete. No new scores saved.');
  }
}
function download(text,name,type){
  const url=URL.createObjectURL(new Blob([text],{type}));
  const a=document.createElement('a');a.href=url;a.download=name;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
async function importProfile(form){
  if(!local||locked||busy)return;
  const file=$('#imported').files[0];
  busy=true;
  try{
    if(!file||file.size>7000000)throw new Error();
    const record=await file.text();
    const saved=await openDevice($('#import-password').value,record);
    if(localStorage.getItem(profileKey))throw new Error();
    await saveDevice(saved.profile,saved.session);
    profile=saved.profile;session=saved.session;locked=true;guest=false;
    dialog.close();dashboard();maybeTour();
  }catch{message(form.querySelector('.error'),'Couldn’t import this profile. Check the file and password.');}
  finally{busy=false;}
}
function pageSubmit(form){
  switch(form.id){
    case 'discover-form': searchCampus(form.dataset.kind,$('#discovery-query').value,$('#career-country')?.value?.trim()||profile.country);break;
    case 'quick-chat':draftChat($('#quick').value);break;
    case 'chat-form':submitChat($('#chat-text').value.trim());break;
    case 'task-form':saveTask(form);break;
    case 'resume-form':saveResume();render();toast('Résumé updated.');break;
    case 'review-form':runPanel($('#evidence').value.trim());break;
    case 'import-form':importProfile(form);break;
    case 'job-form':compareJob();break;
    default:return false;
  }
  return true;
}
function pageAction(action,button){
  if(jobAction(action,button))return true;
  if(action==='rankCareers'){showRoles();return true;}
  if(action==='roleJobs'||action==='roleProject'){
    const choice=shownCareers[Number(button.dataset.index)];
    if(!choice)return true;
    dialog.close();
    if(action==='roleJobs')searchCampus('jobs',choice.role);
    else if(addExtra(Number(profile.year),choice.exercise))navigate('roadmap');
    return true;
  }
  if(action==='compareListing'){compareListing(+button.dataset.index);return true;}
  const {id,index,key,day}=button.dataset;
  const w=profile?.work;
  const item=w?.tasks.find(t=>t.id===id);
  switch(action){
    case 'sample':sampleWorkspace();break;
    case 'foldPath':foldPath(button);break;
    case 'search':campusMode=button.dataset.kind;render();break;
    case 'moreCampus':{
      const state=discoveries[campusMode];
      state.limit=(state.limit||20)+20;paintSource(campusMode,state);break;
    }
    case 'fieldSearch':searchCampus(campusMode,profile.major);break;
    case 'planResult':planResult(button.dataset.kind,index);break;
    case 'about':modal('About GradTwin',`<p>${authorCredit()}</p><p>Plan your semester, study with TOBULUS and prepare for your next career step.</p>
      <button class="inline" data-action="privacy">Privacy</button>`);break;
    case 'menu':modal('Menu',`<nav class="page-menu" aria-label="More pages">${navItem('twin')}${groupedLinks(true)}</nav>${siteFooter()}`);break;
    case 'nav':
      if(dialog.open)dialog.close();
      if(['home','planner'].includes(key)&&!['planner','home'].includes(route))selectedDay=dayKey();
      navigate(key);break;
    case 'aiHelp':aiHelp();break;
    case 'retrySave':persist();break;
    case 'export':saving.then(()=>{if(session&&!saveError)download(localStorage.getItem(profileKey),'Student.gradtwin','application/octet-stream');});break;
    case 'import':modal('Import profile',`<form class="data-form stack" id="import-form">
      <p>Choose the encrypted file exported from My profile. The password stays in your browser.</p>
      <label>Profile backup<input id="imported" type="file" accept=".gradtwin" required></label>
      <label>Profile password<input id="import-password" type="password" autocomplete="current-password" required></label>
      <p class="error" role="alert" hidden></p><button class="primary">Import & sign in</button></form>`);break;
    case 'prompt':draftChat(['Quiz me on a core topic in '+profile.major+'. Ask me one question at a time.','Help me work through this homework problem step by step: ','Make a study plan for my week using my upcoming tasks.','Build a realistic roadmap for the rest of my degree toward '+(profile.role||profile.major)+'.'][index]);break;
    case 'chatTask':{
      const request=w.messages[Number(index)-1];
      if(request?.role!=='user')break;
      const task=chatTaskDetails(request.content,request.sentOn);
      taskEditor(null,task.title,task.kind,task);
      break;
    }
    case 'clearChat':modal('Clear this conversation?', '<p>This removes the saved messages in this workspace.</p><button class="primary danger" data-action="eraseChat">Clear conversation</button>');break;
    case 'eraseChat':w.messages=[];chatError='';dialog.close();persist();render();break;
    case 'today':selectedDay=dayKey();refreshAgenda('[data-action=today]');break;
    case 'next':case 'previous':selectedDay=shiftDay(selectedDay,action==='next'?7:-7);refreshAgenda('[data-action='+action+']');break;
    case 'day':selectedDay=day;refreshAgenda('[aria-current=date]');break;
    case 'add':taskEditor(null,'',route==='campus'?'Task':'Class');break;
    case 'complete':item.done=!item.done;persist();refreshAgenda('[data-action=complete][data-id="'+id+'"]');break;
    case 'editTask':taskEditor(item);break;
    case 'calendar':download(asCalendar(item),'GradTwin.ics','text/calendar');break;
    case 'allClasses':download(asCalendar(byDate().filter(t=>t.kind==='Class')),'GradTwin-classes.ics','text/calendar');break;
    case 'removeTask':w.tasks=w.tasks.filter(t=>t.id!==id);dialog.close();persist();refreshAgenda();break;
    case 'notify':
      if(!window.Notification){toast('Desktop notifications are unavailable. Use calendar export instead.');break;}
      Notification.requestPermission().then(state=>toast(state==='granted'?'Desktop alerts enabled while GradTwin is open.':'Alerts are off. Use calendar export instead.')).catch(()=>toast('Could not enable desktop alerts.'));break;
    case 'learn':taskEditor(null,'Practice '+skillGaps(comparisonWork()).missing[index]+' for '+(comparedJob?.role||profile.role||profile.major),'Study');break;
    case 'jobChat':draftChat('Compare this job ad with my skills and identify three learning priorities. Here is the ad:\n'+comparisonWork().job);break;
    case 'print':window.print();break;
    case 'reviewSaved':saveResume();navigate('panel');break;
    case 'polish':draftChat('Help me improve this résumé project description using only facts I provide. Ask for any missing evidence.\n'+(resumeDraft||w).projects);break;
    case 'prepareReview':prepareReview();break;
    case 'panelExamples':
      if(canShowExamples()){
        examplesOpen=!examplesOpen;render();
        $('[data-action=panelExamples]')?.focus({preventScroll:true});
      }
      break;
    case 'follow':{
      const text=panelFeedback(id);
      if(text)taskEditor(null,text.split(/next step\s*[:：]/i).at(-1).trim()||'Review feedback','Task');
      break;
    }
    default:return false;
  }
  return true;
}

function rememberForm(el){
  if(el.id==='practice-brief')practice={setup:true,draft:el.value};
  if(el.id==='practice-answer'&&practice)practice.answer=el.value;
  if(el.id==='chat-text')chatInput=el.value;
  if(el.id==='discovery-query'&&route==='career')jobSearchDraft=el.value;
  if(el.form?.id==='job-form')jobDraft={role:$('#role-input').value,job:$('#job-text').value};
  if(el.form?.id==='resume-form'){
    resumeDraft=Object.fromEntries(resumeKeys.map(([key])=>[key,profile.work[key]]));
    Object.assign(resumeDraft,Object.fromEntries(new FormData(el.form)));
    $('#cv').innerHTML=resumePreview(resumeDraft);
    const analysis=$('#resume-analysis');
    if(analysis)analysis.innerHTML=analysisMarkup(resumeDraft);
  }
}
document.addEventListener('keydown',e=>{
  if(['chat-text','mode-text'].includes(e.target.id)&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();e.target.form.requestSubmit();}
});
window.addEventListener('popstate',()=>{
  if(!profile||editing||mailBusy||libraryBusy)return;
  tourStep=-1;
  if(dialog.open)dialog.close();
  route=currentRoute();render();
});
setInterval(checkReminders,15000);

function sampleWorkspace(){
  const chosenTheme=setupTheme;
  resetPages();guest=true;sampleMode=true;editing=false;session=null;
  const today=dayKey();
  const w=newWork();
  w.theme=chosenTheme;
  w.region='Harbin';
  seedReadings(w,today);
  w.grades.subjects=[
    {name:'Calculus',term:'Year 1 · Term 2',credits:4,points:3.6,final:true,tests:[]},
    {name:'Programming',term:'Year 1 · Term 2',credits:3,points:3.8,final:true,tests:[]},
    {name:'Machine learning',term:'Year 2 · Term 1',credits:4,points:2.9,final:false,tests:[
      ...[88,84,82,79,76,74,69].map((score,i)=>({topic:'Overfitting',score,date:shiftDay(today,-49+6*i)})),
      {topic:'Linear regression',score:86,date:shiftDay(today,-7)},{topic:'Overfitting',score:62,date:shiftDay(today,-1)}]},
    {name:'Data structures',term:'Year 2 · Term 1',credits:3,points:3.5,final:false,tests:[{topic:'Shortest paths',score:71,date:today}]},
    {name:'Probability',term:'Year 2 · Term 1',credits:3,points:null,final:false,tests:[]}
  ];
  w.skills='Python, SQL, Git, NumPy';
  w.summary='Second-year AI student interested in machine learning and model evaluation.';
  w.projects='Campus route planner\nBuilt a Python tool to compare shortest paths between university buildings.';
  w.job='Sample internship · Algorithm engineering\nUse Python and SQL to build and test machine learning models. Experience with PyTorch, Git and data structures is helpful.';
  for(const [title,kind,date,time] of [
    ['Machine learning lecture','Class',today,'09:00'],['Prepare a project demo','Task',today,'14:00'],
    ['Review shortest paths','Study',today,'18:30'],['Data structures seminar','Class',shiftDay(today,1),'10:00']
  ])w.tasks.push(...buildSchedule({title,kind,date,time,remind:0}));
  profile={name:'Alex Chen',country:'China',school:'Harbin Institute of Technology',major:'Artificial Intelligence',
    role:'Algorithm engineer',duration:'4',year:'2',age:'',goals:['study','career','events','resume'],work:w};
  sampleEvidence=blindText(profile);
  dashboard();
}
