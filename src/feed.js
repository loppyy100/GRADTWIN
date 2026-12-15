// Personal items are derived locally. The only remote inputs are a public school or region and date.
let feed={},feedFilter='all',feedLimit=6,mapRequest=0;
const localPlaces=new Map();
function resetFeed(){
  feed={};feedFilter='all';feedLimit=6;mapRequest++;localPlaces.clear();
}
function regionalName(){
  return profile.work.region||(/harbin institute of technology|哈尔滨工业大学/i.test(profile.school)&&!/shenzhen|weihai|威海|深圳/i.test(profile.school)?'Harbin':'');
}
function feedSection(){
  return `<section class="daily-feed" id="daily-feed" aria-labelledby="feed-title">
    <div class="row feed-heading"><div><h2 id="feed-title" tabindex="-1">Daily feed</h2>
    <small>${esc(profile.school)} · ${esc(regionalName()||profile.country)}</small></div>
    <div class="grade-tools"><button class="inline" data-action="feedSettings">${icon('pin',16)}Location & updates</button>
    <button class="inline" id="feed-refresh" data-action="feedRefresh">${icon('reset',16)}Refresh</button></div></div>
    <div id="feed-body">${feedBody()}</div></section>`;
}
function studyItems(){
  const g=profile.work.grades,s=gradeStats(g);
  const items=s.alerts.map(alert=>{
    const c=g.subjects[alert.index];
    return {title:c.name,label:'Review next',text:gradeReason(c,alert,g),actions:gradeActions(alert.index)};
  });
  const missing=g.subjects.findIndex(c=>!c.final&&c.credits>0&&c.points===null);
  if(missing!==-1)items.push({title:g.subjects[missing].name,label:'Grade pending',
    text:'These credits are still missing from your estimate. Update the course points when you have them.',
    actions:`<button class="inline" data-action="subjectEdit" data-index="${missing}">Update subject</button>`});
  if(!items.length)items.push(g.subjects.length?{title:'GPA check-in',label:'Study',text:gradeAdvice(g,s),actions:link('grades','Review grades')}:
    {title:'Which topics need work?',label:'Study',text:'Add a subject and log your first result to see what to practice here.',actions:'<button class="inline" data-action="subjectNew">Add a subject</button>'});
  const tasks=byDate().filter(t=>!t.done&&t.kind!=='Class');
  const {late:past,active,next:future}=dailySnapshot(tasks);
  const next=active||future||past.at(-1);
  if(next)items.push({title:next.title,label:'Your planner',
    text:dateLabel(next.when.slice(0,10))+' · '+next.when.slice(11)+(past.length?' · '+past.length+' past due':''),
    actions:`<button class="inline" data-action="editTask" data-id="${next.id}">Review task</button>`});
  const choices=currentDeck(),cards=choices[2];
  const index=cardQueue(cards,profile.work.recalls)[0]?.i;
  if(index!==undefined)items.push({title:cards[index][0],label:'Daily recall · '+choices[1],text:'Try answering from memory before checking the card.',
    actions:`<button class="inline" data-action="feedRecall" data-index="${index}">Practice card</button>`});
  return items.map(item=>`<article class="bulletin personal"><small class="feed-tag">${icon('quill',16)}${esc(item.label)}</small>
    <h3>${esc(item.title)}</h3><p>${esc(item.text)}</p><footer>${item.actions}</footer></article>`);
}
function eventItems(kind){
  const scope=discoveryTypes[kind];
  const cards=resultList(kind);
  return cards.map((item,i)=>`<article class="bulletin ${kind}">
    <small class="feed-tag">${icon(scope.icon,16)}${scope.label} · ${item.type==='news'?'News':'Event'}</small>
    <h3>${esc(item.name)}</h3>
    <div class="result-meta">${icon('clock',15)}${item.type==='news'?'Published ':''}${esc(item.time)}</div>
    ${item.location!=='Location not listed'?`<div class="result-meta">${icon('pin',15)}${esc(item.location)}</div>`:''}
    <p>${esc(item.description)}</p>${item.type==='news'?'':eventFit(item)}
    ${i===0?locatorMap(knownVenue(item.location)):''}
    <footer><a class="inline" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" title="${esc(new URL(item.url).hostname)}">Source ↗</a>
    ${mapButton(item,kind,i)}
    ${item.type==='news'?'':`<button class="inline" data-action="planResult" data-kind="${kind}" data-index="${i}">${icon('plus',14)}Plan</button>`}</footer></article>`);
}
function feedBody(){
  const groups={study:studyItems(),updates:eventItems('updates'),regional:eventItems('regional')};
  const batches=Object.values(groups);
  const all=Array.from({length:Math.max(...batches.map(b=>b.length))},(_,i)=>batches.map(b=>b[i]).filter(Boolean)).flat();
  const cards=feedFilter==='all'?all:groups[feedFilter];
  const sources=[feed.updates,feed.regional].filter(x=>x?.mode==='live').length;
  const status=feed.loading?'Finding new school and regional stories…':
    sources===2?'Live results · Check dates with the organizer.':sources?'Only one feed returned results.':
    isFile()?'Open GradTwin on the server for live school and regional updates.':
    feed.day?'No live updates available. Try Refresh.':'Refresh to check for school and regional updates.';
  return `<div class="row feed-controls"><div class="feed-tabs">${[['all','All'],['study','Study'],['updates','School'],['regional','Region']].map(([k,title])=>
    `<button data-action="feedTab" data-key="${k}" aria-pressed="${feedFilter===k}">${title} <span>${k==='all'?all.length:groups[k].length}</span></button>`).join('')}</div>
    <small role="status">${feed.loading?'<span class="spinner"></span>':''}${status}</small></div>
    <div class="bulletins">${cards.slice(0,feedLimit).join('')||(!feed.loading?'<p>No updates in this section.</p>':'')}</div>
    ${cards.length>6?`<button class="more-feed" data-action="feedMore" data-collapse="${cards.length<=feedLimit}">${cards.length>feedLimit?'Show more · '+(cards.length-feedLimit)+' left':'Show fewer'} ${icon('down',15)}</button>`:''}`;
}
function drawFeed(){
  if(!profile||editing||route!=='home'||!$('#feed-body'))return;
  $('#feed-body').innerHTML=feedBody();
  $('#feed-refresh').disabled=!!feed.loading;
}
async function loadFeed(refresh=false){
  if(!profile||editing||route!=='home'||feed.loading)return;
  const day=dayKey();
  if(!refresh&&document.visibilityState!=='visible')return;
  if(feed.today&&feed.today!==day){
    feed={today:day};feedLimit=6;
    drawFeed();
  }
  feed.today=day;
  if(!refresh&&(!profile.work.daily||day===feed.day||isFile()))return;
  if(isFile()){drawFeed();toast('Open the server for live search.');return;}
  const state=feed,school=profile.school,country=profile.country,region=regionalName();
  state.day=day;state.loading=true;drawFeed();
  await Promise.all(['updates','regional'].map(async kind=>{
    try{
      const query={kind,day,country,refresh,...kind==='updates'?{school}:{topic:region}};
      const res=await fetch('/api/discover',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify(query),signal:AbortSignal.timeout(37000)});
      if(!res.ok)throw new Error();
      const data=await res.json();
      if(data.mode!=='live'||!Array.isArray(data.cards)||!data.cards.length||
        data.cards.some(c=>!safeSource(c.url)||!['name','description','time','location'].every(k=>typeof c[k]==='string')))throw new Error();
      state[kind]=data;
    }catch{delete state[kind];}
    if(state===feed)drawFeed();
  }));
  state.loading=false;
  if(state===feed)drawFeed();
}
function saveFeed(form){
  const v=Object.fromEntries(new FormData(form));
  profile.work.region=v.region.trim().slice(0,80);
  profile.work.daily=!!v.daily;
  resetDiscovery();
  dialog.close();resetFeed();persist();render();
}
function feedAction(action,button){
  const {key,kind,index}=button.dataset;
  switch(action){
    case 'feedJump':$('#feed-title').focus();$('#daily-feed').scrollIntoView({block:'start'});break;
    case 'feedTab':feedFilter=key;feedLimit=6;drawFeed();$('#feed-body [aria-pressed=true]')?.focus({preventScroll:true});break;
    case 'feedMore':
      feedLimit=button.dataset.collapse==='true'?6:feedLimit+6;
      drawFeed();if(feedLimit===6)$('#feed-title').focus();break;
    case 'feedRefresh':loadFeed(true);break;
    case 'feedSettings':modal('Daily feed',`<form class="stack data-form" id="feed-form">
      <p>${esc(profile.school)} · ${esc(profile.country)}</p>
      <label>City or region<input name="region" maxlength="80" placeholder="${esc(regionalName()||profile.country)}" value="${esc(profile.work.region)}"></label>
      <label class="scale-check"><input type="checkbox" name="daily" ${profile.work.daily?'checked':''}> Automatically look up daily news, relevant jobs and campus photos</label>
      <p>Search uses the school or region and country with Tavily and Kimi. Keep private addresses out of this field. You can always refresh manually.</p>
      <button class="primary">Save preferences</button></form>`);break;
    case 'feedRecall':cardNumber=+index;showAnswer=false;updateReview('.index-card');$('#review-deck').scrollIntoView({block:'center'});break;
    case 'map':{const item=resultList(kind)[index];if(item)showMap(item,kind);break;}
    default:return false;
  }
  return true;
}
document.addEventListener('visibilitychange',()=>loadFeed());
setInterval(()=>loadFeed(),60000);

