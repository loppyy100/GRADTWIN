// The countdown follows the student across pages. Only active milliseconds count.
const freshRoom=()=>({seconds:1500,duration:1500,remaining:1500000,started:0,topic:'',until:0,playing:false,music:.52,rain:.12,note:''});
const room=freshRoom();
let audioDesk=null;
function resetRoom(){
  if(audioDesk){audioDesk.context.close().catch(()=>{});audioDesk=null;}
  Object.assign(room,freshRoom());
}
function timeText(){
  return [Math.floor(room.seconds/60),room.seconds%60].map(v=>String(v).padStart(2,'0')).join(':');
}
function roomLabel(){
  return room.started?timeText()+(room.until?'':' · Paused'):'Study mode';
}
function trackIcon(){return icon(room.playing?'pause':'play',16);}
function roomMenu(){
  return `<button class="mode-toggle" data-action="studyMode" aria-haspopup="dialog" aria-pressed="${inStudy}">${icon('clock',17)}<span id="room-label">${roomLabel()}</span></button>`;
}
function sessionMarkup(){
  return `<div class="session">
    <div class="session-length" aria-label="Session length">${[5,25,50].map(n=>`<button data-action="duration" data-minutes="${n}" aria-pressed="${room.duration===n*60}">${n} min</button>`).join('')}</div>
    <div id="time-left" role="timer">${timeText()}</div>
    <div class="session-actions"><button class="primary" id="start-session" data-action="timer"></button>
      <button class="secondary" id="stop-session" data-action="stopTimer">Stop &amp; save</button></div>
    <small id="timer-note" role="status"></small>
  </div>`;
}
function audioControls(){
  return `<div class="mode-audio"><button data-action="purr" aria-pressed="false" id="purr">Purr sound off</button>
    <button data-action="radio" aria-pressed="${room.playing}">${trackIcon()} Lo-fi hip-hop</button></div>
    <details class="mixer"><summary>${icon('headphones',15)} Sound mix</summary>
    <label>${icon('music',17)}Beat<input type="range" id="music-level" min="0" max="100" value="${Math.round(room.music*100)}"></label>
    <label>${icon('rain',17)}Rain<input type="range" id="rain-level" min="0" max="100" value="${Math.round(room.rain*100)}"></label></details>
    <small id="sound-note" role="status"></small>`;
}
function syncRoom(){
  if($('#room-label'))$('#room-label').textContent=roomLabel();
  for(const button of document.querySelectorAll('[data-action="radio"]')){
    button.setAttribute('aria-label',(room.playing?'Pause':'Play')+' lo-fi hip-hop and rain');
    button.setAttribute('aria-pressed',String(room.playing));
    button.querySelector('svg').outerHTML=trackIcon();
  }
  if(!dialog.open||!$('#time-left'))return;
  $('#time-left').textContent=timeText();
  $('#start-session').textContent=room.until?'Pause':room.started?'Resume':room.seconds===0?'Start again':'Start timer';
  $('#stop-session').hidden=!room.started;
  if($('#study-topic'))$('#study-topic').disabled=!!room.started;
  $('#timer-note').textContent=room.started?(room.until?'Keep this tab open. You can leave Study mode.':'Paused time doesn’t count.'):room.note||'Finish the timer or stop early to log your time.';
  for(const btn of document.querySelectorAll('[data-action="duration"]')){
    btn.setAttribute('aria-pressed',String(+btn.dataset.minutes*60===room.duration));
    btn.disabled=!!room.started;
  }
}
function finishTimer(){
  const completed=room.remaining===0;
  room.until=0;
  const saved=recordTime();
  room.started=0;room.topic='';
  room.note=(completed?'Time’s up. ':'')+(saved||'Under one second. No time logged.');
  room.seconds=completed?0:room.duration;room.remaining=room.duration*1000;
  if(room.playing)toggleRadio();
  if(!inStudy)toast(room.note);
  syncRoom();
}
function tickSession(now=Date.now()){
  if(!room.until)return;
  room.remaining=Math.max(0,Math.min(room.remaining,room.until-now));
  room.seconds=Math.ceil(room.remaining/1000);
  if(!room.seconds){finishTimer();return;}
  if($('#room-label'))$('#room-label').textContent=timeText();
  if(dialog.open&&$('#time-left'))$('#time-left').textContent=timeText();
}
function roomAction(action,button){
  switch(action){
    case 'radio':toggleRadio();return true;
    case 'duration':
      if(room.started||![5,25,50].includes(+button.dataset.minutes))return true;
      room.duration=room.seconds=60*Number(button.dataset.minutes);
      room.remaining=room.duration*1000;room.note='';break;
    case 'timer':
      if(room.until){tickSession();room.until=0;}
      else{
        const now=Date.now();
        if(!room.started){
          room.topic=($('#study-topic')?.value?.trim()||studyTopic||'Independent study').slice(0,110);
          room.started=now;room.seconds=room.duration;room.note='';
        }
        room.until=now+room.remaining;
      }
      break;
    case 'stopTimer':
      tickSession();
      if(room.started)finishTimer();
      return true;
    default:return false;
  }
  syncRoom();return true;
}
setInterval(tickSession,1000);

function changeLevel(layer,amount){
  room[layer]=Math.max(0,Math.min(1,Number(amount)/100));
  if(audioDesk)audioDesk[layer].gain.setTargetAtTime(room[layer],audioDesk.context.currentTime,.035);
}
async function toggleRadio(){
  const Audio=window.AudioContext||window.webkitAudioContext;
  try{
    if(!audioDesk){
      const context=new Audio();
      const loops=deskLoops(context);
      audioDesk={context};
      for(const layer of ['music','rain']){
        const source=context.createBufferSource(),gain=context.createGain();
        gain.gain.value=room[layer];source.buffer=loops[layer];source.loop=true;
        source.connect(gain);gain.connect(context.destination);source.start();
        audioDesk[layer]=gain;
      }
    }
    const desk=audioDesk;
    const play=!room.playing;
    room.playing=play;
    syncRoom();
    if(play)await desk.context.resume();
    else await desk.context.suspend();
    if($('#sound-note'))$('#sound-note').textContent='';
  }catch{
    room.playing=false;syncRoom();
    const note='Audio is unavailable in this browser. The timer still works.';
    if(dialog.open&&$('#sound-note'))$('#sound-note').textContent=note;
    else toast(note);
  }
}
