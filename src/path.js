// Read the same records that drive each page. No separate progress data to maintain.
let pathOpen=true;
function filledSections(work){
  return 1+resumeKeys.filter(([key])=>work[key].trim()).length;
}
function stepDetails(){
  const w=profile.work,items=onDay(selectedDay),left=items.filter(t=>!t.done).length;
  const count=w.messages.length/2,missing=skillGaps(w).missing.length;
  const reviews=Object.values(w.reviews);
  return {
    planner:!items.length?'Plan a session':left?left+' of '+items.length+' left':'All done',
    twin:chatPending?'Thinking…':count?count+(count===1?' reply':' replies'):'Ask a question',
    career:!w.job?'Set a target':missing?missing+(missing===1?' skill gap':' skill gaps'):'See comparison',
    resume:filledSections(w)+' of 5 sections',
    panel:reviews.length===5
      ?Math.round(reviews.reduce((n,r)=>n+r.score,0)/5)+'/100 average'
      :running?Object.keys(pendingReviews).length+' of 5 ready'
      :w.lastPanelScore!==undefined?w.lastPanelScore+'/100 last review'
      :reviews.length?reviews.length+' of 5 reviews':'Get feedback'
  };
}
function pathCards(){
  const details=stepDetails();
  return Object.keys(details).map((key,index)=>{
    const [name,mark]=sections[key];
    const line=index===4?'':`<svg class="wire" aria-hidden="true" viewBox="0 0 36 24" preserveAspectRatio="none"><path d="M0 4h6c15 0 9 16 24 16h6" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
    return `<li>${link(key,`<span class="path-top">${icon(mark,22)}<span aria-hidden="true">0${index+1}</span></span>
      <strong>${name}</strong><span id="status-${key}">${details[key]}</span>`,'step-link')}${line}</li>`;
  }).join('');
}
function pathBoard(){
  return `<section class="path-board" aria-labelledby="path-title">
    <div class="row"><h2 id="path-title">From class to career</h2>
      <button class="fold-path" data-action="foldPath" aria-expanded="${pathOpen}" aria-controls="study-path">
        <span>${pathOpen?'Hide path':'Show path'}</span>${icon('down',17)}</button></div>
    <div class="board-links">
      ${link('roadmap',icon('cap',17)+' Year '+profile.year+' roadmap')}
      ${link('library',icon('book',17)+' Library · '+profile.work.materials.length)}
      ${link('interview',icon('briefcase',17)+' Practice interview')}
    </div>
    <ol id="study-path" ${pathOpen?'':'hidden'}>${pathCards()}</ol>
  </section>`;
}
function updatePath(){
  if(!profile||route!=='home'||editing||!$('#study-path'))return;
  for(const [key,detail] of Object.entries(stepDetails())){
    const status=$('#status-'+key);
    if(status)status.textContent=detail;
  }
}
function foldPath(button){
  pathOpen=!pathOpen;
  profile.work.showPath=pathOpen;
  persist();
  button.setAttribute('aria-expanded',String(pathOpen));
  button.querySelector('span').textContent=pathOpen?'Hide path':'Show path';
  $('#study-path').hidden=!pathOpen;
}
