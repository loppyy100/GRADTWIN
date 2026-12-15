// Time calculations use local wall time just like the timetable and calendar export.
const hourAt=n=>[Math.floor(n/60),n%60].map(i=>String(i).padStart(2,'0')).join(':');
const localMinute=now=>dayKey(now)+'T'+now.toTimeString().slice(0,5);
function dailySnapshot(items,now=new Date()){
  const time=localMinute(now),day=time.slice(0,10),minute=minutesAt(time.slice(11));
  const open=items.filter(t=>!t.done).sort((a,b)=>a.when.localeCompare(b.when));
  const active=open.find(t=>t.when.startsWith(day)&&t.when<=time&&(t.end||t.kind==='Class')&&intervalFor(t)[1]>minute);
  const next=open.find(t=>t.when>=time&&t!==active);
  const late=open.filter(t=>t.kind!=='Class'&&t.when<time&&(!t.end||t.when.slice(0,11)+t.end<=time));
  return {active,next,late,day};
}
function nowRibbon(){
  const {active,next,late,day}=dailySnapshot(profile.work.tasks);
  const current=active||next||late.at(-1);
  if(!current){
    const minutes=profile.work.studyDays[day]||0;
    if(!profile.work.tasks.length)return `<button class="next-line" data-action="importSchedule">${icon('calendar',19)}<span><b>Set up your semester</b><small>Import a timetable PDF</small></span>${icon('right',16)}</button>`;
    return `<button class="next-line" data-action="studyLog">${icon('award',19)}<span><b>All caught up</b><small>${durationLabel(minutes)} studied today</small></span>${icon('right',16)}</button>`;
  }
  const date=current.when.slice(0,10);
  const tag=active?'Now':next?(date===day?'Up next':date===shiftDay(day,1)?'Tomorrow':dateLabel(date)):'Past due';
  return `<button class="next-line" data-action="editTask" data-id="${current.id}">${icon(active?'clock':'calendar',19)}
    <span><small>${esc([tag,current.when.slice(11),current.room].filter(Boolean).join(' · '))}</small>
    <b>${esc(current.title)}</b></span>${icon('right',16)}</button>`;
}
let deskMinute='';
function syncDay(now=new Date()){
  if(!profile||editing||tourStep>=0||!profile.work)return;
  const stamp=localMinute(now);
  if(stamp===deskMinute)return;
  const last=deskMinute.slice(0,10);
  deskMinute=stamp;
  const newDate=!!last&&last!==dayKey(now);
  if(newDate){
    if(selectedDay===last)selectedDay=dayKey(now);
    const date=$('.topdate');
    if(date)date.textContent=dateFormat(now,{weekday:'long',month:'long',day:'numeric'});
    if(route==='home'){refreshAgenda();updateReview();loadFeed();}
    if(route==='planner'&&!dialog.open)render();
    refreshJournal();
  }
  if(route==='home'){
    const el=$('#up-next');
    if(el&&!el.contains?.(document.activeElement))el.innerHTML=nowRibbon();
    if(!newDate&&!$('#feed-body')?.contains?.(document.activeElement))drawFeed();
  }
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')syncDay();});
setInterval(()=>syncDay(),15000);

// Reserve a little time on either side of each booking. Return local slots, never save automatically.
function openBlocks(tasks,{start=dayKey(),deadline='',duration=25,from=8,to=21,count=3,now=new Date()}={}){
  if(![5,25,50].includes(duration)||from>=to)return [];
  const stamp=localMinute(now),options=[];
  let date=start<dayKey(now)?dayKey(now):start;
  const stop=deadline||shiftDay(date,7)+'T00:00';
  for(let d=0;d<14&&date<=stop.slice(0,10)&&options.length<count;d++,date=shiftDay(date,1)){
    const bounds=tasks.filter(t=>t.when.startsWith(date)&&!t.done).map(intervalFor).sort((a,b)=>a[0]-b[0]);
    let cursor=Math.max(from*60,stamp.startsWith(date)?minutesAt(stamp.slice(11))+5:0);
    const end=Math.min(to*60,stop.startsWith(date)?minutesAt(stop.slice(11))-5:1440);
    for(const [a,b] of [...bounds,[end+5,end]]){
      cursor=Math.ceil(cursor/5)*5;
      if(cursor+duration<=Math.min(a-5,end)){
        options.push({date,time:hourAt(cursor),end:hourAt(cursor+duration)});
        break;
      }
      cursor=Math.max(cursor,b+5);
    }
  }
  return options;
}
function slotPicker(title='',deadline=''){
  const {topic,skill}=priorities();
  const idea=title||'Review '+(topic||skill||profile.major);
  const deadlines=byDate().filter(t=>!t.done&&['Task','Assignment','Exam'].includes(t.kind)&&t.when>localMinute(new Date()));
  modal('Find study time',`<form id="slot-form" class="data-form stack">
    <label>Study topic<input maxlength="150" required name="title" value="${esc(idea.slice(0,150))}"></label>
    <label>Finish before<select name="deadline"><option value="">Next 7 days</option>${deadlines.map(t=>`<option value="${t.when}" ${deadline===t.when?'selected':''}>${esc(t.title)} · ${dateLabel(t.when.slice(0,10))} ${t.when.slice(11)}</option>`).join('')}</select></label>
    <div class="pair"><label>Session<select name="duration"><option value="25">25 min</option><option value="50">50 min</option><option value="5">5 min</option></select></label>
    <label>Preferred hours<select name="hours"><option value="8-21">08:00 – 21:00</option><option value="8-12">Morning</option><option value="12-17">Afternoon</option><option value="17-21">Evening</option></select></label></div>
    <small>First opening per day over the next 7 days, with a five-minute buffer. Without an end time, classes block one hour and other items block 30 minutes.</small>
    <div id="open-blocks" aria-live="polite"></div><button class="primary">Add study session</button></form>`);
  showBlocks();
}
function slotChoices(){
  const form=$('#slot-form'),{hours,deadline,duration}=form.elements;
  const [from,to]=hours.value.split('-').map(Number);
  return openBlocks(profile.work.tasks,{deadline:deadline.value&&deadline.value<shiftDay(dayKey(),7)+'T00:00'?deadline.value:'',duration:+duration.value,from,to});
}
function showBlocks(){
  const blocks=slotChoices();
  $('#open-blocks').innerHTML=blocks.length?blocks.map(({date,time,end},i)=>`<label class="slot"><input type="radio" name="block" value="${date}T${time}" ${i?'':'checked'}><strong>${dateLabel(date)}</strong> ${time} – ${end}</label>`).join(''):'<p>No room in this window. Try different hours or a shorter session.</p>';
  $('#slot-form button.primary').disabled=!blocks.length;
}
function saveBlock(form){
  const block=slotChoices().find(b=>b.date+'T'+b.time===form.elements.block.value);
  if(!block){showBlocks();return;}
  const title=form.elements.title.value.trim();
  if(!title||profile.work.tasks.length>=plannerLimit){$('#open-blocks').textContent=title?'Your planner is full.':'Enter a topic.';return;}
  profile.work.tasks.push(...buildSchedule({...block,kind:'Study',remind:5,title}));
  selectedDay=block.date;
  dialog.close();persist();navigate('planner');toast('Study session saved · '+block.time);
}
function dailyAction(action,button){
  if(action==='findTime')slotPicker(button.dataset.title,button.dataset.deadline);
  else if(action==='startBlock'){
    const task=profile.work.tasks.find(t=>t.id===button.dataset.id);
    if(task){
      openStudy(task.title);
      const [start,end]=intervalFor(task);
      if(!room.started&&[5,25,50].includes(end-start))roomAction('duration',{dataset:{minutes:String(end-start)}});
    }
  }else return false;
  return true;
}

function courseNames(){
  const w=profile.work;
  return [...new Set([...w.grades.subjects.map(s=>s.name),...w.tasks.map(t=>t.course||(t.kind==='Class'?t.title.slice(0,90):''))].filter(Boolean))].sort();
}
function weeklyAgenda(){
  const first=mondayOf(selectedDay),end=shiftDay(first,7);
  const week=byDate().filter(t=>t.when>=first&&t.when<end);
  if(!week.length)return '';
  return `<details class="inset"><summary>Full week · ${week.length} ${week.length===1?'item':'items'}</summary>${week.map(t=>`<button class="later" data-action="editTask" data-id="${t.id}">${esc(t.title)}<small>${dateLabel(t.when.slice(0,10))} · ${t.when.slice(11)}${t.end?' – '+t.end:''} · ${esc([t.number,t.room,t.attendance].filter(Boolean).join(' · ')||t.kind)}</small></button>`).join('')}</details>`;
}
function courseTracker(){
  const tasks=byDate(),courses=new Map(),now=localMinute(new Date());
  for(const t of tasks.filter(t=>t.kind==='Class')){
    const key=t.course||t.title;
    if(!courses.has(key))courses.set(key,{Present:0,Absent:0,Excused:0,unmarked:0});
    if(t.when<=now)courses.get(key)[t.attendance||'unmarked']++;
  }
  const due=tasks.filter(t=>!t.done&&['Exam','Assignment'].includes(t.kind));
  if(!courses.size&&!due.length)return '';
  return `<section class="card"><h2>Course tracker</h2>
    ${due.slice(0,4).map(t=>`<div class="tracker"><strong>${esc(t.title)}</strong><small>${esc(t.course||t.kind)} · ${dateLabel(t.when.slice(0,10))} ${t.when.slice(11)}</small>
    ${t.when>now?`<button class="inline" data-action="findTime" data-title="Prepare · ${esc(t.title)}" data-deadline="${t.when}">Schedule prep</button>`:`<button class="inline" data-action="editTask" data-id="${t.id}">Past due · Review</button>`}</div>`).join('')}
    ${courses.size?`<details class="inset"><summary>Attendance · ${courses.size} courses</summary><p>Open a class to mark attendance. Counts include classes up to now.</p>
    ${[...courses].map(([name,a])=>`<div class="tracker"><strong>${esc(name)}</strong><small>${a.Present} present · ${a.Absent} absent · ${a.Excused} excused · ${a.unmarked} unmarked</small></div>`).join('')}</details>`:''}</section>`;
}

// Draft from the student's own turn. A response may be a refusal or suggest a different plan.
function chatTaskDetails(input,today=dayKey()){
  const quoted=input.match(/["“‘「]([^"”’」\n]{1,150})["”’」]|(?:^|\s)'([^'\n]{1,150})'(?=\s|[,?.!]|$)/);
  let text=(quoted?input.replace(quoted[0],' '):input).normalize('NFKC').trim();
  let date='',time='';
  const iso=text.match(/(?:20\d{2})[-/.年]\d{1,2}[-/.月]\d{1,2}日?/);
  const month=text.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(20\d\d))?\b/i);
  const relative=text.match(/\b(?:day after tomorrow|tomorrow|today|tonight|in \d{1,3} days?)\b|今天|明天|后天|今晚/i);
  const weekday=text.match(new RegExp('(?:\\b(?:this|next)\\s+|[下本])?(?:'+weekdayPattern.source+')','i'));
  const day=iso||month||relative||weekday;
  if(iso)date=iso[0].match(/\d+/g).map(n=>n.padStart(2,'0')).join('-');
  else if(month){
    const m='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf(month[1].toLowerCase())+1;
    const suffix='-'+String(m).padStart(2,'0')+'-'+month[2].padStart(2,'0');
    date=(month[3]||today.slice(0,4))+suffix;
    if(!month[3]&&date<today)date=(+today.slice(0,4)+1)+suffix;
  }else if(relative){
    const d=relative[0].toLowerCase();
    date=shiftDay(today,/after tomorrow|后天/.test(d)?2:/tomorrow|明天/.test(d)?1:Number(d.match(/\d+/)?.[0]||0));
  }else if(weekday){
    const target=courseDay(weekday[0]);
    const offset=(target+1-new Date(today+'T12:00').getDay()+7)%7;
    date=shiftDay(today,/^下/.test(weekday[0])?7+target-(new Date(today+'T12:00').getDay()+6)%7:offset||7);
  }
  if(day)text=text.replace(day[0],' ');
  const clock=text.match(/(上午|下午|晚上|中午|早上)?\s*\b(\d{1,2})(?::(\d\d)\s*(am|pm)?|\s*(am|pm)\b|[点时](半|\d{1,2}分?)?)/i);
  if(clock){
    let hour=Number(clock[2]);
    const minute=clock[6]==='半'?30:parseInt(clock[3]||clock[6]||'0',10);
    const period=clock[1]||clock[4]||clock[5];
    if(period&&hour<=12)hour=hour%12+(/pm|下午|晚上|中午/i.test(period)?12:0);
    if(hour<24&&minute<60)time=hourAt(hour*60+minute);
    text=text.replace(clock[0],' ');
  }
  const kind=/\b(?:task|remind|reminder|to-do)\b|任务|提醒/i.test(input)?'Task':'Study';
  const title=quoted?.[1]||quoted?.[2]||text
    .replace(/\b(?:to|in|on)\s+(?:my |the )?(?:planner|calendar|schedule)\b/ig,' ')
    .replace(/^(?:\s*(?:hey tobulus|tobulus|please|can you|could you|help me|remind me|add|create|put|set up|set|make|schedule|plan|for me|a|an|my|new|study session|task|event|reminder|called|titled|named|to|for|on|at|by)\b[\s,:-]*)+/i,'')
    .replace(/^(?:\s*(?:请|帮我|给我|把|在|安排|添加|创建|设置|一个|任务|提醒我|叫做|名为|[:：]))+/,'')
    .replace(/(?:[\s,.:!?，。？！-]|\b(?:at|on|for|by|due|please)|添加到日程|加入计划)+$/i,'')
    .replace(/\s+/g,' ').trim();
  return {title:(title||'Follow up on '+input.trim()).slice(0,150),date,time,kind};
}
