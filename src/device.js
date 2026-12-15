// The file edition is a single offline profile. Nothing is sent to the hosted app.
const profileKey = 'gradtwin.profile.v1';
const utf8 = new TextEncoder();
const bytes = n => crypto.getRandomValues(new Uint8Array(n));
function encode(buf) {
  const bytes = new Uint8Array(buf);
  let raw='';
  for(let i=0;i<bytes.length;i+=16384) raw+=String.fromCharCode(...bytes.subarray(i,i+16384));
  return btoa(raw);
}
const decode = value => Uint8Array.from(atob(value), c => c.charCodeAt(0));

async function deviceKey(password, salt = encode(bytes(16))) {
  const base = await crypto.subtle.importKey('raw',utf8.encode(password),'PBKDF2',false,['deriveKey']);
  const key = await crypto.subtle.deriveKey({
    name:'PBKDF2', salt:decode(salt), iterations:600000, hash:'SHA-256'
  }, base, {name:'AES-GCM', length:256}, false, ['encrypt','decrypt']);
  return {key, salt};
}

async function saveDevice(profile, session) {
  const iv = bytes(12);
  const body = await crypto.subtle.encrypt({name:'AES-GCM', iv},session.key,utf8.encode(JSON.stringify(profile)));
  localStorage.setItem(profileKey, JSON.stringify({iv:encode(iv), salt:session.salt, body:encode(body)}));
}

async function openDevice(password,encoded=localStorage.getItem(profileKey)) {
  const record = JSON.parse(encoded);
  const session = await deviceKey(password, record.salt);
  const raw = await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(record.iv)}, session.key,decode(record.body));
  const profile = readProfile(JSON.parse(new TextDecoder().decode(raw)));
  if (!profile) throw new Error('Unreadable profile');
  return {profile,session};
}
