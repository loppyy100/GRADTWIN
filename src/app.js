const $ = selector => document.querySelector(selector);
const content = $('#content');
const dialog = $('#dialog');
const utility = $('#utility');
const splash = $('#splash');
const root = $('#root');
const labels = [['user','About you'],['cap','Academics'],['target','Goals']];
const wait = ms => new Promise(resolve => setTimeout(resolve,ms));
const escapeHTML = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const help = '<button type="button" data-action="help">'+icon('help',18)+'Need help?</button>';
const pageTitles = ['Let’s get to know you', 'Tell us about school', 'What are your goals?'];
const subtitles = [
  'Meet TOBULUS, your personal AI twin.',
  'Your program helps GradTwin plan the years ahead.',
  'Choose at least one goal. You can change your goals later.'
];
let profile = null;
let draft = fresh();
let step = 0;
let session = null;
let busy = false;
let guest = false;
let locked = false;
let deviceAvailable = false;
let editing = false;
let saveNew = false;
let splashTimer;
for (const brand of document.querySelectorAll('.brand')) {
  brand.append($('#mark').content.cloneNode(true));
}

function showLoader(message) {
  clearTimeout(splashTimer);
  clearPaper();
  $('#loadText').textContent = message;
  root.inert = true;
  splash.hidden = false;
  splash.classList.remove('done');
}

function reveal() {
  tossPaper();
}
$('#skip-intro').addEventListener('click',finishIntro);

function draw(title, body, tools=help) {
  root.classList.remove('inside');
  root.querySelector('.workspace').setAttribute('aria-label','GradTwin setup');
  document.title = title+' · GradTwin';
  utility.innerHTML = themeButton()+tools;
  applyTheme();
  content.innerHTML = body;
  content.classList.remove('enter');
  void content.offsetHeight;
  content.classList.add('enter');
  window.scrollTo(0,0);
  content.querySelector('h1')?.focus({preventScroll:true});
}

function heading(title, info) {
  return `<h1 tabindex="-1">${escapeHTML(title)}</h1><p class="intro">${escapeHTML(info)}</p>`;
}

function progress() {
  return `<ol class="progress" aria-label="Profile setup">${labels.map(([mark,text], idx) => {
    const past = idx < step;
    const active = idx === step;
    const inside = `<span class="dot">${icon(past?'check':mark,19)}</span>${text}`;
    return `<li class="${past?'past':active?'active':''}" ${active?'aria-current="step"':''}>${past || (editing && !active)?
      `<button type="button" data-action="step" data-index="${idx}">${inside}</button>`:
      `<span>${inside}</span>`}</li>`;
  }).join('')}</ol>`;
}

function field(key,label,mark,placeholder,opts={}) {
  const value = draft[key] || '';
  const input = opts.items
    ? `<select id="${key}" name="${key}" ${opts.disabled?'disabled':''} aria-required="true">
        <option value="" disabled ${!value?'selected':''}>${placeholder}</option>
        ${opts.items.map(entry=>{
          const [val,name] = Array.isArray(entry) ? entry : [entry,entry];
          return `<option value="${escapeHTML(val)}" ${val===value?'selected':''}>${escapeHTML(name)}</option>`;
        }).join('')}
       </select>${icon('down',18)}`
    : `<input type="text" id="${key}" name="${key}" maxlength="${limits[key]||12}" value="${escapeHTML(value)}"
       placeholder="${escapeHTML(placeholder)}" autocomplete="${key==='name'?'name':'off'}"
       ${key==='age'?'inputmode="numeric"':''} ${opts.optional?'':'aria-required="true"'}>`;
  return `<div class="field">
    <label for="${key}">${label}${opts.optional?' <span>(optional)</span>':''}</label>
    <div class="control">${icon(mark)}${input}</div>
    <p class="error" id="${key}-error" hidden></p>
  </div>`;
}

function yearFields() {
  const list = Array.from({length:12},(_,i)=>String(i+1));
  return `<div class="pair">
    ${field('duration','Program length','clock','Length',{items:list.map(y=>[y, y+(y==='1'?' year':' years')])})}
    <div id="yearField">${currentYear()}</div>
  </div>`;
}

