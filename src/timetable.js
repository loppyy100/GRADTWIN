// Read PDF text locally. Request embedded scans only for an image-aware timetable import.
async function timetablePdf(file,includeScans=false){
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
        else if(data.pages)resolve(includeScans?data:data.pages);
      };
      worker.postMessage({bytes,includeScans},[bytes]);
    });
  }finally{clearTimeout(timeout);worker?.terminate();URL.revokeObjectURL(url);}
}
const classDays=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const weekdayPattern=/\b(?:Mon(?:day)?|Tue(?:s(?:day)?)?|Wed(?:nesday)?|Thu(?:rs(?:day)?)?|Fri(?:day)?|Sat(?:urday)?|Sun(?:day)?)\b|(?:星期|周|礼拜)[一二三四五六日天]/i;
const timeSpan=/\b(\d{1,2})[:：](\d{2})\s*(am|pm)?\s*(?:[-–—~至到]|\bto\b)\s*(\d{1,2})[:：](\d{2})\s*(am|pm)?/i;
const singleHour=/(?:\b(start|end)\s+)?\b(\d{1,2})[:：](\d{2})\s*(am|pm)?/i;
const classPeriod=/(?:第\s*)?(\d{1,2}\s*(?:[-–—~至、,，]\s*\d{1,2})?)\s*节|\bperiods?\s*[:#]?\s*(\d{1,2}\s*(?:[-–—~]\s*\d{1,2})?)/i;
function periodKey(text){
  const m=text.match(classPeriod);
  return (m?.[1]||m?.[2]||'').replace(/\s+/g,'').replace(/[–—~至、,，]/g,'-');
}
function periodHours(range,table=defaultPeriods){
  const direct=table.find(r=>r.range===range);
  if(direct)return {time:direct.time,end:direct.end};
  const [first,last=first]=range.split('-');
  const start=table.find(r=>r.range.split('-')[0]===first);
  const finish=table.find(r=>r.range.split('-').at(-1)===last);
  if(start&&finish&&+last>=+first&&start.time<finish.end)return {time:start.time,end:finish.end};
  return {time:'',end:''};
}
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
  if(!span){
    const m=text.match(singleHour);
    const result={time:'',end:''};
    if(m)result[/end/i.test(m[1])?'end':'time']=clock(m[2],m[3],m[4]);
    return result;
  }
  const [,a,b,am,c,d,pm]=span;
  function clock(h,m,period){
    if(+h>23||+m>59||period&&(+h>12||+h===0))return '';
    return String(period?+h%12+(/pm/i.test(period)?12:0):+h).padStart(2,'0')+':'+m;
  }
  return {time:clock(a,b,am||(+a<=+c?pm:'')),end:clock(c,d,pm)};
}
function courseRow(input,day=courseDay(input),fallbackWeeks='',table=defaultPeriods){
  let text=input.normalize('NFKC').replace(/[|｜\t]/g,' ').replace(/\s+/g,' ').trim();
  const period=timeSpan.test(text)?'':periodKey(text);
  const {time,end}=period?periodHours(period,table):courseHours(text);
  const weeks=weekText(text)||fallbackWeeks;
  text=text.replace(weekdayPattern,' ').replace(timeSpan,' ').replace(singleHour,' ').replace(classPeriod,' ').replace(weekRange,' ')
    .replace(/\(?\s*(?:单周|双周|[单双](?=\s*(?:\)|$))|\b(?:odd|even)(?:\s+weeks?)?\b)\s*\)?/i,' ').replace(/\(\s*\)|[【】[\]{}]/g,' ').trim();
  const teacherMatch=text.match(/(?:任课教师|授课教师|教师|老师|主讲人?|\b(?:teacher|instructor|lecturer)\b)\s*[:：]?\s*(.+?)(?=\s+(?:room|venue|location|classroom|教室|地点|上课地点)|[,;]|$)/i)||
    text.match(/(?:^|\s)((?:Prof(?:essor)?\.?|Dr\.)\s+[\p{L} .'-]+|[\p{Script=Han}]{1,5}老师)$/u);
  const teacher=teacherMatch?.[1].trim().slice(0,90)||'';
  if(teacherMatch)text=text.replace(teacherMatch[0],' ').trim().replace(/[,;]+$/,'').trim();
  const roomPattern=/(?:\b(?:room|rm\.?|location|venue|classroom|hall)\s*[:#]?\s*|教室[:：]?\s*|(?:上课)?地点[:：]?\s*)([^,;]{1,90})$/i;
  const roomMatch=text.match(roomPattern)||text.match(/(?:^|\s)([A-Z][ -]?\d{2,4}[A-Z]?|[^\s]{1,12}(?:楼|区|馆|教)[-A-Z0-9]{2,10}|\d{3,4})$/);
  const room=roomMatch?roomMatch[1].trim():'';
  if(roomMatch)text=text.slice(0,roomMatch.index).trim();
  const numberMatch=text.match(/(?:课程号|课号|班号|class\s*(?:number|no\.?|#)|course\s*(?:code|#))\s*[:：]?\s*([A-Z0-9-]+)/i)||
    text.match(/\b([A-Za-z]{2,8}[- ]?\d{2,5}[A-Za-z]?(?:-\d{1,3})?|\d{6,12})\b/);
  if(numberMatch)text=text.replace(numberMatch[0],' ');
  const title=text.replace(/\s+/g,' ').replace(/^[.,:; -]+|[.,:; -]+$/g,'').trim();
  return {day,title:title.slice(0,150),number:(numberMatch?.[1]||'').slice(0,50),room:room.slice(0,90),teacher,time,end,weeks,period};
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
function readTimetableRows(pages,table=defaultPeriods){
  const rows=[],source=[];
  let monday='';
  for(const page of pages){
    const lines=[];
    for(const line of pdfLines(page)){
      // A long comma-delimited class may wrap in its room or instructor field.
      // Keep the physical lines of grids and standalone day headings intact.
      const prev=lines.at(-1),tail=line.text.trim();
      if(prev&&courseDay(prev.text)>=0&&timeSpan.test(prev.text)&&/,\s*weeks?\b/i.test(prev.text)&&
        courseDay(tail)<0&&!timeSpan.test(tail)&&!classPeriod.test(tail)&&!timetableHeader(tail)&&
        (/,\s*$/.test(prev.text)&&/^(?:teacher|room|instructor|lecturer|venue)\b/i.test(tail)||
         /,\s*(?:room|venue)\s*$/i.test(prev.text)&&/^[^,]{1,90}(?:,\s*(?:teacher|instructor|lecturer)\b|$)/i.test(tail)||
         /,\s*(?:teacher|instructor|lecturer)(?:\s+[\p{L}.'-]+)?$/iu.test(prev.text)&&/^[\p{L}.'-]+(?:\s+[\p{L}.'-]+){0,2}$/u.test(tail))){
        prev.text+=' '+tail;
      }else lines.push(line);
    }
    let columns=[];
    for(const line of lines){
      const days=line.cells.filter(t=>courseDay(t.s)!==-1);
      if(days.length>=2&&!timeSpan.test(line.text))columns=days.map(t=>t.x+t.w/2);
      if(!columns.length){source.push(line.text);continue;}
      const cells=Array(columns.length+1).fill('');
      for(const c of line.cells){
        const x=c.x+c.w/2;
        const i=x<columns[0]-(columns[1]-columns[0])/2?0:columns.reduce((n,p,j)=>Math.abs(x-p)<Math.abs(x-columns[n])?j:n,0)+1;
        cells[i]+=(cells[i]?' ':'')+c.s;
      }
      source.push(cells.join(' | '));
    }
    let headers=[],slot='',cells=new Map(),defaultWeeks='',currentDay=-1;
    const flush=()=>{
      for(const [day,parts] of cells){
        const block=parts.join(' ');
        const course=courseRow((timeSpan.test(block)?'':slot+' ')+block,day,defaultWeeks,table);
        if(validCourse(course))rows.push(course);
      }
      cells=new Map();
    };
    for(let li=0;li<lines.length;li++){
      const {cells:items,text}=lines[li];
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
      if(day>=0&&!text.replace(weekdayPattern,'').replace(/[:：\s]/g,'')){currentDay=day;continue;}
      if(timetableHeader(text)){
        flush();slot='';continue;
      }
      if(!headers.length){
        if(!timeSpan.test(text)&&!classPeriod.test(text)){
          const partial=courseRow(text,day<0?currentDay:day,defaultWeeks,table);
          if(validCourse(partial)&&(day!==-1||partial.time||partial.end||partial.number||partial.room||partial.teacher||weekText(text)))rows.push(partial);
          else if(day===-1&&rows.length&&weekText(text)&&!rows.at(-1).weeks)rows.at(-1).weeks=weekText(text);
          else if(weekText(text)&&text.replace(weekRange,'').trim().length<12)defaultWeeks=weekText(text);
          continue;
        }
        let block=text;
        // Mobile calendars often put the clock, course, room and weeks on separate lines.
        const clockOnly=!text.replace(timeSpan,'').replace(classPeriod,'').replace(weekdayPattern,'').trim();
        if(clockOnly){
          for(let j=0;j<6&&li+1<lines.length;j++){
            const tail=lines[li+1].text;
            if(courseDay(tail)!==-1||timeSpan.test(tail)||classPeriod.test(tail)||timetableHeader(tail))break;
            block+=' '+tail;li++;
          }
        }
        const course=courseRow(block,day<0?currentDay:day,defaultWeeks,table);
        if(validCourse(course))rows.push(course);
        continue;
      }
      const boundary=headers[0].x-(headers[1].x-headers[0].x)/2;
      const left=items.filter(t=>t.x+t.w/2<boundary).map(t=>t.s).join(' ');
      const opening=left.match(timeSpan)?.[0]||left.match(classPeriod)?.[0]||(/^\d{1,2}\s*[-~–—]\s*\d{1,2}$/.test(left)?'Period '+left:'');
      if(opening){flush();slot=opening;}
      for(const t of items){
        const x=t.x+t.w/2;
        if(x<boundary)continue;
        const {day:column}=headers.reduce((a,b)=>Math.abs(a.x-x)<Math.abs(b.x-x)?a:b);
        if(!cells.has(column))cells.set(column,[]);
        cells.get(column).push(t.s);
      }
    }
    flush();
  }
  return {rows:rows.slice(0,80),source:source.join('\n').slice(0,45000),monday,limited:rows.length>80};
}
function validCourse(row){
  return Boolean((row.title||row.number)&&!timetableHeader(row.title)&&!/^(?:spring|fall|summer|winter|autumn) (?:term|semester)|^\d{4}[-/]\d{4}|学年.*学期|^(?:教务|校历|考试周)|^[-.·_0-9: ]+$|^第\s*\d+周/.test(row.title.toLowerCase()));
}
function parseTimetableText(value,table=defaultPeriods){
  const lines=value.split(/\r?\n/);
  const grid=lines.some(line=>(line.match(new RegExp(weekdayPattern.source,'gi'))||[]).length>=2&&/[|\t]/.test(line));
  return readTimetableRows([lines.flatMap((line,i)=>(grid?line.split(/[|\t]/):[line])
    .map((s,j)=>({x:j*120,y:-i*10,w:100,s:s.trim()})).filter(t=>t.s))],table);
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
      const item={title:row.title.trim(),kind:'Class',when,end:row.end,room:row.room,number:row.number,...row.teacher?{teacher:row.teacher}:{},week,remind:10,done:false};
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
function periodLine(r={}){
  return `<div class="period-line">
    <input aria-label="Period numbers" data-period-field="range" placeholder="1-2" maxlength="5" value="${esc(r.range||'')}">
    <input aria-label="Period starts" data-period-field="time" type="time" value="${esc(r.time||'')}">
    <input aria-label="Period ends" data-period-field="end" type="time" value="${esc(r.end||'')}">
    <button type="button" data-action="dropPeriod" class="inline" aria-label="Delete period">${icon('close',16)}</button></div>`;
}
function periodSettings(){
  return [...document.querySelectorAll('#period-settings .period-line')].map(row=>Object.fromEntries(
    [...row.querySelectorAll('input')].map(el=>[el.dataset.periodField,el.value.trim().replace(/[–—~]/g,'-')])));
}
function updatePeriods(){
  const periods=periodSettings(),valid=validPeriods(periods);
  message($('#period-warning'),valid?'':'Use unique period ranges, like 1-2, with a start and a later end.');
  if(valid)for(const el of document.querySelectorAll('.course-row[data-period]')){
    if(!el.dataset.period||el.dataset.manual)continue;
    const mapped=periodHours(el.dataset.period,periods);
    for(const k of ['time','end'])el.querySelector('[data-column='+k+']').value=mapped[k];
  }
  countSchedule();
}
function timetableDialog(){
  const monday=shiftDay(mondayOf(dayKey()),7);
  modal('Import timetable',`<form id="schedule-form" class="data-form stack">
    <p>Choose a PDF, photo, screenshot or spreadsheet. Check the classes together before adding them.</p>
    ${!isFile()?`<label class="scale-check"><input type="checkbox" id="schedule-ai" checked>Arrange with TOBULUS</label>
      <small>Text is extracted here. Kimi receives the timetable text and, for OCR, images or scanned pages. Crop out personal details first. Turn this off for local parsing.</small>`:'<small>Offline preview · Text PDFs and spreadsheets work here. Open GradTwin online for photo recognition.</small>'}
    <label class="pdf-choose">${icon('upload',22)} Timetable · up to 12 MB<input type="file" id="schedule-pdf" accept=".pdf,application/pdf,.png,.jpg,.jpeg,.webp,image/*,.xlsx,.ods,.csv,.tsv,.txt"></label>
    <p id="schedule-note" role="status"></p>
    <div class="pair"><label>Monday of week 1<input required type="date" id="term-start" min="2000-01-03" max="2099-12-31" value="${monday}"></label>
    <label>Skip break weeks<input id="skip-weeks" maxlength="120" placeholder="Optional, e.g. 6,9-10"></label></div>
    <details><summary>Period times · ${profile.work.periods?'My timetable':'HIT defaults'}</summary>
      <small>Change these for your school. Only classes with period numbers use this table.</small>
      <div id="period-settings">${(profile.work.periods||defaultPeriods).map(periodLine).join('')}</div>
      <div class="links"><button type="button" class="inline" data-action="addPeriod">Add period</button>
      <button type="button" class="inline" data-action="resetPeriods">Restore HIT times</button></div>
      <p id="period-warning" role="alert" class="error" hidden></p></details>
    <details id="pasted-timetable"><summary>Paste or inspect extracted text</summary>
      <label>Timetable text<textarea maxlength="45000" id="schedule-text" rows="4" placeholder="Monday 08:00–09:35 CS101 Algorithms Room A301 Weeks 1-16 odd"></textarea></label>
      <button type="button" class="secondary" data-action="readSchedule">Read text</button></details>
    <div id="schedule-review" hidden><h3>Check your classes</h3>
      <p>Weeks can be a range, a list, or odd and even weeks. Check highlighted details against your original.</p>
      <div id="missing-weeks" hidden><label>Weeks for unlisted dates<input id="all-weeks" maxlength="160" placeholder="1-16"></label>
        <button class="secondary" type="button" data-action="fillWeeks">Apply weeks</button></div>
      <div id="schedule-rows"></div></div>
    <button class="inline" type="button" data-action="extraClass">${icon('plus',15)}Add a class row</button>
    <div id="schedule-count" aria-live="polite"></div>
    <button class="primary" id="schedule-save" disabled>Add to planner</button></form>`);
}
function scheduleLine(row={}){
  const field=(key,label,max,type='text')=>`<label>${label}<input data-column="${key}" type="${type}" value="${esc(row[key]||'')}" maxlength="${max}" ${['number','room','teacher'].includes(key)?'':'required'}></label>`;
  return `<div class="course-row" data-period="${esc(row.period||'')}" data-warning="${esc(row.warning||'')}" ${row.assumed?'data-assumed="1"':''}>
    <label>Day<select data-column="day" required><option value="">Choose</option>${classDays.map((d,i)=>`<option value="${i}" ${row.day===i?'selected':''}>${d}</option>`).join('')}</select></label>
    ${field('title','Course',150)}${field('number','Class no.',50)}${field('room','Room',90)}
    ${field('time','Start',5,'time')}${field('end','End',5,'time')}${field('weeks','Weeks',160)}${field('teacher','Teacher',90)}
    <div class="row course-notes"><small class="row-check"></small><button type="button" class="remove" data-action="dropClass">Remove</button></div></div>`;
}
function timetablePreview(result){
  const rows=result.rows.map(r=>r.weeks?r:{...r,weeks:'1',assumed:true});
  $('#schedule-rows').innerHTML=rows.map(scheduleLine).join('');
  $('#schedule-text').value=result.source;
  if(result.monday&&!$('#term-start').dataset.edited)$('#term-start').value=result.monday;
  $('#schedule-note').textContent=[result.note,result.limited?'First 80 classes shown. Import the rest separately.':
    rows.length?rows.length+(rows.length===1?' class found.':' classes found.'):'No classes recognized. Check the extracted text or try a clearer file.'].filter(Boolean).join(' ');
  $('#pasted-timetable').open=!rows.length;
  countSchedule();
}
function reconcileTimetable(parsed,classes,periods){
  const rows=[],matched=new Set();
  const normalize=compactScheduleText;
  const evidence=parsed.source.split(/\r?\n/).filter(s=>!timetableHeader(s)||courseDay(s)>=0&&s.trim().match(weekdayPattern)?.[0]===s.trim()).join('\n');
  const printedDays=new Set((evidence.match(new RegExp(weekdayPattern,'gi'))||[]).map(courseDay));
  const printedHours=new Set((evidence.match(/\b\d{1,2}[:：]\d{2}\s*(?:am|pm)?/gi)||[]).map(t=>courseHours(t).time));
  for(const m of evidence.matchAll(new RegExp(timeSpan,'gi')))for(const t of Object.values(courseHours(m[0])))printedHours.add(t);
  const add=row=>{
    if(!validCourse(row))return;
    const same=rows.find(r=>r.day===row.day&&normalize(r.title)===normalize(row.title)&&r.time===row.time&&r.end===row.end&&r.weeks===row.weeks&&r.room===row.room);
    if(!same)rows.push(row);
  };
  for(const c of classes){
    const day=classDays.indexOf(c.day);
    const label=courseRow(c.course,day);
    if(!label.title&&label.number)label.title=c.course;
    const period=c.start.startsWith('P')&&c.end.startsWith('P')?[...new Set([c.start.slice(1),c.end.slice(1)])].join('-'):'';
    const hours=period?periodHours(period,periods):{time:clockTime(c.start)?c.start:'',end:clockTime(c.end)?c.end:''};
    const choices=parsed.rows.filter(r=>normalize(r.title)===normalize(label.title)||r.number&&r.number===label.number);
    const local=choices.find(r=>r.day===day&&r.time===hours.time)||choices.find(r=>!matched.has(r)&&(r.day===day||r.day<0||day<0));
    const row={...label,day,...hours,weeks:c.weeks,teacher:c.teacher,room:c.room,period};
    if(!printedDays.has(day))row.day=-1;
    if(!period)for(const k of ['time','end'])if(!printedHours.has(row[k]))row[k]='';
    if(period&&!period.split('-').every(n=>new RegExp('(?:^|\\D)'+n+'(?:\\D|$)').test(evidence)))row.period=row.time=row.end='';
    if(local){
      matched.add(local);
      const conflicts=['time','end','weeks','teacher','room'].filter(k=>row[k]&&local[k]&&row[k]!==local[k]);
      if(conflicts.length)row.warning='Check '+conflicts.join(', ')+' against the source.';
      if(row.day===-1)row.day=local.day;
      for(const key of ['time','end','period','number','room','teacher','weeks'])if(!row[key]||key==='number'||local[key]&&['period','time','end','weeks'].includes(key))row[key]=local[key];
      if(local.time&&!local.period)row.period='';
    }else row.warning='Check the extracted details.';
    add(row);
  }
  for(const row of parsed.rows)if(!matched.has(row))add({...row,warning:'Check the original row.'});
  return {...parsed,rows:rows.slice(0,80),limited:parsed.limited||rows.length>80};
}
async function scanTimetable(file,table){
  const res=await fetch('/api/scan',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:file,signal:AbortSignal.timeout(47000)});
  const result=await res.json();
  if(!res.ok||!result.pages)throw new Error(result.error||'Couldn’t read this scan. Try pasting the text.');
  return readTimetableRows(result.pages,table);
}
function scanCanvas(source){
  const {width,height,data,kind}=source;
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d'),image=ctx.createImageData(width,height);
  for(let p=0;p<width*height;p++){
    const i=p*4;
    if(kind===1){
      const byte=data[Math.floor(p/width)*Math.ceil(width/8)+Math.floor(p%width/8)];
      image.data[i]=image.data[i+1]=image.data[i+2]=byte&(128>>(p%width%8))?255:0;
    }else{
      const n=kind===3?i:p*3;
      for(let j=0;j<3;j++)image.data[i+j]=data[n+j];
    }
    image.data[i+3]=255;
  }
  ctx.putImageData(image,0,0);return canvas;
}
async function normalizedScan(file){
  const image=file instanceof Blob?await createImageBitmap(file):scanCanvas(file);
  try{
    const canvas=document.createElement('canvas'),context=canvas.getContext('2d');
    for(const limit of [2600,2000,1500]){
      const scale=Math.min(1,limit/Math.max(image.width,image.height));
      canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
      context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);
      context.drawImage(image,0,0,canvas.width,canvas.height);
      const jpeg=canvas.toDataURL('image/jpeg',.92);
      if(jpeg.length<3400000)return jpeg;
    }
    throw Error('Crop the photo to the timetable and retry.');
  }finally{image.close?.();}
}
// Use the browser's on-device recognizer when available. Keep grid coordinates.
async function localScanPages(scans,table){
  const reader=new window.TextDetector(),pages=[];
  for(const scan of scans){
    const image=scan instanceof Blob?await createImageBitmap(scan):scanCanvas(scan);
    try{
      const words=await reader.detect(image);
      pages.push(words.map(({rawValue:s,boundingBox:b})=>({
        s:s.trim(),x:b.x,w:b.width,y:-(b.y+b.height/2)
      })).filter(w=>w.s));
    }finally{image.close?.();}
  }
  return readTimetableRows(pages,table);
}
async function readScheduleFile(file,ai,table,input){
  if(file.size>12582912)throw Error('Choose a timetable under 12 MB.');
  if(/\.(?:xlsx|ods|csv|tsv|txt)$/i.test(file.name))return parseTimetableText(await workbookText(file),table);
  const image=/^image\//i.test(file.type)||/\.(png|jpe?g|webp)$/i.test(file.name);
  const {pages,scans}=image?{pages:[[]],scans:[file]}:await timetablePdf(file,true);
  const parsed=readTimetableRows(pages,table);
  if(!image&&!scans.length&&parsed.source.trim())return parsed;
  if(!input.isConnected)return;
  $('#schedule-note').textContent='Reading text from the scan…';
  const missed=[],readers=new Set();
  for(const scan of scans){
    if(!input.isConnected)return;
    let extra;
    if(ai)try{
      const jpeg=await normalizedScan(scan);
      if(!input.isConnected)return;
      const {data}=await askKimi({activity:'timetable-ocr',image:jpeg});
      if(data?.source?.trim()){
        extra=parseTimetableText(data.source,table);
        readers.add('Kimi vision');
      }
    }catch{/* Try local recognition for this page. */}
    if(!extra&&window.TextDetector)try{
      extra=await localScanPages([scan],table);
      if(extra.source.trim())readers.add('On-device OCR');
    }catch{/* Preserve any other readable pages. */}
    if(!extra?.source.trim()){missed.push(scan);continue;}
    parsed.source+='\n'+extra.source;
    parsed.monday||=extra.monday;
    parsed.rows.push(...extra.rows);parsed.limited||=extra.limited;
  }
  if((missed.length||!parsed.source.trim())&&scanSupport())try{
    const local=await scanTimetable(file,table);
    if(local.source.trim())return {...local,scan:'Local OCR'};
  }catch{/* The text layer may still be usable. */}
  if(!parsed.source.trim())throw Error('Couldn’t read the scan. Try a sharper image with Kimi enabled or paste the timetable text.');
  return {...parsed,scan:[...readers].join(' + '),partial:missed.length>0};
}
async function chooseTimetable(input,paste=false){
  const file=paste?null:input.files[0];
  if(!paste&&!file||input.disabled)return;
  const ai=!!$('#schedule-ai')?.checked,table=periodSettings(),owner=profile;
  if(!validPeriods(table)){updatePeriods();return;}
  const active=()=>input.isConnected&&profile===owner;
  input.disabled=true;$('#schedule-save').disabled=true;
  $('#schedule-note').textContent='Reading your timetable…';
  $('#schedule-rows').innerHTML='';$('#schedule-review').hidden=true;$('#schedule-count').innerHTML='';
  try{
    let parsed=paste?parseTimetableText($('#schedule-text').value,table):await readScheduleFile(file,ai,table,input);
    if(!active()||!parsed)return;
    if(parsed.source.length>45000)throw Error('Choose fewer timetable pages, up to 45,000 characters.');
    $('#schedule-text').value=parsed.source;
    parsed.note='Local parser · Check names and times.';
    if(ai&&parsed.source.trim()){
      $('#schedule-note').textContent='TOBULUS is arranging the classes…';
      try{
        const {data}=await askKimi({activity:'timetable',brief:parsed.source});
        if(!active())return;
        if(data.classes.length){
          parsed=reconcileTimetable(parsed,data.classes,table);
          parsed.note='Arranged by Kimi · Checked against local extraction.';
        }else parsed.note='Kimi found no matches. Showing local parser results.';
      }catch{parsed.note='Kimi arrangement unavailable. Showing local parser results.';}
    }
    if(parsed.scan)parsed.note=parsed.scan+' · '+parsed.note;
    if(parsed.partial)parsed.note='Some scanned pages could not be read. Review the partial timetable. '+parsed.note;
    if(active())timetablePreview(parsed);
  }catch(e){if(active())$('#schedule-note').textContent=e.message;}
  finally{
    if(active()){
      input.disabled=false;input.value='';
      updatePeriods();
    }
  }
}
function classStudySlots(entries,existing,now=new Date()){
  const schedule=[...existing,...entries],slots=[],days=new Set();
  const room=Math.min(3,plannerLimit-schedule.length);
  for(const item of entries){
    if(slots.length>=room)break;
    const date=item.when.slice(0,10);
    if(!item.end||date+'T'+item.end<localMinute(now)||days.has(date))continue;
    const first=minutesAt(item.end)+5;
    const [slot]=openBlocks(schedule,{start:date,deadline:date+'T21:05',from:first/60,count:1,now});
    if(!slot||slot.date!==date||minutesAt(slot.time)>first+90)continue;
    slots.push({...slot,title:('Review '+item.title).slice(0,150)});
    days.add(date);
  }
  return slots;
}
function countSchedule(changed){
  const elements=[...document.querySelectorAll('.course-row')];
  const column=changed?.dataset.column;
  const edited=changed?.closest('.course-row');
  if(changed?.id==='term-start')changed.dataset.edited='true';
  if(edited&&column==='weeks')delete edited.dataset.assumed;
  if(edited&&['time','end'].includes(column))edited.dataset.manual='true';
  const rows=elements.map(el=>Object.fromEntries(
    [...el.querySelectorAll('[data-column]')].map(field=>[field.dataset.column,field.value.trim()])));
  for(const [i,r] of rows.entries()){
    const el=elements[i],issues=[];
    if(!r.title)issues.push('course');
    if(!r.day)issues.push('day');
    if(!r.time||!r.end||r.end<=r.time)issues.push('start and end');
    if(!weekNumbers(r.weeks).length)issues.push('weeks');
    const messages=[issues.length?'Check '+issues.join(', ')+'.':'',el.dataset.assumed?'Weeks missing. Week 1 only.':'',el.dataset.warning];
    const check=el.querySelector('.row-check');
    check.classList.toggle('error',messages.some(Boolean));
    check.textContent=[...messages,el.dataset.period&&!el.dataset.manual?'Periods '+el.dataset.period:''].filter(Boolean).join(' ');
    el.classList.toggle('uncertain',messages.some(Boolean));
  }
  $('#schedule-review').hidden=!rows.length;
  $('#missing-weeks').hidden=!elements.some((el,i)=>el.dataset.assumed||!rows[i].weeks);
  const plan=classPlan(rows,$('#term-start').value,profile.work.tasks,$('#skip-weeks').value);
  const {entries,errors,conflicts,duplicates}=plan;
  if(!validPeriods(periodSettings()))errors.push('Check your period times.');
  const slots=plan.slots=errors.length?[]:classStudySlots(entries,profile.work.tasks);
  $('#schedule-count').innerHTML=!rows.length?'':`<strong>${entries.length} sessions · ${duplicates} duplicates skipped</strong>
    ${errors.length?`<p class="error">${esc(errors[0])}</p>`:''}
    ${slots.length?`<fieldset class="stack"><legend>Optional study time after class</legend>
      <small>Calculated locally from your classes and existing plans. Select any to add.</small>
      ${slots.map(s=>`<label class="scale-check"><input type="checkbox" name="study-slot" value="${s.date}T${s.time}">${dateLabel(s.date)} · ${s.time}–${s.end} · ${esc(s.title)}</label>`).join('')}</fieldset>`:''}
    ${conflicts.length?`<details><summary>${conflicts.length} timetable overlaps</summary>${conflicts.slice(0,20).map(s=>`<small>${esc(s)}</small>`).join('')}</details>
      <label><input type="checkbox" id="accept-overlap" required> Keep overlapping classes</label>`:''}`;
  $('#schedule-save').disabled=$('#schedule-pdf').disabled||!!errors.length||!entries.length;
  return plan;
}
function saveSchedule(){
  if($('#schedule-pdf').disabled)return;
  const allow=$('#accept-overlap')?.checked;
  const selected=new Set([...document.querySelectorAll('[name="study-slot"]:checked')].map(el=>el.value));
  const {entries,errors,conflicts,slots}=countSchedule();
  if(!entries.length||errors.length||conflicts.length&&!allow)return;
  const batch=newRecordId();
  profile.work.tasks.push(...entries.map(entry=>({...entry,id:newRecordId(),batch})));
  const study=slots.filter(s=>selected.has(s.date+'T'+s.time));
  for(const s of study)profile.work.tasks.push({id:newRecordId(),batch,kind:'Study',title:s.title,when:s.date+'T'+s.time,end:s.end,remind:5,done:false});
  profile.work.termStart=$('#term-start').value;
  const table=periodSettings();
  if(JSON.stringify(table)===JSON.stringify(defaultPeriods))delete profile.work.periods;
  else profile.work.periods=table;
  selectedDay=(entries.find(e=>e.when.slice(0,10)>=dayKey())||entries[0]).when.slice(0,10);
  dialog.close();persist();navigate('planner');checkReminders();
  toast(entries.length+' class sessions'+(study.length?' and '+study.length+' study blocks':'')+' added to Planner.');
}
function scheduleAction(action,button){
  if(action==='importSchedule')timetableDialog();
  else if(action==='readSchedule')chooseTimetable($('#schedule-pdf'),true);
  else if(action==='addPeriod'){
    $('#period-settings').insertAdjacentHTML('beforeend',periodLine());updatePeriods();
  }else if(action==='dropPeriod'){button.closest('.period-line').remove();updatePeriods();}
  else if(action==='resetPeriods'){$('#period-settings').innerHTML=defaultPeriods.map(periodLine).join('');updatePeriods();}
  else if(action==='fillWeeks'){
    const weeks=$('#all-weeks').value.trim();
    if(weekNumbers(weeks).length){
      for(const el of document.querySelectorAll('[data-column=weeks]')){
        const row=el.closest('.course-row');
        if(!el.value||row.dataset.assumed){el.value=weeks;delete row.dataset.assumed;}
      }
      countSchedule();
    }else $('#schedule-note').textContent='Check the weeks, for example 1-16 odd.';
  }else if(action==='dropClass'){button.closest('.course-row').remove();countSchedule();}
  else if(action==='extraClass'){
    $('#schedule-rows').insertAdjacentHTML('beforeend',scheduleLine());
    countSchedule();$('#schedule-rows .course-row:last-child select').focus();
  }else if(action==='undoSchedule'){
    const batch=profile.work.tasks.findLast(t=>t.batch)?.batch;
    if(batch)modal('Remove last timetable?',`<p>This removes all ${profile.work.tasks.filter(t=>t.batch===batch).length} planner entries from your last import, including completed classes. Individually edited classes stay.</p><div class="buttons"><button class="secondary" data-action="close">Cancel</button><button class="primary danger" data-action="confirmUndo" data-id="${esc(batch)}">Remove sessions</button></div>`);
  }else if(action==='confirmUndo'){
    profile.work.tasks=profile.work.tasks.filter(t=>t.batch!==button.dataset.id);
    const previous=profile.work.tasks.findLast(t=>t.batch&&t.week);
    profile.work.termStart=previous?shiftDay(mondayOf(previous.when.slice(0,10)),(1-previous.week)*7):'';
    dialog.close();persist();render();
  }else return false;
  return true;
}
