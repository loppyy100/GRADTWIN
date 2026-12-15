const gradeNumber=value=>value===null?'—':value.toFixed(2);
let gradeTerm='';
function gradeAdvice(g,s){
  if(s.required!==null){
    if(s.required>g.scale+1e-8)return 'Even full points in your current credits would fall short of the target. Review your next term with an adviser.';
    if(s.required===0)return 'Your completed credits put the target within reach even at the minimum points for this term.';
    const below=s.projected!==null&&s.projected<g.target-1e-8?'Estimate below target. ':'';
    return below+'Average '+(Math.ceil((s.required-1e-9)*100)/100).toFixed(2)+' across '+Number(s.ongoing.toFixed(2))+' in-progress credits to reach '+gradeNumber(g.target)+'.';
  }
  if(s.confirmed===null)return 'Add your subjects and credits to start tracking.';
  return s.confirmed<g.target-1e-8?'Your confirmed GPA is below your target. Add in-progress credits to see what you need.':'Your confirmed GPA meets your target.';
}
function gradeStrip(){
  const g=profile.work.grades,s=gradeStats(g);
  if(!g.subjects.length&&!g.priorCredits)return `<div class="grade-strip fresh-grades">
    ${link('grades',icon('book',16)+' Add your first subject')}
    <button class="inline" data-action="feedJump">Daily feed ${icon('down',16)}</button></div>`;
  const info=s.alerts[0],subject=info&&g.subjects[info.index];
  const warning=(s.projected??s.confirmed??g.target)<g.target-1e-8;
  const headline=subject?'Review '+(info.weak[0]?.topic||subject.name):warning?'Below target':'Your progress';
  return `<div class="grade-strip ${warning?'warning':''}">
    <div class="mark-main"><span>Confirmed GPA</span><b>${gradeNumber(s.confirmed)} <small>/ ${g.scale}</small></b></div>
    <div><span>Estimated GPA</span><b>${gradeNumber(s.projected)}</b></div>
    <div><span>Target</span><b>${gradeNumber(g.target)}</b></div>
    <div class="mark-nudge">${subject?`<button data-action="studySubject" data-index="${info.index}" title="Start studying">${icon('quill',16)}${esc(headline)}</button>`:`<strong>${esc(headline)}</strong>`}<small>${gradeAdvice(g,s)}</small></div>
    <div class="grade-shortcuts">${link('grades','View grades '+icon('right',16),'inline')}
    <button class="inline" data-action="feedJump">Daily feed ${icon('down',16)}</button></div></div>`;
}
function gradeReason(c,alert,g){
  const parts=[];
  if(alert.weak.length)parts.push(alert.weak.slice(0,3).map(t=>t.topic+' · '+t.score+'%').join(', '));
  if(alert.gap>0)parts.push('Course estimate '+gradeNumber(c.points)+' is '+gradeNumber(alert.gap)+' below your '+gradeNumber(g.target)+' target.');
  return parts.join('. ');
}
function gradeActions(index){
  return `<div class="links"><button class="inline" data-action="studySubject" data-index="${index}">${icon('quill',16)} Study now</button>
    <button class="inline" data-action="planSubject" data-index="${index}">${icon('calendar',16)} Plan review</button></div>`;
}
function gradesPage(){
  const g=profile.work.grades,s=gradeStats(g);
  const terms=[...new Set(g.subjects.map(c=>c.term))];
  if(!terms.includes(gradeTerm))gradeTerm='';
  const list=g.subjects.map((course,index)=>({course,index})).filter(x=>!gradeTerm||x.course.term===gradeTerm)
    .sort((a,b)=>Number(a.course.final)-Number(b.course.final));
  const termStats=gradeStats({...g,priorCredits:0,subjects:list.map(x=>x.course)});
  return `<section class="card gpa-summary">
    ${guidanceSlot('grades')}
    <div class="row"><h2>GPA monitor</h2><button class="inline" data-action="gradeSettings">${icon('edit',16)}Scale & targets</button></div>
    <div class="gpa-stats">
      <div><small>Confirmed GPA</small><strong>${gradeNumber(s.confirmed)}</strong><small>${Number(s.credits.toFixed(2))} completed credits</small></div>
      <div><small>Estimated GPA</small><strong>${gradeNumber(s.projected)}</strong><small>${s.unrated?Number(s.unrated.toFixed(2))+' ungraded credits excluded':'Includes current estimates'}</small></div>
      <div><small>GPA goal</small><strong>${gradeNumber(g.target)}</strong><small>${g.scale}-point scale</small></div>
      <div><small>Active subjects</small><strong>${g.subjects.filter(c=>!c.final).length}</strong><small>Needs attention · ${s.alerts.length}</small></div>
    </div>
    <p class="grade-advice">${gradeAdvice(g,s)}</p>
    <small>Calculated from the credit hours and points you enter. Check your official transcript for your university’s rules.${guest?' End your guest session before sharing this device.':''}</small>
    ${guest&&!sampleMode&&deviceAvailable&&!locked?'<button class="inline" data-action="saveLater">Save profile</button>':''}
    </section>
    ${simulator()}
    ${predictionPanel(list,g,s)}
    <div class="row grade-head"><h2>Subjects</h2>
    <div class="grade-tools"><select id="grade-term" aria-label="Filter by term"><option value="">All terms</option>
    ${terms.map(t=>`<option ${t===gradeTerm?'selected':''} value="${esc(t)}">${esc(t)}</option>`).join('')}</select>
    <button class="primary compact" data-action="subjectNew">${icon('plus',17)}Add subject</button></div></div>
    ${gradeTerm?`<p class="term-note">${esc(gradeTerm)} · Confirmed ${gradeNumber(termStats.confirmed)} · Estimated ${gradeNumber(termStats.projected)}</p>`:''}
    <div class="subject-grid">${list.map(({course:c,index:i})=>{
      const alert=s.alerts.find(a=>a.index===i);
      return `<article class="card subject ${alert?'flagged':''}">
        <div class="row"><small>${esc(c.term)} · ${c.credits} credits</small><button class="inline" data-action="subjectEdit" data-index="${i}">Edit</button></div>
        <h3>${esc(c.name)}</h3>
        <div class="row subject-status"><strong>${gradeNumber(c.points)} / ${g.scale}</strong><small>${c.final?'Final':c.points===null?'Pending':'Estimate'}${!c.credits?' · Excluded from GPA':''}</small></div>
        <progress max="${g.scale}" value="${c.points??0}" aria-label="${esc(c.name)} points"></progress>
        ${alert?`<p class="needs-work">${esc(gradeReason(c,alert,g))}</p>`:''}
        <div class="scores">${c.tests.slice(-4).map(t=>`<div class="row"><span>${esc(t.topic)}</span><b class="${t.score<g.threshold?'low':''}">${t.score}%</b></div>`).join('')}</div>
        <div class="row subject-bottom"><button class="inline" data-action="testNew" data-index="${i}">${icon('plus',16)}Log result</button>
        ${c.tests.length?`<button class="inline" data-action="testHistory" data-index="${i}">History (${c.tests.length})</button>`:''}</div>
        ${gradeActions(i)}
      </article>`;
    }).join('')||`<section class="card empty"><h3>Start with one subject</h3><p>Use the credits and points shown by your school. Leave the points blank if you’re still waiting for a grade.</p>
      <button class="inline" data-action="subjectNew">Add your first subject</button></section>`}</div>`;
}
function gradeForm(title,kind,fields,index='',result=''){
  const removable=(kind==='subject'&&index!=='')||(kind==='result'&&result!=='');
  modal(title,`<form id="grade-form" class="stack data-form" data-kind="${kind}" data-index="${index}" data-result="${result}">
    ${fields}<p class="error" role="alert" hidden></p><button class="primary">Save changes</button>
    ${removable?`<button class="remove" type="button" data-action="gradeDelete" data-index="${index}" data-result="${result}">Delete ${kind}</button>`:''}</form>`);
}
function numberField(name,title,value,max,required=true){
  return `<label>${title}<input type="number" min="0" max="${max}" step="0.01" name="${name}" value="${value??''}" ${required?'required':''}></label>`;
}
function subjectEditor(index=''){
  const g=profile.work.grades,c=g.subjects[index];
  gradeForm(c?'Update subject':'Add subject','subject',`
    <label>Subject<input name="name" list="subject-options" placeholder="Choose or type a subject" maxlength="90" value="${esc(c?.name||'')}" required>
    <datalist id="subject-options">${courseNames().map(n=>`<option value="${esc(n)}"></option>`).join('')}</datalist></label>
    <label>Term<input name="term" maxlength="38" value="${esc(c?.term||gradeTerm||'Year '+profile.year+' · Term 1')}" required></label>
    <div class="pair">${numberField('credits','Credits',c?.credits??3,subjectCreditLimit)}${numberField('points','Points / '+g.scale,c?.points,g.scale,false)}</div>
    <label>Grade status<select name="status"><option value="current">In progress</option><option value="final" ${c?.final?'selected':''}>Final</option></select></label>
    <p>Use 0 credits for pass/fail subjects excluded from GPA. Blank points are pending. Change the scale under Scale & targets.</p>`,index);
}
function scoreEditor(index,result=''){
  const g=profile.work.grades,c=g.subjects[index],t=c.tests[result];
  gradeForm(t?'Edit result':'Log result','result',`<p>${esc(c.name)} · ${esc(c.term)}</p>
    <label>Topic or assessment<input name="topic" value="${esc(t?.topic||'')}" maxlength="90" placeholder="Matrix multiplication" required></label>
    <div class="pair">${numberField('score','Score (%)',t?.score,100)}
    <label>Date<input type="date" name="date" value="${t?.date||dayKey()}" max="${dayKey()}" required></label></div>
    ${!c.final?numberField('estimate','Current subject points / '+g.scale+' (optional)',c.points,g.scale,false):''}
    <p>Topic scores flag study gaps below ${g.threshold}%. Only subject points affect the GPA calculation.</p>`,index,result);
}
function gradeSave(form){
  const g=structuredClone(profile.work.grades),v=Object.fromEntries(new FormData(form));
  const {kind,index,result}=form.dataset;
  const fail=text=>message(form.querySelector('.error'),text);
  if(kind==='settings'){
    if(+v.scale!==g.scale&&(g.subjects.some(c=>c.points!==null)||g.priorCredits>0)&&!v.ack)
      return fail('Confirm that existing points already use your new scale.');
    if(+v.priorCredits>0&&!v.prior)return fail('Enter the previous GPA for your completed credits.');
    for(const k of ['scale','target','prior','priorCredits','threshold'])g[k]=Number(v[k]);
    if(g.target>g.scale||g.prior>g.scale||g.subjects.some(c=>c.points>g.scale))return fail('Your target and points must be within the selected scale.');
  }else if(kind==='subject'){
    if(!v.name.trim()||!v.term.trim())return fail('Enter the subject and term.');
    if(v.name.trim().length<2)return fail('Enter the subject name or course code.');
    if(!v.credits.trim()||+v.credits<0||+v.credits>subjectCreditLimit)return fail('Enter 0 to '+subjectCreditLimit+' credits for one subject.');
    if(v.status==='final'&&!v.points&&+v.credits>0)return fail('Enter your final points for this subject.');
    if(index===''&&g.subjects.length>=120)return fail('This profile already has 120 subjects.');
    const course={name:v.name.trim(),term:v.term.trim(),credits:+v.credits,points:v.points===''?null:+v.points,final:v.status==='final',tests:g.subjects[index]?.tests||[]};
    if(g.subjects.some((c,i)=>String(i)!==index&&c.name.toLowerCase()===course.name.toLowerCase()&&c.term.toLowerCase()===course.term.toLowerCase()))return fail('That subject is already listed in this term. Edit its existing entry.');
    if(index==='')g.subjects.push(course);else g.subjects[index]=course;
    gradeTerm='';
  }else if(kind==='result'){
    const c=g.subjects[index],t={topic:v.topic.trim(),score:+v.score,date:v.date};
    if(!t.topic||v.date>dayKey())return fail('Enter a topic and a result date up to today.');
    if(result===''&&c.tests.length>=24)return fail('Keep up to 24 assessments per subject. Edit a previous result in History.');
    if(result==='')c.tests.push(t);else c.tests[result]=t;
    c.tests.sort((a,b)=>a.date.localeCompare(b.date));
    if(!c.final)c.points=v.estimate===''?null:+v.estimate;
  }
  const checked=readGrades(g);
  if(!checked)return fail('Check the points, credit hours and dates.');
  scenario={};profile.work.grades=checked;
  dialog.close();persist();render();
  const s=gradeStats(checked);
  toast((s.projected??s.confirmed??checked.target)<checked.target-1e-8?'Below your GPA goal. See the subjects marked for review.':'Grades updated.');
}
function gradeAction(action,button){
  const {index,result}=button.dataset,g=profile?.work?.grades,c=g?.subjects[index];
  switch(action){
    case 'resetScenario':scenario={};render();break;
    case 'gradeSettings':
      gradeForm('Scale & targets','settings',`<label>School grading scale<select name="scale">${gradeScales.map(s=>`<option value="${s}" ${s===g.scale?'selected':''}>${s} points</option>`).join('')}</select></label>
        <div class="pair">${numberField('target','GPA target',g.target,100)}${numberField('threshold','Topic goal (%)',g.threshold,100)}</div>
        <p>Optional starting balance for earlier terms. Exclude any subjects you enter separately.</p>
        <div class="pair">${numberField('prior','Previous GPA',g.priorCredits?g.prior:'',100,false)}${numberField('priorCredits','Earlier credits',g.priorCredits,2000)}</div>
        ${g.subjects.some(c=>c.points!==null)||g.priorCredits?'<label class="scale-check"><input type="checkbox" name="ack"> If changing scale, my existing points already use the new scale.</label>':''}`);break;
    case 'subjectNew':subjectEditor();break;
    case 'subjectEdit':subjectEditor(index);break;
    case 'testNew':scoreEditor(index);break;
    case 'testHistory':modal('Assessment history',`<p>${esc(c.name)} · Select a result to edit it.</p>
      <div class="stack">${c.tests.map((t,i)=>`<button class="result-history" data-action="testEdit" data-index="${index}" data-result="${i}">${esc(t.topic)} · ${t.score}%<small>${t.date}</small></button>`).reverse().join('')}</div>`);break;
    case 'testEdit':scoreEditor(index,result);break;
    case 'gradeDelete':modal('Delete '+(result===''?'subject':'result')+'?',`<p>${esc(result===''?c.name+' and its assessment history':c.tests[result].topic)} will be removed.</p><div class="buttons"><button class="secondary" data-action="close">Cancel</button><button class="primary danger" data-action="gradeRemove" data-index="${index}" data-result="${result}">Delete</button></div>`);break;
    case 'gradeRemove':scenario={};if(result==='')g.subjects.splice(+index,1);else c.tests.splice(+result,1);dialog.close();persist();render();break;
    case 'studySubject':case 'planSubject':{
      const gap=gradeStats(g).alerts.find(a=>a.index===+index);
      const topic=gap?.weak[0]?.topic;
      const subject=c.name+(topic?' · '+topic:'');
      if(action==='planSubject')taskEditor(null,'Review '+subject,'Study');
      else openStudy(subject);
      break;
    }
    default:return false;
  }
  return true;
}