function currentYear() {
  const items = Array.from({length:Number(draft.duration)},(_,i)=>[String(i+1),'Year '+(i+1)]);
  return field('year','Current year','calendar','Year',{items,disabled:!draft.duration});
}

function fields() {
  if (step===0) return field('name','Full name','user','Enter your full name')+
      field('age','Age','cake','Enter your age',{optional:true})+
      field('country','Country of study','globe','Select your country',{items:countries});
  if (step===1) return field('school','University or college','school','Enter your school name')+
      field('major','Major or field of study','book','e.g. Computer Science')+
      yearFields();
  return `<fieldset class="choices" id="goals" tabindex="-1"><legend class="sr">Focus areas</legend>
      ${Object.entries(focuses).map(([key,[label,mark]])=>`<label class="choice">
        <input type="checkbox" name="goals" value="${key}" ${draft.goals.includes(key)?'checked':''}>
        ${icon(mark)}<span>${label}</span><i>${icon('check',13)}</i>
      </label>`).join('')}
    </fieldset><p class="error" role="alert" id="goals-error" hidden></p>${field('role','Target career','briefcase','e.g. Software engineer',{optional:true})}`;
}

function showStep(index) {
  step = index;
  const submit = step!==2?'Continue':editing?'Save changes':'Create my twin';
  let tools = editing ? '<button type="button" data-action="cancel">Cancel edit</button>' : help;
  if (local && guest && locked && !editing) tools='<button data-action="signin">Sign in</button>';
  if(local&&!editing&&!locked&&deviceAvailable&&step===0) tools='<button type="button" data-action="import">Import profile</button>'+help;
  if(local&&!editing&&step===0) tools='<button type="button" data-action="sample">'+icon('spark',16)+'Try demo</button>'+tools;
  draw(pageTitles[step],`${progress()}${heading(pageTitles[step], subtitles[step])}
    <form id="setup" novalidate>
      <div class="fields">${fields()}</div>
      <p class="error" role="alert" id="form-error" hidden></p>
      <div class="buttons">
        ${step>0?'<button type="button" class="secondary" data-action="back">Back</button>':''}
        <button type="submit" class="primary">${step===2?icon('spark'):''}${submit}</button>
      </div>
    </form>
    ${!editing&&step===0?'<div class="footnote"><button type="button" data-action="beforeCollege">'+icon('cap',16)+' Applying to college? Explore admissions</button></div>':''}
    <div class="footnote"><button type="button" data-action="privacy">${icon('lock',15)} Your profile is private by default</button></div>`,tools);
}

function capture() {
  const form = $('#setup');
  if (!form) return;
  const values = new FormData(form);
  if (step === 2) draft.goals = values.getAll('goals');
  for (const [key,value] of values) if (key!=='goals') draft[key]=value.trim();
}

function message(el, msg) {
  el.textContent = msg;
  el.hidden = !msg;
}

function validate() {
  capture();
  const errors = checkStep(draft,step);
  if(step===2&&!draft.goals.length)errors.goals='Choose at least one goal to personalize your desk.';
  for (const [key,text] of Object.entries(errors)) {
    const input = document.getElementById(key);
    if (!input) continue;
    input.setAttribute('aria-invalid','true');
    input.setAttribute('aria-describedby',key+'-error');
    message(document.getElementById(key+'-error'),text);
  }
  const first = Object.keys(errors)[0];
  if (first) document.getElementById(first)?.focus();
  return !first;
}

function modal(title, body) {
  dialog.innerHTML = `<div class="modal-inner"><button type="button" aria-label="Close" class="close" data-action="close">${icon('close',22)}</button>
    <h2 id="modal-title">${title}</h2>${body}</div>`;
  if(!dialog.open)dialog.showModal();
  else dialog.querySelector('.close')?.focus();
}

