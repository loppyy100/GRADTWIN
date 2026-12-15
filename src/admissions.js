// Before setup the shortlist lives in the draft. It enters storage only with a profile.
let admissionsState={};
const applicationSteps=['Entry requirements checked','Documents ready','Funding checked','Submitted'];
const applicationList=()=>(profile?.work||draft.work)?.applications||[];
const programResults=()=>deskResults('admissions',admissionsState);
function programLevel(name){
  if(/scholarship|fellowship|bursary|grant|奖学金/i.test(name))return 'Funding';
  if(/\b(?:bachelor|undergraduate|b\.?sc|bfa|ba|bnsc)\b|本科/i.test(name))return 'Bachelor';
  if(/\b(?:master|m\.?sc|mfa|mba|ma)\b|硕士/i.test(name))return 'Master';
  if(/doctoral|ph\.?d|博士/i.test(name))return 'Doctorate';
  return 'Program';
}
function programCards(){
  const state=admissionsState;
  if(!programResults().length)return sourceHint(state,'admissions');
  const limit=state.limit||20;
  return `<div class="inset"><h3>${programResults().length} programs and awards · ${resultCount(state,programResults())}</h3><small>${sourceStamp(state)}</small>
    <p class="reading-note">AI summaries can miss details. Verify the intake and deadlines at the source.</p>
    ${programResults().slice(0,limit).map((c,i)=>`<div class="tracker program-card">
      <a class="inline" href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${esc(c.name)} ↗</a>
      <small>${c.seeded?'Curated · ':''}${esc([programLevel(c.name),new URL(c.url).hostname,c.verified?'Apply by '+c.time:'Check deadline'].join(' · '))}</small>
      <p>${esc(c.description)}</p><div class="links"><button class="inline" data-action="saveProgram" data-index="${i}">+ Shortlist</button>
      <button class="inline" data-action="useCriteria" data-index="${i}">Check requirements</button></div></div>`).join('')}
    ${programResults().length>limit?`<button class="more-feed" data-action="morePrograms">Show more · ${programResults().length-limit} left</button>`:programResults().length<15?sourceHint(state,'admissions'):''}</div>`;
}
function applicationTracker(){
  const list=applicationList();
  return `<div class="row"><h2>My shortlist · ${list.length}</h2><button class="inline" data-action="newProgram">+ Add link</button></div>
  ${!profile?'<small>Continue setup to keep this shortlist in your student profile.</small>':''}
  ${list.length?list.map((c,i)=>`<div class="tracker">
    <a class="inline" href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${esc(c.name)} ↗</a>
    <small>${c.deadline?esc(c.deadline)+' · ':''}${applicationSteps.filter((_,n)=>c.checks&(1<<n)).length} of 4 steps</small>
    <div class="links"><button class="inline" data-action="editProgram" data-index="${i}">Dates & checklist</button>
    ${profile&&c.deadline?`<button class="inline" data-action="planProgram" data-index="${i}">Plan deadline</button>`:''}</div></div>`).join(''):'<p>Keep a program or scholarship here. Add the deadline once you confirm it at the source.</p>'}`;
}
function admissionsPage(){
  return `<div class="${profile?'columns':'stack'}"><section class="card"><h2>Find a program</h2>
    <form class="data-form stack" id="admissions-form"><label>Subject, degree or scholarship<input name="topic" maxlength="120" required value="${esc(admissionsState.topic??profile?.major??'')}" placeholder="Computer science · BSc · 2027"></label>
    <label>Destination or university<input name="country" maxlength="96" value="${esc(admissionsState.country??profile?.country??'')}" placeholder="Country or school"></label>
    <small class="reading-note">Search shares these fields with Tavily and Kimi.</small>
    <button class="primary">Search programs</button></form>
    <div id="program-results" aria-live="polite">${programCards()}</div></section>
    <div class="stack"><section class="card" id="shortlist">${applicationTracker()}</section>
    <section class="card"><h2>Check requirements</h2>
    <form class="data-form stack" id="criteria-form">
    <label>Published criteria<textarea name="criteria" rows="4" maxlength="5000" placeholder="Paste the entry or funding requirements from the university page" required></textarea></label>
    <label>Your qualifications<textarea name="notes" rows="3" maxlength="1800" placeholder="Relevant subjects, tests or qualifications" required></textarea></label>
    <small class="reading-note">${isFile()?'Offline checks look for matching terms.':'Kimi receives only these two fields. Leave out names and ID numbers.'} The institution decides eligibility.</small>
    <button class="secondary">${isFile()?'Compare terms offline':'Compare with TOBULUS'}</button><div id="comparison" aria-live="polite"></div></form></section></div></div>`;
}
async function findPrograms(form){
  const topic=form.elements.topic.value.trim(),country=form.elements.country.value.trim();
  if(!topic)return;
  admissionsState=manualSource({kind:'admissions',topic,country,day:dayKey()});
  paintSource('admissions',admissionsState);
  return admissionsState.pending;
}
function localChecklist(criteria,notes){
  const checks=[['Transcript',/transcript|成绩单/i],['Degree',/degree|bachelor|master|学位/i],['Grades',/\bgpa\b|grades?|绩点/i],
    ['Language test',/ielts|toefl|language test|雅思|托福/i],['Reference',/reference|recommendation|推荐信/i],
    ['Portfolio',/portfolio|作品集/i],['Personal statement',/essay|personal statement|statement of purpose|个人陈述/i],
    ['Funding',/scholarship|funding|financial aid|奖学金/i]];
  const matches=checks.filter(([,pattern])=>pattern.test(criteria));
  const labels=matched=>matches.filter(([,re])=>re.test(notes)===matched).map(([name])=>name).join(', ')||'None recognized';
  return `<div class="tracker"><strong>Local keyword check</strong><small>Terms in both texts · ${labels(true)}</small>
    <small>Only in the criteria · ${labels(false)}</small>
    <p>Check exact subjects, scores, dates and document formats against the university page. A shared term cannot confirm eligibility.</p></div>`;
}
async function compareCriteria(form){
  const box=form.querySelector('#comparison'),button=form.querySelector('button');
  const criteria=form.elements.criteria.value.trim(),notes=form.elements.notes.value.trim();
  if(!criteria||!notes){box.textContent='Supply both the published criteria and your evidence.';return;}
  if(isFile()){box.innerHTML=localChecklist(criteria,notes);return;}
  button.disabled=true;box.textContent='Comparing the two texts…';
  form.elements.criteria.readOnly=form.elements.notes.readOnly=true;
  try{
    const {data}=await askKimi({activity:'admission',brief:JSON.stringify({criteria,notes})});
    box.innerHTML=[['Evidence',data.supported],['To verify',data.verify],['Next step',data.next]].map(([title,v])=>`<div class="tracker"><strong>${title}</strong><p>${esc(v)}</p></div>`).join('');
  }catch{box.innerHTML='<p>Live comparison unavailable.</p>'+localChecklist(criteria,notes);}
  finally{button.disabled=false;form.elements.criteria.readOnly=form.elements.notes.readOnly=false;}
}
function editApplication(item={},index=-1){
  modal('Application details',`<form class="data-form stack" id="application-form" data-index="${index}">
    <label>Program or scholarship<input required name="title" maxlength="120" value="${esc(item.name||'')}"></label>
    <label>Source page<input required type="url" name="source" maxlength="2500" value="${esc(item.url||'')}" placeholder="https://…"></label>
    <label>Deadline you verified (optional)<input type="date" name="deadline" min="2000-01-01" max="2099-12-31" value="${item.deadline||''}"></label>
    ${applicationSteps.map((s,n)=>`<label class="step-check"><input type="checkbox" name="checks" value="${1<<n}" ${item.checks&(1<<n)?'checked':''}>${s}</label>`).join('')}
    <p class="error" hidden role="alert"></p><button class="primary">Save to shortlist</button>
    ${index>=0?`<button type="button" class="remove" data-action="removeProgram" data-index="${index}">Remove from shortlist</button>`:''}</form>`);
}
function closeApplication(){
  if(!profile)modal('Explore admissions',admissionsPage());
  else{dialog.close();$('#shortlist').innerHTML=applicationTracker();}
}
function saveApplication(form){
  const data=new FormData(form),index=Number(form.dataset.index);
  const name=data.get('title').trim(),url=safeSource(data.get('source')),deadline=data.get('deadline');
  const checks=data.getAll('checks').reduce((v,b)=>v|Number(b),0);
  const error=msg=>message(form.querySelector('.error'),msg);
  if(!url||!name)return error('Enter a title and a valid public web address.');
  if(!profile)draft.work??={...newWork(),theme:setupTheme};
  const list=applicationList();
  if(list.some((x,i)=>i!==index&&x.url===url&&x.name===name))return error('Already on your shortlist.');
  if(index<0&&list.length>=12)return error('Remove a program first. Your shortlist holds 12.');
  list[index<0?list.length:index]={name,url,deadline,checks};
  persist();closeApplication();
}
function admissionAction(action,button){
  const index=Number(button.dataset.index),item=applicationList()[index];
  if(action==='beforeCollege')modal('Explore admissions',admissionsPage());
  else if(action==='newProgram')editApplication();
  else if(action==='morePrograms'){
    admissionsState.limit=(admissionsState.limit||20)+20;
    paintSource('admissions',admissionsState);
  }
  else if(action==='saveProgram'){
    const result=programResults()[index];
    if(result)editApplication({...result,deadline:result.verified?listedDate(result.time):''});
  }
  else if(action==='editProgram')editApplication(item,index);
  else if(action==='removeProgram'){applicationList().splice(index,1);persist();closeApplication();}
  else if(action==='planProgram'){
    taskEditor(null,'Apply · '+item.name,'Task');
    $('#task-form [name=date]').value=item.deadline;
    $('#task-form [name=time]').value='';
    $('#task-form [name=time]').focus();
  }else if(action==='useCriteria'){
    const field=$('#criteria-form [name=criteria]');
    field.placeholder='Paste the official requirements for '+programResults()[index].name;
    field.focus();field.scrollIntoView({block:'center'});
  }else return false;
  return true;
}
