let campusMode='events';
let discoveries={};
let jobSearchDraft;
function resetDiscovery(){
  campusMode='events';
  discoveries={};
  jobSearchDraft=undefined;
  photos=null;
}
function autoJobs(){
  if(!profile.work.daily||isFile()||!window.location)return;
  const previous=discoveries.jobs;
  if(previous?.loading||previous&&Date.now()-previous.checkedAt<(previous.mode==='live'?1800000:60000))return;
  searchCampus('jobs',previous?.topic||profile.role||profile.major,true);
}
function jobCards(){
  return discoveries.jobs?.mode==='live'?discoveries.jobs.cards:[];
}
function discoveryNote(state){
  if(isFile())return 'Open GradTwin online to search live sources.';
  if(state?.reason==='empty')return 'No matching sources found. Try a broader search.';
  if(state?.reason==='unconfigured')return 'Live search is unavailable right now.';
  if(state?.reason)return 'Live search is unavailable. Please retry.';
  return 'Search to see current results.';
}
function jobResults(){
  const state=discoveries.jobs,term=state?.topic||profile.role||profile.major;
  if(state?.loading)return `<div class="search-loading" role="status"><span class="spinner"></span>Checking current listings for ${esc(term)}…</div>`;
  const cards=jobCards();
  if(!cards.length){
    const type=profile.year===profile.duration?'graduate':'internship';
    const url='https://www.linkedin.com/jobs/search/?keywords='+encodeURIComponent(term+' '+type)+'&location='+encodeURIComponent(profile.country);
    return `<div class="tracker"><small>${discoveryNote(state)}</small>
      <a class="inline" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Search LinkedIn for ${esc(term)} · ${esc(profile.country)} ↗</a>
      <small>You can also paste a posting below to compare it with your résumé.</small></div>`;
  }
  return `<div class="row search-status"><h3>Live search results</h3><small>Checked ${dateFormat(state.checkedAt,{hour:'2-digit',minute:'2-digit'})} · Confirm availability with the employer.</small></div>
    <div class="job-results">${cards.map((c,index)=>`<article class="listing">
      <div><h3><a href="${esc(c.url)}" rel="noopener noreferrer" target="_blank">${esc(c.name)} ↗</a></h3>
      <small>${esc(new URL(c.url).hostname)} · ${esc(c.location)} · ${esc(c.time==='Time not listed'?'Check deadline':c.time)}</small>
      <p>${esc(c.description)}</p></div>
      <div><button class="inline" data-action="compareListing" data-index="${index}">Compare</button>
      <button class="inline" data-action="planResult" data-kind="jobs" data-index="${index}">${icon('plus',15)}Plan</button></div></article>`).join('')}</div>`;
}
function compareListing(index){
  const item=jobCards()[index];
  if(!item)return;
  jobDraft={role:item.name.split(' · ').at(-1).slice(0,90),job:[item.name,item.location,item.description,item.url].join('\n').slice(0,6000)};
  $('#role-input').value=jobDraft.role;$('#job-text').value=jobDraft.job;
  compareJob();
}
function discoveryForm(kind){
  const query=kind==='jobs'?(jobSearchDraft??discoveries.jobs?.topic??(profile.role||profile.major)):(discoveries[kind]?.topic||'');
  const example={events:'Topic or leave blank for all events',groups:'Club, society or interest',jobs:'Role or job keyword'}[kind];
  return `<form class="search-form" id="discover-form" data-kind="${kind}">
    <label class="sr" for="discovery-query">Search ${discoveryTypes[kind].label}</label>
    <input type="search" id="discovery-query" value="${esc(query)}" maxlength="120" placeholder="${example}">
    <button class="primary compact" ${discoveries[kind]?.loading?'disabled':''}>${icon('spark',17)}Search</button>
  </form>`;
}
function eventFit(item){
  const stamp=item.time?.match(/^(\d{4}-\d\d-\d\d)[T ](\d\d:\d\d)(?!\d)/);
  if(!stamp||!clockTime(stamp[2])||!Number.isFinite(Date.parse(stamp[1]))||shiftDay(stamp[1],0)!==stamp[1])return '';
  const minute=minutesAt(stamp[2]);
  const overlap=profile.work.tasks.find(t=>{
    if(t.done||!t.when.startsWith(stamp[1]))return false;
    const [start,end]=intervalFor(t);
    return start<minute+30&&end>minute;
  });
  const note=overlap?'First 30 min overlap · '+overlap.title:'First 30 min free in Planner';
  return `<small class="event-fit">${icon('calendar',14)} ${esc(note)}</small>`;
}
function campusPage(){
  const kind=campusMode;
  return `<div class="campus-hero">${campusCover()}</div>
    <section class="card discoveries"><div class="row">
    <div class="switch">${['events','groups'].map(k=>`<button data-action="search" data-kind="${k}" aria-pressed="${kind===k}">${icon(discoveryTypes[k].icon,17)}${discoveryTypes[k].label}</button>`).join('')}</div>
    <button class="inline" data-action="add">${icon('plus',17)}Add to planner</button></div>
    ${discoveryForm(kind)}
    <button class="inline field-search" data-action="fieldSearch">Find ${kind==='events'?'events':'groups'} for ${esc(profile.major)}</button>
    <div id="search-results" aria-live="polite">${searchCards(kind)}</div></section>`;
}
function searchCards(kind){
  if(kind==='jobs')return jobResults();
  const state=discoveries[kind];
  if(state?.loading)return `<div class="search-loading" role="status"><span class="spinner"></span><div><h3>Searching for ${discoveryTypes[kind].label.toLowerCase()}…</h3>
    <p>Finding sources and organizing names, times and locations.</p></div></div>`;
  const cards=resultList(kind);
  if(!cards.length)return `<div class="tracker"><small>${discoveryNote(state)}</small></div>`;
  return `<div class="row search-status"><h3>Live search results</h3>
    <small>Check times with the organizer.</small></div>
    <div class="discovery-grid">${cards.map((item,index)=>`<section class="result-card">
      <div class="row"><span class="tile">${icon(discoveryTypes[kind].icon,20)}</span><small>${esc(new URL(item.url).hostname.replace(/^www\./,''))}</small></div>
      <h3>${esc(item.name)}</h3>
      <div class="result-meta">${icon('clock',16)}<span>${esc(item.time)}</span></div>
      <div class="result-meta">${icon('pin',16)}<span>${esc(item.location)}</span></div>
      <p>${esc(item.description)}</p>${kind==='events'?eventFit(item):''}
      <div class="row"><a target="_blank" rel="noopener noreferrer" class="inline" href="${esc(item.url)}">View source</a>
      ${mapButton(item,kind,index)}<button data-action="planResult" data-kind="${kind}" data-index="${index}" class="inline">${icon('plus',15)}Plan</button></div>
    </section>`).join('')}</div>`;
}
async function searchCampus(kind,topic='',automatic=false){
  if(!Object.hasOwn(discoveryTypes,kind)||!profile)return;
  const jobs=kind==='jobs',page=jobs?'career':'campus';
  if(!jobs)campusMode=kind;
  const term=(topic.trim()||(jobs?profile.role||profile.major:'')).slice(0,120);
  if(jobs&&!automatic)jobSearchDraft=term;
  const previous=discoveries[kind];
  if(previous?.loading && previous.topic===term){navigate(page);return;}
  const state={topic:term,loading:true};
  discoveries[kind]=state;
  const input={kind,topic:term,country:profile.country,...jobs?{graduate:profile.year===profile.duration}:{school:profile.school}};
  if(route!==page)navigate(page);
  else if(automatic){
    $('#search-results').innerHTML=jobResults();
    $('#discover-form button').disabled=true;
  }
  else render();
  try{
    if(isFile()){state.reason='offline';return;}
    const res=await fetch('/api/discover',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(input),signal:AbortSignal.timeout(37000)});
    if(!res.ok)throw new Error();
    const data=await res.json();
    if(data.mode!=='live'||!data.cards?.length){state.reason=data.reason||'empty';return;}
    if(!Array.isArray(data.cards)||data.cards.some(item=>!safeSource(item.url)||!item.name||
      !['name','description','time','location'].every(k=>typeof item[k]==='string')))throw new Error();
    Object.assign(state,{mode:'live',cards:data.cards});
  }catch{state.reason='unavailable';}
  finally{
    state.loading=false;state.checkedAt=Date.now();
    if(profile&&!editing&&route===page&&discoveries[kind]===state&&(jobs||campusMode===kind)){
      const results=$('#search-results');
      if(results)results.innerHTML=searchCards(kind);
      const submit=$('#discover-form button');
      if(submit)submit.disabled=false;
    }
  }
}
function planResult(kind,index){
  const card=resultList(kind)[index];
  if(!card)return;
  taskEditor(null,(kind==='groups'?'Contact ':kind==='jobs'?'Check applications for ':'')+card.name,'Task');
  const match=card.time.match(/^(\d{4}-\d\d-\d\d)(?:[T ](\d\d:\d\d))?/);
  if(match&&match[1]>=dayKey()){
    $('#task-form [name=date]').value=match[1];
    if(match[2])$('#task-form [name=time]').value=match[2];
  }
}