function info(type) {
  const privacy = type === 'privacy';
  const location = local?'Password-protected profiles are encrypted in this browser. Online guest profiles, chats and files are saved here without a password. End your guest session before handing over a shared device.':
    'Your profile is saved to your signed-in account. You can edit or delete it from your dashboard.';
  modal(privacy?'Your privacy':'Setting up GradTwin',`<p>${privacy?location:'Enter the country where you attend university. For program length, choose the total number of years for your degree, including the year you’re in now.'}</p>
    <p>${privacy?'Your name and age stay out of searches. Search shares the query, country and relevant university with Tavily and Kimi. With automatic updates on, Home looks up news. Jobs, programs, campus events and groups load when you visit their pages. These searches use your major, career goal, study stage and location. This browser reuses results for six hours and can keep public results for up to three days if a search fails. Automatic flashcards share your field, program length, year, course titles, career target and goals with Kimi. Your profile reuses this deck for six hours. Kimi also uses these fields, school and country for coaching suggestions. GradTwin can reuse public results and generated suggestions for matching profiles on the server for six hours. Chat and timetable uploads stay out of this shared cache. When you use AI timetable import, Kimi receives the timetable text and any images needed for recognition. Switch this off in the import window to read locally. Campus looks for school photos on Wikimedia Commons. Turn automatic lookups off in Daily feed. Personal cover photos stay in your profile. Searches exclude grades. Opening a map loads OpenStreetMap and may send the venue and area to Photon. TOBULUS uses Kimi as its AI provider. Kimi receives your chat and study context when you send a message, and the review text when you run a panel. Custom roadmap and interview requests share the text you review and submit. Library contents stay here unless you share an excerpt or send a file. Where configured, Gmail uses Google sign-in and sends selected files only after review. Check personal details before sharing.':'No major yet? Enter “Undeclared”. Age and target career are optional. Choose at least one goal. You can revisit your answers later.'}</p>
    <button type="button" class="primary" data-action="close">Got it</button>`);
}

function passwordField(id, label) {
  return `<div class="field"><label for="${id}">${label}</label>
    <div class="control">${icon('lock')}<input id="${id}" type="password" placeholder="${id==='pass'?'Enter your password':'At least 8 characters'}"
    autocomplete="${id==='pass'?'current-password':'new-password'}" required maxlength="256" ${id==='pass'?'':'minlength="8"'}><button type="button" data-action="visibility" aria-label="Show password">${icon('eye',19)}</button></div></div>`;
}

function savePrompt(onSetup) {
  saveNew=onSetup;
  modal('Save your profile?',`<p>Create a password just for this demo. Your profile stays in this browser. There’s no password reset.</p>
    <form id="save" class="stack">
      ${passwordField('newPass','New password')}${passwordField('confirm','Confirm password')}
      <p class="error" role="alert" hidden></p>
      <button class="primary">Save on this device</button>
      ${onSetup?`<button type="button" class="text-button" data-action="guest">Continue as guest</button><small>${isFile()?'Offline guest changes last until reload.':'Guest work stays in this browser without a password until you end your session.'}</small>`:''}
    </form>`);
  $('#newPass').focus();
}

function signIn() {
  resetPages();
  profile=null;
  session=null;
  guest=false;
  editing=false;
  draft=fresh();
  draw('Sign in',`<div class="tile large">${icon('lock',26)}</div>
    ${heading('Welcome back','Sign in to the GradTwin profile saved in this browser.')}
    <form id="unlock" class="stack">
      ${passwordField('pass','Password')}
      <p class="error" role="alert" hidden></p>
      <button class="primary">Sign in</button>
      <button type="button" class="text-button" data-action="sample">Try demo</button>
      <button type="button" class="text-button" data-action="newGuest">Use a guest profile</button>
    </form>`,'<button data-action="privacy">'+icon('lock',16)+'Privacy</button>');
}

async function account(method='GET', data) {
  const response = await fetch('/api/profile',{
    method, cache:'no-store', credentials:'same-origin', signal:AbortSignal.timeout(12000),
    ...(data?{headers:{'content-type':'application/json'},body:JSON.stringify(data)}:{})
  });
  if (!response.ok) throw new Error('Unable to access your profile.');
  return (await response.json()).profile;
}

