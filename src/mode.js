// Study mode shares the main conversation, timer and sound controls.
let inStudy=false,studyDraft='',studyTopic='',purrDesk=null,catFrame=0;
function resetStudy(){
  if(inStudy){leaveStudy();dialog.close();}
  studyDraft=studyTopic='';
}
function leaveStudy(){
  if(!inStudy)return;
  inStudy=false;
  if(catFrame)window.cancelAnimationFrame(catFrame);
  catFrame=0;
  stopPurr();
  $('[data-action="studyMode"]')?.setAttribute('aria-pressed','false');
}
function openStudy(subject=''){
  if(inStudy)return;
  inStudy=true;
  if(subject){
    studyTopic=subject;
    studyDraft='Quiz me on '+subject+'. Ask one question at a time and explain any mistakes.';
  }
  $('[data-action="studyMode"]')?.setAttribute('aria-pressed','true');
  modal('Study mode',`<section class="study-mode">
    <header class="row"><span>${icon(profile.work.theme==='day'?'sun':'moon',20)} Study mode</span>
    <button class="leave-mode" data-action="close">Exit study mode ${icon('close',17)}</button></header>
    <div class="mode-body" id="study-tools">
      <div class="quiet-desk">
        <label class="study-focus"><span class="sr">Study topic for your log</span>
          <input id="study-topic" maxlength="110" value="${esc(room.topic||studyTopic)}" placeholder="What are you studying?">${icon('edit',16)}</label>
        ${sessionMarkup()}
        <div class="cat-shelf" role="img" aria-label="A little ginger cat walks along the desk, sits down and purrs.">
          <div class="cat-space"><svg id="desk-cat" viewBox="0 0 160 116" aria-hidden="true">${tabbyPose(0,1)}</svg></div>
          <span class="notebooks"></span>
        </div>
        ${audioControls()}
        <div id="study-progress">${studySummary()}</div>
      </div>
      <div class="tutor-pad">
        <div class="row"><h3>${icon('quill',21)} TOBULUS</h3><small>Study partner</small></div>
        <div id="mode-log" aria-live="polite" role="log"></div>
        <div class="mode-prompts">${['Quiz me','Explain it','Practice card'].map((t,i)=>`<button data-action="studyPrompt" data-index="${i}">${t}</button>`).join('')}</div>
        <form id="mode-form"><textarea id="mode-text" aria-label="Ask TOBULUS" rows="2" maxlength="16000" placeholder="Ask about a topic or paste a problem…">${esc(studyDraft)}</textarea>
          <button class="primary" aria-label="Send to TOBULUS">${icon('send',19)}</button></form>
        <small id="mode-note" role="status"></small>
      </div>
    </div><div id="study-journal" hidden></div>
  </section>`);
  syncRoom();syncStudy();animateCat();
}
function syncStudy(){
  if(!inStudy||!dialog.open)return;
  const log=$('#mode-log'),input=$('#mode-text');
  const messages=profile.work.messages;
  log.innerHTML=messages.map(({role,content})=>`<div class="bubble ${role}"><b>${role==='user'?'You':'TOBULUS'}</b><div>${readable(content)}</div></div>`).join('')+
    (chatPending?`<div class="bubble user">${esc(chatPending)}</div><div class="thinking">TOBULUS is thinking…</div>`:
    !messages.length?`<div class="mode-hello"><h4>Ready when you are</h4><p>${studyTopic?'Try explaining '+esc(studyTopic)+' from memory. Where did you get stuck?':'Give me one hard problem. We can work through it together, one step at a time.'}</p></div>`:'');
  log.scrollTop=log.scrollHeight;
  input.value=studyDraft;
  input.disabled=$('#mode-form button').disabled=!!chatPending;
  $('#mode-note').textContent=chatError||(isFile()?'Preview · Practice cards work here. Live chat needs the GradTwin server.':'Shares your TOBULUS conversation. Shift + Enter adds a line.');
}
function studyUnavailable(){
  $('#mode-note').textContent='Live chat needs a configured GradTwin server. Your draft is here. Try a practice card while you study.';
}
function studyAction(action,button){
  switch(action){
    case 'studyMode':openStudy();break;
    case 'close':if(!inStudy)return false;leaveStudy();dialog.close();break;
    case 'purr':if(purrDesk)stopPurr();else startPurr();break;
    case 'studyPrompt':{
      if(chatPending)break;
      const index=+button.dataset.index;
      const topic=studyTopic||profile.major;
      if(index===2){
        const list=currentDeck()[2];
        if(!list.length){leaveStudy();deckBuilder(studyTopic);break;}
        const c=currentFlashcard();
        showAnswer=false;
        cardNumber=(cardNumber+1)%list.length;
        $('#mode-log').innerHTML=`<div class="mode-hello"><small>${esc(currentDeck()[1])} · Practice</small><h4>${esc(c[0])}</h4>
          <details><summary>Check your answer</summary><p>${esc(c[1])}</p></details>
          <button class="inline" data-action="returnChat">Back to chat</button></div>`;
        updateReview();break;
      }
      studyDraft=index?'Explain '+topic+' with a worked example and a question I can try.':'Quiz me on '+topic+'. Start with one question and wait for my answer.';
      syncStudy();$('#mode-text').focus();break;
    }
    case 'returnChat':syncStudy();break;
    default:return false;
  }
  return true;
}

