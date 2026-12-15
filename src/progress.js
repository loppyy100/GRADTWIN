// Award progress is derived from recorded seconds, never from taps or timer starts.
const durationLabel=s=>[s>=3600?Math.floor(s/3600)+'h':'',s>=60&&s%3600>=60?Math.floor(s%3600/60)+'m':'',s%60?s%60+'s':''].filter(Boolean).join(' ')||'0m';
function studyStats(work,today=dayKey()){
  const days=work.studyDays,dates=Object.keys(days).sort();
  const total=dates.reduce((v,d)=>v+days[d],0);
  const week=Array.from({length:7},(_,i)=>shiftDay(today,i-6));
  const weekly=week.reduce((v,d)=>v+(days[d]||0),0);
  const visits=dates.filter(d=>days[d]>=600);
  let best=0,left=0;
  for(let i=0;i<visits.length;i++){
    while(Date.parse(visits[i])-Date.parse(visits[left])>6*86400000)left++;
    best=Math.max(best,i-left+1);
  }
  const awards=[
    ['seed','First sprout','5 minutes of study','sprout',total,300],
    ['page','Page turner','25 minutes in one day','book',Math.max(0,...Object.values(days)),1500],
    ['return','Back at it','10 minutes on 3 different days','calendar',visits.length,3],
    ['rhythm','Steady rhythm','4 days of 10 minutes in any 7 days','music',best,4],
    ['sky','Star student','5 hours of study','spark',total,18000],
    ['grove','Study grove','20 days of 10 minutes','tree',visits.length,20]
  ].map(([id,title,rule,mark,n,goal])=>({id,title,rule,mark,n,goal,earned:n>=goal}));
  return {week,weekly,total,today:days[today]||0,awards,pin:awards.find(a=>a.id===work.pin&&a.earned)};
}
function pinBadge(){
  const pin=studyStats(profile.work).pin;
  return pin?`<span class="worn-pin" title="${pin.title}" aria-label="${pin.title}">${icon(pin.mark,18)}</span>`:'';
}
function deskPin(){
  const pin=studyStats(profile.work).pin;
  return pin?`<button class="open-scene" data-action="studyLog" title="Your desk pin">${pinBadge()} ${pin.title}</button>`:'';
}
function studySummary(){
  const stats=studyStats(profile.work),earned=stats.awards.filter(a=>a.earned);
  return `<div class="log-preview"><span>${icon('clock',16)}${durationLabel(stats.today)} today</span>
    <button class="inline" data-action="studyLog">${icon('award',16)}Study log · ${earned.length}/${stats.awards.length} awards</button></div>`;
}
function journalMarkup(){
  const {studyDays,studyLog}=profile.work;
  const {week,weekly,total,today,awards,pin}=studyStats(profile.work);
  const peak=Math.max(1500,...week.map(d=>studyDays[d]||0));
  const topics=new Map();
  for(const e of studyLog)if(week.includes(e.day))topics.set(e.topic,(topics.get(e.topic)||0)+e.seconds);
  return `<div class="journal-content">
    <div class="row"><h2>Study log</h2><button class="inline" data-action="backStudy">${icon('left',16)}Back to timer</button></div>
    <div class="log-numbers">${[['Today',today],['Last 7 days',weekly],['All time',total]].map(([label,n])=>`<div><small>${label}</small><strong>${durationLabel(n)}</strong></div>`).join('')}</div>
    <div class="study-week">${week.map(d=>`<div title="${d} · ${durationLabel(studyDays[d]||0)}"><small>${durationLabel(studyDays[d]||0)}</small><b><i style="height:${(studyDays[d]||0)*100/peak}%"></i></b><small>${dateFormat(d+'T12:00',{weekday:'short'})}</small></div>`).join('')}</div>
    ${topics.size?`<details class="inset"><summary>Topics this week · ${topics.size}</summary>${[...topics].sort((a,b)=>b[1]-a[1]).map(([name,seconds])=>`<div class="row"><span>${esc(name)}</span><b>${durationLabel(seconds)}</b></div>`).join('')}</details>`:''}
    <h3>Collect desk pins</h3><p>Earn a pin and wear it beside your name. Rest days never take a pin away.</p>
    <div class="pin-grid">${awards.map(a=>`<button class="desk-pin" data-action="wearPin" data-id="${a.id}" aria-pressed="${pin===a}" ${a.earned?'':'disabled'}>
      <span>${icon(a.mark,24)}</span><strong>${a.title}</strong><small>${a.rule}</small>
      <progress value="${Math.min(a.n,a.goal)}" max="${a.goal}"></progress>
      <small>${pin===a?'Wearing · Remove':a.earned?'Wear pin':a.goal>=300?durationLabel(a.goal-a.n)+' left':a.n+' of '+a.goal+' days'}</small></button>`).join('')}</div>
    <h3>Recent sessions</h3><p>${guest?'This workspace resets on reload. Use a saved profile to keep your history.':'Your profile keeps the last 300 sessions and your daily totals.'}</p>
    <div class="log-entries">${studyLog.map(e=>`<div class="row"><div><strong>${esc(e.topic)}</strong><small>${e.day} · ${e.start} · ${e.seconds===e.goal?'Completed':'Stopped early'}</small></div>
      <strong>${durationLabel(e.seconds)}</strong></div>`).join('')||'<p>Start a timer, then stop and save it or let it finish.</p>'}</div>
    </div>`;
}
function toggleJournal(open){
  if(!inStudy)openStudy();
  const log=$('#study-journal');
  log.hidden=!open;
  $('#study-tools').hidden=open;
  if(open)log.innerHTML=journalMarkup();
  dialog.scrollTop=0;
  $(open?'[data-action=backStudy]':'#start-session')?.focus({preventScroll:true});
}
function refreshJournal(){
  const summary=$('#study-progress'),pin=$('#profile-pin');
  if(summary)summary.innerHTML=studySummary();
  if(pin)pin.innerHTML=pinBadge();
  if($('#desk-pin'))$('#desk-pin').innerHTML=deskPin();
  const journal=$('#study-journal');
  if(inStudy&&journal&&!journal.hidden)journal.innerHTML=journalMarkup();
}
function recordTime(){
  const seconds=Math.floor((room.duration*1000-room.remaining)/1000);
  if(!profile||seconds<1||!room.started)return '';
  const work=profile.work,day=dayKey(new Date(room.started));
  const initial=studyStats(work).awards;
  const start=new Date(room.started).toTimeString().slice(0,5);
  work.studyLog.unshift({day,start,topic:room.topic,seconds,goal:room.duration});
  work.studyLog.length=Math.min(300,work.studyLog.length);
  work.studyDays[day]=(work.studyDays[day]||0)+seconds;
  const earned=studyStats(work).awards.filter((a,i)=>a.earned&&!initial[i].earned);
  if(earned.length&&!work.pin)work.pin=earned[0].id;
  persist();refreshJournal();
  return durationLabel(seconds)+' logged'+(earned.length?' · New pin! '+earned.map(a=>a.title).join(' + '):'');
}
function journalAction(action,button){
  if(action==='studyLog')toggleJournal(true);
  else if(action==='backStudy')toggleJournal(false);
  else if(action==='wearPin'){
    const pin=studyStats(profile.work).awards.find(a=>a.id===button.dataset.id&&a.earned);
    if(pin){
      profile.work.pin=pin.id===profile.work.pin?'':pin.id;
      persist();refreshJournal();
      $('[data-action=wearPin][data-id='+pin.id+']')?.focus({preventScroll:true});
    }
  }else return false;
  return true;
}