async function boot() {
  probeAI();
  busy=true;
  showLoader('Getting GradTwin ready…');
  try {
    const record = local?Promise.resolve(null):account();
    const [saved] = await Promise.all([record,wait(940)]);
    if (local) {
      try {
        deviceAvailable=!!window.crypto?.subtle && !!window.localStorage;
        locked=!!localStorage.getItem(profileKey);
      } catch { deviceAvailable=false; }
    }
    if(restoreGuest())dashboard();
    else if (local && document.documentElement?.dataset.preview==='sample'&&!locked) sampleWorkspace();
    else if (locked) signIn();
    else if (saved) {
      profile=readProfile(saved);
      if (!profile) throw new Error('Invalid profile');
      dashboard();
    } else showStep(0);
  } catch {
    draw('Connection issue',heading('Let’s try again','GradTwin couldn’t load your profile. Check your connection and try again.')+
      '<button type="button" class="primary" data-action="retry">Try again</button>');
  } finally { busy=false; reveal(); }
}

async function finish() {
  // A study timer can finish while the student is editing their academic details.
  const previousSession=profile?.work?.studyLog[0];
  const result=readProfile(editing?{...draft,work:profile.work}:draft);
  if (!result) {
    const target = [0,1,2].find(i=>Object.keys(checkStep(draft,i)).length);
    showStep(target||0);
    validate();
    return;
  }
  if (local && !session && !guest && deviceAvailable) {
    savePrompt(true);
    return;
  }
  if(editing){
    if(result.school!==profile.school||result.country!==profile.country){
      result.work.photo='';result.work.photoChoice='';
    }
    if(blindText(result)!==blindText(profile)){
      clearReviews(result.work);
    }
    jobDraft=comparedJob=null;resetDiscovery();resetFeed();resetRoad();resetInterview();scenario={};
  }
  if(!result.work)result.work={...newWork(),theme:setupTheme};
  busy=true;
  showLoader(editing?'Saving your changes…':'Personalizing TOBULUS…');
  try {
    await saving;
    if (local) {
      if (session) await saveDevice(result,session);
      else guest=true;
    } else await account('PUT',result);
    await wait(editing?350:950);
    const timerSaved=editing&&previousSession!==profile.work.studyLog[0];
    if(editing){resetReview();generatedSubject=null;}
    if(timerSaved)for(const key of ['studyDays','studyLog','pin'])result.work[key]=profile.work[key];
    profile=result;
    if(timerSaved)persist();
    dashboard();
  } catch {
    message($('#form-error'),'Couldn’t save your details. Your changes are still here. Please try again.');
  } finally {busy=false; reveal();}
}

async function storeLocal(form) {
  const status = form.querySelector('.error');
  if ($('#newPass').value!==$('#confirm').value) return message(status,'The two passwords don’t match.');
  busy=true;
  form.querySelector('.primary').disabled=true;
  try {
    if (localStorage.getItem(profileKey)) {
      message(status,'A saved profile already exists. Continue as a guest or reload to sign in.');
      return;
    }
    const key = await deviceKey($('#newPass').value);
    const result = saveNew?readProfile(draft):profile;
    if(!result.work)result.work={...newWork(),theme:setupTheme};
    if (!dialog.open) return;
    await keepGuestFiles(result,key);
    await saveDevice(result,key);
    forgetGuest();
    guestFiles.clear();
    session=key;
    profile=result;
    guest=false;
    locked=true;
    dialog.close();
    showLoader('Personalizing TOBULUS…');
    await wait(850);
    dashboard();
    reveal();
  } catch {
    message(status,'This browser couldn’t save your profile. You can continue without saving.');
  } finally {busy=false;form.querySelector('.primary').disabled=false;}
}

async function unlock(form) {
  busy=true;
  form.querySelector('.primary').disabled=true;
  try {
    const saved = await openDevice($('#pass').value);
    session=saved.session;
    profile=saved.profile;
    showLoader('Loading your profile…');
    await wait(500);
    dashboard();
    reveal();
  } catch {
    message(form.querySelector('.error'),'Couldn’t open this profile. Check your password and try again.');
    $('#pass').focus();
  } finally {busy=false;form.querySelector('.primary').disabled=false;}
}