// Scenarios contain course point overrides only. They never touch the transcript.
let scenario={};
function forecast(g,changes){
  const planned=g.subjects.map((c,i)=>!c.final&&c.credits&&Object.hasOwn(changes,i)?{...c,points:changes[i]}:c);
  const base=gradeStats(g),future=gradeStats({...g,subjects:planned});
  const before=base.projected??base.confirmed,after=future.projected??future.confirmed;
  const counted=future.credits+future.ongoing-future.unrated;
  const need=future.unrated?Math.max(0,(g.target*(counted+future.unrated)-(after??0)*counted)/future.unrated):null;
  return {before,after,need,future};
}
function estimateResult(){
  const g=profile.work.grades,{before,after,need,future}=forecast(g,scenario);
  const delta=before!==null&&after!==null?after-before:null;
  const gap=after===null?null:after-g.target;
  const intro=gap===null?'Try a course score to get started.':Math.abs(gap)<1e-8?'Right on your target.':
    gradeNumber(Math.abs(gap))+(gap<0?' below':' above')+' your '+gradeNumber(g.target)+' target.';
  const missing=need===null?'':need>g.scale+1e-8?' Even full points on the remaining credits would fall short. Try improving another course.':
    ' You need an average of '+(Math.ceil((need-1e-9)*100)/100).toFixed(2)+' on the remaining '+Number(future.unrated.toFixed(2))+' pending credits.';
  const top=future.alerts.find(a=>a.weight>0);
  return `<small>Possible cumulative GPA</small><div class="possible">${gradeNumber(after)} <span class="${delta<0?'loss':''}">${delta===null?'':(delta>0?'+':'')+gradeNumber(delta)}</span></div>
    <div class="scale-meter" aria-hidden="true"><i style="width:${100*(after||0)/g.scale}%"></i><b style="left:${100*g.target/g.scale}%"></b></div>
    <small>Current ${gradeNumber(before)} · Goal ${gradeNumber(g.target)} / ${g.scale}</small>
    <p>${intro}${missing}</p>
    ${top?`<button class="inline" data-action="planSubject" data-index="${top.index}">${icon('calendar',16)} Plan review · ${esc(g.subjects[top.index].name)}</button>`:''}`;
}
function simulator(){
  const g=profile.work.grades;
  const controls=g.subjects.map((c,i)=>{
    if(c.final||!c.credits)return '';
    const v=Object.hasOwn(scenario,i)?scenario[i]:c.points;
    return `<div class="forecast-row">
      <label for="guess-${i}">${esc(c.name)}<small>${esc(c.term)} · ${c.credits} credits · ${c.points===null?'Pending':'Now '+gradeNumber(c.points)}</small></label>
      <input type="number" id="guess-${i}" data-guess="${i}" step="0.01" min="0" max="${g.scale}" value="${v??''}" placeholder="—">
      <input type="range" id="slide-${i}" aria-label="Try points for ${esc(c.name)}" data-guess="${i}" min="0" max="${g.scale}" step="0.01" value="${v??0}">
    </div>`;
  }).join('');
  return `<section class="card what-if"><div class="row"><h2>What if my grades change?</h2>
    <button class="inline" data-action="resetScenario">${icon('reset',16)}Reset scenario</button></div>
    <p>Try scores for active courses on your ${g.scale}-point scale. Saved grades stay unchanged. Blank scores are excluded.</p>
    ${controls?`<div class="forecast-layout"><div class="forecast-inputs">${controls}</div><div id="forecast-result" aria-live="polite">${estimateResult()}</div></div>`:
      '<button class="inline" data-action="subjectNew">Add an in-progress subject with credits</button>'}</section>`;
}
function tryPoints(el){
  const index=el.dataset.guess;
  if(el.validity&&!el.validity.valid){$('#forecast-result').textContent='Use a value from 0 to '+profile.work.grades.scale+' with up to two decimals.';return;}
  const v=el.value===''?null:Number(el.value);
  if(v!==null&&(!Number.isFinite(v)||v<0||v>profile.work.grades.scale))return;
  scenario[index]=v;
  if(el.type==='range')$('#guess-'+index).value=v;else $('#slide-'+index).value=v??0;
  if(document.querySelectorAll('.forecast-row input:invalid').length)return;
  $('#forecast-result').innerHTML=estimateResult();
}

