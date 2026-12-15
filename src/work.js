const plannerLimit=2500;
const clockTime=v=>typeof v==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v);
const minutesAt=value=>Number(value.slice(0,2))*60+Number(value.slice(3,5));
const defaultPeriods=[
  ['1-2','08:00','09:45'],['3-4','10:00','11:45'],['5-6','13:45','15:30'],
  ['7-8','15:45','17:30'],['9-10','18:30','20:15'],['11-12','20:30','22:15']
].map(([range,time,end])=>({range,time,end}));
function validPeriods(rows){
  if(!Array.isArray(rows)||!rows.length||rows.length>32)return false;
  const seen=new Set();
  return rows.every(r=>{
    if(typeof r?.range!=='string'||!/^[1-9]\d?(?:-[1-9]\d?)?$/.test(r.range)||seen.has(r.range)||
      !clockTime(r.time)||!clockTime(r.end)||r.time>=r.end)return false;
    seen.add(r.range);
    const [a,b=a]=r.range.split('-').map(Number);
    return a<=b;
  });
}
function intervalFor(t){
  const start=minutesAt(t.when.slice(11));
  return [start,t.end?minutesAt(t.end):Math.min(1440,start+(t.kind==='Class'?60:30))];
}
function newWork(){
  return {tasks:[],cards:[],decks:[],messages:[],summary:'',skills:'',projects:'',experience:'',job:'',reviews:{},
    milestones:[],practice:[],materials:[],region:'',daily:true,theme:'night',tourSeen:false,photo:'',photoChoice:'',
    studyDays:{},studyLog:[],pin:'',termStart:'',applications:[],recalls:[],resumeHistory:[],
    grades:{scale:4,target:3.5,threshold:75,prior:0,priorCredits:0,subjects:[]}};
}
function validSubjectCards(cards){
  return Array.isArray(cards)&&cards.length>0&&cards.length<=20&&cards.every(c=>Array.isArray(c)&&c.length===2&&
    c.every((s,i)=>typeof s==='string'&&s.trim()&&s.length<=(i?500:160))&&c[0].toLowerCase()!==c[1].toLowerCase())&&
    new Set(cards.map(c=>c[0].trim().toLowerCase())).size===cards.length;
}
function readWork(input) {
  if (!input||typeof input!=='object') return null;
  const value=newWork();
  // A malformed or expired cache must never lock someone out of their workspace.
  const cache=input.studyCache;
  const advice=input.guidance;
  if(typeof advice?.id==='string'&&advice.id.length<48&&Number.isFinite(advice.saved)){
    const data=checkedGuidance(advice.data,advice.data?.milestones?.length);
    if(data)value.guidance={id:advice.id,saved:advice.saved,data};
  }
  if(typeof cache?.id==='string'&&cache.id.length<48&&Number.isFinite(cache.saved)&&validSubjectCards(cache.cards)){
    value.studyCache={id:cache.id,saved:cache.saved,cards:cache.cards.map(pair=>pair.slice())};
  }
  if(input.showPath!==undefined){
    if(typeof input.showPath!=='boolean')return null;
    value.showPath=input.showPath;
  }
  const text=(s,max)=>typeof s==='string' && s.length<=max;
  const validDate=d=>text(d,10)&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
  for(const k of ['theme','pin','photo','photoChoice','termStart','tourSeen']){
    if(input[k]!==undefined)value[k]=input[k];
  }
  if(!['day','night'].includes(value.theme)||typeof value.tourSeen!=='boolean'||!text(value.pin,24)||
    !text(value.photoChoice,240)||!text(value.photo,185000)||value.photo&&!/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(value.photo)||
    value.termStart&&!validDate(value.termStart)||typeof value.termStart!=='string')return null;
  if(input.periods!==undefined){
    if(!validPeriods(input.periods))return null;
    value.periods=input.periods.map(({range,time,end})=>({range,time,end}));
  }
  if(input.lastPanelScore!==undefined){
    if(!Number.isInteger(input.lastPanelScore)||input.lastPanelScore<0||input.lastPanelScore>100)return null;
    value.lastPanelScore=input.lastPanelScore;
  }
  if(input.resumeHistory!==undefined){
    if(!Array.isArray(input.resumeHistory)||input.resumeHistory.length>10)return null;
    for(const h of input.resumeHistory){
      if(!h||!validDate(h.date)||![h.lines,h.actions,h.outcomes].every(n=>Number.isInteger(n)&&n>=0&&n<=7200)||
        h.actions>h.lines||h.outcomes>h.lines)return null;
      const {date,lines,actions,outcomes}=h;
      value.resumeHistory.push({date,lines,actions,outcomes});
    }
  }
  if(input.recalls!==undefined){
    if(!Array.isArray(input.recalls)||input.recalls.length>320)return null;
    const seen=new Set();
    for(const c of input.recalls){
      if(!c||!text(c.key,16)||!/^[0-9a-f]+$/.test(c.key)||seen.has(c.key)||!validDate(c.due)||
        !Number.isInteger(c.step)||c.step<0||c.step>6)return null;
      seen.add(c.key);value.recalls.push({key:c.key,due:c.due,step:c.step});
    }
  }
  if(input.applications!==undefined){
    if(!Array.isArray(input.applications)||input.applications.length>12)return null;
    for(const entry of input.applications){
      if(!entry||!text(entry.name,120)||!entry.name.trim()||!text(entry.url,2500)||!/^https?:\/\/[^\s<>"]+$/i.test(entry.url)||
        !(entry.deadline===''||validDate(entry.deadline))||!Number.isInteger(entry.checks)||entry.checks<0||entry.checks>15)return null;
      try{const u=new URL(entry.url);if(u.username||u.password)return null;}catch{return null;}
      const {name,url,deadline,checks}=entry;
      value.applications.push({name,url,deadline,checks});
    }
  }
  if(input.studyDays!==undefined){
    if(!input.studyDays||typeof input.studyDays!=='object'||Array.isArray(input.studyDays)||Object.keys(input.studyDays).length>6000)return null;
    for(const [day,seconds] of Object.entries(input.studyDays)){
      if(!validDate(day)||!Number.isSafeInteger(seconds)||seconds<1||seconds>100000)return null;
      value.studyDays[day]=seconds;
    }
  }
  if(input.studyLog!==undefined){
    if(!Array.isArray(input.studyLog)||input.studyLog.length>300)return null;
    for(const entry of input.studyLog){
      if(!entry||!validDate(entry.day)||!clockTime(entry.start)||!text(entry.topic,110)||!Number.isInteger(entry.seconds)||
        ![300,1500,3000].includes(entry.goal)||entry.seconds<1||entry.seconds>entry.goal)return null;
      const {day,start,topic,seconds,goal}=entry;
      value.studyLog.push({day,start,topic,seconds,goal});
    }
  }
  for(const [field,max] of [['milestones',180],['practice',6],['materials',250]]){
    if(input[field]!==undefined&&(!Array.isArray(input[field])||input[field].length>max))return null;
  }
  for(const m of input.milestones||[]){
    if(!m||!Number.isInteger(m.year)||m.year<1||m.year>12||!text(m.key,48)||!/^[a-z0-9-]+$/.test(m.key)||
       !text(m.title,240)||!m.title.trim()||typeof m.done!=='boolean'||value.milestones.some(x=>x.year===m.year&&x.key===m.key))return null;
    value.milestones.push({year:m.year,key:m.key,title:m.title,done:m.done});
  }
  for(const r of input.practice||[]){
    if(!r||!validDate(r.day)||!text(r.role,100)||!text(r.tip,400)||!['AI','Local','Mixed'].includes(r.mode)||
      !Number.isInteger(r.score)||r.score<0||r.score>100)return null;
    if(r.answered!==undefined&&![1,2,3].includes(r.answered))return null;
    value.practice.push({day:r.day,role:r.role,tip:r.tip,mode:r.mode,score:r.score,...r.answered?{answered:r.answered}:{}});
  }
  for(const m of input.materials||[]){
    if(!m||!text(m.id,48)||!/^[a-f0-9-]{32,48}$/.test(m.id)||value.materials.some(f=>f.id===m.id)||
      !text(m.name,160)||!m.name.trim()||!text(m.course,90)||!text(m.type,8)||!Object.hasOwn(materialTypes,m.type)||
      !validDate(m.date)||!Number.isInteger(m.size)||m.size<1||m.size>20971520)return null;
    value.materials.push({id:m.id,name:m.name,course:m.course,type:m.type,date:m.date,size:m.size});
  }
  if(input.region!==undefined){
    if(!text(input.region,80))return null;
    value.region=input.region.trim();
  }
  if(input.daily!==undefined){
    if(typeof input.daily!=='boolean')return null;
    value.daily=input.daily;
  }
  if(input.grades!==undefined){
    value.grades=readGrades(input.grades);
    if(!value.grades)return null;
  }
  for (const [k,max] of Object.entries({summary:1000,skills:1000,projects:3600,experience:3600,job:6000})){
    if(!text(input[k],max))return null;
    value[k]=input[k];
  }
  if (!Array.isArray(input.tasks)||input.tasks.length>plannerLimit||!Array.isArray(input.messages)||input.messages.length>24) return null;
  const decks=input.decks===undefined?[]:input.decks;
  if(!Array.isArray(decks)||decks.length>60)return null;
  let remaining=300;
  function readCards(cards,output){
    if(!Array.isArray(cards)||cards.length>remaining)return false;
    remaining-=cards.length;
    for(const pair of cards){
      if(!Array.isArray(pair)||pair.length!==2||!text(pair[0],160)||!text(pair[1],500)||!pair[0].trim()||!pair[1].trim())return false;
      output.push([pair[0],pair[1]]);
    }
    return true;
  }
  if(!readCards(input.cards??[],value.cards))return null;
  for(const set of decks){
    const cards=[];
    if(!set||!text(set.name,120)||!set.name.trim()||!readCards(set.cards,cards)||!cards.length)return null;
    value.decks.push({name:set.name.trim(),cards});
  }
  for (const task of input.tasks) {
    if(!task||!text(task.title,150)||!task.title.trim()||!text(task.id,50)||!/^[a-z0-9-]+$/i.test(task.id)||
      !['Class','Study','Task','Assignment','Exam'].includes(task.kind)||!text(task.when,16)||!validDate(task.when.slice(0,10))||task.when[10]!=='T'||!clockTime(task.when.slice(11))||
      !Number.isFinite(Date.parse(task.when))||![0,5,10,15,30,60].includes(task.remind)||typeof task.done!=='boolean')return null;
    const {id,title,kind,when,remind,done}=task;
    const record={id,title,kind,when,remind,done};
    if(task.attendance!==undefined){
      if(kind!=='Class'||!['Present','Absent','Excused'].includes(task.attendance))return null;
      record.attendance=task.attendance;
    }
    for(const [field,max] of [['room',90],['teacher',90],['number',50],['batch',50],['course',90]]){
      if(task[field]!==undefined){
        if(!text(task[field],max))return null;
        record[field]=task[field];
      }
    }
    if(task.end!==undefined){
      if(!clockTime(task.end)||task.end<=when.slice(11))return null;
      record.end=task.end;
    }
    if(task.week!==undefined){
      if(!Number.isInteger(task.week)||task.week<1||task.week>53)return null;
      record.week=task.week;
    }
    value.tasks.push(record);
  }
  for(const [i,msg] of input.messages.entries()){
    if (!msg||msg.role!==(i%2?'assistant':'user')||!text(msg.content,16000))return null;
    if(msg.sentOn!==undefined&&!validDate(msg.sentOn))return null;
    value.messages.push({role:msg.role,content:msg.content,...msg.sentOn?{sentOn:msg.sentOn}:{}});
  }
  if(value.messages.length%2!==0 || !input.reviews || typeof input.reviews!=='object')return null;
  for(const [id,r] of Object.entries(input.reviews)){
    if (!['ats','hr','technical','manager','industry'].includes(id)||!r||!text(r.text,1800)||!Number.isInteger(r.score)||r.score<0||r.score>100)return null;
    value.reviews[id]={text:r.text,score:r.score};
  }
  return value;
}

const materialTypes={pdf:'application/pdf',txt:'text/plain',md:'text/markdown',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',
  docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'};
const vocabulary = [
  'Python','Java','JavaScript','TypeScript','C++','C#','C','Go','Rust','SQL','R','MATLAB','Scala','HTML','CSS',
  'React','Vue','Django','Node.js','Git','Linux','Docker','Kubernetes','AWS','Azure','GCP','TensorFlow','PyTorch',
  'Pandas','NumPy','Spark','Hadoop','NLP','LLM','Transformers','Machine learning','Deep learning','Algorithms',
  'Data structures','Computer vision','Data analysis','Statistics','Linear algebra','Probability','Data visualization',
  'API design','Excel','Power BI','Tableau','Figma','UX','Project management','Communication','Teamwork','Leadership',
  'Writing','Research','Budgeting','User research','Accounting','SEO','Editing','Illustrator','CAD','Prototyping','Tutoring','Lesson planning',
  '机器学习','深度学习','计算机视觉','大模型','数据结构','数据分析','自然语言处理','算法','沟通能力','团队合作'
];
function hasSkill(s,term){
    const escaped=term.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    return new RegExp('(?:^|[^a-z0-9+#])'+escaped+'(?=$|[^a-z0-9+#])','i').test(s);
}
function skillGaps(work){
  const evidence=[work.skills,work.projects,work.summary,work.experience].join('\n');
  const required=vocabulary.filter(t=>hasSkill(work.job,t));
  return {present:required.filter(t=>hasSkill(evidence,t)),missing:required.filter(t=>!hasSkill(evidence,t))};
}
function blindText(p) {
  const w=p.work;
  const lines=[['Role',p.role || p.major],['Field of study',p.major],['Year',p.year+' of '+p.duration],
    ['Summary',w.summary],['Skills',w.skills],['Projects',w.projects],['Experience',w.experience],['Job posting',w.job]];
  let raw=lines.filter(([,v])=>v).map(([label,v])=>label+'\n'+v).join('\n\n');
  for(const term of [p.school,p.name]) {
    if(term.trim()) raw=raw.replace(new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi'),'[withheld]');
  }
  return raw.replace(/\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g,'[email]').replace(/https?:\/\/\S+/gi,'[link]').replace(/\+?\d[\d ()-]{7,}\d/g,'[phone]');
}
function dayKey(date=new Date()) {
  const two=n=>String(n).padStart(2,'0');
  return date.getFullYear()+'-'+two(date.getMonth()+1)+'-'+two(date.getDate());
}
function shiftDay(day,delta) {
  const d=new Date(day+'T12:00');
  d.setDate(d.getDate()+delta);
  return dayKey(d);
}
function newRecordId(){return crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');}
function buildSchedule(fields) {
  const interval=fields.count||1;
  return Array.from({length:interval},(_,i)=>({
    id:newRecordId(), kind:fields.kind,title:fields.title,...fields.course?.trim()?{course:fields.course.trim()}:{},
    when:shiftDay(fields.date,7*i)+'T'+fields.time,remind:fields.remind,done:false,
    ...fields.end?{end:fields.end}:{},...fields.room?{room:fields.room}:{},...fields.number?{number:fields.number}:{},
    ...fields.teacher?{teacher:fields.teacher.trim()}:{}
  }));
}
function asCalendar(selection){
  const stamp=d=>d.toISOString().replaceAll('-','').replaceAll(':','').split('.')[0]+'Z';
  const clean=s=>s.replace(/[\\;,]/g,'\\$&').replace(/[\n\r]/g,' ');
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//GradTwin//Planner//EN'];
  const now=stamp(new Date());
  for(const task of Array.isArray(selection)?selection:[selection]){
    const start=new Date(task.when);
    const title=clean([task.number,task.title].filter(Boolean).join(' · '));
    const end=task.end?new Date(task.when.slice(0,11)+task.end):new Date(+start+(task.kind==='Class'?60:30)*60000);
    lines.push('BEGIN:VEVENT','UID:'+task.id+'@gradtwin','DTSTAMP:'+now,'DTSTART:'+stamp(start),'DTEND:'+stamp(end),'SUMMARY:'+title,
      ...task.room?['LOCATION:'+clean(task.room)]:[],
      ...task.teacher?['DESCRIPTION:'+clean(task.teacher)]:[],
      ...(task.remind?['BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+title,'TRIGGER:-PT'+task.remind+'M','END:VALARM']:[]),'END:VEVENT');
  }
  // Fold long UTF-8 lines without separating the bytes of a character.
  lines.push('END:VCALENDAR','');
  const encoder=new TextEncoder();
  return lines.map(line=>{
    if(line.length<=18||encoder.encode(line).length<=75)return line;
    let output='',length=0;
    for(const ch of line){
      const bytes=encoder.encode(ch).length;
      if(length+bytes>75){output+='\r\n ';length=1;}
      output+=ch;length+=bytes;
    }
    return output;
  }).join('\r\n');
}

const gradeScales=[4,4.3,4.5,5,10,20,100];
const subjectCreditLimit=30;
function readGrades(data){
  if(!data||!gradeScales.includes(data.scale))return null;
  const {scale,target,threshold,prior,priorCredits,subjects}=data;
  const within=(v,max)=>Number.isFinite(v)&&v>=0&&v<=max;
  const label=(v,max)=>typeof v==='string'&&v.trim()&&v.length<=max;
  if(!within(target,scale)||!within(threshold,100)||!within(prior,scale)||!within(priorCredits,2000)
    ||!Array.isArray(subjects)||subjects.length>120)return null;
  const record={scale,target,threshold,prior,priorCredits,subjects:[]};
  for(const c of subjects){
    if(!c||!label(c.name,90)||!label(c.term,38)||!within(c.credits,subjectCreditLimit)||
      typeof c.final!=='boolean'||(c.points===null?c.final&&c.credits>0:!within(c.points,scale))
      ||!Array.isArray(c.tests)||c.tests.length>24)return null;
    const subject={name:c.name.trim(),term:c.term.trim(),credits:c.credits,points:c.points,final:c.final,tests:[]};
    for(const test of c.tests){
      if(!test||!label(test.topic,90)||!within(test.score,100)||
        typeof test.date!=='string'||!/^\d{4}-\d\d-\d\d$/.test(test.date)||!Number.isFinite(Date.parse(test.date))||
        new Date(test.date).toISOString().slice(0,10)!==test.date)return null;
      subject.tests.push({topic:test.topic.trim(),score:test.score,date:test.date});
    }
    record.subjects.push(subject);
  }
  return record;
}
// Course points use the student's stated grading scale. Quiz percentages never imply GPA points.
function gradeStats(g){
  let credits=g.priorCredits,total=g.priorCredits*g.prior,ongoing=0,estimates=0,unrated=0,estimateCredits=0;
  const alerts=[];
  g.subjects.forEach((c,index)=>{
    if(c.final){
      credits+=c.credits;
      total+=c.points*c.credits;
    }else{
      ongoing+=c.credits;
      if(c.points===null)unrated+=c.credits;
      else{estimateCredits+=c.credits;estimates+=c.points*c.credits;}
      const latest=new Map();
      for(const result of c.tests) {
        const k=result.topic.toLowerCase();
        if(!latest.has(k)||latest.get(k).date<=result.date)latest.set(k,result);
      }
      const weak=[...latest.values()].filter(t=>t.score<g.threshold).sort((a,b)=>a.score-b.score);
      const gap=c.points===null||!c.credits?0:Math.max(0,g.target-c.points);
      if(weak.length||gap>0)alerts.push({index,weak,gap,weight:gap*c.credits});
    }
  });
  const confirmed=credits?total/credits:null;
  const projected=estimateCredits?(total+estimates)/(credits+estimateCredits):null;
  const required=ongoing?Math.max(0,(g.target*(credits+ongoing)-total)/ongoing):null;
  alerts.sort((a,b)=>b.weight-a.weight||(a.weak[0]?.score??100)-(b.weak[0]?.score??100));
  return {credits,confirmed,projected,required,ongoing,unrated,alerts};
}