// A quiet, loopable vibration with slow breaths, a pulsed low tone and filtered noise.
function purrLoop(ctx){
  const rate=ctx.sampleRate,buffer=ctx.createBuffer(1,rate*6,rate),samples=buffer.getChannelData(0);
  let noise=0;
  for(let i=0;i<samples.length;i++){
    const t=i/rate,tau=2*Math.PI;
    const breath=Math.sin(tau*t/3);
    const beat=tau*25*t+2*breath;
    noise=.95*noise+.05*(Math.random()*2-1);
    const rumble=.27*Math.sin(beat*3)+.15*Math.sin(beat*4)+.06*Math.sin(beat*6)+noise*.8;
    samples[i]=rumble*(.56+.44*Math.cos(beat))*(.35+.65*Math.abs(breath));
  }
  return buffer;
}
async function startPurr(){
  const Audio=window.AudioContext||window.webkitAudioContext;
  try{
    const ctx=new Audio();
    purrDesk=ctx;
    const source=ctx.createBufferSource(),volume=ctx.createGain();
    source.buffer=purrLoop(ctx);source.loop=true;
    volume.gain.value=.19;
    source.connect(volume);volume.connect(ctx.destination);source.start();
    await ctx.resume();
    if(ctx!==purrDesk||!inStudy)return;
    $('#purr').setAttribute('aria-pressed','true');
    $('#purr').textContent='Purr sound on';
    $('#sound-note').textContent='';
  }catch{
    stopPurr();
    if(inStudy)$('#sound-note').textContent='Purr audio is unavailable in this browser.';
  }
}
function stopPurr(){
  if(purrDesk){purrDesk.close().catch(()=>{});purrDesk=null;}
  if($('#purr')){$('#purr').setAttribute('aria-pressed','false');$('#purr').textContent='Purr sound off';}
}

