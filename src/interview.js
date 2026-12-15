// Only a short recap is saved. Questions, drafts and answers stay in this tab until reset.
let practice=null;
function resetInterview(){practice=null;}
function interviewBrief(gap=''){
  return (gap?'Selected gap\n'+gap.slice(0,1400)+'\n\n':'')+blindText(profile);
}
function localQuestions(brief){
  const field=label=>brief.match(new RegExp('(?:^|\\n)'+label+'\\n([^\\n]+)','i'))?.[1].slice(0,135);
  const goal=field('Role')||'this role',project=field('Projects')||'a project you worked on';
  const gap=field('Selected gap');
  const skills=skillGaps({skills:field('Skills')||'',job:brief.split(/Job posting\n/i).at(-1),projects:'',experience:'',summary:''});
  const skill=skills.missing[0]||field('Skills')?.split(',')[0]||'a key skill';
  const first=gap?(/[?？]$/.test(gap)?gap:'How would you address this reviewer concern with a specific example? “'+gap+'”'):
    'Which decision did you personally make on '+project+', and why does it matter for '+goal+'?';
  return [first,
    'How would you use '+skill+' in a small project for '+goal+' and check whether it worked?',
    'Tell me about a time feedback changed your approach to a project. What changed for the team or user?'];
}
function localAssessment(answer){
  const issue=interviewIssue(answer);
  if(issue)return issue;
  const rules=[
    [/\b(i|my|mine)\b|我/i,'personal ownership','Explain exactly which part you owned.'],
    [/\b(because|chose|instead|trade.off|decided|so that|reason)\b|因为|选择|因此/i,'reasoning','Explain why you chose your approach over one alternative.'],
    [/\d|for example|such as|tested|built|measured|例如|测试|实现/i,'a concrete example','Describe one action you took and how you tested it.'],
    [/\b(result|learned|improved|reduced|increased|outcome|impact|changed|saved)\b|结果|学到|提高|减少/i,'outcome or reflection','Finish with the outcome or what you learned.']
  ];
  const found=rules.filter(([re])=>re.test(answer)),missing=rules.find(([re])=>!re.test(answer));
  return {score:found.length*25,strength:found.length?'Phrases suggest '+found.map(r=>r[1]).join(', ')+'.':'Your answer is recorded for another attempt.',
    gap:missing?'No clear wording for '+missing[1]+'.':'All four wording checks matched. Verify your evidence and relevance.',
    practice:missing?.[2]||'Practice a shorter version with one decision and one verifiable result.'};
}
function nextProbe(answer){
  if(!/\b(i|my|mine)\b|我/i.test(answer))return 'Which part did you own, and what did someone else contribute?';
  const gap=localAssessment(answer).gap;
  if(gap.includes('ownership'))return 'Which part did you own, and what did someone else contribute?';
  if(gap.includes('reasoning'))return 'Which alternative did you rule out, and why?';
  if(gap.includes('example'))return 'Can you walk me through one specific test of your approach?';
  if(gap.includes('outcome'))return 'What changed as a result, and how did you check that?';
  return 'What assumption would you test first if the project had to work for a different group of users?';
}
function practiceComparison(r,history){
  const earlier=history.slice(1).find(h=>h.role===r.role&&h.mode===r.mode&&(h.answered??3)===(r.attempts?.length??r.answered??3));
  if(!earlier||r.mode==='Mixed')return '';
  const delta=r.score-earlier.score;
  return `<p>Previous ${r.mode==='Local'?'local':'AI'} session for this role · ${earlier.score}/100 on ${earlier.day} (${delta>0?'+':''}${delta} points this time). The questions may differ.</p>`;
}
function followUpForm(r,f){
  const prompt=nextProbe(r.answer);
  return `<details class="inset"><summary>Practice a follow-up</summary>
    <form class="stack data-form" id="probe-form"><label>${prompt}
    <textarea name="reply" rows="3" maxlength="2000" required placeholder="Explain your reasoning…">${esc(f.reply||'')}</textarea></label>
    <small>Optional practice · Local wording check · Excluded from your score</small>
    <button class="secondary compact">Check follow-up</button><div aria-live="polite" id="probe-result">${esc(f.takeaway||'')}</div></form></details>`;
}
function assessProbe(form){
  const r=practice,f=r?.attempts?.[r.i],reply=form.elements.reply.value.trim();
  if(!f||r.done||!reply)return;
  const before=localAssessment(r.answer),after=localAssessment(r.answer+' '+reply);
  f.reply=reply;
  f.takeaway=(after.score>before.score?'Your follow-up adds a missing detail. ':'')+after.practice;
  $('#probe-result').textContent=f.takeaway;
}
function interviewPage(){
  const w=profile.work,r=practice;
  const summary=w.practice.length?`<section class="card past-practice"><h2>Recent practice</h2>${w.practice.map((a,i)=>`<div class="row"><div>
    <small>${a.day} · ${a.mode} · ${a.score}/100${a.answered?' · '+a.answered+'/3 answered':''}</small><strong>${esc(a.role)}</strong><p>${esc(a.tip)}</p></div>
    <button class="inline" data-action="pastTask" data-index="${i}">Plan practice</button></div>`).join('')}</section>`:'';
  if(!r||r.setup){
    const brief=r?.draft??interviewBrief();
    return `<div class="columns interview-start"><form class="card data-form stack" id="interview-form">
      <div><small>MOCK INTERVIEW · 3 QUESTIONS</small><h2>Practice with TOBULUS</h2>
      <p>Review your role, résumé and job posting before starting. Remove any personal details.</p></div>
      <label>Interview brief<textarea name="brief" id="practice-brief" rows="12" required maxlength="21000">${esc(brief)}</textarea></label>
      <label class="scale-check"><input type="checkbox" name="local" ${isFile()?'checked disabled':''}>Use local practice only</label>
      <small>${isFile()?'Preview uses practice prompts and a wording checklist.':'Live mode sends this brief to Kimi for questions, then the brief, current question and your answer for each review. If unavailable, local practice takes over.'} Only summaries are saved to your profile.</small>
      <button class="primary">${icon('play',16)}Start interview</button></form>
      <div class="stack"><section class="card interview-guide"><h2>One answer at a time</h2>${guidanceSlot('interview')}
      <p>Give a specific example. Say what you did, why you chose it and how you checked the result.</p>
      <p>Get feedback, retry the same question or turn the next step into a study block.</p>
      <div class="links">${link('resume','Edit résumé')}${link('career','Compare a posting')}${link('panel','Blind Panel')}</div></section>${summary}</div></div>`;
  }
  if(r.waiting)return `<section class="card interview-wait" role="status"><span class="spinner"></span>${r.waiting}<button class="inline" data-action="restartPractice">Cancel</button></section>`;
  if(r.done)return `<section class="card interview-summary"><small>INTERVIEW SUMMARY · ${r.attempts.length} of 3 answered · ${r.mode}</small><h2>${r.score===null?'':r.score+'/100 · '}${esc(r.role)}</h2>
    <p>${r.score===null?'No answers were reviewed. No score was saved.':'Your coaching score averages only the answers reviewed in this session.'}</p>
    ${r.score===null?'':practiceComparison(r,w.practice)}
    ${r.attempts.map((a,i)=>`<article><small>Question ${i+1} · ${a.mode} · ${a.score}/100</small><h3>${esc(r.questions[i])}</h3>
      <p>${esc(a.strength)}</p><p>${esc(a.gap)}</p><p>${esc(a.practice)}</p>
      <button class="inline" data-action="practiceTask" data-index="${i}">Plan practice</button></article>`).join('')}
    <div class="links"><button class="primary compact" data-action="restartPractice">New interview</button>${link('roadmap','My roadmap')}${link('resume','Update résumé')}</div></section>`;
  const f=r.attempts[r.i],prev=r.previous;
  return `<section class="card mock-session"><div class="row"><small>${r.local?'LOCAL PRACTICE':'TOBULUS'} · QUESTION ${r.i+1} / 3</small>
    <button class="inline" data-action="endPractice">End interview</button></div>
    <progress max="3" value="${r.i+(f?1:0)}"></progress><h2>${esc(r.questions[r.i])}</h2>
    ${r.local?'<p class="practice-note">Local checklist · Looks for wording about ownership, reasoning, examples and outcomes. It cannot verify correctness.</p>':''}
    ${r.notice?`<p role="status">${esc(r.notice)}</p>`:''}
    ${f?`<details><summary>Your answer</summary><p class="preserve">${esc(r.answer)}</p></details>
      <div class="row review-score"><strong>${f.score}/100</strong><small>${f.mode==='AI'?'TOBULUS coaching score':'Local wording score'}${prev&&prev.mode===f.mode?' · Previous '+prev.score+'/100':''}</small></div>
      <div class="feedback-grid">${[['Strength',f.strength],['Gap',f.gap],['Next exercise',f.practice]].map(([k,v])=>`<div><strong>${k}</strong><p>${esc(v)}</p></div>`).join('')}</div>
      ${followUpForm(r,f)}
      <div class="links"><button class="primary compact" data-action="nextPractice">${r.i===2?'Finish & save summary':'Next question'} ${icon('right',16)}</button>
      <button class="inline" data-action="retryPractice">${icon('reset',15)}Try again</button>
      <button class="inline" data-action="practiceTask" data-index="${r.i}">${icon('plus',15)}Plan practice</button></div>`:
      `<form class="stack data-form" id="answer-form">
      <label>Your answer<textarea id="practice-answer" name="answer" rows="7" required maxlength="4500" placeholder="Describe your decision and its outcome">${esc(r.answer)}</textarea></label>
      <button class="primary">${r.local?'Check my answer':'Get AI feedback'}</button></form>`}</section>`;
}
function drawInterview(r){
  if(practice===r&&route==='interview'&&!editing){render();$('#practice-answer')?.focus({preventScroll:true});}
}
async function startInterview(form){
  const values=Object.fromEntries(new FormData(form)),brief=values.brief.trim();
  if(!brief){toast('Enter a role or project to practice.');return;}
  const r=practice={brief,role:(brief.match(/(?:^|\n)Role\n([^\n]+)/i)?.[1]||'Interview practice').slice(0,100),
    local:!!values.local||isFile(),answer:'',i:0,attempts:[],waiting:'Preparing your questions…'};
  drawInterview(r);
  if(!r.local){
    try{r.questions=(await askKimi({activity:'interview',brief})).data.questions;}
    catch{r.local=true;r.notice='Live questions unavailable. This session uses local practice.';}
  }
  if(r.local)r.questions=localQuestions(brief);
  r.waiting='';drawInterview(r);
}
async function checkAnswer(form){
  const r=practice,answer=new FormData(form).get('answer').trim();
  if(!answer){toast('Write an answer before asking for feedback.');return;}
  if(!r||r.waiting||r.done||r.attempts[r.i])return;
  r.answer=answer;r.waiting='Reviewing your answer…';drawInterview(r);
  let feedback;
  const issue=interviewIssue(answer);
  if(!r.local&&!issue){
    try{feedback=(await askKimi({activity:'feedback',brief:r.brief,question:r.questions[r.i],answer})).data;}
    catch{r.local=true;r.notice='Live feedback unavailable. The rest of this session uses the local checklist.';}
  }
  r.attempts[r.i]={...(issue||feedback||localAssessment(answer)),mode:feedback?'AI':'Local'};
  r.waiting='';drawInterview(r);
}
function finishInterview(r){
  if(!r||r.setup||r.waiting||r.done)return;
  // Ending during a retry retains the previous assessment for this question.
  if(r.previous&&!r.attempts[r.i])r.attempts.push(r.previous);
  const answers=r.attempts;
  r.done=true;r.score=null;r.mode=r.local?'Local':'AI';
  r.answer=r.brief='';r.previous=null;
  if(answers.length){
    for(const a of answers){delete a.reply;delete a.takeaway;}
    r.score=Math.round(answers.reduce((n,a)=>n+a.score,0)/answers.length);
    r.mode=new Set(answers.map(a=>a.mode)).size>1?'Mixed':answers[0].mode;
    const tip=answers.reduce((weakest,a)=>a.score<weakest.score?a:weakest).practice;
    const recap={day:dayKey(),role:r.role,mode:r.mode,score:r.score,tip};
    if(answers.length<3)recap.answered=answers.length;
    profile.work.practice=[recap,...profile.work.practice].slice(0,6);
    persist();
  }
  drawInterview(r);
}
function interviewAction(action,button){
  const {index,id}=button.dataset,r=practice;
  switch(action){
    case 'practiceGap':{
      const feedback=panelFeedback(id);
      if(!feedback)return true;
      const gap=feedback.match(/gap\s*[:：]\s*([^\n]+)/i)?.[1]||feedback;
      if(r&&!r.setup&&!r.done){
        modal('Switch practice topic?',`<p>This will end your unfinished interview.</p><button class="primary" data-action="confirmGap" data-id="${id}">Practice this gap</button>`);break;
      }
      practice={setup:true,draft:interviewBrief(gap)};navigate('interview');break;
    }
    case 'confirmGap':dialog.close();resetInterview();return interviewAction('practiceGap',button);
    case 'endPractice':finishInterview(r);break;
    case 'restartPractice':if(dialog.open)dialog.close();resetInterview();render();break;
    case 'practiceTask':taskEditor(null,r.attempts[index].practice,'Study');break;
    case 'pastTask':taskEditor(null,profile.work.practice[index].tip,'Study');break;
    case 'retryPractice':r.previous=r.attempts.pop();drawInterview(r);break;
    case 'nextPractice':
      if(!r||r.done||!r.attempts[r.i])break;
      delete r.attempts[r.i].reply;delete r.attempts[r.i].takeaway;
      if(r.i<2){r.i++;r.answer='';r.previous=null;drawInterview(r);}
      else finishInterview(r);
      break;
    default:return false;
  }
  return true;
}
