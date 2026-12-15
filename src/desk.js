let setupTheme='night',tourStep=-1,tourOrigin='home';
function themeButton(){
  const day=(profile?.work?.theme||setupTheme)==='day';
  const label=day?'Switch to dark theme':'Switch to light theme';
  return `<button type="button" data-action="theme" class="theme-toggle" title="${label}" aria-label="${label}">${icon(day?'moon':'sun',19)}</button>`;
}
function applyTheme(){
  const day=(profile?.work?.theme||setupTheme)==='day';
  document.documentElement.dataset.theme=day?'day':'night';
  $('meta[name="theme-color"]')?.setAttribute('content',day?'#fff9f6':'#201c30');
  for(const target of document.querySelectorAll('.theme-toggle'))target.outerHTML=themeButton();
  const greeting=$('#greeting-light');
  if(greeting)greeting.innerHTML=icon(day?'sun':'moon',27);
}
const tourSteps=[
  ['home','Welcome to your desk','Start with today’s classes, flashcards and a question for TOBULUS. Use the sun or moon to switch the lighting.','.welcome'],
  ['home','Make time to learn','Open Study mode from any page. Pick a topic and a timer. Stop & save records your active time and unlocks desk pins.','.mode-toggle'],
  ['planner','Set up your term','Import your timetable PDF, check the dates and rooms, then add your classes. You can also schedule study sessions and reminders.','[data-action="importSchedule"]'],
  ['grades','See what needs attention','Try a GPA scenario or start a quiz on a weak topic. With six days of results, you can also check a forecast for the next assessment.'],
  ['library','Keep study materials together','Organize notes, slides and assignments by course. Send a short excerpt to TOBULUS when you want help.'],
  ['roadmap','Plan through graduation','Switch between academic years and turn a milestone into a dated planner item.'],
  ['career','Explore your next role','Compare career matches and find jobs in your field. Use Admissions to explore further study and track application deadlines.','.job-search'],
  ['panel','Prepare for interviews','Add evidence to your résumé, get feedback from five perspectives, then practice a weak spot in Interview Prep.'],
  ['campus','Find your people','Browse events and student groups at your school. Use the photo controls to make Campus yours. Replay this tour anytime from My profile.','.campus-hero']
];
function maybeTour(){
  if(profile?.work&&!sampleMode&&!editing&&!profile.work.tourSeen&&!dialog.open)showTour(0);
}
function showTour(index){
  if(index<0||index>=tourSteps.length)return endTour();
  if(tourStep===-1){
    tourOrigin=route;
    if(!profile.work.tourSeen){profile.work.tourSeen=true;persist();}
  }
  tourStep=index;
  const [key,title,copy,selector]=tourSteps[index];
  navigate(key,true);
  const target=$(selector||'.page-head h1');
  target?.classList.add('tour-target');
  target?.scrollIntoView?.({block:'nearest'});
  modal(title,`<div class="tour-card"><small>${icon(sections[key][1],17)} ${sections[key][0]} · ${index+1} of ${tourSteps.length}</small>
    <p>${copy}</p>
    <div class="row"><button class="inline" data-action="skipTour">Skip tour</button>
      <div>${index?`<button class="secondary" data-action="prevTour">Back</button>`:''}
        <button class="primary" data-action="nextTour">${index===tourSteps.length-1?'Finish':'Next'}${icon('right',15)}</button></div></div></div>`);
  $('[data-action="nextTour"]')?.focus({preventScroll:true});
}
function endTour(){
  if(tourStep===-1)return;
  tourStep=-1;
  if(dialog.open)dialog.close();
  if(profile&&!editing)navigate(tourOrigin,true);
}
function deskAction(action){
  if(action==='theme'){
    const next=document.documentElement.dataset.theme==='day'?'night':'day';
    if(profile){
      profile.work.theme=next;
      if(editing&&draft.work)draft.work.theme=next;
      persist();
    }else{setupTheme=next;if(draft.work)draft.work.theme=next;}
    applyTheme();$('.theme-toggle')?.focus({preventScroll:true});
  }else if(action==='tourStart')showTour(0);
  else if(action==='prevTour')showTour(tourStep-1);
  else if(action==='nextTour')showTour(tourStep+1);
  else if(action==='skipTour'||(action==='close'&&tourStep>=0))endTour();
  else return false;
  return true;
}
