// Home review deck. Built-in cards are read-only. Student cards stay in the profile.
const courseCards=[
  ['What is overfitting?', 'A model learns the training examples too closely and performs poorly on new examples.'],
  ['Why keep a test set separate?', 'It lets you assess the final model on examples it did not use for training or tuning.'],
  ['What does precision measure?', 'Of the examples a classifier marked positive, what fraction were actually positive?'],
  ['What does recall measure?', 'Of all actual positives, what fraction did the classifier correctly identify?'],
  ['What is a learning rate?', 'It scales the update made to model parameters at each optimization step.']
];
const studyFamilies=[
  ['art','Art and design',/\b(?:art|arts|artist|painting|visual communication|graphic design|illustration|sculpture|animation|photography|design|bfa)\b|美术|艺术|设计|绘画/i,[
    ['How can negative space help you draw a chair?','Draw the shapes between the legs and the back slats. Comparing those gaps makes errors in angle and proportion easier to spot.'],
    ['What does value mean in a painting?','How light or dark an area appears. A grayscale thumbnail helps you compare values without the distraction of hue.'],
    ['A poster loses its headline in grayscale. What would you test first?','Increase the light and dark contrast between the letters and their background. Then check a small grayscale copy again.'],
    ['How do hue and saturation differ?','Hue describes the color family, such as blue. Saturation describes how vivid or muted the color appears.'],
    ['How can a small shape balance a large one?','A small high-contrast shape can carry enough visual weight to balance a larger muted area on the other side.'],
    ['What does a vanishing point represent?','In linear perspective it is the point where the projections of parallel lines running away in the same direction appear to meet.'],
    ['Where is the horizon line in a one-point perspective drawing?','At the viewer’s eye level. The vanishing point for horizontal lines receding straight ahead sits on it.'],
    ['What is the difference between contour and gesture drawings?','Contour follows edges and boundaries. Gesture captures action, weight and the direction of a pose.'],
    ['How could you suggest distance without changing object size?','Reduce contrast and edge detail in the background or overlap shapes so one appears behind another.'],
    ['Why make several thumbnails before a finished illustration?','Small, quick sketches let you compare crops, value groups and focal points before committing to details.'],
    ['What is the difference between a cast shadow and a form shadow?','An object casts a shadow onto a surface by blocking light. A form shadow appears where the object’s own surface turns away from the light.'],
    ['How can an artist create visual rhythm?','Repeat a shape, color or interval, then vary the spacing or scale to change the pace.'],
    ['How is implied texture different from actual texture?','Implied texture is the appearance of a surface created with marks. Actual texture is physically present in the material.'],
    ['A viewer reads the caption before the title. Which design principle would you revisit?','Visual hierarchy. Test the relative scale, contrast and placement of the two pieces of text.'],
    ['How would you turn “this image feels tense” into a supported critique?','Point to observable choices such as tight cropping or opposing diagonals, then explain how they create that effect.']
  ]],
  ['nursing','Nursing and patient communication',/nurs|medicine|medical|midwi|clinical|health science|mbbs|护理|医学|助产/i,[
    ['What distinguishes an observation from an interpretation in a nursing note?','An observation reports what someone saw, heard or measured. An interpretation proposes what it might mean. Keep the two distinct.'],
    ['What is an example of a subjective report?','“I feel tired today” is the speaker’s account of their experience. Attribute the statement to the speaker.'],
    ['What is the purpose of a structured handover?','It gives the next team member a concise picture of the situation, relevant background, outstanding work and responsibility.'],
    ['Rewrite “the patient was difficult” using observable language.','For example, “The patient declined the interview and asked to speak later.” Describe the specific words or behavior without a judgment.'],
    ['What makes a question open-ended?','It invites a description in the person’s own words. “What would you like us to understand?” is one example.'],
    ['How does teach-back check communication?','The listener explains the information in their own words. Gaps tell the speaker what to explain more clearly.'],
    ['How can reflective listening check your understanding?','Paraphrase what you heard and invite correction. For example, “It sounds like the timing worries you. Have I understood?”'],
    ['What makes a fictional classroom case safer to share than a real note?','An invented example can illustrate the same communication problem without including a real person’s identifiers or distinctive details.'],
    ['What does person-centered communication begin with?','Ask what matters to the person, how they prefer to be addressed and what they want to discuss.'],
    ['Why record the time of an observation?','It places the observation in sequence and lets another reader distinguish earlier information from a later change.'],
    ['What is closed-loop communication in a team?','The receiver repeats the message and the sender confirms or corrects it, making misunderstandings visible.'],
    ['How would you identify the source of a statement from a relative?','Attribute it explicitly, for example, “The person’s sister reports …” so a reader can distinguish it from your own observation.'],
    ['Why can a leading question distort an interview?','It suggests a preferred answer. “How was your night?” leaves more room for an accurate account than “You slept well, right?”'],
    ['What makes an outstanding task clear at handover?','State the action, who owns it, the agreed timing and how completion will be communicated.'],
    ['How can you check that a handover note is concise?','Ask what the next person needs to understand and do. Remove repetition while retaining the source, timing and unresolved questions.']
  ]],
  ['ai','Machine learning',/artificial intellig|intelleg|machine learning|data science|\bai\b|人工智能|机器学习|数据科学/i,[...courseCards,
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
  ['cs','Computer science',/computer|software|programming|informatics|information (?:technology|systems)|\b(?:cs|cse|it)\b|计算机|软件|信息技术/i,[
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
  ['business','Business and management',/business|finance|econom|commerce|account|management|marketing|entrepreneur|\b(?:mba|bba)\b|商科|工商管理|经济|会计|金融/i,[
    ['How does contribution margin per unit help calculate break-even volume?','Subtract variable cost per unit from price. Divide fixed costs by that contribution margin and round up to whole units.'],
    ['A print sells for 12 and costs 7 to produce. How much does one sale contribute toward fixed costs?','5 per print. Subtract 7 in variable costs from the selling price of 12.'],
    ['A club spends 100 on setup and earns 5 per ticket after variable costs. How many sales cover setup?','20 tickets. Each contributes 5 toward the 100 setup cost.'],
    ['How do fixed and variable costs differ?','Within a relevant range, total fixed cost stays constant while total variable cost changes with output.'],
    ['How can a profitable business run short of cash?','A sale can count as revenue before the customer pays. Bills can fall due before the cash arrives.'],
    ['What is opportunity cost?','The value of the best alternative given up when choosing one option.'],
    ['How do revenue and profit differ?','Revenue is earned from sales. Profit is the amount remaining after the relevant expenses are deducted.'],
    ['What does a customer segment describe?','A group of customers with shared needs or behaviors that matter to a particular product or service.'],
    ['What makes a value proposition specific?','It identifies whose problem the product solves, the benefit delivered and why that matters compared with other choices.'],
    ['In a SWOT analysis, where would a new competitor belong?','Under threats. Competition is an external condition, while strengths and weaknesses refer to internal factors.'],
    ['How does primary market research differ from secondary research?','Primary research collects new data for the current question. Secondary research uses information already collected.'],
    ['A shop gets 25 orders from 500 visits. What is its order conversion rate?','25 divided by 500 equals 0.05, or 5%.'],
    ['What does inventory turnover describe?','How often average inventory is sold and replaced in a period. A common measure divides cost of goods sold by average inventory at cost.'],
    ['Why separate a sunk cost from a future project decision?','An unrecoverable past expense is the same under each future choice. Compare the benefits and costs that can still change.'],
    ['What does a bottleneck do to a production line?','It limits the overall rate of output. Making another step faster may only increase work waiting at the bottleneck.']
  ]],
  ['engineering','Engineering fundamentals',/engineer|mechanical|electrical|civil eng|mechatronic|robotic|工程|机械|电气/i,[
    ['How can dimensional analysis reveal a mistake in an engineering equation?','Every term being added and both sides of an equality need compatible dimensions. A mismatch exposes an error.'],
    ['Convert 2.5 metres to millimetres.','2,500 mm. One metre contains 1,000 millimetres.'],
    ['A model uses area in square metres. How many square metres is 100 square centimetres?','0.01 m². The conversion factor for length must be squared.'],
    ['What distinguishes a vector from a scalar?','A vector has magnitude and direction. A scalar has magnitude alone. Velocity is a vector and speed is a scalar.'],
    ['Why define a system boundary before writing a balance?','It identifies what is inside the system and which flows cross into or out of it.'],
    ['What is a free-body diagram?','An isolated sketch of a chosen body showing the external forces and moments acting on it.'],
    ['What does static equilibrium require for a rigid body?','Zero net force and zero net moment, with the body at rest.'],
    ['How do stress and strain differ?','Average normal stress is axial force divided by cross-sectional area. Engineering normal strain is change in length divided by original length.'],
    ['How do accuracy and precision differ?','Accuracy is closeness to a reference value. Precision is agreement among repeated measurements.'],
    ['What does a tolerance of 10 ± 0.2 mm permit?','Dimensions from 9.8 to 10.2 mm, inclusive.'],
    ['How do power and energy relate?','Power is the rate of energy transfer. One watt is one joule per second.'],
    ['What is the efficiency of a system that delivers 80 J from 100 J of input?','80%. Divide useful output energy by input energy and multiply by 100.'],
    ['Why test a model at a limiting case?','An input with a known outcome can expose a sign, scale or assumption error even when the equation has consistent units.'],
    ['What separates a design constraint from an objective?','A constraint sets a condition a design must meet. An objective describes what to improve among feasible designs.'],
    ['How do verification and validation differ in design?','Verification checks the stated specifications. Validation checks whether the design meets the intended user need.']
  ]]
];
let deck='',cardNumber=0,showAnswer=false;
function resetReview(){
  deck='';cardNumber=0;showAnswer=false;
}
// Prefer an immediate subject deck. New subjects can use Kimi without sharing student records.
function seededSubject(major){
  const exact=studyFamilies.find(([, ,pattern])=>pattern.test(major));
  if(!exact)return null;
  const [key,label,,cards]=exact;
  return [key,label,cards];
}
let generatedSubject=null;
function subjectPrompts(){
  const {major,work}=profile;
  const subject=work.grades.subjects[0]?.name||work.tasks.find(t=>t.kind==='Class')?.title||major;
  return ['practice',subject+' · Course prompts',[
    ['Which two terms from '+subject+' are easily confused?','Define both using your course materials. Give an example that fits one definition and fails the other.'],
    ['What evidence would change a conclusion from your latest '+subject+' class?','Name the claim, the evidence behind it and an observation that would make you revise it.'],
    ['Where could a method from '+subject+' give a misleading result?','Describe the method, an assumption it depends on and a case where that assumption breaks.']
  ]];
}
function validSubjectCards(cards){
  return Array.isArray(cards)&&cards.length>0&&cards.length<=15&&cards.every(c=>Array.isArray(c)&&c.length===2&&
    c.every((s,i)=>typeof s==='string'&&s.trim()&&s.length<=(i?500:160)))&&new Set(cards.map(c=>c[0].toLowerCase())).size===cards.length;
}
function prepareSubject(){
  const {major,year,work}=profile;
  const id=sourceHash(JSON.stringify([major.toLowerCase(),year]));
  if(generatedSubject?.id===id)return;
  generatedSubject=null;
  if(seededSubject(major))return;
  const cacheKey='gradtwin.subject.v1.'+id;
  const state=generatedSubject={id,major,cards:null};
  try{
    const saved=JSON.parse(localStorage.getItem(cacheKey));
    if(saved?.saved>Date.now()-30*86400000&&validSubjectCards(saved.cards)){state.cards=saved.cards;return;}
  }catch{}
  if(!work.daily||isFile()||!window.location)return;
  state.ready=askKimi({activity:'flashcards',count:15,brief:JSON.stringify({topic:major,year})}).then(({data})=>{
    if(generatedSubject!==state||!validSubjectCards(data?.cards))return;
    state.cards=data.cards;
    try{localStorage.setItem(cacheKey,JSON.stringify({saved:Date.now(),cards:state.cards}));}catch{}
    if(!deck&&!showAnswer)cardNumber=cardQueue(state.cards,work.recalls)[0]?.i??0;
    else if(showAnswer&&!deck)deck='practice';
    updateReview();
  }).catch(()=>{});
}
function reviewChoices(){
  const {major,work}=profile;
  const subject=seededSubject(major);
  const list=subject?[subject]:[subjectPrompts()];
  if(!subject&&generatedSubject?.major===major&&generatedSubject.cards)list.unshift(['generated',major+' · TOBULUS',generatedSubject.cards]);
  if(subject?.[0]==='ai')list.push(seededSubject('Computer science'));
  if(subject?.[0]==='cs')list.push(seededSubject('Machine learning'));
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

