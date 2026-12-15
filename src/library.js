// The profile carries a small index. File contents remain on this device.
let guestFiles=new Map(),picked=new Set(),libraryFilter='',libraryQuery='',filePreview='',libraryBusy=false,previewToken=0;
function releasePreview(){
  previewToken++;
  if(filePreview)URL.revokeObjectURL(filePreview);
  filePreview='';
}
function resetLibrary(){
  releasePreview();guestFiles.clear();picked.clear();libraryFilter=libraryQuery='';libraryBusy=false;resetMail();
}
function libraryDB(action,id,value){
  return new Promise((resolve,reject)=>{
    const request=window.indexedDB.open('gradtwin.materials',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('files');
    request.onerror=()=>reject(new Error('Storage unavailable'));
    request.onsuccess=()=>{
      const db=request.result;
      try{
        const tx=db.transaction('files',action==='get'?'readonly':'readwrite'),store=tx.objectStore('files');
        const op=action==='get'?store.get(id):action==='put'?store.put(value,id):store.delete(id);
        tx.oncomplete=()=>{db.close();resolve(op.result);};
        tx.onabort=()=>{db.close();reject(new Error('File operation failed'));};
      }catch(e){db.close();reject(e);}
    };
  });
}
async function storeMaterial(info,blob,key=session){
  if(guest&&!key){
    if(guestId&&window.indexedDB)await libraryDB('put',guestId+':'+info.id,blob);
    guestFiles.set(info.id,blob);return;
  }
  let value=blob;
  if(local){
    const iv=crypto.getRandomValues(new Uint8Array(12));
    value={iv,bytes:await crypto.subtle.encrypt({name:'AES-GCM',iv},key.key,await blob.arrayBuffer())};
  }
  await libraryDB('put',info.id,value);
}
async function keepGuestFiles(result,key){
  for(const m of result.work?.materials||[]){
    if(guestFiles.has(m.id)||guestId)await storeMaterial(m,await getMaterial(m),key);
  }
}
async function removeMaterial(m){
  if(guest){
    if(guestId&&window.indexedDB)await libraryDB('delete',guestId+':'+m.id);
    guestFiles.delete(m.id);
  }
  else await libraryDB('delete',m.id);
}
async function getMaterial(m){
  const key=session,source=guest?guestFiles.get(m.id)||(guestId&&await libraryDB('get',guestId+':'+m.id)):await libraryDB('get',m.id);
  if(!source)throw new Error('Missing file');
  const bytes=local&&!guest?await crypto.subtle.decrypt({name:'AES-GCM',iv:source.iv},key.key,source.bytes):source;
  const file=new Blob([bytes],{type:materialTypes[m.type]});
  if(file.size!==m.size)throw new Error('Incomplete file');
  return file;
}
function fileSize(n){return n<1024?n+(n===1?' byte':' bytes'):n<1048576?Number((n/1024).toFixed(1))+' KB':(n/1048576).toFixed(1)+' MB';}
function libraryMatches(){
  const fold=s=>s.trim().replace(/\s+/g,' ').toLowerCase();
  return profile.work.materials.filter(m=>(!libraryFilter||fold(m.course)===fold(libraryFilter))&&fold(m.name+' '+m.course).includes(fold(libraryQuery)));
}
function refreshLibrary(){
  $('#materials').innerHTML=libraryList();
  $('#file-count').textContent=libraryCount();
}
function libraryCount(){
  const list=libraryMatches(),n=list.length;
  return n+(n===1?' file':' files')+' · '+fileSize(list.reduce((sum,m)=>sum+m.size,0));
}
function libraryList(){
  const list=libraryMatches();
  if(!list.length)return profile.work.materials.length||libraryFilter||libraryQuery.trim()?
    '<section class="card empty" role="status"><h3>No matching materials</h3><p>Try another course or filename.</p><button class="inline" data-action="fileReset">Clear filters</button></section>':
    '<section class="card empty"><h3>Your shelf is ready</h3><p>Upload a lecture PDF, slides or an assignment. You can also write a note here.</p></section>';
  return `<div class="file-grid">${list.map(m=>`<article class="card material ${picked.has(m.id)?'picked':''}">
    <div class="row"><span class="file-stamp">${icon('paper',18)} ${m.type.toUpperCase()}</span>
      <button class="inline" data-action="filePick" data-id="${m.id}" aria-pressed="${picked.has(m.id)}">${picked.has(m.id)?icon('check',16)+'Selected':icon('plus',16)+'Attach'}</button></div>
    <h3>${esc(m.name)}</h3><small>${esc(m.course)} · ${fileSize(m.size)} · ${m.date}</small>
    <div class="links">${['pdf','txt','md','png','jpg','jpeg','webp'].includes(m.type)?`<button class="inline" data-action="fileView" data-id="${m.id}">View</button>`:''}
      <button class="inline" data-action="fileStudy" data-id="${m.id}">Study</button>
      <button class="inline" data-action="fileGet" data-id="${m.id}">Download</button>
      <button class="inline" data-action="fileDelete" aria-label="Delete ${esc(m.name)}" data-id="${m.id}">${icon('trash',16)}</button></div>
  </article>`).join('')}</div>`;
}
function libraryPage(){
  const files=profile.work.materials;
  const courses=[...new Set(files.map(m=>m.course))].sort();
  if(!courses.includes(libraryFilter))libraryFilter='';
  return `<section class="card journey-intro">
    <div class="row"><div><small id="file-count" aria-live="polite">${libraryCount()}</small><h2>Course materials</h2></div>
      <div class="grade-tools"><button class="inline" data-action="fileNote">${icon('edit',17)}New note</button>
      <button class="primary compact" data-action="fileNew">${icon('plus',17)}Upload files</button></div></div>
    <p>${guest?guestId&&window.indexedDB?'Files stay in this browser until you end the guest session.':'Keep a copy of your files before closing this tab.':local?'Files are encrypted in this browser. Profile exports include the list only. Keep a separate copy of your files.':'File contents stay in this browser. Names and subjects are saved in your account. Keep the original files.'}</p>
    ${guest&&!sampleMode&&deviceAvailable&&!locked?'<button class="inline" data-action="saveLater">Save profile</button>':''}
    ${guidanceSlot('library')}
    <div class="library-tools data-form"><input id="file-search" type="search" placeholder="Find a reading or assignment" aria-label="Search materials" value="${esc(libraryQuery)}">
    <select id="file-filter" aria-label="Course"><option value="">All courses</option>${courses.map(c=>`<option value="${esc(c)}" ${c===libraryFilter?'selected':''}>${esc(c)}</option>`).join('')}</select></div>
  </section>
  <div class="row hand-in"><div><h2>Submit homework</h2><small>Use Attach on each file, then review the email.</small></div>
    <button class="secondary compact" id="mail-open" data-action="mailOpen" ${picked.size?'':'disabled'}>${icon('send',17)} Prepare email (${picked.size})</button></div>
  <div id="materials">${libraryList()}</div>`;
}
function fileForm(note){
  const courses=[...new Set([...profile.work.grades.subjects.map(c=>c.name),...profile.work.materials.map(m=>m.course)])];
  modal(note?'New study note':'Add materials',`<form class="stack data-form" id="file-form" data-note="${note}">
    <label>Course or folder<input name="course" maxlength="90" list="file-courses" value="${esc(libraryFilter)}" placeholder="General"></label>
    <datalist id="file-courses">${courses.map(t=>`<option value="${esc(t)}"></option>`).join('')}</datalist>
    ${note?`<label>Title<input maxlength="145" name="title" required></label>
      <label>Note<textarea name="note" maxlength="60000" rows="8" required></textarea></label>`:
      `<label>Choose files<input type="file" id="file-picker" multiple accept="${Object.keys(materialTypes).map(k=>'.'+k).join(',')}" required></label>
      <p>PDF, DOCX, PPTX, XLSX, TXT, Markdown, PNG, JPEG or WebP. Up to 20 MB per file.</p>`}
    <p class="error" hidden role="alert"></p><button class="primary">Save to library</button></form>`);
}
function safeFilename(name){return name.replace(/[\\/\x00-\x1f\x7f]/g,'_').trim();}
async function saveMaterials(form){
  if(libraryBusy)return;
  const note=form.dataset.note==='true',v=Object.fromEntries(new FormData(form));
  const course=v.course.trim()||'General';
  const fail=t=>message(form.querySelector('.error'),t);
  if(note&&(!v.title.trim()||!v.note.trim()))return fail('Enter a title and note.');
  const entries=note?[{name:v.title+'.txt',blob:new Blob([v.note],{type:'text/plain'})}]:
    Array.from($('#file-picker').files,f=>({name:f.name,blob:f}));
  const owner=profile,w=owner.work;
  if(!entries.length||entries.length+w.materials.length>250)return fail('Choose at least one file. A library holds 250 files.');
  const batch=[];
  for(const {name,blob} of entries){
    const type=name.split('.').pop().toLowerCase();
    if(!name.includes('.')||!Object.hasOwn(materialTypes,type)||blob.size<1||blob.size>20971520||name.length>160)
      return fail('Check the file type, filename length and size. Files must contain data and be at most 20 MB.');
    batch.push({info:{id:newRecordId(),name:safeFilename(name),type,course,date:dayKey(),size:blob.size},blob});
  }
  libraryBusy=true;form.querySelector('.primary').disabled=true;
  try{
    for(const {info,blob} of batch){
      if(profile!==owner)throw new Error();
      await storeMaterial(info,blob);
    }
    if(profile!==owner)return;
    w.materials.unshift(...batch.map(x=>x.info));libraryFilter=libraryQuery='';
    persist();if(dialog.open&&$('#file-form')===form)dialog.close();if(route==='library')render();toast('Saved to your library.');
  }catch{
    await Promise.allSettled(batch.map(({info})=>removeMaterial(info)));
    fail('Could not store these files. Check available browser storage or try fewer files.');
  }finally{libraryBusy=false;form.querySelector('.primary').disabled=false;}
}
async function useFile(m,action){
  if(action!=='fileGet')releasePreview();
  const token=previewToken,owner=profile;
  try{
    const blob=await getMaterial(m);
    if(token!==previewToken||profile!==owner||route!=='library')return;
    const plain=['txt','md'].includes(m.type);
    if(action==='fileGet'){
      const a=document.createElement('a'),url=URL.createObjectURL(blob);
      a.href=url;a.download=m.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);return;
    }
    const text=plain?await blob.slice(0,action==='fileStudy'?10000:120000).text():'';
    if(token!==previewToken||profile!==owner||route!=='library')return;
    if(action==='fileStudy'){
      if(!plain){
        modal('Study this material',`<form class="data-form stack" id="excerpt-form" data-id="${m.id}"><p>${esc(m.name)} · Paste a section to quiz yourself on. TOBULUS sees only the text you send.</p>
          <label>Excerpt or question<textarea rows="8" maxlength="10000" name="excerpt" required></textarea></label>
          <button class="primary">Prepare a study question</button></form>`);return;
      }
      return studyExcerpt(text,m);
    }
    if(!plain)filePreview=URL.createObjectURL(blob);
    modal('Reading desk',`<div class="file-preview"><h3>${esc(m.name)}</h3>
      ${plain?`<pre>${esc(text)}${blob.size>120000?'\n… Download for the rest.':''}</pre>`:m.type==='pdf'?`<iframe title="PDF preview" src="${filePreview}"></iframe>`:`<img alt="${esc(m.name)}" src="${filePreview}">`}
      <div class="links"><button class="inline" data-action="fileStudy" data-id="${m.id}">Study with TOBULUS</button>
      <button class="inline" data-action="fileGet" data-id="${m.id}">Download original</button></div></div>`);
  }catch{modal('File unavailable','<p>Open the browser where you added this material, or upload the original again here.</p>');}
}
function studyExcerpt(text,material){
  if(chatPending){modal('TOBULUS is busy','<p>Wait for your current answer, then open this reading again.</p>');return;}
  if(!text.trim()){modal('Add an excerpt','<p>Enter some text to prepare your study question.</p>');return;}
  if(dialog.open)dialog.close();
  studyTopic=material?(material.course+' · '+material.name.replace(/\.[^.]+$/,'')).slice(0,110):'My reading';
  studyDraft='Quiz me on '+studyTopic+'. Ask one question at a time, using only this excerpt, and wait for my answer.\n\n'+text.trim().slice(0,10000);
  openStudy();
}
function fileAction(action,button){
  if(!action.startsWith('file'))return false;
  const files=profile.work.materials,id=button.dataset.id,m=files.find(x=>x.id===id);
  switch(action){
    case 'fileReset':libraryQuery=libraryFilter='';render();break;
    case 'fileNew':case 'fileNote':fileForm(action==='fileNote');break;
    case 'filePick':
      letter=null;
      if(picked.has(id))picked.delete(id);else picked.add(id);
      $('#mail-open').disabled=!picked.size;
      $('#mail-open').innerHTML=icon('send',17)+' Prepare email ('+picked.size+')';
      $('#materials').innerHTML=libraryList();break;
    case 'fileStudy':case 'fileGet':case 'fileView':useFile(m,action);break;
    case 'fileDelete':modal('Delete material?',`<p>This removes ${esc(m.name)} from your library.</p>
      <button class="primary danger" data-action="fileRemove" data-id="${id}">Delete file</button>`);break;
    case 'fileRemove':{
      const owner=profile;
      removeMaterial(m).then(()=>{
        if(owner!==profile)return;
        if(picked.delete(id))letter=null;owner.work.materials=files.filter(x=>x.id!==id);
        dialog.close();persist();render();
      }).catch(()=>modal('Could not delete file','<p>Check browser storage and try again.</p>'));break;
    }
    default:return false;
  }
  return true;
}

function seedReadings(work,date){
  const pdf=Uint8Array.from(atob('__READING__'),c=>c.charCodeAt(0));
  const note='Practice · Choosing a route\n\nCompare breadth-first search with Dijkstra’s algorithm. Which would you use when every edge has the same cost? What changes if different paths take different amounts of time and all costs are nonnegative?\n\nDraw a graph with five locations. Trace the order in which each method explores it.';
  for(const [name,course,type,content] of [['Overfitting study guide.pdf','Machine learning','pdf',pdf],['Shortest paths.txt','Data structures','txt',note]]){
    const blob=new Blob([content],{type:materialTypes[type]}),id=newRecordId();
    work.materials.push({id,name,course,type,date,size:blob.size});
    guestFiles.set(id,blob);
  }
}