async function clearProfile() {
  busy=true;
  try {
    await saving;
    const materials=profile?.work?.materials||[];
    if (local) localStorage.removeItem(profileKey);
    else await account('DELETE');
    await Promise.allSettled(materials.map(removeMaterial));
    resetPages(); locked=false; profile=null; session=null; guest=false;
    draft=fresh();
    dialog.close();
    showStep(0);
  } catch { message(dialog.querySelector('.error'),'Couldn’t delete the profile. Please try again.'); }
  finally {busy=false;}
}

document.addEventListener('input',e=>{
  const el=e.target;
  if(el.name==='goals'){
    $('#goals').removeAttribute('aria-invalid');$('#goals').removeAttribute('aria-describedby');message($('#goals-error'),'');
  }
  if(el.dataset?.periodField)return updatePeriods();
  if(el.form?.id==='task-form'&&['date','time','end','kind','repeat'].includes(el.name)){
    const form=el.form;
    delete form.dataset.conflicts;
    form.querySelector('#task-override').hidden=true;
    form.elements.allowOverlap.checked=false;
    message(form.querySelector('.error'),'');
  }
  if(el.form?.id==='schedule-form'&&(el.dataset.column||['term-start','skip-weeks'].includes(el.id)))return countSchedule(el);
  if(el.dataset?.guess!==undefined)return tryPoints(el);
  if(el.id==='file-search'){libraryQuery=el.value;refreshLibrary();return;}
  if(el.id==='music-level'||el.id==='rain-level')return changeLevel(el.id.split('-')[0],el.value);
  if(el.id==='mode-text')studyDraft=el.value;
  if(el.id==='study-topic')studyTopic=el.value;
  if(el.form?.id==='criteria-form')$('#comparison').textContent='';
  rememberForm(el);
  if (el.getAttribute('aria-invalid')) {
    el.removeAttribute('aria-invalid');
    el.removeAttribute('aria-describedby');
    message(document.getElementById(el.id+'-error'),'');
  }
});
document.addEventListener('change',e=>{
  if(e.target.form?.id==='slot-form'&&['hours','duration','deadline'].includes(e.target.name))return showBlocks();
  if(e.target.id==='jump-week')return jumpToWeek(e.target.value);
  if(e.target.id==='schedule-pdf')return chooseTimetable(e.target);
  if(e.target.id==='campus-file')return chooseCampusPhoto(e.target);
  if(e.target.id==='file-filter'){libraryFilter=e.target.value;refreshLibrary();return;}
  if(e.target.id==='grade-term'){gradeTerm=e.target.value;render();}
  if (e.target.id==='deck-selector') {
    deck=e.target.value;cardNumber=cardQueue(currentDeck()[2],profile.work.recalls)[0]?.i??0;showAnswer=false;updateReview('#deck-selector');
  }
  if (e.target.id==='duration') {
    draft.duration=e.target.value;
    draft.year=Number($('#year').value)<=Number(draft.duration)?$('#year').value:'';
    $('#yearField').innerHTML=currentYear();
  }
});
document.addEventListener('submit',e=>{
  e.preventDefault();
  if (busy) return;
  const form=e.target;
  if(form.id==='admissions-form')return findPrograms(form);
  if(form.id==='criteria-form')return compareCriteria(form);
  if(form.id==='application-form')return saveApplication(form);
  if(form.id==='slot-form')return saveBlock(form);
  if(form.id==='schedule-form')return saveSchedule();
  if(form.id==='file-form')return saveMaterials(form);
  if(form.id==='excerpt-form')return studyExcerpt(new FormData(form).get('excerpt'),profile.work.materials.find(m=>m.id===form.dataset.id));
  if(form.id==='mail-form')return reviewLetter(form,e.submitter?.dataset.manual==='yes');
  if(form.id==='interview-form')return startInterview(form);
  if(form.id==='answer-form')return checkAnswer(form);
  if(form.id==='probe-form')return assessProbe(form);
  if(form.id==='milestone-form')return saveMilestone(form);
  if(form.id==='road-form')return suggestRoad(new FormData(form).get('brief').trim());
  if(form.id==='card-form')return saveCard(form);
  if(form.id==='grade-form')return gradeSave(form);
  if(form.id==='feed-form')return saveFeed(form);
  if(form.id==='mode-form')return submitChat($('#mode-text').value.trim());
  if (pageSubmit(form)) return;
  if (form.id==='setup' && validate()) {
    if (step<2) showStep(step+1);
    else finish();
  } else if (form.id==='save') storeLocal(form);
  else if (form.id==='unlock') unlock(form);
});

