// Illustrative paths, scored on transparent local evidence rather than placement odds.
const roleExamples=[
  ['Machine learning engineer',/algorithm|machine learning|intelligence|\bai\b|data science|计算机|人工智能|算法/i,['Python','Machine learning','PyTorch','Statistics'],'Compare two models on held-out examples and explain three errors.'],
  ['Software developer',/computer|informatics|software|programming|web development|计算机|软件|编程/i,['Git','JavaScript','Python','Data structures'],'Build a student utility, test three edge cases and document the fixes.'],
  ['Data analyst',/analytics|data|intelligence|math|statistics|econom|finance|business|统计|数据|经济|数学/i,['SQL','Excel','Data visualization','Statistics'],'Turn a public dataset into one chart with two findings and one limitation.'],
  ['Product designer',/interaction|design|\bux\b|\bui\b|visual|设计/i,['Figma','UX','User research','Prototyping'],'Prototype one student workflow and record two usability improvements.'],
  ['Financial analyst',/econom|finance|account|commerce|business|会计|金融|经济/i,['Accounting','Excel','Budgeting','Data analysis'],'Compare two mock department budgets and explain the largest variance.'],
  ['Marketing coordinator',/advertis|market|communications|business|media|marketing|营销|传播/i,['Writing','SEO','Data analysis','Communication'],'Plan two outreach messages for a student society and define a way to compare them.'],
  ['Editorial assistant',/journalism|language|english|writing|history|media|literature|arts|law|语言|文学|历史|新闻/i,['Writing','Editing','Research','Communication'],'Edit a short campus story, fact-check three claims and keep a revision log.'],
  ['Engineering design assistant',/mechanic|electrical|civil|architect|industrial|工程|机械|建筑/i,['CAD','MATLAB','Prototyping','Teamwork'],'Model a desk organizer and explain two design trade-offs against a size constraint.'],
  ['Learning designer',/education|teach|pedagog|psychology|教育|心理/i,['Lesson planning','Tutoring','Communication','Writing'],'Create a short lesson and compare answers before and after one worked example.'],
  ['Research assistant',/science|biology|chemistry|physics|nursing|health|medicine|social|history|psychology|sociology|politic|研究|医学|生物|物理/i,['Research','Statistics','Writing','Excel'],'Compare three papers on one question and summarize how their methods differ.'],
  ['Project coordinator',/operations|management|logistics|administration|管理/i,['Project management','Budgeting','Teamwork','Leadership'],'Create a campus project timeline with dependencies and a short risk log.']
];
function recommendRoles(student){
  const {work:w,major,role:target}=student;
  const proof=w.projects+'\n'+w.experience;
  const study=w.grades.subjects.map(c=>c.name).join('\n');
  const options=roleExamples.map(([role,related,skills,exercise])=>{
    const demonstrated=skills.filter(t=>hasSkill(proof,t));
    const mentioned=skills.filter(t=>!demonstrated.includes(t)&&hasSkill(w.skills+'\n'+w.summary,t));
    const missing=skills.filter(t=>!demonstrated.includes(t)&&!mentioned.includes(t));
    const field=related.test(major),goal=!!target&&(related.test(target)||target.toLowerCase()===role.toLowerCase());
    const coursework=related.test(study);
    const rank=4*Number(field)+3*Number(goal)+Number(coursework)+2*demonstrated.length+mentioned.length;
    const reasons=[field?'major':'',goal?'target role':'',coursework?'coursework':'',
      demonstrated.length?'project or experience mentions '+demonstrated.join(', '):'',
      mentioned.length?'résumé mentions '+mentioned.join(', '):''].filter(Boolean).join(' · ');
    return {role,rank,reasons,missing,exercise};
  }).filter(x=>x.rank>0).sort((a,b)=>b.rank-a.rank);
  if(!options.length||!roleExamples.some(([,match])=>match.test(major))){
    options.push({role:(target||major+' internship').slice(0,120),reasons:'Explore your own field beyond the example roles',missing:[],
      exercise:'Compare three '+(target||major)+' postings and make a small sample of the most repeated task.'});
  }
  return options.slice(0,3);
}
let shownCareers=[];
function showRoles(){
  const guide=activeGuidance();
  shownCareers=guide?.careers||recommendRoles(profile);
  const source=guide?'Kimi · '+guideOrigin()+' · Career ideas based on your field, courses and goals. Check actual openings in Career Radar.':
    'Local examples ranked by major, career goal, coursework and résumé terms. A skill in a project counts twice as much as a mention in a skills list.';
  modal('Career matches',`<p>${source}</p>
  ${shownCareers.map((item,i)=>`<div class="tracker">
    <strong>${i+1}. ${esc(item.role)}</strong><small>${esc(item.reasons)}</small>
    ${item.missing.length?`<small>Explore · ${esc(item.missing.slice(0,2).join(', '))}</small>`:''}
    <p>${esc(item.exercise)}</p>
    <div class="links"><button class="inline" data-action="roleJobs" data-index="${i}">Find jobs</button>
    <button class="inline" data-action="roleProject" data-index="${i}">Add project to Roadmap</button></div></div>`).join('')}`);
}
function resumeSignals(w){
  const lines=[w.projects,w.experience].join('\n').split(/\n+/).map(l=>l.trim().replace(/^[•*\-–\s]+/,'')).filter(Boolean);
  const action=/^(built|designed|implemented|developed|tested|analy[sz]ed|created|collaborated|wrote|edited|led|taught|organized|managed|researched|improved|reduced|increased|delivered|supported|planned|维护|负责|开发|设计|完成|实现|研究|组织|改进|测试)/i;
  const outcome=/\d+\s*(?:%|[a-z]+|个|名|次|人)|\b(resulting|saved|improved|reduced|increased|enabled|validated|adopted|selected|won|published)\b|提高|降低|节省|获得/i;
  const actions=lines.filter(l=>action.test(l)).length,outcomes=lines.filter(l=>outcome.test(l)).length;
  const suggestion=lines.find(l=>action.test(l)&&!outcome.test(l));
  const {present,missing}=skillGaps(w);
  const unsupported=present.filter(t=>!hasSkill(lines.join('\n'),t));
  return {lines:lines.length,actions,outcomes,suggestion,present,missing,unsupported};
}
function trackResume(){
  const w=profile.work,{lines,actions,outcomes}=resumeSignals(w);
  w.resumeHistory=[{date:dayKey(),lines,actions,outcomes},...w.resumeHistory].slice(0,10);
}
function analysisMarkup(draft){
  const w={...profile.work,...draft},s=resumeSignals(w);
  return `<div class="row"><h3>Evidence check</h3><small>Local text scan</small></div>
    <p class="reading-note">${s.lines?s.actions+' action-led lines · '+s.outcomes+' lines with a result or measurement cue':'Add a project or experience to check for actions and results.'}</p>
    ${s.suggestion?`<p>“${esc(s.suggestion.slice(0,120))}”</p><p>What changed or how did you test it? Use a result you can verify.</p>`:s.lines&&!s.actions?'<p>Start one line with what you personally did.</p>':''}
    <details class="inset"><summary>Job keywords & revision history</summary>
    ${w.job?`<p>${s.present.length} of ${s.present.length+s.missing.length} recognized posting terms appear in the draft.</p>
      ${s.unsupported.length?`<p>Only in summary or skills · ${esc(s.unsupported.join(', '))}. Connect these to actual work if you can.</p>`:''}
      ${s.missing.length?`<p>Absent · ${esc(s.missing.join(', '))}</p>`:''}`:link('career','Compare a posting')}
    <p>These wording checks can miss evidence and cannot predict an employer’s screening decision.</p>
    ${w.resumeHistory.map(h=>`<div class="reading-note">${h.date} · ${h.lines} lines · ${h.actions} actions · ${h.outcomes} result cues</div>`).join('')||'<small>Save changes to start your revision history.</small>'}</details>`;
}
