// Home review deck. Built-in cards are read-only. Student cards stay in the profile.
const courseCards=[
  ['What is overfitting?', 'A model learns the training examples too closely and performs poorly on new examples.'],
  ['Why keep a test set separate?', 'It lets you assess the final model on examples it did not use for training or tuning.'],
  ['What does precision measure?', 'Of the examples a classifier marked positive, what fraction were actually positive?'],
  ['What does recall measure?', 'Of all actual positives, what fraction did the classifier correctly identify?'],
  ['What is a learning rate?', 'It scales the update made to model parameters at each optimization step.']
];
const studyCards=[
  ['What is active recall?', 'Try to retrieve an idea from memory, then check your answer against your notes.'],
  ['What is a primary source?', 'Original evidence for your question, such as an interview, a letter or a research dataset.'],
  ['How can you check if you understand a concept?', 'Explain it in your own words and use it to solve a new problem. Then check your reasoning.'],
  ['What is spaced practice?', 'Revisit the same material across several study sessions, with time between them.']
];
let deck='',cardNumber=0,showAnswer=false;
function resetReview(){
  deck='';cardNumber=0;showAnswer=false;
}
function reviewChoices(){
  const list=[['study','Study skills',studyCards],['ai','Machine learning',courseCards]];
  if(/intellig|intelleg|computer|data science|\bai\b|人工智能|计算机/i.test(profile.major))list.reverse();
  if(profile.work.cards.length)list.unshift(['mine','My cards',profile.work.cards]);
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
    ${reviewChoices().map(([k,name])=>`<option value="${k}" ${k===key?'selected':''}>${name}</option>`).join('')}</select>${icon('down',16)}</div>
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
  if(!edit&&cards.length>=300)return message(form.querySelector('.error'),'Your deck is full. Delete a card before adding another.');
  if(!edit)cardNumber=cards.length;
  cards[cardNumber]=[question.trim(),answer.trim()];
  deck='mine';showAnswer=false;persist();dialog.close();
  updateReview('[data-action=cardFlip]');toast('Saved to My cards.');
}
function reviewAction(action){
  switch(action){
    case 'againCard':case 'goodCard':case 'easyCard':rateFlashcard(['againCard','goodCard','easyCard'].indexOf(action));return true;
    case 'cardNew':cardEditor(false);return true;
    case 'cardEdit':cardEditor(true);return true;
    case 'cardFlip':showAnswer=!showAnswer;break;
    case 'cardPrev':case 'cardNext':{
      const length=currentDeck()[2].length;
      cardNumber=(cardNumber+(action==='cardNext'?1:-1)+length)%length;
      showAnswer=false;break;
    }
    case 'cardAsk':{
      const [question,answer]=currentFlashcard();
      draftChat('Quiz me on the idea in this flashcard. Ask one new question, then wait for my answer before giving feedback.\n\nQuestion: '+question+'\nAnswer: '+answer);
      return true;
    }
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