document.addEventListener('click',e=>{
  const button=e.target.closest('[data-action]');
  if (!button || busy) return;
  if(mailBusy||libraryBusy){e.preventDefault();return;}
  const action=button.dataset.action;
  if(admissionAction(action,button))return;
  if(dailyAction(action,button))return;
  if(action==='nav') {
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
  }
  if(['edit','delete'].includes(action)&&(running||chatPending)){toast('Wait for your AI response before editing your profile.');return;}
  if(journalAction(action,button)||deskAction(action,button)||scheduleAction(action,button)||campusAction(action,button))return;
  if(fileAction(action,button)||mailAction(action)||roadAction(action,button)||interviewAction(action,button))return;
  if(gradeAction(action,button)||feedAction(action,button)||studyAction(action,button))return;
  if(roomAction(action,button)||reviewAction(action)||pageAction(action,button))return;
  switch(action) {
    case 'step':
      if (Number(button.dataset.index)>step && !validate()) return;
      capture(); showStep(Number(button.dataset.index)); break;
    case 'back': capture(); showStep(step-1); break;
    case 'help': case 'privacy': info(action); break;
    case 'resume': navigate('resume'); break;
    case 'close': if($('#mail-form')?.id==='mail-form')rememberLetter(); dialog.close(); break;
    case 'visibility': {
      const field=button.previousElementSibling;
      const show=field.type==='password';
      field.type=show?'text':'password';
      button.setAttribute('aria-label',show?'Hide password':'Show password');
      button.innerHTML=icon(show?'hidden':'eye',19);
      break;
    }
    case 'signin': signIn(); break;
    case 'newGuest': guest=true; draft=fresh(); showStep(0); break;
    case 'guest': guest=true; dialog.close(); finish(); break;
    case 'saveLater': savePrompt(false); break;
    case 'edit': draft=structuredClone(profile); editing=true; showStep(0); break;
    case 'cancel': draft=structuredClone(profile); dashboard(); break;
    case 'out':
      if(guest){
        modal('End guest session?',`<p>This clears this session’s profile, files, messages and study progress. Any saved profile will stay on this device.</p>
          <div class="buttons"><button class="secondary" data-action="close">Cancel</button>
          <button class="primary danger" data-action="confirmGuestEnd">End guest session</button></div>`);
        dialog.querySelector('[data-action=close].secondary')?.focus();
      }else if(locked)signIn();
      break;
    case 'confirmGuestEnd':
      if(!guest||!dialog.open)break;
      try{forgetGuest();}catch{toast('Unable to clear guest storage. Please retry.');break;}
      dialog.close();
      if(locked)signIn();
      else {resetPages();draft=fresh();profile=null;guest=false;showStep(0);}
      break;
    case 'retry': boot(); break;
    case 'intro':
      showLoader('Getting GradTwin ready…');
      splashTimer=setTimeout(reveal,940);break;
    case 'delete':
      modal('Delete your profile?',`<p>This permanently removes your saved GradTwin profile and all your answers.</p>
      <p role="alert" class="error" hidden></p><div class="buttons"><button type="button" class="secondary" data-action="close">Cancel</button>
      <button type="button" class="primary danger" data-action="remove">Delete profile</button></div>`);
      break;
    case 'remove': clearProfile(); break;
  }
});
dialog.addEventListener('cancel',e=>{if(busy||mailBusy||libraryBusy) e.preventDefault();});
dialog.addEventListener('close',()=>{if(!dialog.open){endTour();leaveStudy();releasePreview();mailVersion++;mapRequest++;dialog.replaceChildren();}});
boot();