// A unit of time is one assessment day. Each backtest refits with older days only.
function scoreTrend(scores){
  const recent=scores.slice(-8),center=(recent.length-1)/2;
  const mean=recent.reduce((sum,y)=>sum+y,0)/recent.length;
  const xy=recent.reduce((v,y,x)=>v+(x-center)*(y-mean),0);
  const xx=recent.reduce((v,_,x)=>v+(x-center)**2,0);
  // Shrink the slope for small samples to temper extrapolation.
  return Math.max(0,Math.min(100,mean+(recent.length-center)*xy/(xx+4)));
}
function forecastResults(tests,today=dayKey()){
  const buckets=new Map();
  for(const {date,score} of tests){
    if(date>today)continue;
    if(!buckets.has(date))buckets.set(date,[]);
    buckets.get(date).push(score);
  }
  const mean=arr=>arr.reduce((s,v)=>s+v,0)/arr.length;
  const scores=[...buckets.keys()].sort().map(date=>mean(buckets.get(date)));
  if(scores.length<6)return {needed:6-scores.length};
  const errors=[],baseline=[];
  for(let i=3;i<scores.length;i++){
    errors.push(Math.abs(scoreTrend(scores.slice(0,i))-scores[i]));
    baseline.push(Math.abs(scores[i]-scores[i-1]));
  }
  const trendError=mean(errors),lastError=mean(baseline);
  const useTrend=trendError<lastError;
  return {needed:0,scores,checks:errors.length,trendError,lastError,useTrend,
    next:useTrend?scoreTrend(scores):scores.at(-1)};
}
function predictionPanel(list,g,stats){
  const active=list.filter(x=>!x.course.final);
  if(!active.length)return '';
  const models=active.map(({course,index})=>({course,index,...forecastResults(course.tests)}));
  const ready=models.filter(m=>!m.needed).sort((a,b)=>a.next-b.next);
  const waiting=models.filter(m=>m.needed).sort((a,b)=>a.needed-b.needed)[0];
  const card=({course,index,scores,checks,trendError,lastError,useTrend,next})=>{
    const topic=stats.alerts.find(a=>a.index===index)?.weak[0]?.topic||course.name;
    const low=next<g.threshold;
    return `<article class="tracker forecast-entry">
      <div class="row"><strong>${esc(course.name)} · ${next.toFixed(1)}%</strong>
      <small>${low?'Below':'At or above'} your ${g.threshold}% review threshold</small></div>
      <div class="mini-plot" role="img" aria-label="Daily scores in order, ${scores.map(x=>Math.round(x)).join(', ')} percent. Next estimate ${Math.round(next)} percent.">
        ${scores.map(v=>`<i style="height:${Math.max(2,v)}%"></i>`).join('')}<i style="height:${Math.max(2,next)}%"></i></div>
      <small>${scores.length} assessment days · ${useTrend?'Recent trend':'Latest result'} selected · Dotted bar shows the estimate.</small>
      <div class="links"><button class="inline" data-action="findTime" data-title="Review ${esc(topic)}">${low?'Schedule review':'Schedule practice'}</button>
      <button class="inline" data-action="testNew" data-index="${index}">Log next result</button></div>
      <details><summary>Check past predictions</summary>
      <p>Average absolute error over ${checks} earlier predictions was ${trendError.toFixed(1)} percentage points for the trend and ${lastError.toFixed(1)} for repeating the last result. We use whichever missed by less.</p>
      <p>Each check uses only earlier scores. Same-day results are averaged. A straight line fitted to the last eight assessment days or fewer has its slope reduced for small samples. Different topics and test difficulty can shift the result.</p></details>
    </article>`;
  };
  return `<section class="card forecast-panel"><h2>Next assessment forecast</h2>
    <p class="reading-note">Based on your own logged percentages. This estimate stays separate from GPA.</p>
    ${ready.slice(0,1).map(card).join('')}
    ${ready.length>1?`<details class="inset"><summary>Other forecasts (${ready.length-1})</summary>${ready.slice(1).map(card).join('')}</details>`:''}
    ${waiting?`<div class="tracker"><small>${esc(waiting.course.name)} · Log results on ${waiting.needed} more day${waiting.needed===1?'':'s'} for a forecast.</small><button class="inline" data-action="testNew" data-index="${waiting.index}">Add result</button></div>`:''}</section>`;
}
