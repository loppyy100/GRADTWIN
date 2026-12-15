let activeYear=0,roadRequest=null,yearTips=[],roadNotice='';
function resetRoad(){
  activeYear=0;roadRequest=null;yearTips=[];roadNotice='';
}
function priorities(){
  const g=profile.work.grades,s=gradeStats(g),alert=s.alerts[0];
  const subject=alert?g.subjects[alert.index].name:'';
  const topic=alert?.weak[0]?.topic||subject;
  const missing=skillGaps(profile.work).missing,role=profile.role||profile.major;
  return {alert,subject,topic,role,missing,skill:missing[0]||profile.major};
}
function yearPlan(year){
  const {role,skill,topic}=priorities(),n=+profile.duration,now=year===+profile.year;
  const major=profile.major;
  const phases=[
    ['Foundations','Develop a study routine',['Create a revision deck for a core '+major+' course.','Compare two roles that use '+major+' and choose a skill to explore.','Write down one class project and your own contribution.']],
    ['Skills & portfolio','Build something you can explain',['Practice '+skill+' in a short project with a measurable result.','Ask a peer for feedback and document a change you made.','Turn the project into a résumé bullet with evidence.']],
    ['Experience','Test your skills outside class',['Compare three '+role+' internship postings and list repeated skills.','Apply to an internship or contribute to a research project.','Practice a technical question about your project and revise your answer.']],
    ['Graduation','Prepare for your first role',['Choose three '+role+' openings and tailor your résumé to one.','Run a Blind Panel review and improve one weak bullet.','Complete a mock interview and schedule a follow-up application.']]
  ];
  const phase=n===1?3:year===1?0:year===n?3:year===n-1&&n>3?2:1;
  let [label,aim,titles]=phases[phase];
  if(n===1){label='Accelerated plan';titles=['Choose a posting for '+role+' and identify one skill to practice.','Document a project using '+skill+' and run a Blind Panel review.',titles[2]];}
  if(n===3&&year===2)titles[1]='Apply for a placement and seek feedback on your portfolio.';
  if(n>4&&phase===1){
    const options=['Build a small prototype','Compare two approaches','Collaborate on a team project','Present your findings','Run a case study','Publish a short research note','Mentor a classmate','Collect and evaluate feedback','Revise your project'];
    titles[0]=options[(year-2)%options.length]+' using '+skill+'.';
  }
  const saved=profile.work.milestones.filter(m=>m.year===year);
  const goals=titles.map((title,i)=>saved.find(m=>m.key==='step'+i)||{year,key:'step'+i,title:title.slice(0,240),done:false});
  if(now&&topic)goals.unshift({year,key:'focus',title:'Review '+topic+' and log a fresh result.',done:false});
  goals.push(...saved.filter(m=>m.key.startsWith('extra-')));
  return {year,label,aim,goals,done:goals.filter(m=>m.done).length};
}
function weeklyPractice(){
  const {topic,alert,subject,skill,missing}=priorities();
  const w=profile.work,focus=topic||skill;
  const title=topic?'Review '+topic:'Explore '+skill;
  const related=w.materials.filter(m=>[focus,subject].some(word=>word&&(m.course+' '+m.name).toLowerCase().includes(word.toLowerCase()))).slice(0,2);
  const planned=byDate().find(t=>t.kind==='Study'&&!t.done&&t.when>=localMinute(new Date())&&t.title.toLowerCase().includes(focus.toLowerCase()));
  const seconds=w.studyLog.filter(e=>e.day>=shiftDay(dayKey(),-6)&&e.topic.toLowerCase().includes(focus.toLowerCase())).reduce((n,e)=>n+e.seconds,0);
  const goal=alert?.weak?.length?'Try five new questions and aim for '+w.grades.threshold+'% or higher. Log the result to update this plan.':
    missing.length?'Build one small example using '+skill+'. If it works, add the evidence to your résumé.':'Write a short explanation and check two examples against your notes.';
  return `<section class="card"><h3>${esc(title)}</h3>
    <small>${durationLabel(seconds)} in recent sessions · Last 7 days</small>
    <p>Explain the idea from memory, then check your notes.</p>
    ${related.map(m=>`<div><button class="inline" data-action="fileStudy" data-id="${m.id}">${icon('paper',16)}${esc(m.name)}</button></div>`).join('')}
    <p>${esc(goal)}</p><div class="links">
    ${planned?`<button class="inline" data-action="editTask" data-id="${planned.id}">${dateLabel(planned.when.slice(0,10))} · ${planned.when.slice(11)}</button>`:
    `<button class="inline" data-action="findTime" data-title="${esc(title)}">Find study time</button>`}
    ${alert?`<button class="inline" data-action="testNew" data-index="${alert.index}">Log a result</button>`:link('resume','Document project')}</div></section>`;
}
function suggestedMilestones(){
  if(roadNotice||roadRequest)return yearTips;
  const guide=activeGuidance();
  if(!guide)return [];
  return guide.milestones.map((title,i)=>({year:+profile.year+i,title}))
    .filter(t=>!profile.work.milestones.some(m=>m.year===t.year&&m.title===t.title));
}
function roadmapPage(){
  const suggestions=suggestedMilestones();
  const n=+profile.duration,current=+profile.year;
  if(!activeYear||activeYear>n)activeYear=current;
  const all=Array.from({length:n},(_,i)=>yearPlan(i+1)),phase=all[activeYear-1];
  const {role,topic,missing,alert}=priorities();
  const next=phase.goals.find(m=>!m.done),w=profile.work;
  return `<section class="card journey-intro">
    <div class="row"><div><small>${esc(profile.major)} · Year ${current} of ${n}</small><h2>Road to graduation</h2></div>
    <button class="primary compact" data-action="roadSuggest" ${roadRequest?'disabled':''}>${icon('spark',17)}${roadRequest?'Planning…':'Personalize with TOBULUS'}</button></div>
    <p>Working toward <strong>${esc(role)}</strong>. Select a year to edit milestones, schedule work or mark progress.</p>
    <div role="group" class="year-route" aria-label="Degree years">${all.map(p=>`<button data-action="pickYear" data-year="${p.year}" aria-pressed="${activeYear===p.year}">
      <span>Year ${p.year} ${p.year===current?'· Now':''}</span><strong>${p.label}</strong>
      <progress value="${p.done}" max="${p.goals.length}"></progress><small>${p.done} / ${p.goals.length} complete</small></button>`).join('')}</div>
    <small role="status">${esc(roadNotice||(suggestions.length?'Kimi · '+guideOrigin()+' · Review before adding.':''))}</small>
    ${suggestions.length?`<section class="tip-list"><h3>Suggestions for your remaining years</h3>${suggestions.map(t=>`<div class="row"><span>Year ${t.year} · ${esc(t.title)}</span><button class="inline" data-action="acceptTip" data-year="${t.year}">Add milestone</button></div>`).join('')}</section>`:''}
    </section>
    <div class="columns route-detail"><section class="card"><div class="row"><small>YEAR ${activeYear} · ${phase.done} COMPLETE</small>
      <button class="inline" data-action="milestoneNew">${icon('plus',16)}Add milestone</button></div>
      <h2>${phase.aim}</h2>
      ${activeYear>current?`<p>Plan ahead now. You can mark these milestones complete when you reach year ${activeYear}.</p>`:''}
      ${phase.goals.map((m,index)=>`<div class="milestone ${m.done?'achieved':''}">
        ${m.key==='focus'?`<span class="dynamic-goal">${icon('book',17)}</span>`:`<button class="goal-check" data-action="milestoneToggle" ${activeYear>current?'disabled':''} data-index="${index}" aria-label="Complete ${esc(m.title)}" aria-pressed="${m.done}">${m.done?icon('check',18):''}</button>`}
        <div><strong>${esc(m.title)}</strong>
        ${m.key==='focus'?`<small>Updates from Grades when your latest scores change.</small>${gradeActions(alert.index)}`:`<div class="links">
          <button class="inline" data-action="milestonePlan" data-index="${index}">${icon('calendar',15)}Plan</button>
          <button class="inline" data-action="milestoneStudy" data-index="${index}">Study</button>
          <button class="inline" data-action="milestoneEdit" data-index="${index}">Edit</button></div>`}</div></div>`).join('')}
    </section>
    <div class="stack">${activeYear===current?weeklyPractice():''}<section class="card"><h2>What matters now</h2>
      ${link('grades','Review grades')}
      <p>${missing.length?'Your target posting mentions '+esc(missing.slice(0,3).join(', '))+'. Check whether your résumé shows these skills.':'Compare a target posting to your résumé for specific skills to practice.'}</p>${link('career','Check career fit')}
      <p>${w.practice.length?esc(w.practice[0].tip):'Test your project story in a short mock interview.'}</p>${link('interview','Interview practice')}</section>
      <section class="card"><h3>${next?'Bring your notes':'Year complete'}</h3><p>${next?'Keep readings and practice notes in your library.':'Save evidence of completed work in your résumé.'}</p>
      <div class="links">${link('library','Learning Library')}${link('resume','Living Résumé')}</div></section></div></div>`;
}
function roadBrief(){
  const {role,topic,missing}=priorities();
  return ['Major · '+profile.major,'Current year · '+profile.year+' of '+profile.duration,'Target · '+role,
    topic?'Review topic · '+topic:'',missing.length?'Check skills · '+missing.join(', '):'',
    profile.work.practice[0]?'Last practice suggestion · '+profile.work.practice[0].tip:''].filter(Boolean).join('\n');
}
async function suggestRoad(brief){
  if(!brief||roadRequest)return;
  const ref=roadRequest={},first=+profile.year,years=+profile.duration-first+1;
  dialog.close();roadNotice='Planning a milestone for each remaining year…';render();
  try{
    const {data}=await askKimi({activity:'roadmap',brief,years});
    if(ref!==roadRequest)return;
    yearTips=data.goals.map((title,i)=>({title,year:first+i}));
    roadNotice='TOBULUS suggestions · Choose which ones to keep.';
  }catch{
    if(ref!==roadRequest)return;
    const {role,topic,skill}=priorities();
    yearTips=Array.from({length:years},(_,i)=>({year:first+i,title:(!i&&topic?'Explain '+topic+' from memory and check it against your notes.':
      i===years-1?'Record a two-minute project story for your '+role+' interview.':'Build year '+(first+i)+' portfolio evidence for '+skill+' and ask a mentor for feedback.').slice(0,240)}));
    roadNotice='Built-in suggestions · Live TOBULUS is unavailable.';
  }finally{
    if(roadRequest===ref){roadRequest=null;if(route==='roadmap')render();}
  }
}
function setMilestone(m){
  const list=profile.work.milestones;
  const pos=list.findIndex(x=>x.key===m.key&&x.year===m.year);
  if(pos>=0)list[pos]=m;else list.push(m);
  persist();render();
}
function addExtra(year,title){
  const list=profile.work.milestones.filter(m=>m.year===year);
  if(list.filter(m=>m.key.startsWith('extra-')).length>=12){toast('Each year can have 12 additional milestones.');return false;}
  if(yearPlan(year).goals.some(m=>m.title===title)){toast('That milestone is already on this year’s plan.');return false;}
  activeYear=year;
  setMilestone({key:'extra-'+newRecordId(),year,title,done:false});return true;
}
function saveMilestone(form){
  const title=new FormData(form).get('title').trim();
  if(!title)return message(form.querySelector('.error'),'Enter a milestone.');
  const m=yearPlan(activeYear).goals[form.dataset.index];
  dialog.close();
  if(m)setMilestone({...m,title});else addExtra(activeYear,title);
}
function roadAction(action,button){
  const {index,year}=button.dataset;
  if(action==='pickYear'){activeYear=+year;render();return true;}
  if(action==='roadSuggest'){
    modal('Personalize my roadmap',`<form class="data-form stack" id="road-form"><p>Review what TOBULUS will receive. You choose which suggestions to add.</p>
      <label>Study and career context<textarea name="brief" rows="8" maxlength="4000" required>${esc(roadBrief())}</textarea></label>
      <button class="primary">${isFile()?'Get built-in suggestions':'Suggest milestones'}</button></form>`);return true;
  }
  if(action==='acceptTip'){
    const t=suggestedMilestones().find(t=>t.year===+year);
    if(t&&addExtra(t.year,t.title)){
      yearTips=yearTips.filter(x=>x!==t);
      if(!suggestedMilestones().length)roadNotice='Suggestions added.';
      render();
    }
    return true;
  }
  if(!action.startsWith('milestone'))return false;
  const m=yearPlan(activeYear).goals[index];
  switch(action){
    case 'milestoneToggle':
      if(!m||m.key==='focus'||activeYear>+profile.year)return true;
      setMilestone({...m,done:!m.done});break;
    case 'milestonePlan':taskEditor(null,m.title,'Study');break;
    case 'milestoneStudy':openStudy(m.title);break;
    case 'milestoneEdit':case 'milestoneNew':
      modal(m?'Edit milestone':'New milestone',`<form class="data-form stack" id="milestone-form" data-index="${index??''}">
        <label>Milestone title · Year ${activeYear}<textarea name="title" maxlength="240" rows="4" required>${esc(m?.title||'')}</textarea></label>
        <p class="error" role="alert" hidden></p><button class="primary">Save milestone</button>
        ${m&&profile.work.milestones.some(x=>x.year===m.year&&x.key===m.key)?`<button class="remove" type="button" data-action="milestoneRemove" data-index="${index}">${m.key.startsWith('extra-')?'Remove milestone':'Restore suggestion'}</button>`:''}
      </form>`);break;
    case 'milestoneRemove':
      profile.work.milestones=profile.work.milestones.filter(x=>x.year!==m.year||x.key!==m.key);
      dialog.close();persist();render();break;
    default:return false;
  }
  return true;
}
