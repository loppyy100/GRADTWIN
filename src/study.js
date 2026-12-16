// Example material belongs only to the downloadable demo.
const courseCards=[
  ['What is overfitting?', 'A model learns the training examples too closely and performs poorly on new examples.'],
  ['Why keep a test set separate?', 'It lets you assess the final model on examples it did not use for training or tuning.'],
  ['What does precision measure?', 'Of the examples a classifier marked positive, what fraction were actually positive?'],
  ['What does recall measure?', 'Of all actual positives, what fraction did the classifier correctly identify?'],
  ['What is a learning rate?', 'It scales the update made to model parameters at each optimization step.']
];
const offlineExamples=[
  ['ai','Machine learning · Example',[...courseCards,
    ['How does a validation set differ from a test set?','Validation guides choices such as model settings. An untouched test set estimates final performance.'],
    ['Why can 99% accuracy be misleading?','If 99% of examples have one label, always predicting that label reaches 99% accuracy while missing every minority example.'],
    ['What is data leakage?','Information unavailable at prediction time influences training or evaluation, making performance appear better than it should.'],
    ['When should a scaler learn its mean and standard deviation?','Fit it on the training split, then reuse those values on validation and test examples.'],
    ['What does a confusion matrix compare?','It counts predictions by actual class and predicted class, exposing which classes the model confuses.'],
    ['What is a baseline model for?','A simple reference, such as a majority-class predictor, shows whether a more complex approach improves the chosen metric.'],
    ['How does regularization discourage overfitting?','It limits model complexity, for instance by adding a penalty for large weights to the training objective.'],
    ['Why might a time series require a chronological split?','Training on later records can leak future patterns into the evaluation. Forecasting tests should mimic predicting unseen future periods.'],
    ['How do classification and regression outputs differ?','Classification predicts categories or their probabilities. Regression estimates numerical quantities.'],
    ['What does one epoch mean in training?','One pass over the training examples, often divided into several batches.']
  ]],
  ['cs','Computer science · Example',[
    ['Why does binary search need sorted data?','The ordering lets each comparison eliminate the half that cannot contain the target.'],
    ['Which element leaves a queue first?','The earliest element still waiting. A queue follows first in, first out.'],
    ['Push A and B onto a stack, pop once, then push C. What is on top?','C. The pop removed B, leaving A below C.'],
    ['What stops a recursive function from calling itself forever?','A reachable base case and recursive steps that move the input toward that case.'],
    ['What does O(n) say about an algorithm?','For sufficiently large inputs the work is bounded above by a constant times the input size.'],
    ['What is a hash collision?','Two different keys map to the same bucket. A hash table must still distinguish them, for example by checking the stored keys.'],
    ['How do a primary key and a foreign key differ?','A primary key identifies a row in its table. A foreign key refers to a candidate key, often the primary key of another table.'],
    ['What does an inner join return?','Pairs of rows that satisfy the join condition. A row without a match contributes no result.'],
    ['Why mark visited vertices during graph traversal?','It avoids repeated work and prevents a cycle from causing an endless traversal.'],
    ['Which traversal finds shortest paths by edge count in an unweighted graph?','Breadth-first search visits vertices in increasing distance from the start.'],
    ['What is an off-by-one error for a zero-indexed array of length n?','Using n as a valid index. The final valid index is n − 1 for a nonempty array.'],
    ['How many bits are in a byte on standard modern systems?','Eight bits, giving 256 possible byte values.'],
    ['Why test an empty list as well as a one-item list?','The empty case catches assumptions that an element exists. A single item tests a boundary with no neighboring elements.'],
    ['What makes a function pure?','Its result depends only on its inputs and it causes no externally observable side effects.'],
    ['What is the time cost of scanning an unsorted array for an absent key?','Linear in the number of elements. You must check every entry to establish absence.']
  ]],
];
let deck='',cardNumber=0,showAnswer=false;
function resetReview(){
  deck='';cardNumber=0;showAnswer=false;
}
let generatedSubject=null;
function studyContext(){
  const {major,year,duration,goals,role}=profile;
  const courses=courseNames().slice(0,48);
  return {major,year,duration,role,courses,goals:goals.map(k=>focuses[k][0]).sort()};
}
function subjectPrompts(){
  const {major,work}=profile;
  const subject=work.grades.subjects[0]?.name||work.tasks.find(t=>t.kind==='Class')?.title||major;
  return ['practice',subject+' · Local practice',[
    ['Which two terms from '+subject+' are easily confused?','Define both using your course materials. Give an example that fits one definition and fails the other.'],
    ['What evidence would change a conclusion from your latest '+subject+' class?','Name the claim, the evidence behind it and an observation that would make you revise it.'],
    ['Where could a method from '+subject+' give a misleading result?','Describe the method, an assumption it depends on and a case where that assumption breaks.']
  ]];
}
function activeGuidance(){
  return generatedSubject?.work===profile?.work?generatedSubject?.guide:null;
}
function guideOrigin(){
  return generatedSubject?.guideCached?'Cached':'Live';
}
function guidanceLine(field){
  const guide=activeGuidance();
  const note=field==='career'?guide?.careers[0]?.reasons:guide?.[field];
  if(!note)return '';
  const label=field==='career'?guide.careers[0].role:field==='interview'?'Warm-up':field==='resume'?'Evidence to collect':'Study suggestion';
  return `<small>Kimi · ${guideOrigin()} · ${esc(label)}</small><p>${esc(note)}</p>`;
}
function guidanceSlot(field){
  return `<div data-guidance="${field}">${guidanceLine(field)}</div>`;
}
function prepareGuidance(state,context,load=false){
  if(state.guide||state.guiding)return;
  const {id,work,enabled}=state;
  const years=Number(profile.duration)-Number(profile.year)+1;
  const cache=work.guidance;
  if(cache?.id===id&&cache.saved>Date.now()-sourceLifetime&&cache.saved<=Date.now()){
    state.guide=checkedGuidance(cache.data,years);
    if(state.guide){state.guideCached=true;return;}
  }
  delete work.guidance;
  if(!enabled||!load)return;
  const brief=JSON.stringify({...context,school:profile.school,country:profile.country});
  state.guiding=askKimi({activity:'guidance',brief,years}).then(({data,cached,checkedAt})=>{
    if(generatedSubject!==state||profile?.work!==work||!work.daily)return;
    const guide=checkedGuidance(data,years);
    if(!guide)return;
    state.guide=guide;state.guideCached=!!cached;
    work.guidance={id,saved:sourceTime(checkedAt),data:guide};
    persist();
    if(editing)return;
    broadenJobs(deskSources);
    // Update only the read-only suggestions. Leave open forms and drafts intact.
    for(const slot of document.querySelectorAll('[data-guidance]'))slot.innerHTML=guidanceLine(slot.dataset.guidance);
    if(route==='roadmap'&&!roadRequest&&!dialog.open)render();
    if(route==='home')drawFeed();
  }).catch(()=>{});
}
function prepareSubject(retry=false){
  if(!profile?.work||editing)return;
  const {school,country,work}=profile,context=studyContext();
  const id=sourceHash(JSON.stringify([country,school,context]));
  const enabled=!!(work.daily&&!isFile()&&window.location);
  const old=generatedSubject;
  if(old?.work===work&&old.id===id&&old.enabled===enabled&&(!retry||old.pending||old.cards))return;
  if(old?.id!==id&&['generated','practice'].includes(deck))resetReview();
  const state=generatedSubject={id,work,enabled,cards:null};
  prepareGuidance(state,context);
  const cache=work.studyCache;
  if(cache?.id===id&&cache.saved>Date.now()-sourceLifetime&&cache.saved<=Date.now()&&validSubjectCards(cache.cards)){
    state.cards=cache.cards;state.cached=true;return;
  }
  delete work.studyCache;
  if(!enabled)return;
  state.pending=true;
  state.ready=askKimi({activity:'flashcards',count:20,brief:JSON.stringify(context),country,school}).then(({data,cached,checkedAt})=>{
    if(generatedSubject!==state||profile?.work!==work||!work.daily||!validSubjectCards(data?.cards))return;
    // Keep the current question stable if a student has already started reviewing it.
    if(showAnswer&&!deck)deck=currentDeck()[0];
    state.cards=data.cards;state.cached=!!cached;
    work.studyCache={id,saved:sourceTime(checkedAt),cards:state.cards};
    if(!deck)cardNumber=cardQueue(state.cards,work.recalls)[0]?.i??0;
    persist();
  }).catch(()=>{}).finally(()=>{
    state.pending=false;
    if(generatedSubject===state&&!editing)updateReview();
  });
}
function reviewChoices(){
  const {major,work}=profile,state=generatedSubject;
  const list=sampleMode&&isFile()?[...offlineExamples]:[subjectPrompts()];
  if(state?.work===work&&state.cards)list.unshift(['generated',major+' · Kimi · '+(state.cached?'Cached':'Live'),state.cards]);
  work.decks?.forEach((d,i)=>list.push(['saved-'+i,d.name,d.cards]));
  if(work.cards.length)list.push(['mine','My cards',work.cards]);
  return list;
}
function currentDeck(){
  const decks=reviewChoices();
  return decks.find(x=>x[0]===deck)||decks[0];
}
function currentFlashcard(){
  const cards=currentDeck()[2];
  return cards[cardNumber%cards.length];
}
// Key the schedule to content so that a revised answer starts fresh.
function recallKey(card){
  let n=2166136261;
  for(const ch of JSON.stringify(card))n=Math.imul(n^ch.codePointAt(0),16777619);
  return (n>>>0).toString(16);
}
function cardQueue(cards,recalls,today=dayKey()){
  const known=new Map(recalls.map(c=>[c.key,c.due]));
  return cards.map((card,i)=>({i,due:known.get(recallKey(card))||today}))
    .filter(x=>x.due<=today).sort((a,b)=>a.due.localeCompare(b.due));
}
function rateFlashcard(rating){
  if(!showAnswer)return;
  const w=profile.work,key=recallKey(currentFlashcard());
  const prior=w.recalls.find(r=>r.key===key);
  const step=rating===0?0:Math.min(6,(prior?.step||0)+rating);
  const days=[0,1,3,7,14,30,60][step];
  w.recalls=[{key,step,due:shiftDay(dayKey(),days)},...w.recalls.filter(r=>r.key!==key)].slice(0,320);
  const cards=currentDeck()[2],queue=cardQueue(cards,w.recalls);
  const next=queue.find(c=>c.i!==cardNumber);
  cardNumber=next?.i??(cardNumber+1)%cards.length;
  showAnswer=false;persist();updateReview('[data-action=cardFlip]');
  toast(days?`Review in ${days} day${days===1?'':'s'} · ${queue.length} due now`:'Kept in today’s review queue.');
}
function reviewMarkup(){
  const [key,,cards]=currentDeck();
  const [question,answer]=currentFlashcard();
  const index=cardNumber%cards.length;
  const queue=cardQueue(cards,profile.work.recalls);
  const nextDue=profile.work.recalls.find(c=>c.key===recallKey(cards[index]))?.due;
  return `<div class="row"><h2>Flashcards</h2>
    <button class="inline" data-action="cardNew">${icon('plus',16)}New card</button></div>
    <div class="deck-choice"><select id="deck-selector" aria-label="Flashcard deck">
    ${reviewChoices().map(([k,name])=>`<option value="${k}" ${k===key?'selected':''}>${esc(name)}</option>`).join('')}</select>${icon('down',16)}</div>
    ${key==='practice'?`<small role="status">${generatedSubject?.pending?'Kimi is preparing your course deck.':generatedSubject?.cards?'Your Kimi deck is ready in the deck list.':'Local prompts for your course.'} ${generatedSubject?.enabled&&!generatedSubject.pending&&!generatedSubject.cards?'<button class="inline" data-action="retrySubject">Retry Kimi</button>':''}</small>`:''}
    <button type="button" class="index-card ${showAnswer?'reverse':''}" data-action="cardFlip" aria-pressed="${showAnswer}">
      <span class="card-face" aria-live="polite">
        <small>${showAnswer?'Answer':'Question'} · ${index+1} / ${cards.length} · ${nextDue&&nextDue>dayKey()?'Due '+nextDue:queue.length+' due'}</small>
        <span class="card-content">${esc(showAnswer?answer:question)}</span>
        <span class="turn">${icon('flip',16)}${showAnswer?'Show question':'Reveal answer'}</span>
      </span></button>
    ${showAnswer?`<div class="recall-vote" role="group" aria-label="How well did you remember?"><button data-action="againCard">Again</button><button data-action="goodCard">Good</button><button data-action="easyCard">Easy</button></div>`:''}
    <div class="row card-tools">
      <button class="inline" data-action="cardAsk">${icon('spark',16)}Quiz me</button>
      ${key==='mine'?`<button class="inline" data-action="cardEdit">${icon('edit',15)}Edit</button>`:''}
      <div class="pager"><button data-action="cardPrev" aria-label="Previous flashcard" ${cards.length<2?'disabled':''}>${icon('left',17)}</button>
      <button data-action="cardNext" aria-label="Next flashcard" ${cards.length<2?'disabled':''}>${icon('right',17)}</button></div>
    </div>`;
}
function updateReview(focus){
  const slot=$('#review-deck');
  if(route!=='home'||!slot)return;
  slot.innerHTML=reviewMarkup();drawFeed();
  if(focus)slot.querySelector(focus)?.focus({preventScroll:true});
}
function cardEditor(edit){
  const [question,answer]=edit?currentFlashcard():['',''];
  modal(edit?'Edit flashcard':'New flashcard',`<form id="card-form" data-edit="${edit}" class="stack data-form">
    <label>Question<textarea name="question" rows="2" maxlength="160" required placeholder="What do you want to remember?">${esc(question)}</textarea></label>
    <label>Answer<textarea name="answer" rows="4" maxlength="500" required placeholder="Write a short answer in your own words.">${esc(answer)}</textarea></label>
    <p class="error" role="alert" hidden></p>
    <button class="primary">Save to My cards</button>
    ${edit?'<button type="button" class="remove" data-action="cardDelete">Delete card</button>':''}</form>`);
  dialog.querySelector('textarea')?.focus();
}
function saveCard(form){
  const {question,answer}=Object.fromEntries(new FormData(form));
  const cards=profile.work.cards,edit=form.dataset.edit==='true';
  if(!question.trim()||!answer.trim())return message(form.querySelector('.error'),'Enter a question and an answer.');
  if(!edit&&cards.length+profile.work.decks.reduce((n,d)=>n+d.cards.length,0)>=300)return message(form.querySelector('.error'),'Your deck is full. Delete a card before adding another.');
  if(!edit)cardNumber=cards.length;
  cards[cardNumber]=[question.trim(),answer.trim()];
  deck='mine';showAnswer=false;persist();dialog.close();
  updateReview('[data-action=cardFlip]');toast('Saved to My cards.');
}
function reviewAction(action){
  switch(action){
    case 'againCard':case 'goodCard':case 'easyCard':rateFlashcard(['againCard','goodCard','easyCard'].indexOf(action));return true;
    case 'retrySubject':prepareSubject(true);updateReview();return true;
    case 'cardNew':cardEditor(false);return true;
    case 'cardEdit':cardEditor(true);return true;
    case 'cardFlip':showAnswer=!showAnswer;break;
    case 'cardPrev':case 'cardNext':{
      const length=currentDeck()[2].length;
      cardNumber=(cardNumber+(action==='cardNext'?1:-1)+length)%length;
      showAnswer=false;break;
    }
    case 'cardAsk':{
      if(chatPending){toast('Wait for the current reply first.');return true;}
      const [question]=currentFlashcard();
      showAnswer=false;
      if(isFile()){
        updateReview();
        modal('Practice offline',`<p>${esc(question)}</p><label>Your answer<textarea rows="4" maxlength="1500"></textarea></label>
          <button class="primary" data-action="checkPractice">Check my answer</button>`);
        return true;
      }
      navigate('twin');
      submitChat('Quiz me on this card. Ask one question without hints or the answer. Wait for my attempt before giving feedback.\n\n'+question);
      return true;
    }
    case 'checkPractice':dialog.close();showAnswer=true;updateReview('.index-card');return true;
    case 'cardDelete':
      modal('Delete this flashcard?', '<p>This removes the question and answer from My cards.</p><div class="buttons"><button class="secondary" data-action="close">Cancel</button><button class="primary danger" data-action="cardRemove">Delete</button></div>');
      return true;
    case 'cardRemove':
      profile.work.cards.splice(cardNumber,1);
      dialog.close();resetReview();persist();updateReview('[data-action=cardNew]');return true;
    default:return false;
  }
  updateReview('[data-action='+action+']');return true;
}

