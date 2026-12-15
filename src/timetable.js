// Timetable import is local, including when this page is opened as a file.
async function timetablePdf(file){
  if(file.size>12*1024*1024)throw new Error('Choose a PDF under 12 MB.');
  if(!window.Worker||!window.DecompressionStream)throw new Error('This browser can’t open PDFs here. Paste the text below.');
  const bytes=await file.arrayBuffer();
  const compressed=Uint8Array.from(atob('__PDF_WORKER__'),c=>c.charCodeAt(0));
  const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
  const url=URL.createObjectURL(new Blob([await new Response(stream).arrayBuffer()],{type:'text/javascript'}));
  let worker,timeout;
  try{
    return await new Promise((resolve,reject)=>{
      worker=new Worker(url,{type:'module'});
      timeout=setTimeout(()=>reject(new Error('Reading took too long. Try one page or paste the text.')),18000);
      worker.onerror=()=>reject(new Error('The PDF reader couldn’t start. Try another browser or paste the text.'));
      worker.onmessage=({data})=>{
        if(data.error)reject(new Error(data.error));
        else if(data.pages)resolve(data.pages);
      };
      worker.postMessage({bytes},[bytes]);
    });
  }finally{clearTimeout(timeout);worker?.terminate();URL.revokeObjectURL(url);}
}
const classDays=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const weekdayPattern=/\b(?:Mon(?:day)?|Tue(?:s(?:day)?)?|Wed(?:nesday)?|Thu(?:rs(?:day)?)?|Fri(?:day)?|Sat(?:urday)?|Sun(?:day)?)\b|(?:星期|周|礼拜)[一二三四五六日天]/i;
const timeSpan=/\b(\d{1,2})[:：](\d{2})\s*(am|pm)?\s*(?:[-–—~至到]|\bto\b)\s*(\d{1,2})[:：](\d{2})\s*(am|pm)?/i;
const classPeriod=/(?:第\s*)?(\d{1,2}\s*(?:[-–~至]\s*\d{1,2})?)\s*节|\bperiods?\s*(\d{1,2}\s*(?:[-–~]\s*\d{1,2})?)/i;
const weekRange=/(?:\b(?:teaching\s+)?w(?:ee)?ks?\.?\s*[:#]?\s*|第\s*)?(\d{1,2}(?:\s*[-~–—至]\s*\d{1,2})?(?:\s*[,，、]\s*\d{1,2}(?:\s*[-~–—至]\s*\d{1,2})?)*)\s*周(?![一二三四五六日天])|\bw(?:ee)?ks?\.?\s*[:#]?\s*(\d{1,2}(?:\s*[-~–—至]\s*\d{1,2})?(?:\s*[,，、]\s*\d{1,2}(?:\s*[-~–—至]\s*\d{1,2})?)*)/i;
function weekNumbers(value){
  const clean=value.replace(/[\s()（）周]/g,'').replace(/[~–—至]/g,'-').replace(/[，、]/g,',').toLowerCase();
  if(!/^\d{1,2}(-\d{1,2})?(,\d{1,2}(-\d{1,2})?)*(odd|even|单|双)?$/.test(clean))return [];
  const result=new Set(),odd=/odd|单/.test(clean),even=/even|双/.test(clean);
  for(const piece of clean.replace(/odd|even|单|双/,'').split(',')){
    const [a,b=a]=piece.split('-').map(Number);
    if(a<1||b<a||b>53)return [];
    for(let n=a;n<=b;n++)if((!odd||n%2)&&(!even||!(n%2)))result.add(n);
  }
  return [...result].sort((a,b)=>a-b);
}
function weekText(text){
  const m=text.match(weekRange);
  if(!m)return '';
  return (m[1]||m[2]).replace(/\s/g,'').replace(/[~–—至]/g,'-').replace(/[，、]/g,',')+
    (/单周?|\bodd\b/i.test(text)?' odd':/双周?|\beven\b/i.test(text)?' even':'');
}
function courseDay(text){
  const name=text.match(weekdayPattern)?.[0];
  if(!name)return -1;
  const cn='一二三四五六日天'.indexOf(name.slice(-1));
  return cn>=0?Math.min(cn,6):classDays.findIndex(d=>d.slice(0,3).toLowerCase()===name.slice(0,3).toLowerCase());
}
function courseHours(text){
  const span=text.match(timeSpan);
  if(!span)return {time:'',end:''};
  const [,a,b,am,c,d,pm]=span;
  function clock(h,m,period){
    if(+h>23||+m>59||period&&(+h>12||+h===0))return '';
    return String(period?+h%12+(/pm/i.test(period)?12:0):+h).padStart(2,'0')+':'+m;
  }
  return {time:clock(a,b,am||(+a<=+c?pm:'')),end:clock(c,d,pm)};
}
function courseRow(input,day=courseDay(input),fallbackWeeks=''){
  let text=input.normalize('NFKC').replace(/[|｜\t]/g,' ').replace(/\s+/g,' ').trim();
  const {time,end}=courseHours(text);
  const weeks=weekText(text)||fallbackWeeks;
  const period=text.match(classPeriod)?.[0]||'';
  text=text.replace(weekdayPattern,' ').replace(timeSpan,' ').replace(classPeriod,' ').replace(weekRange,' ')
    .replace(/\(?\s*(?:单周|双周|[单双](?=\s*(?:\)|$))|\b(?:odd|even)(?:\s+weeks?)?\b)\s*\)?/i,' ').replace(/[()【】[\]{}]/g,' ').trim();
  const roomPattern=/(?:\b(?:room|rm\.?|location|venue|classroom|hall)\s*[:#]?\s*|教室[:：]?\s*|地点[:：]?\s*)([^,;]{1,90})$/i;
  const roomMatch=text.match(roomPattern)||text.match(/(?:^|\s)([A-Z][ -]?\d{2,4}[A-Z]?|[^\s]{1,12}(?:楼|区|馆|教)[-A-Z0-9]{2,10}|\d{3,4})$/);
  const room=roomMatch?roomMatch[1].trim():'';
  if(roomMatch)text=text.slice(0,roomMatch.index).trim();
  const numberMatch=text.match(/(?:课程号|课号|班号|class\s*(?:number|no\.?|#)|course\s*(?:code|#))\s*[:：]?\s*([A-Z0-9-]+)/i)||
    text.match(/\b([A-Za-z]{2,8}[- ]?\d{2,5}[A-Za-z]?(?:-\d{1,3})?|\d{6,12})\b/);
  if(numberMatch)text=text.replace(numberMatch[0],' ');
  const title=text.replace(/\s+/g,' ').replace(/^[.,:; -]+|[.,:; -]+$/g,'').trim();
  return {day,title:title.slice(0,150),number:(numberMatch?.[1]||'').slice(0,50),room:room.slice(0,90),time,end,weeks,period};
}
// Rebuild visual lines, then group cells under the weekday header nearest each item.
function pdfLines(items){
  const lines=[];
  for(const item of items.slice().sort((a,b)=>b.y-a.y||a.x-b.x)){
    const last=lines.at(-1);
    if(!last||Math.abs(last.y-item.y)>3)lines.push({y:item.y,items:[item]});
    else last.items.push(item);
  }
  return lines.map(line=>{
    const cells=line.items.sort((a,b)=>a.x-b.x);
    return {cells,text:cells.map(t=>t.s).join(' ').normalize('NFKC')};
  });
}
function readTimetableRows(pages){
  const rows=[],source=[];
  let monday='';
  for(const page of pages){
    const lines=pdfLines(page);
    source.push(...lines.map(l=>l.text));
    let headers=[],slot='',cells=new Map(),defaultWeeks='',currentDay=-1;
    const flush=()=>{
      for(const [day,parts] of cells){
        const block=parts.join(' ');
        const course=courseRow((timeSpan.test(block)?'':slot+' ')+block,day,defaultWeeks);
        if(course.title||course.number)rows.push(course);
      }
      cells=new Map();
    };
    for(const {cells:items,text} of lines){
      const day=courseDay(text),days=items.filter(t=>courseDay(t.s)>=0);
      const date=text.match(/(?:week\s*1\b|第一周|开学|term starts)[^\d]{0,20}(20\d\d)[-/.年](\d{1,2})[-/.月](\d{1,2})/i);
      if(date){
        const d=[date[1],date[2].padStart(2,'0'),date[3].padStart(2,'0')].join('-');
        if(new Date(d+'T12:00').getDay()===1)monday=d;
        continue;
      }
      if(days.length>=2&&!timeSpan.test(text)){
        flush();headers=days.map(t=>({x:t.x+t.w/2,day:courseDay(t.s)}));slot='';continue;
      }
      if(/^(?:notes?\b|page\s+\d+|printed\b|generated\b|sample only\b|total\b|备注|说明|打印|制表)/i.test(text)){
        flush();slot='';continue;
      }
      if(!headers.length){
        if(day!==-1)currentDay=day;
        if(!timeSpan.test(text)&&!classPeriod.test(text)){
          if(day===-1&&rows.length&&weekText(text)&&!rows.at(-1).weeks)rows.at(-1).weeks=weekText(text);
          else if(weekText(text)&&text.replace(weekRange,'').trim().length<12)defaultWeeks=weekText(text);
          continue;
        }
        const course=courseRow(text,currentDay,defaultWeeks);
        if(course.title||course.number)rows.push(course);
        continue;
      }
      const boundary=headers[0].x-(headers[1].x-headers[0].x)/2;
      const left=items.filter(t=>t.x+t.w/2<boundary).map(t=>t.s).join(' ');
      const opening=left.match(timeSpan)?.[0]||left.match(classPeriod)?.[0];
      if(opening){flush();slot=opening;}
      for(const t of items){
        const x=t.x+t.w/2;
        if(x<boundary||(!slot&&!timeSpan.test(text)&&!cells.size))continue;
        const {day:column}=headers.reduce((a,b)=>Math.abs(a.x-x)<Math.abs(b.x-x)?a:b);
        if(!cells.has(column))cells.set(column,[]);
        cells.get(column).push(t.s);
      }
    }
    flush();
  }
  return {rows:rows.slice(0,80),source:source.join('\n').slice(0,45000),monday,limited:rows.length>80};
}
function parseTimetableText(value){
  return readTimetableRows([value.split(/\r?\n/).map((s,i)=>({x:0,y:-i*10,w:0,s:s.trim()}))]);
}
function classPlan(rows,start,existing,skip=''){
  const entries=[],errors=[],conflicts=[];
  const holidays=weekNumbers(skip);
  if(skip.trim()&&!holidays.length)errors.push('Check the break weeks, for example 6,9-10.');
  let duplicates=0;
  if(!/^20\d{2}-\d\d-\d\d$/.test(start)||new Date(start+'T12:00').getDay()!==1||shiftDay(start,0)!==start)return {errors:['Choose the Monday of week 1.'],entries,conflicts,duplicates};
  const known=new Map();
  for(const item of existing){
    const date=item.when.slice(0,10);
    if(!known.has(date))known.set(date,[]);
    known.get(date).push(item);
  }
  rows.forEach((row,index)=>{
    const weeks=weekNumbers(row.weeks);
    if(!row.title.trim()||!weeks.length||!/^([0-6])$/.test(row.day)||!clockTime(row.time)||!clockTime(row.end)||row.end<=row.time){
      errors.push('Check class '+(index+1)+' for a name, weekday, start and end times and valid weeks.');return;
    }
    for(const week of weeks){
      if(holidays.includes(week))continue;
      const date=shiftDay(start,(week-1)*7+Number(row.day));
      const when=date+'T'+row.time;
      const list=known.get(date)||[];
      if(list.some(item=>item.kind==='Class'&&item.when===when&&item.title.trim().toLowerCase()===row.title.trim().toLowerCase()&&(item.number||'')===row.number)){
        duplicates++;continue;
      }
      const overlap=list.find(item=>!item.done&&item.when.slice(11)<row.end&&intervalFor(item)[1]>minutesAt(row.time));
      if(overlap)conflicts.push(date+' · '+row.title+' overlaps '+overlap.title);
      const item={title:row.title.trim(),kind:'Class',when,end:row.end,room:row.room,number:row.number,week,remind:10,done:false};
      list.push(item);known.set(date,list);entries.push(item);
    }
  });
  if(entries.length+existing.length>plannerLimit)errors.push('There’s room for '+(plannerLimit-existing.length)+' more planner items. Import fewer weeks or remove old items.');
  return {entries:entries.sort((a,b)=>a.when.localeCompare(b.when)),errors,conflicts,duplicates};
}

function mondayOf(day){
  return shiftDay(day,-((new Date(day+'T12:00').getDay()+6)%7));
}
function semesterWeek(day,start=profile.work.termStart){
  const n=1+(Date.parse(mondayOf(day))-Date.parse(start))/604800000;
  return Number.isInteger(n)&&n>=1&&n<=53?n:0;
}
function termPicker(){
  const start=profile.work.termStart;
  if(!start)return '';
  const counts=new Map(),current=semesterWeek(selectedDay);
  for(const task of profile.work.tasks){
    if(task.kind!=='Class')continue;
    const week=semesterWeek(task.when.slice(0,10),start);
    if(week)counts.set(week,(counts.get(week)||0)+1);
  }
  if(!counts.size)return '';
  const last=Math.max(...counts.keys());
  return `<select id="jump-week" aria-label="Jump to a teaching week">
    <option value="" disabled ${!current||current>last?'selected':''}>Jump to week</option>
    ${Array.from({length:last},(_,i)=>{
      const day=shiftDay(start,i*7),n=counts.get(i+1)||0;
      return `<option value="${day}" ${current===i+1?'selected':''}>Week ${i+1} · ${dateFormat(day+'T12:00',{month:'short',day:'numeric'})} · ${n} ${n===1?'class':'classes'}</option>`;
    }).join('')}</select>`;
}
function jumpToWeek(day){
  const course=byDate().find(t=>t.kind==='Class'&&mondayOf(t.when.slice(0,10))===day);
  selectedDay=course?.when.slice(0,10)||day;
  render();$('#jump-week')?.focus({preventScroll:true});
}
const scanSupport=()=>local&&['127.0.0.1','localhost'].includes(window.location?.hostname);
function timetableDialog(){
  modal('Import timetable',`<form id="schedule-form" class="data-form stack">
    <p>${scanSupport()?'This browser reads text PDFs. If it finds no classes, the local server can scan up to four English pages on this laptop.':'Text PDFs are read in this browser. For a scan or photo, open the local laptop server or paste the text.'} Review classes before saving.</p>
    <label class="pdf-choose">${icon('paper',22)}Timetable PDF${scanSupport()?', PNG or JPG':''} · up to 12 MB<input type="file" id="schedule-pdf" accept=".pdf,application/pdf${scanSupport()?',image/png,image/jpeg':''}"></label>
    <details id="pasted-timetable"><summary>Paste or check extracted text</summary>
      <label>One class per line<textarea maxlength="45000" id="schedule-text" rows="4" placeholder="Monday 08:00–09:35 CS101 Algorithms Room A301 Weeks 1-16 odd"></textarea></label>
      <button type="button" class="secondary" data-action="readSchedule">Read text</button></details>
    <p id="schedule-note" role="status"></p>
    <div class="pair"><label>Monday of week 1<input required type="date" id="term-start" min="2000-01-03" max="2099-12-31" value="${profile.work.termStart||''}"></label>
    <label>Skip break weeks<input id="skip-weeks" maxlength="120" placeholder="Optional, e.g. 6,9-10"></label></div>
    <div id="schedule-review" hidden><h3>Check your classes</h3>
      <p>Use weeks like 1-8,10-16 or 1-16 odd. For a numbered period, set its hours once for matching rows.</p>
      <div id="missing-weeks" hidden><label>Weeks for blank rows<input id="all-weeks" maxlength="160" placeholder="1-16"></label>
        <button class="secondary" type="button" data-action="fillWeeks">Fill weeks</button></div>
      <div id="schedule-rows"></div></div>
    <button class="inline" type="button" data-action="extraClass">${icon('plus',15)}Add a class row</button>
    <div id="schedule-count" aria-live="polite"></div>
    <button class="primary" id="schedule-save" disabled>Add to planner</button></form>`);
}
function scheduleLine(row={}){
  const field=(key,label,max,type='text')=>`<label>${label}<input data-column="${key}" type="${type}" value="${esc(row[key]||'')}" maxlength="${max}" ${['number','room'].includes(key)?'':'required'}></label>`;
  return `<div class="course-row" data-period="${esc(row.period||'')}">
    <label>Day<select data-column="day" required><option value="">Choose</option>${classDays.map((d,i)=>`<option value="${i}" ${row.day===i?'selected':''}>${d}</option>`).join('')}</select></label>
    ${field('title','Class',150)}${field('number','Class no.',50)}${field('room','Room',90)}
    ${field('time','Start',5,'time')}${field('end','End',5,'time')}${field('weeks','Weeks',160)}
    <button type="button" class="remove" data-action="dropClass">Remove</button>
    ${row.period?`<small>${esc(row.period)} · Check the start and end times</small>`:''}</div>`;
}
function timetablePreview(result){
  $('#schedule-rows').innerHTML=result.rows.map(scheduleLine).join('');
  $('#schedule-text').value=result.source;
  if(result.monday)$('#term-start').value=result.monday;
  $('#schedule-note').textContent=result.limited?'Showing the first 80 classes. Import the rest separately.':result.rows.length?
    result.rows.length+(result.rows.length===1?' class found.':' classes found.')+' Check the details against the original.':
    result.source.trim()?'No class times recognized. Try one class per line or add rows manually.':'No text found. For a scanned schedule, paste the text or add rows manually.';
  $('#pasted-timetable').open=!result.rows.length;
  countSchedule();
}
async function scanTimetable(file){
  const res=await fetch('/api/scan',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:file,signal:AbortSignal.timeout(47000)});
  const result=await res.json();
  if(!res.ok||!result.pages)throw new Error(result.error||'Couldn’t read this scan. Try pasting the text.');
  return readTimetableRows(result.pages);
}
async function chooseTimetable(input){
  const file=input.files[0];
  if(!file)return;
  input.disabled=true;
  $('#schedule-note').textContent='Reading timetable on this device…';
  try{
    if(file.size>12582912)throw new Error('Choose a timetable under 12 MB.');
    const image=/^image\/(png|jpeg)$/.test(file.type);
    let result=image?null:readTimetableRows(await timetablePdf(file));
    if(!input.isConnected)return;
    const scan=!result?.rows.length&&scanSupport();
    if(scan){
      $('#schedule-note').textContent='Scanning on this laptop…';
      result=await scanTimetable(file);
    }
    if(!input.isConnected)return;
    if(!result)throw new Error('Open the local server to read a photo.');
    timetablePreview(result);
    if(scan&&result.rows.length)$('#schedule-note').textContent='Scan found '+result.rows.length+' classes. Check every time and course ID, especially I, l and 1.';
  }catch(e){if(input.isConnected)$('#schedule-note').textContent=e.message;}
  finally{input.disabled=false;input.value='';}
}
function countSchedule(changed){
  const elements=[...document.querySelectorAll('.course-row')];
  const column=changed?.dataset.column,period=changed?.closest('.course-row')?.dataset.period;
  if(period&&changed.value&&['time','end'].includes(column)){
    for(const el of elements.filter(el=>el.dataset.period===period)){
      const field=el.querySelector('[data-column='+column+']');
      if(!field.value)field.value=changed.value;
    }
  }
  const rows=elements.map(el=>Object.fromEntries(
    [...el.querySelectorAll('[data-column]')].map(field=>[field.dataset.column,field.value.trim()])));
  $('#schedule-review').hidden=!rows.length;
  $('#missing-weeks').hidden=rows.filter(r=>!r.weeks).length<2;
  const plan=classPlan(rows,$('#term-start').value,profile.work.tasks,$('#skip-weeks').value);
  const {entries,errors,conflicts,duplicates}=plan;
  $('#schedule-count').innerHTML=!rows.length?'':`<strong>${entries.length} sessions · ${duplicates} duplicates skipped</strong>
    ${errors.length?`<p class="error">${esc(errors[0])}</p>`:''}
    ${conflicts.length?`<details><summary>${conflicts.length} timetable overlaps</summary>${conflicts.slice(0,20).map(s=>`<small>${esc(s)}</small>`).join('')}</details>
      <label><input type="checkbox" id="accept-overlap" required> Keep overlapping classes</label>`:''}`;
  $('#schedule-save').disabled=!!errors.length||!entries.length;
  return plan;
}
function saveSchedule(){
  const allow=$('#accept-overlap')?.checked;
  const {entries,errors,conflicts}=countSchedule();
  if(!entries.length||errors.length||conflicts.length&&!allow)return;
  const batch=newRecordId();
  profile.work.tasks.push(...entries.map(entry=>({...entry,id:newRecordId(),batch})));
  profile.work.termStart=$('#term-start').value;
  selectedDay=(entries.find(e=>e.when.slice(0,10)>=dayKey())||entries[0]).when.slice(0,10);
  dialog.close();persist();navigate('planner');checkReminders();
  toast(entries.length+' class sessions added to Planner.');
}
function scheduleAction(action,button){
  if(action==='importSchedule')timetableDialog();
  else if(action==='readSchedule')timetablePreview(parseTimetableText($('#schedule-text').value));
  else if(action==='fillWeeks'){
    const weeks=$('#all-weeks').value.trim();
    if(weekNumbers(weeks).length){
      for(const el of document.querySelectorAll('[data-column=weeks]'))if(!el.value)el.value=weeks;
      countSchedule();
    }else $('#schedule-note').textContent='Check the weeks, for example 1-16 odd.';
  }else if(action==='dropClass'){button.closest('.course-row').remove();countSchedule();}
  else if(action==='extraClass'){
    $('#schedule-rows').insertAdjacentHTML('beforeend',scheduleLine());
    countSchedule();$('#schedule-rows .course-row:last-child select').focus();
  }else if(action==='undoSchedule'){
    const batch=profile.work.tasks.findLast(t=>t.batch)?.batch;
    if(batch)modal('Remove last timetable?',`<p>This removes all ${profile.work.tasks.filter(t=>t.batch===batch).length} class sessions from your last import, including completed classes. Individually edited classes stay.</p><div class="buttons"><button class="secondary" data-action="close">Cancel</button><button class="primary danger" data-action="confirmUndo" data-id="${esc(batch)}">Remove sessions</button></div>`);
  }else if(action==='confirmUndo'){
    profile.work.tasks=profile.work.tasks.filter(t=>t.batch!==button.dataset.id);
    const previous=profile.work.tasks.findLast(t=>t.batch&&t.week);
    profile.work.termStart=previous?shiftDay(mondayOf(previous.when.slice(0,10)),(1-previous.week)*7):'';
    dialog.close();persist();render();
  }else return false;
  return true;
}
