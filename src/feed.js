// Personal actions are derived locally. Background results are published as a single snapshot.
let feed={},feedFilter='all',mapRequest=0;
const localPlaces=new Map();
function resetFeed(){
  feed={};feedFilter='all';mapRequest++;localPlaces.clear();
}
function regionalName(){
  return profile.work.region||'';
}
function feedSection(){
  return `<section class="daily-feed" id="daily-feed" aria-labelledby="feed-title">
    <div class="row feed-heading"><div><h2 id="feed-title" tabindex="-1">Daily feed</h2>
    <small>${esc(profile.school)} · ${esc(regionalName()||profile.country)}</small></div>
    <div class="grade-tools"><button class="inline" data-action="feedSettings">${icon('pin',16)}Location & updates</button>
    <button class="inline" id="feed-refresh" data-action="feedRefresh">${icon('reset',16)}Refresh</button></div></div>
    <div id="feed-body">${feedBody()}</div></section>`;
}
function feedLink(url,label='Source'){
  return `<a class="inline" href="${esc(url)}" rel="noopener noreferrer" target="_blank">${esc(label)} ↗</a>`;
}
function feedPlan(title,deadline=''){
  return `<button class="inline" data-action="findTime" data-title="${esc(title)}" data-deadline="${esc(deadline)}">Plan</button>`;
}
function personalItems(){
  const {major,work:w}=profile,g=w.grades,today=dayKey(),now=localMinute(new Date());
  const items=[],end=shiftDay(today,7);
  const due=byDate().filter(t=>!t.done&&t.when<end&&
    (t.when>=now||t.when.startsWith(today)&&intervalFor(t)[1]>minutesAt(now.slice(11)))&&
    (t.when.startsWith(today)||!['Class','Study'].includes(t.kind)));
  for(const t of due.slice(0,5)){
    const day=t.when.slice(0,10),time=t.when.slice(11);
    items.push({tab:'study',title:t.title,label:(day===today?'Today':'This week')+' · '+t.kind,
      text:[dateLabel(day),time+(t.end?'–'+t.end:''),t.course,t.number,t.room,t.teacher].filter(Boolean).join(' · '),
      actions:`<button class="inline" data-action="editTask" data-id="${t.id}">View details</button>`+
        (t.kind==='Class'?`<button class="inline" data-action="calendar" data-id="${t.id}">Calendar</button>`:feedPlan('Prepare for '+t.title,t.when))});
  }
  const applications=w.applications.map((a,index)=>({...a,index})).filter(a=>a.deadline>=today&&!(a.checks&8)).sort((a,b)=>a.deadline.localeCompare(b.deadline));
  for(const a of applications.slice(0,3))items.push({tab:'admissions',title:a.name,label:'Application due · '+dateLabel(a.deadline),
    text:applicationSteps.find((_,i)=>!(a.checks&(1<<i)))||'Review your application',
    actions:feedLink(a.url,'Apply')+`<button class="inline" data-action="planProgram" data-index="${a.index}">Plan</button>`});
  const {topic,alert}=priorities(),focus=topic||due[0]?.course||due[0]?.title||major;
  const scheduled=w.tasks.some(t=>!t.done&&t.when>=now&&t.when<end);
  const slot=scheduled&&openBlocks(w.tasks,{count:1})[0];
  items.push({tab:'study',label:'TOBULUS tip · Planner',title:'Review '+focus,
    text:!scheduled?'Add your classes and commitments before choosing a time to review '+focus+'.':slot?'Your planner has a 25-minute gap '+(slot.date===today?'today':dateLabel(slot.date))+' at '+slot.time+'. '+(alert?'Retry one question you missed and log the result.':'Recall three points without opening your notes.'):'Your week looks full. Try a five-minute recall session between commitments.',
    actions:feedPlan('Review '+focus)+`<button class="inline" data-action="feedPractice" data-topic="${esc(focus)}">Practice</button>`});
  if(alert)items.push({tab:'study',label:'Review next',title:g.subjects[alert.index].name,
    text:gradeReason(g.subjects[alert.index],alert,g),actions:gradeActions(alert.index)});
  const [,name,cards]=reviewChoices()[0],index=cardQueue(cards,w.recalls)[0]?.i??0;
  if(cards.length)items.push({tab:'study',title:cards[index][0],origin:reviewChoices()[0][0]==='generated'?(generatedSubject.cached?'Cached':'Live'):'Local',label:'Daily recall · '+name,
    text:'Try answering from memory before checking the card.',actions:`<button class="inline" data-action="feedRecall" data-index="${index}">Practice card</button>`});
  const guide=activeGuidance();
  const challenge=guide?{title:'Practice '+major,text:guide.practice,origin:guideOrigin()}:studyChallenge(major);
  items.push({...challenge,tab:'study',label:guide?'Kimi · '+guideOrigin()+' · Practice':major+' · Practice',actions:feedPlan(challenge.title)+`<button class="inline" data-action="feedPractice" data-topic="${esc(guide?.practice||challenge.title)}">Practice</button>`});
  const missing=g.subjects.findIndex(c=>!c.final&&c.credits>0&&c.points===null);
  if(missing!==-1)items.push({tab:'study',title:g.subjects[missing].name,label:'Grade pending',
    text:'These credits are missing from your estimate.',actions:`<button class="inline" data-action="subjectEdit" data-index="${missing}">Update subject</button>`});
  return items;
}
function captureFeed(desk){
  feed.snapshot=Object.fromEntries(sourceKinds.map(kind=>[kind,desk.defaults[kind].cards.map(card=>({...card,origin:desk.defaults[kind].cached||card.cached?'Cached':'Live'}))]));
}
function feedItems(kind){
  const today=dayKey(),now=localMinute(new Date());
  const tab=kind==='events'||kind==='groups'?'updates':kind;
  const actionKey='feed-'+kind;
  const batch=[];
  for(const [i,c] of resultList(actionKey).entries()){
    const news=c.type==='news',job=kind==='jobs',aid=kind==='admissions',date=listedDate(c.time);
    if(date&&(news?date>today||date<shiftDay(today,-30):date<today))continue;
    if(!date&&!job&&!aid&&kind!=='groups')continue;
    if(!news&&!job&&!aid&&/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d/.test(c.time)&&c.time.slice(0,16).replace(' ','T')<now)continue;
    const name=job?'Career':aid?/scholar|funding|奖学金/i.test(c.name)?'Scholarship':'Application':
      news?'School news':kind==='groups'?'Student group':kind==='regional'?'Regional event':'Campus event';
    const when=job||aid?date?'Apply by '+date:'Check deadline':news?'Published '+date:c.time;
    const plan=`<button class="inline" data-action="planResult" data-kind="${actionKey}" data-index="${i}">Plan</button>`;
    batch.push({tab,title:c.name,label:name+' · '+when,text:c.description,origin:c.origin,source:c.origin+' · '+new URL(c.url).hostname,
      location:c.location!=='Location not listed'?c.location:'',url:c.url,date,
      actions:feedLink(c.url,job||aid&&c.verified?'Apply':'Source')+(job||aid||news?'':mapButton(c,actionKey,i))+(news?'':plan)});
  }
  return batch.sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999'));
}
function dailyResources(){
  const {school,country,major,year,duration,role,work:w}=profile;
  const field=role||major,items=[];
  for(const d of campusDirectories(school,country,major)){
    items.push({...d,tab:d.group==='admissions'?'admissions':'updates',source:new URL(d.url).hostname,
      actions:feedLink(d.url,d.label==='Resource search'?'Search':'Source')});
  }
  const boards=jobBoards(field,country,year===duration);
  for(const [title,url] of boards.slice(0,2))items.push({tab:'jobs',title,label:'Job board',text:'Check current '+field+' opportunities in '+country+'.',url,actions:feedLink(url,'Browse')});
  const activity=(tab,title,label,text,actions)=>items.push({tab,title,label,text,actions});
  if(!w.tasks.some(t=>t.kind==='Class'))activity('study','Map out your class week','Planner','Import a timetable and check for clashes before adding classes.','<button class="inline" data-action="importSchedule">Import timetable PDF</button>');
  const goals=yearPlan(+year).goals.filter(goal=>!goal.done&&goal.key!=='focus');
  for(const goal of goals.slice(0,2))activity('study',goal.title,'Year '+year+' · Roadmap','Set aside a study block for this milestone.',feedPlan(goal.title)+link('roadmap','Roadmap'));
  const file=w.materials[0];
  if(file)activity('study',file.name,file.course,'Read a short section, then write the key point in your own words.',link('library','Open library'));
  else activity('study','Make a revision sheet for '+major,'Study notes','Write down a key concept, a worked example and one question for your next class.',link('library','Create notes'));
  const latest=w.practice[0];
  activity('jobs',latest?'Retry your last interview':'Practice your '+field+' interview','Interview Prep',
    latest?.tip||'Describe a decision in a recent project and explain how you checked the result.',link('interview','Practice'));
  activity('jobs','Show your work in one bullet','Living résumé','Name one '+major+' project, your contribution and what changed.',link('resume','Edit résumé'));
  activity('study','Check your GPA target','Grades',gradeAdvice(w.grades,gradeStats(w.grades)),link('grades','View grades'));
  activity('admissions','Check your application evidence','Admissions','Match the requirements for your '+major+' program to your qualifications.',link('admissions','Check requirements'));
  activity('study','Explain one idea without notes','Recall practice','Give a two-minute explanation of one '+major+' concept, then correct one gap.',`<button class="inline" data-action="feedPractice" data-topic="${esc(major)}">Practice</button>`);
  activity('jobs','Get feedback on your résumé','Blind Panel','Check how your evidence reads from five perspectives for '+field+'.',link('panel','Review'));
  activity('study','Find your study rhythm','Focus time','Make a short study plan for your next class and track the time you spend on it.',link('planner','Plan'));
  return items;
}
function dailyItems(){
  const buckets=[personalItems(),feedItems('events'),feedItems('jobs'),feedItems('admissions'),feedItems('updates'),feedItems('regional'),feedItems('groups')];
  const items=[],names=new Set(),urls=new Set();
  function add(item){
    if(!item||items.length>=18)return;
    const title=sourceTitleKey(item.title),url=item.url&&sourceURLKey(item.url);
    if(names.has(title)||url&&urls.has(url))return;
    names.add(title);if(url)urls.add(url);
    items.push({...item,origin:item.origin||(item.label==='Resource search'||item.label==='Job board'?'Search link':'Local')});
  }
  // Give actual commitments and study actions room before mixing in external opportunities.
  const yours=buckets.shift();
  yours.forEach(add);
  for(let i=0;i<48&&items.length<18;i++)for(const bucket of buckets)add(bucket[i]);
  if(items.length<18)dailyResources().forEach(add);
  return items;
}
function feedBody(){
  const items=dailyItems(),cards=items.filter(c=>feedFilter==='all'||c.tab===feedFilter);
  const stamps=Object.values(deskSources?.defaults||{}).map(state=>state.checkedAt||0);
  const stamp=Math.max(0,...stamps);
  const sources=[feed.updates,feed.regional].filter(x=>x?.mode==='live').length;
  const counts=['Live','Cached','Local','Search link'].flatMap(origin=>{
    const n=items.filter(x=>x.origin===origin).length;
    return n?[n+' '+origin.toLowerCase()+(origin==='Search link'&&n!==1?'s':'')]:[];
  }).join(' · ');
  const status=feed.loading&&!stamp?'Finding new items for you…':stamp?'Updated '+new Date(stamp).toTimeString().slice(0,5)+
    (sources===1?' · Only one feed returned results.':''):isFile()?'Your plan and resources':feed.day?'Live updates unavailable':'Your plan and resources';
  const tabs=[['all','All'],['study','Study'],['updates','Campus'],['regional','Region'],['jobs','Career'],['admissions','Admissions']];
  return `<div class="row feed-controls"><div class="feed-tabs">${tabs.map(([k,title])=>{
    const count=k==='all'?items.length:items.filter(c=>c.tab===k).length;
    return count||feedFilter===k?`<button data-action="feedTab" data-key="${k}" aria-pressed="${feedFilter===k}">${title} <span>${count}</span></button>`:'';
  }).join('')}</div><small role="status">${status} · ${counts}</small></div>
    <div class="bulletins">${cards.map(c=>`<article class="bulletin ${c.tab==='study'?'personal':c.tab}">
      <small class="feed-tag">${icon(discoveryTypes[c.tab]?.icon||'quill',16)}${esc(c.label)}</small>
      <h3>${esc(c.title)}</h3>${c.source?`<small>${esc([c.source,c.location].filter(Boolean).join(' · '))}</small>`:''}
      <p>${esc(c.text)}</p><footer>${c.actions}</footer></article>`).join('')||'<p>No current items here. Select All to see your day.</p>'}</div>`;
}
function drawFeed(){
  if(!profile||editing||route!=='home'||!$('#feed-body'))return;
  $('#feed-body').innerHTML=feedBody();
  $('#feed-refresh').disabled=false;
}
function loadFeed(refresh=false){
  if(!refresh&&(route!=='home'||tourStep>=0))return;
  return warmSources(refresh);
}
function saveFeed(form){
  const v=Object.fromEntries(new FormData(form));
  profile.work.region=v.region.trim().slice(0,80);
  profile.work.daily=!!v.daily;
  resetDiscovery();
  dialog.close();resetFeed();prepareSources();warmSources();persist();render();
}
function feedAction(action,button){
  const {key,kind,index}=button.dataset;
  switch(action){
    case 'feedJump':$('#feed-title').focus();$('#daily-feed').scrollIntoView({block:'start'});break;
    case 'feedTab':feedFilter=key;drawFeed();$('#feed-body [aria-pressed=true]')?.focus({preventScroll:true});break;
    case 'feedPractice':openStudy(button.dataset.topic);break;
    case 'feedRefresh':prepareSubject(true);loadFeed(true);break;
    case 'feedSettings':modal('Daily feed',`<form class="stack data-form" id="feed-form">
      <p>${esc(profile.school)} · ${esc(profile.country)}</p>
      <label>City or region<input name="region" maxlength="80" placeholder="${esc(regionalName()||profile.country)}" value="${esc(profile.work.region)}"></label>
      <label class="scale-check"><input type="checkbox" name="daily" ${profile.work.daily?'checked':''}> Load news and flashcards on Home. Check jobs, campus life, admissions and coaching ideas when you visit those pages.</label>
      <p>Tavily and Kimi receive the relevant school, region, major, role and country. Kimi receives your year, goals and course titles for flashcards and suggestions. Public results are cached on this device. Keep private addresses out of this field. You can always refresh manually.</p>
      <button class="primary">Save preferences</button></form>`);break;
    case 'feedRecall':deck='';cardNumber=+index;showAnswer=false;updateReview('.index-card');$('#review-deck').scrollIntoView({block:'center'});break;
    case 'map':{const item=resultList(kind)[index];if(item)showMap(item,kind);break;}
    default:return false;
  }
  return true;
}
document.addEventListener('visibilitychange',()=>loadFeed());
setInterval(()=>loadFeed(),60000);

