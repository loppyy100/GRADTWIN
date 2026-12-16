// Save only public source cards. Personal records and manual searches stay out of this cache.
let deskSources=null;
const sourceKinds=['jobs','updates','events','admissions','groups','regional'];
const sourceCacheKey='gradtwin.sources.v6';
const sourceLifetime=6*60*60*1000;
const sourceTime=stamp=>Number.isFinite(stamp)&&stamp>0?Math.min(Date.now(),stamp):Date.now();
function sourceScope(){
  const {major,country,school,role,year,duration,work,goals}=profile;
  return JSON.stringify([major,country,school,role,year,duration,[...goals].sort().join(','),work.region].map(s=>String(s).trim().toLowerCase()));
}
function sourceHash(value){
  let a=2166136261,b=5381;
  for(const char of value){a=Math.imul(a^char.codePointAt(0),16777619);b=Math.imul(b,33)^char.codePointAt(0);}
  return (a>>>0).toString(36)+'-'+(b>>>0).toString(36);
}
function sourceQuery(kind,topic,country=profile.country){
  const {major,school,role,year,duration}=profile;
  const base={kind,country,day:dayKey(),year,duration,goals:profile.goals,role};
  if(kind==='jobs')return {...base,topic:topic||role||major,major:topic&&topic!==(role||major)?'':major,graduate:year===duration};
  if(kind==='regional')return {...base,topic:regionalName(),major};
  return {...base,school,topic:topic??major,major};
}
function cleanCards(data,kind,country=profile?.country||''){
  if(!Array.isArray(data))return [];
  const today=dayKey(),seen=new Set(),links=new Set();
  return data.slice(0,60).filter(c=>{
    if(!c||c.seeded||!safeSource(c.url)||!['name','time','description','location'].every(k=>typeof c[k]==='string'&&c[k].length<=500)||!c.name.trim())return false;
    if(rejectedVenue(c.url)||expiredSource([c.name,c.description,c.time].join(' '),kind,today))return false;
    if(kind==='jobs'&&!jobPage(c.url,c.name))return false;
    if(locateSource(c.location,c.name+' '+c.description,country,kind,new URL(c.url).hostname)===null)return false;
    if(needsTranslation([c.name,c.description,c.location,c.time].join(' ')))return false;
    if(kind==='groups'&&/\b(conferences?|journals?|proceedings|symposium|webinars?)\b/i.test(c.name))return false;
    const date=c.time.match(/^\d{4}-\d\d-\d\d/)?.[0];
    if(!date&&['events','updates','regional'].includes(kind))return false;
    if(['events','groups','updates','regional'].includes(kind)&&c.type!=='news'&&/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d/.test(c.time)&&c.time.slice(0,16).replace(' ','T')<localMinute(new Date()))return false;
    if(date&&(shiftDay(date,0)!==date||(c.type==='news'?date>today||date<shiftDay(today,-30):date<today)))return false;
    const key=sourceTitleKey(c.name),url=sourceURLKey(c.url);
    if(seen.has(key)||kind==='jobs'&&links.has(url))return false;
    seen.add(key);links.add(url);return true;
  }).map(({url,name,time,location,description,type,verified})=>{
    const confirmed=kind==='admissions'&&verified===true&&academicSite(url)&&!!listedDate(time);
    return {url,name:cleanSnippet(name),time:kind==='admissions'&&!confirmed?'Check deadline':cleanSnippet(time),location:cleanSnippet(location),description:cleanSnippet(description),type:typeof type==='string'?type:'',
      ...kind==='admissions'?{verified:confirmed}:{}};
  });
}
function savedSources(){
  try{
    const list=JSON.parse(localStorage.getItem(sourceCacheKey)||'[]');
    if(Array.isArray(list))return list.filter(x=>x&&x.saved>Date.now()-3*86400000&&x.saved<=Date.now()&&x.sources);
  }catch{}
  return [];
}
function storeSources(desk){
  const sources={};
  for(const kind of sourceKinds){
    const state=desk.defaults[kind];
    if(state?.checkedAt&&(state.cards.length||state.reason==='empty'))
      sources[kind]={cards:state.cards,checkedAt:state.checkedAt,...state.reason==='empty'?{empty:true}:{}};
  }
  if(!Object.keys(sources).length)return;
  const list=[{id:desk.id,saved:Date.now(),sources},...savedSources().filter(x=>x.id!==desk.id)].slice(0,5);
  while(list.length){
    try{localStorage.setItem(sourceCacheKey,JSON.stringify(list));return;}catch{list.pop();}
  }
}
function sourceStamp(state){
  if(!state?.checkedAt)return '';
  const t=new Date(state.checkedAt);
  return 'Updated '+(dayKey(t)===dayKey()?'':dateLabel(dayKey(t))+' ')+t.toTimeString().slice(0,5)+(state.reason?' · Cached · Saved results':state.cached?' · Cached':state.mixed?' · Live and cached':' · Live');
}
function sourceHint(state,kind){
  const term=state?.topic||profile?.major||'';
  const count=deskResults(kind,state).length;
  const country=state?.country||profile?.country||'';
  const school=state?.school||(country===profile?.country?profile.school:'');
  const links=directoryLinks(kind,school,country,term);
  return `<div class="tracker school-resources"><small role="status">${state?.loading?'Searching for '+discoveryTypes[kind].label.toLowerCase()+'…':count?'More ways to search':discoveryNote(state)}</small>
    <small>Search links are separate from results.</small><div class="links">${links.map(([label,url])=>feedLink(url,label)).join('')}</div></div>`;
}
function prepareSources(){
  if(!profile?.work||editing)return;
  const id=sourceHash(sourceScope());
  if(deskSources?.id===id)return;
  const desk=deskSources={id,defaults:{},manual:new Map(),day:dayKey()};
  const saved=savedSources().find(x=>x.id===id)?.sources;
  for(const kind of sourceKinds){
    const entry=saved?.[kind],t=entry?.checkedAt;
    const cards=Number.isFinite(t)&&t<=Date.now()&&t>Date.now()-3*86400000?cleanCards(entry.cards,kind):[];
    const state=desk.defaults[kind]={...sourceQuery(kind),cards,loading:false};
    if(cards.length)Object.assign(state,{mode:'live',live:true,cached:true,checkedAt:t});
    else if(Number.isFinite(t)&&t<=Date.now()&&t>Date.now()-sourceLifetime&&(entry.empty||entry.cards?.length))
      Object.assign(state,{cached:true,checkedAt:t,reason:'empty'});
    if(kind==='admissions')admissionsState=state;
    else if(kind==='updates'||kind==='regional')feed[kind]=state;
    else discoveries[kind]=state;
  }
  captureFeed(desk);
}
async function requestSources(input){
  if(isFile())return {reason:'offline'};
  const signal=AbortSignal.timeout(46000);
  const timeout=new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
  try{
    const data=await Promise.race([timeout,(async()=>{
      const result=await fetch('/api/discover',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input),signal});
      if(result.status===429)return {reason:'rate_limited'};
      if(!result.ok)throw new Error();
      return result.json();
    })()]);
    const cards=cleanCards(data?.mode==='live'?data.cards:[],input.kind,input.country);
    const meta={cached:!!data.cached,checkedAt:sourceTime(data.checkedAt)};
    if(cards.length)return {cards,mode:'live',live:true,...meta,reason:''};
    if(data.reason==='empty'||data.mode==='live'&&data.cards?.length===0)return {cards:[],mode:'unavailable',...meta,reason:'empty'};
    return {reason:data.reason||'unavailable'};
  }catch{return {reason:'unavailable'};}
}
function paintSource(kind,state){
  if(editing)return;
  if(kind==='admissions'&&state===admissionsState&&$('#program-results')){
    $('#program-results').innerHTML=programCards();
  }else if(state===discoveries[kind]&&((route==='career'&&kind==='jobs')||(route==='campus'&&kind===campusMode))&&$('#search-results')){
    $('#search-results').innerHTML=searchCards(kind);
  }
}
// Kimi suggests search terms only. Each added posting must pass the same
// Tavily source checks as the initial search, including country and dates.
function broadenJobs(desk){
  const state=desk?.defaults.jobs,guide=activeGuidance();
  if(!guide||desk!==deskSources||!state?.attempt||state.loading||!profile?.work.daily||
    state.cards.length>=20||state.broadened===state.attempt||state.reason&&state.reason!=='empty')return;
  const extraRoles=guide.careers.map(c=>c.role).filter(role=>sourceTitleKey(role)!==sourceTitleKey(state.topic));
  if(!extraRoles.length)return;
  const attempt=state.broadened=state.attempt;
  desk.expanding=requestSources({...sourceQuery('jobs'),extraRoles}).then(result=>{
    if(desk!==deskSources||state.attempt!==attempt||!result.cards?.length)return;
    const all=[...state.cards,...result.cards];
    const live=new Set([...(state.cached?[]:state.cards),...(result.cached?[]:result.cards)].map(c=>sourceURLKey(c.url)));
    const cards=cleanCards(all,'jobs').map(c=>({...c,cached:!live.has(sourceURLKey(c.url))}));
    const reused=cards.filter(c=>c.cached).length;
    Object.assign(state,{cards,mode:'live',live:true,cached:reused===cards.length,mixed:reused>0&&reused<cards.length,
      reason:'',checkedAt:Math.max(state.checkedAt||0,result.checkedAt)});
    paintSource('jobs',state);
    if(!desk.pending){captureFeed(desk);storeSources(desk);drawFeed();}
  }).finally(()=>{if(state.attempt===attempt)desk.expanding=null;});
}
function warmSources(force=false,requested=['updates','regional']){
  if(!profile?.work||editing||isFile()||!window.location||!force&&(!profile.work.daily||document.visibilityState==='hidden'))return;
  prepareSources();
  const desk=deskSources;
  const now=Date.now(),today=dayKey();
  if(desk.day!==today){
    for(const kind of sourceKinds){
      const state=desk.defaults[kind];
      state.cards=cleanCards(state.cards,kind);
      state.limit=20;
    }
    desk.day=today;captureFeed(desk);
  }
  const kinds=requested.filter(kind=>{
    const state=desk.defaults[kind];
    if(!state||state.loading)return false;
    // A failed lookup must not start a fresh round of paid retries every two minutes.
    if(!force&&state.attempt&&now-state.attempt<sourceLifetime&&state.reason)return false;
    if(now-(state.checkedAt||0)<sourceLifetime)return false;
    return !state.attempt||now-state.attempt>=120000;
  });
  if(!kinds.length)return desk.pending;
  const home=kinds.some(k=>k==='updates'||k==='regional');
  if(home)feed.loading=true;
  const requests=kinds.map(kind=>{
    const state=desk.defaults[kind];
    state.loading=true;state.attempt=now;
    if(!state.cards.length)paintSource(kind,state);
    return state.pending=requestSources({...sourceQuery(kind),refresh:force}).then(result=>{
      if(desk!==deskSources)return;
      Object.assign(state,result,{loading:false,mixed:false});
      if(result.reason&&state.cards.length)state.cached=true;
      paintSource(kind,state);
      if(kind==='jobs')broadenJobs(desk);
    });
  });
  if(home)drawFeed();
  // A quick tab change must not wait for Home, or start a second copy of its searches.
  const batch=Promise.allSettled(requests).then(()=>{
    if(desk!==deskSources)return;
    if(home){feed.loading=false;feed.day=today;}
    storeSources(desk);
    if(!feed.loading){captureFeed(desk);drawFeed();}
  });
  const pending=Promise.allSettled([desk.pending,batch]).then(()=>{
    if(desk.pending===pending)desk.pending=null;
  });
  return desk.pending=pending;
}
// Search results cannot replace a student's default feed or a more recent custom query.
function manualSource(input){
  const desk=deskSources;
  const primary=desk?.defaults[input.kind];
  if(primary&&primary.topic===input.topic&&primary.country===input.country&&
    (primary.loading||primary.checkedAt>Date.now()-sourceLifetime))return primary;
  const key=JSON.stringify(input);
  const existing=desk?.manual.get(key);
  if(existing?.loading||existing?.checkedAt>Date.now()-sourceLifetime)return existing;
  const state={...input,cards:existing?.cards||[],checkedAt:existing?.checkedAt,loading:true};
  if(desk){
    if(desk.manual.size>=24)desk.manual.delete(desk.manual.keys().next().value);
    desk.manual.set(key,state);
  }
  state.pending=requestSources(input).then(result=>{
    Object.assign(state,result,{loading:false});
    if(result.reason&&state.cards.length)state.cached=true;
    if(desk===deskSources)paintSource(input.kind,state);
  });
  return state;
}