// The tabby shifts its hips down, bends the rear legs and curls its tail as it sits.
function tabbyPose(t,sit){
  const walk=1-sit,phase=2*Math.PI*t*1.6;
  const bounce=1.7*Math.cos(phase*2)*walk+Math.sin(t*4)*sit;
  const hipX=51+sit*20,hipY=68+sit*17+bounce;
  const neckX=101+sit*4,neckY=64-sit*8+bounce;
  const headY=neckY-20+Math.sin(t*3);
  const leg=(front,far)=>{
    const a=phase+(far?Math.PI:0)+(front?0:Math.PI*.72);
    const x=(front?neckX:hipX)+(far?6:-6),y=(front?neckY:hipY)+6;
    const px=x+walk*10*Math.cos(a)+(front?2:4+sit*9);
    const py=104-walk*8*Math.max(0,Math.sin(a))-(far?3:0);
    const knee=x+(front?-5:9)+walk*5*Math.cos(a);
    const color=far?'#ba694a':'#ee9858';
    return `<path d="M${x} ${y} Q${knee} ${(y+py)/2} ${px} ${py-2}" stroke="${color}" stroke-width="13" fill="none"/>
      <ellipse cx="${px+1.5}" cy="${py}" rx="8" ry="5" fill="${far?'#e4b58d':'#fff1d6'}"/>`;
  };
  const tip=20+sit*13+Math.sin(t*3)*5;
  const tail=`M${hipX-7} ${hipY} C${6+sit*26} ${hipY+10},${36-sit*21} ${15+sit*89},${tip} ${22+sit*73+Math.sin(t*4)*4}`;
  const sleepy=sit>.65||t%3.6>3.44;
  return `<g stroke-linecap="round" stroke-linejoin="round">
    <ellipse cx="80" cy="109" rx="59" ry="5" fill="#180e27" opacity=".48"/>
    <path d="${tail}" stroke="#e68b50" stroke-width="13" fill="none"/>
    <path d="${tail}" stroke="#ae5f42" stroke-width="12" stroke-dasharray="2 16" fill="none"/>
    <circle cx="${tip}" cy="${22+sit*73+Math.sin(t*4)*4}" r="7" fill="#fff1d6"/>
    ${leg(false,true)}${leg(true,true)}
    <path d="M${hipX} ${hipY} L${neckX} ${neckY}" stroke="#f3a35c" stroke-width="43"/>
    <path d="M${hipX+8} ${hipY+11} L${neckX} ${neckY+9}" stroke="#ffe9be" stroke-width="17"/>
    <ellipse cx="${hipX}" cy="${hipY+2}" rx="20" ry="21" fill="#ef9752"/>
    <path d="M${hipX-8} ${hipY-15} l8 7 m3 -10 5 7" stroke="#c77043" stroke-width="5"/>
    ${leg(false,false)}${leg(true,false)}
    <g transform="translate(${neckX+4} ${headY}) rotate(${sit*-6+Math.sin(t*3)*2})">
      <path d="M-16 23 Q0 32 17 22" fill="none" stroke="#77bfb0" stroke-width="6"/>
      <circle cy="29" r="4" fill="#ffda74"/>
      <path d="M-27 -3 L-27 -28 Q-27 -33 -22 -30 L-5 -19 Q1 -21 8 -19 L23 -30 Q28 -34 28 -27 L28 -1" fill="#f4a55c"/>
      <path d="M-22 -7 L-23 -24 L-9 -14 M12 -14 L23 -24 L23 -5" fill="#d36d60"/>
      <ellipse rx="31" ry="24" cy="3" fill="#f9ac62"/>
      <path d="M-8 -17 l2 7 M1 -18 v9 M10 -17 l-2 7" stroke="#c66e44" stroke-width="4"/>
      <ellipse cy="13" rx="19" ry="12" fill="#fff1d4"/>
      <g stroke="#493049" stroke-width="2.8" fill="none">${sleepy?'<path d="M-17 3q5 5 10 0 M8 3q5 5 10 0"/>':'<path d="M-11 1v5 M13 1v5" stroke-width="4"/>'}
      <path d="M-5 13 Q-2 16 1 11 Q4 16 7 13" stroke-width="1.5"/></g>
      <path d="M-2 9 H4 L1 12Z" fill="#ab5658" stroke="#ab5658"/>
      <path d="M-19 10 l-16 -2 M-18 13 l-15 4 M21 10 l15 -2 M20 14 l14 4" stroke="#865353" stroke-width="1.4"/>
    </g>
    ${sit>.7?`<g transform="translate(60 ${27+4*Math.sin(t*3)})" fill="#ffbaad">
      <path d="M0 0 C-11 -8 -15 4 0 12 C15 4 11 -8 0 0Z"/>
      <path d="M-15 14 q-4 5 0 10 m-6 -12 q-6 7 0 15" stroke="#ffc899" stroke-width="2" fill="none"/></g>`:''}
  </g>`;
}
function animateCat(){
  if(!window.requestAnimationFrame||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
  const svg=$('#desk-cat');
  let start,last=-100;
  function frame(now){
    if(!inStudy||!dialog.open)return;
    catFrame=window.requestAnimationFrame(frame);
    if(now-last<40||svg.closest?.('[hidden]'))return;
    start??=now;last=now;
    const t=(now-start)/1000,cycle=t%14,back=t%28>=14;
    const ease=x=>x*x*(3-2*x);
    const travel=ease(Math.min(1,cycle/5));
    const sit=ease(Math.max(0,Math.min(1,(cycle-4.55)*1.45,(14-cycle)*1.45)));
    svg.style.left=((back?1-travel:travel)*100)+'%';
    svg.style.transform=back?'scaleX(-1)':'none';
    svg.innerHTML=tabbyPose(t,sit);
  }
  catFrame=window.requestAnimationFrame(frame);
}
