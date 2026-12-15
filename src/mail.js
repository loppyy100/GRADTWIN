// User-driven, send-only Gmail OAuth. Nothing is queued or sent on page load.
const sendScope='https://www.googleapis.com/auth/gmail.send';
let mailbox=null,mailClient='',letter=null,mailBusy=false,mailVersion=0,gsiLoading=null;
function resetMail(){
  mailVersion++;mailbox=null;letter=null;mailBusy=false;
}
function mailFiles(){return profile.work.materials.filter(f=>picked.has(f.id));}
function fileSummary(files){
  return `<ul class="attachment-list">${files.map(f=>`<li>${icon('paper',15)}<span>${esc(f.name)}</span><small>${fileSize(f.size)}</small></li>`).join('')}</ul>`;
}
function mailNotice(msg){
  if(dialog.open&&$('#mail-note'))$('#mail-note').textContent=msg;
}
function loadGoogle(){
  if(window.google?.accounts?.oauth2)return Promise.resolve();
  if(gsiLoading)return gsiLoading;
  gsiLoading=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='https://accounts.google.com/gsi/client';script.async=true;
    script.referrerPolicy='strict-origin-when-cross-origin';
    script.onload=resolve;script.onerror=()=>{gsiLoading=null;reject(new Error());};
    document.head.append(script);
  });
  return gsiLoading;
}
async function prepareConnection(){
  const version=mailVersion;
  if(isFile()||!window.location)return;
  if(window.location.protocol!=='https:'&&!['localhost','127.0.0.1'].includes(window.location.hostname)){
    mailNotice('Direct Gmail needs the host laptop or HTTPS. Manual email is available here.');return;
  }
  try{
    const res=await fetch('/api/gmail',{cache:'no-store',signal:AbortSignal.timeout(5000)});
    if(!res.ok)return;
    const {clientId}=await res.json();
    if(!clientId||version!==mailVersion)return;
    mailClient=clientId;
    mailNotice('Getting Google sign-in ready…');
    await loadGoogle();
    if(version!==mailVersion||!dialog.open||!$('#link-gmail'))return;
    $('#link-gmail').hidden=false;
    mailNotice('Connect grants permission to identify your email and send messages. GradTwin cannot read your inbox.');
  }catch{mailNotice('Google sign-in is unavailable. Use the manual option below.');}
}
function connectGmail(){
  if(!mailClient||!window.google?.accounts?.oauth2)return;
  const version=mailVersion;
  mailNotice('Choose a Google account in the popup.');
  const fail=()=>{if(version===mailVersion)mailNotice('Gmail was not connected. Check popup permissions, the registered site address and Google consent.');};
  try{
    const client=window.google.accounts.oauth2.initTokenClient({
      client_id:mailClient,scope:'openid email '+sendScope,include_granted_scopes:false,
      error_callback:fail,callback:async result=>{
        if(version!==mailVersion)return;
        if(result.error||!result.access_token||!result.scope?.split(' ').includes(sendScope))return fail();
        try{
          const res=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{
            headers:{Authorization:'Bearer '+result.access_token},redirect:'error',signal:AbortSignal.timeout(10000)});
          const user=await res.json();
          if(!res.ok||!validRecipient(user.email)||!user.email_verified)return fail();
          if(version!==mailVersion||!dialog.open||!$('#mail-form'))return;
          mailbox={email:user.email,token:result.access_token,until:Date.now()+1000*(Number(result.expires_in)||3000)-30000};
          rememberLetter();composeMail();
        }catch{fail();}
      }
    });
    client.requestAccessToken({prompt:'select_account'});
  }catch{fail();}
}
function rememberLetter(){
  const form=$('#mail-form');
  if(form)letter=Object.fromEntries(new FormData(form));
}
function composeMail(){
  if(mailBusy)return;
  mailVersion++;
  if(mailbox&&Date.now()>=mailbox.until)mailbox=null;
  const files=mailFiles();
  if(!files.length){modal('Choose homework','<p>Use Attach on the file or files you want to submit. Then choose Prepare email.</p>');return;}
  const title=files[0].course+' · '+files[0].name.replace(/\.[^.]+$/,'');
  const draft=letter||{to:'',subject:title.slice(0,140),body:'Hello,\n\nPlease find my homework attached.\n\nThank you,\n'+profile.name};
  modal('Submit homework',`<form class="stack data-form" id="mail-form">
    ${mailbox?`<div class="row"><strong>From ${esc(mailbox.email)}</strong><button type="button" class="inline" data-action="mailDisconnect">Disconnect in this tab</button></div>`:
      '<button type="button" id="link-gmail" hidden class="secondary" data-action="mailConnect">Connect Gmail</button>'}
    <small id="mail-note" role="status">${mailbox?'Review attachments before sending. Your Gmail connection stays in this tab.':isFile()?'File preview · Use manual email or open a configured GradTwin server.':'Direct sending needs the host’s Google client ID. Manual email works without setup.'}</small>
    <label>Instructor email<input type="email" name="to" value="${esc(draft.to)}" placeholder="instructor@university.edu" maxlength="254" required></label>
    <label>Subject<input name="subject" value="${esc(draft.subject)}" maxlength="140" required></label>
    <label>Message<textarea rows="5" name="body" maxlength="3500" required>${esc(draft.body)}</textarea></label>
    ${fileSummary(files)}<p class="error" hidden role="alert"></p>
    ${mailbox?'<button class="primary">Review email and files</button>':''}
    <button type="submit" name="manual" value="yes" class="secondary" data-manual="yes">Open Gmail manually ↗</button>
    <p>Manual mode opens a draft with the address and text in the Gmail link. Download and attach the files yourself before sending.</p></form>`);
  if(!mailbox)prepareConnection();
}
function validRecipient(v){
  return typeof v==='string'&&v.length<=254&&/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(v);
}
function reviewLetter(form,manual){
  if(mailBusy)return;
  letter=Object.fromEntries(new FormData(form));
  const to=letter.to.trim(),subject=letter.subject.trim(),body=letter.body.trim(),files=mailFiles();
  const fail=t=>message(form.querySelector('.error'),t);
  if(!validRecipient(to)||!subject||/[\r\n]/.test(subject)||!body||!files.length)return fail('Check the instructor address, subject, message and attachments.');
  letter={to,subject,body};
  if(manual||!mailbox){
    const url='https://mail.google.com/mail/?view=cm&fs=1&to='+encodeURIComponent(to)+'&su='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
    modal('Attach these files in Gmail',`<p>No email has been sent. Download each file below and attach it in the Gmail draft. Check the instructor’s address there.</p>
      <div class="stack">${files.map(f=>`<button class="inline" data-action="fileGet" data-id="${f.id}">Download ${esc(f.name)}</button>`).join('')}
      <a class="primary" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Open Gmail draft ↗</a>
      <button class="inline" data-action="mailOpen">Edit email</button></div>`);
    return;
  }
  if(files.reduce((n,m)=>n+m.size,0)>15*1024*1024)return fail('For direct sending, keep the combined attachments under 15 MB. Remove a file or use manual email.');
  modal('Review your submission',`<section class="mail-review"><p>From <strong>${esc(mailbox.email)}</strong></p><p>To <strong>${esc(to)}</strong></p>
    <h3>${esc(subject)}</h3><p class="preserve">${esc(body)}</p>${fileSummary(files)}
    <p id="mail-note" role="status">Send this message and ${files.length} attached file(s) now?</p>
    <div class="buttons"><button class="secondary" data-action="mailOpen">Edit</button>
      <button class="primary" id="mail-send" data-action="mailSend">Send with Gmail</button></div></section>`);
}
function base64Bytes(bytes){
  let raw='';
  for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384));
  return btoa(raw);
}
const encodeText=s=>base64Bytes(new TextEncoder().encode(s));
const wrapMail=s=>s.match(/.{1,76}/g)?.join('\r\n')||'';
async function gmailMessage(from,draft,files,read=getMaterial){
  if(!validRecipient(from)||!validRecipient(draft.to)||/[\r\n]/.test(draft.subject)||!files.length)throw new Error('Invalid email');
  const boundary='gradtwin-'+newRecordId();
  const subject=Array.from(draft.subject.matchAll(/.{1,15}/gu),m=>'=?UTF-8?B?'+encodeText(m[0])+'?=').join('\r\n ');
  const lines=['From: '+from,'To: '+draft.to,'Subject: '+subject,'Date: '+new Date().toUTCString(),
    'MIME-Version: 1.0','Content-Type: multipart/mixed; boundary="'+boundary+'"','','--'+boundary,
    'Content-Type: text/plain; charset="UTF-8"','Content-Transfer-Encoding: base64','',wrapMail(encodeText(draft.body))];
  for(const f of files){
    const blob=await read(f);
    const name=safeFilename(f.name);
    const fallback=name.replace(/[^\w. -]/g,'_');
    const encoded=encodeURIComponent(name).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16));
    lines.push('--'+boundary,'Content-Type: '+materialTypes[f.type],
      'Content-Disposition: attachment; filename="'+fallback+'";', " filename*=UTF-8''"+encoded,
      'Content-Transfer-Encoding: base64','',wrapMail(base64Bytes(new Uint8Array(await blob.arrayBuffer()))));
  }
  lines.push('--'+boundary+'--','');
  return encodeText(lines.join('\r\n')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
async function submitHomework(){
  if(mailBusy||!letter||!mailbox||!dialog.open||!$('#mail-send'))return;
  if(Date.now()>=mailbox.until){mailbox=null;composeMail();mailNotice('Please reconnect and review again.');return;}
  const version=mailVersion,account=mailbox;
  mailBusy=true;
  $('#mail-send').disabled=true;mailNotice('Preparing your attachments…');
  let attempted=false;
  try{
    const raw=await gmailMessage(account.email,letter,mailFiles());
    if(version!==mailVersion||!dialog.open||account!==mailbox)return;
    mailNotice('Sending through Gmail…');attempted=true;
    const res=await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(45000),
      headers:{Authorization:'Bearer '+account.token,'Content-Type':'application/json'},body:JSON.stringify({raw})});
    if(version!==mailVersion)return;
    if(!res.ok){
      if(res.status===401||res.status===403)mailbox=null;
      throw new Error();
    }
    const sent=await res.json();
    if(!sent.id)throw new Error();
    if(version!==mailVersion)return;
    const address=letter.to;
    picked.clear();letter=null;
    modal('Gmail accepted your email',`<p>Sent to ${esc(address)}. Check Gmail’s Sent folder for your copy. Your school may require a separate portal submission.</p><button class="primary" data-action="close">Done</button>`);
    if(route==='library')render();
  }catch{
    if(version===mailVersion)mailNotice(attempted?'Could not confirm sending. Check Gmail’s Sent folder before trying again. Choose Edit to reconnect.':'Could not open every attachment on this device. Nothing was sent.');
  }finally{if(version===mailVersion)mailBusy=false;}
}
function mailAction(action){
  switch(action){
    case 'mailOpen':composeMail();break;
    case 'mailConnect':connectGmail();break;
    case 'mailDisconnect':rememberLetter();mailbox=null;composeMail();break;
    case 'mailSend':submitHomework();break;
    default:return false;
  }
  return true;
}