function resultList(kind){
  if(kind==='updates'||kind==='regional')return feed[kind]?.cards||[];
  if(kind==='jobs')return jobCards();
  return discoveries[kind]?.mode==='live'?discoveries[kind].cards:[];
}
function mapButton(card,kind,index){
  if(kind==='jobs'||!card.location||/^(online|worldwide|international network|location not listed|multiple locations|various|virtual|remote|tbd|tba|united kingdom · university chapters|heilongjiang, china|harbin, china|unknown)/i.test(card.location))return '';
  return `<button class="inline" data-action="map" data-index="${index}" data-kind="${kind}">${icon('pin',15)}Map</button>`;
}
function mapFrame(lon,lat,label){
  const bbox=[lon-.011,lat-.007,lon+.011,lat+.007].map(n=>n.toFixed(6)).join(',');
  const base='https://www.openstreetmap.org';
  return `<iframe class="mini-map" title="Venue map" src="${base}/export/embed.html?bbox=${bbox}&amp;layer=mapnik&amp;marker=${lat},${lon}"></iframe>
    <small>${esc(label)} · Check the venue with the organizer.</small>
    <div class="row"><a href="${base}/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a>
      <a class="inline" target="_blank" rel="noopener noreferrer" href="${base}/?mlat=${lat}&amp;mlon=${lon}#map=16/${lat}/${lon}">Larger map ↗</a></div>`;
}
async function showMap(card,kind){
  if(!card)return;
  const token=++mapRequest;
  const venue=card.location,regional=kind==='regional';
  const q=[venue,regional||venue.toLowerCase().includes(profile.school.toLowerCase())?'':profile.school,
    regionalName(),profile.country].filter(Boolean).join(', ');
  const search=`<a class="inline" href="https://www.openstreetmap.org/search?query=${encodeURIComponent(q)}" target="_blank" rel="noopener noreferrer">Search OpenStreetMap ↗</a>`;
  modal('Venue map',`<section class="venue"><h3>${esc(card.name)}</h3><p>${esc(venue)}</p>
    <div id="venue-map" role="status"><span class="spinner"></span> Locating venue…</div>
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
  $('#venue-map').innerHTML=point?mapFrame(...point):`<p>Couldn’t place this venue. Check the source for a street address.</p>${search}`;
}

// Small north-up locator for the demo. This uses landmark coordinates, with no routing or inferred streets.
const harbinPins=[
  ['Harbin station',126.62545,45.76004,-10,'end'],
  ['HIT metro',126.6218,45.74263,-10,'end'],
  ['HIT campus',126.62671,45.74157,12,'start'],
  ['Provincial Museum',126.6409,45.7576,11,'start']
];
function knownVenue(venue){
  if(venue==='Harbin Institute of Technology')return 2;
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
