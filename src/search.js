let campusMode='events';
let discoveries={};
let jobSearchDraft;
function resetDiscovery(){
  deskSources=null;
  admissionsState={};
  campusMode='events';
  discoveries={};
  jobSearchDraft=undefined;
  photos=null;
}
function jobCards(){
  return discoveries.jobs?.mode==='live'?discoveries.jobs.cards:[];
}
function discoveryNote(state){
  if(isFile())return 'Open GradTwin online to search live sources.';
  if(state?.reason==='empty')return 'No matching sources found. Try a broader search.';
  if(state?.reason==='rate_limited')return 'Search is busy on this network. Try again in a couple of minutes.';
  if(state?.reason==='disabled')return 'Live search is paused. You can still use the links below.';
  if(state?.reason==='unconfigured')return 'Live search is unavailable right now.';
  if(state?.reason)return 'Live search is unavailable. Please retry.';
  return 'Search to see current results.';
}
function jobFloor(term,country,count){
  if(count>=20)return '';
  const links=jobBoards(term,country,profile.year===profile.duration);
  const options=relatedRoles(term,term===profile.role?profile.major:'').slice(1,10);
  return `<div class="tracker board-links"><h3>More ways to find work in ${esc(country)}</h3>
    <small>Job boards and related searches · separate from the posting count</small>
    <div class="links">${links.map(([title,url])=>`<a class="inline" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title)} ↗</a>`).join('')}</div>
    <div class="links">${options.map((s,i)=>`<button type="button" class="inline" data-action="relatedJob" data-index="${i+1}">${esc(s)}</button>`).join('')}</div></div>`;
}
function jobResults(){
  const state=discoveries.jobs,term=state?.topic||profile.role||profile.major,country=state?.country||profile.country;
  const cards=jobCards(),limit=state?.limit||20;
  const foot=jobFloor(term,country,cards.length);
  if(!cards.length)return `<div class="tracker"><small role="status">${state?.loading?'Checking current listings for '+esc(term)+'…':discoveryNote(state)}</small></div>${foot}`;
  return `<div class="row search-status"><h3>${cards.length} ${cards.length===1?'posting':'postings'} · ${esc(country)}</h3>
    <small>${sourceStamp(state)} · Check availability with the employer.</small></div>
    <div class="job-results">${cards.slice(0,limit).map((c,index)=>`<article class="listing">
      <div><h3><a href="${esc(c.url)}" rel="noopener noreferrer" target="_blank">${esc(c.name)} ↗</a></h3>
      <small>${state.cached||c.cached?'Cached':'Live'} · ${esc(new URL(c.url).hostname)} · ${esc(c.location)} · ${listedDate(c.time)?'Apply by '+listedDate(c.time):'Check deadline'}</small>
      <p>${esc(c.description)}</p></div>
      <div><button class="inline" data-action="compareListing" data-index="${index}">Compare</button>
      <button class="inline" data-action="planResult" data-kind="jobs" data-index="${index}">${icon('plus',15)}Plan</button></div></article>`).join('')}</div>
      ${cards.length>limit?`<button class="more-feed" data-action="moreJobs">Show more · ${cards.length-limit} left</button>`:''}${foot}`;
}
function jobAction(action,button){
  if(!['moreJobs','relatedJob','defaultJobs'].includes(action))return false;
  const state=discoveries.jobs;
  if(action==='relatedJob'){
    const term=relatedRoles(state.topic,state.topic===profile.role?profile.major:'')[Number(button.dataset.index)];
    searchCampus('jobs',term,state.country);return true;
  }
  if(action==='defaultJobs'){
    jobSearchDraft=undefined;discoveries.jobs=deskSources.defaults.jobs;render();return true;
  }
  const y=$('.job-results')?.scrollTop||0;
  state.limit=(state.limit||20)+20;
  paintSource('jobs',state);
  if($('.job-results'))$('.job-results').scrollTop=y;
  return true;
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
    ${kind==='jobs'?`<input id="career-country" aria-label="Search country" maxlength="96" value="${esc(discoveries.jobs?.country||profile.country)}" placeholder="Country">`:''}
    <button class="primary compact">${icon('spark',17)}Search</button>
  </form>${kind==='jobs'&&discoveries.jobs!==deskSources?.defaults.jobs?'<button class="inline field-search" data-action="defaultJobs">Back to profile matches</button>':''}`;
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
  const cards=resultList(kind);
  if(!cards.length)return sourceHint(state,kind);
  const limit=state.limit||20;
  return `<div class="row search-status"><h3>${resultCount(state,cards)} ${kind==='groups'?(cards.length===1?'student group':'student groups'):(cards.length===1?'upcoming event':'upcoming events')}</h3>
    <small>${sourceStamp(state)} · Check times with the organizer.</small></div>
    <div class="discovery-grid">${cards.slice(0,limit).map((item,index)=>`<section class="result-card">
      <div class="row"><span class="tile">${icon(discoveryTypes[kind].icon,20)}</span><small>${esc(new URL(item.url).hostname.replace(/^www\./,''))}</small></div>
      <h3>${esc(item.name)}</h3>
      <div class="result-meta">${icon('clock',16)}<span>${esc(item.time)}</span></div>
      <div class="result-meta">${icon('pin',16)}<span>${esc(item.location)}</span></div>
      <p>${esc(item.description)}</p>${kind==='events'?eventFit(item):''}
      <div class="row"><a target="_blank" rel="noopener noreferrer" class="inline" href="${esc(item.url)}">View source</a>
      ${mapButton(item,kind,index)}<button data-action="planResult" data-kind="${kind}" data-index="${index}" class="inline">${icon('plus',15)}Plan</button></div>
    </section>`).join('')}</div>
    ${cards.length>limit?`<button class="more-feed" data-action="moreCampus">Show more · ${cards.length-limit} left</button>`:cards.length<15?sourceHint(state,kind):''}`;
}
async function searchCampus(kind,topic='',country=profile?.country){
  if(!['groups','events','jobs'].includes(kind)||!profile)return;
  const jobs=kind==='jobs',page=jobs?'career':'campus';
  if(!jobs)campusMode=kind;
  const term=topic.trim().slice(0,120)||(jobs?profile.role||profile.major:'');
  if(jobs)jobSearchDraft=term;
  const state=discoveries[kind]=manualSource(sourceQuery(kind,term,country));
  if(route!==page)navigate(page);
  else render();
  paintSource(kind,state);
  return state.pending;
}
function planResult(kind,index){
  const card=resultList(kind)[index];
  if(!card)return;
  const category=kind.replace(/^feed-/,'');
  taskEditor(null,(category==='groups'?'Contact ':['jobs','admissions'].includes(category)?'Check application for ':'')+card.name,'Task');
  const match=card.time.match(/^(\d{4}-\d\d-\d\d)(?:[T ](\d\d:\d\d))?/);
  if(match&&match[1]>=dayKey()){
    $('#task-form [name=date]').value=match[1];
    if(match[2])$('#task-form [name=time]').value=match[2];
  }
}