function resultList(kind){
  if(kind?.startsWith('feed-'))return feed.snapshot?.[kind.slice(5)]||[];
  if(kind==='updates'||kind==='regional')return feed[kind]?.cards||[];
  if(kind==='jobs')return jobCards();
  return deskResults(kind,discoveries[kind]);
}
function mapButton(card,kind,index){
  if(kind==='jobs'||!card.location||/^(online|worldwide|international network|location not listed|multiple locations|various|virtual|remote|tbd|tba|united kingdom · university chapters|heilongjiang, china|harbin, china|unknown)/i.test(card.location))return '';
  return `<button class="inline" data-action="map" data-index="${index}" data-kind="${kind}">${icon('pin',15)}Map</button>`;
}
function mapFrame(lon,lat,label,preset){
  const bbox=[lon-.011,lat-.007,lon+.011,lat+.007].map(n=>n.toFixed(6)).join(',');
  const base='https://www.openstreetmap.org';
  const embed=`${base}/export/embed.html?bbox=${bbox}&amp;layer=mapnik&amp;marker=${lat},${lon}`;
  return `<small>${esc(label)} · Check the venue with the organizer.</small>
    <div class="row"><a class="inline" target="_blank" rel="noopener noreferrer" href="${base}/?mlat=${lat}&amp;mlon=${lon}#map=16/${lat}/${lon}">Open street map ↗</a>
      <a href="${embed}" target="_blank" rel="noopener noreferrer">${lat.toFixed(5)}, ${lon.toFixed(5)} ↗</a></div>
    ${preset>=0?locatorMap(preset):`<iframe class="mini-map" title="Venue map" src="${embed}"></iframe>`}
    <small><a href="${base}/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a></small>`;
}
async function showMap(card,kind){
  if(!card)return;
  const token=++mapRequest;
  const venue=card.location,regional=kind==='regional'||kind==='feed-regional';
  const q=[venue,regional||venue.toLowerCase().includes(profile.school.toLowerCase())?'':profile.school,
    regionalName(),profile.country].filter(Boolean).join(', ');
  const search=`<a class="inline" href="https://www.openstreetmap.org/search?query=${encodeURIComponent(q)}" target="_blank" rel="noopener noreferrer">Search OpenStreetMap ↗</a>`;
  modal('Venue map',`<section class="venue"><h3>${esc(card.name)}</h3><p>${esc(venue)}</p>
    <div id="venue-map" role="status">${search}<span>Locating venue…</span></div>
    <a href="${esc(card.url)}" target="_blank" rel="noopener noreferrer" class="inline">Check the source ↗</a></section>`);
  let point=localPlaces.get(q);
  const preset=knownVenue(venue);
  if(preset>=0){
    const [name,lon,lat]=harbinPins[preset];
    point=[lon,lat,'Approximate '+name+' location, Harbin'];
    if(window.navigator?.onLine===false){
      $('#venue-map').innerHTML=locatorMap(preset)+'<small>Approximate landmarks · Street maps require internet.</small>'+search;
      return;
    }
  }
  if(!point){
    try{
      const result=await fetch('https://photon.komoot.io/api/?limit=3&q='+encodeURIComponent(q),
        {signal:AbortSignal.timeout(7000),referrerPolicy:'no-referrer',credentials:'omit'});
      if(!result.ok)throw new Error();
      const places=(await result.json()).features;
      const candidate=places.find(p=>p.geometry?.type==='Point'&&p.properties?.name&&
        !['country','state','city','district','county'].includes(p.properties.type));
      const [lon,lat]=candidate.geometry.coordinates;
      if(!Number.isFinite(lon)||!Number.isFinite(lat)||Math.abs(lon)>180||Math.abs(lat)>85)throw new Error();
      const {name,city,country}=candidate.properties;
      point=[lon,lat,'Possible match via Photon · '+[name,city,country].filter(Boolean).join(', ')];
      if(token===mapRequest)localPlaces.set(q,point);
    }catch{/* The source and manual map search stay usable. */}
  }
  if(token!==mapRequest||!dialog.open||!$('#venue-map'))return;
  $('#venue-map').innerHTML=point?mapFrame(...point,preset):`<p>Couldn’t place this venue. Check the source for a street address.</p>${search}`;
}

// Small north-up locator for the demo. This uses landmark coordinates, with no routing or inferred streets.
const harbinPins=[
  ['Harbin station',126.62545,45.76004,-10,'end'],
  ['HIT metro',126.6218,45.74263,-10,'end'],
  ['HIT campus',126.62671,45.74157,12,'start'],
  ['Provincial Museum',126.6409,45.7576,11,'start']
];
function knownVenue(venue){
  if(/^(?:harbin institute of technology|哈尔滨工业大学|HIT)$/i.test(venue))return 2;
  if(venue==='Heilongjiang Provincial Museum, Harbin')return 3;
  return -1;
}
function locatorMap(selected){
  if(selected<0)return '';
  const pixels=6100;
  const dots=harbinPins.map(([name,lon,lat,dx,anchor],i)=>{
    const x=(lon-126.6009)*pixels*Math.cos(45.75*Math.PI/180),y=(45.7655-lat)*pixels;
    const active=i===selected;
    return `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)})" fill="${active?'#ffd49e':'#d9c7f4'}">
      ${active?'<path d="M0 0 C-3 -4 -10 -10 -10 -16 a10 10 0 1 1 20 0 Q10 -10 0 0" fill="#ffab7c"/><circle cy="-16" r="4" fill="#472e47"/>':'<circle r="3.5"/>'}
      <text x="${dx}" y="4" text-anchor="${anchor}" font-size="12" font-weight="${active?730:500}">${name}</text></g>`;
  }).join('');
  return `<svg class="locator" viewBox="0 0 300 170" role="img" aria-label="Approximate Harbin landmarks, highlighting ${harbinPins[selected][0]}">
    <path stroke="#c9bbdd" opacity=".12" d="${Array.from({length:11},(_,i)=>'M'+(i*27.45)+' 0v170').join(' ')} ${Array.from({length:7},(_,i)=>'M0 '+(i*27.45)+'h300').join(' ')}"/>
    <g fill="#b5a9ca" font-size="10"><text x="12" y="86" letter-spacing="2">HARBIN</text><text x="283" y="20" text-anchor="middle">N</text>
    <path d="M283 23l-5 15 5-4 5 4Z"/><text x="235" y="150">500 m</text><path stroke="#ccc0d8" fill="none" d="M236 153v4h27.45v-4"/></g>${dots}</svg>`;
}
