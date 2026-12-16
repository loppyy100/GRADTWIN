// Server only. Each warm process shares bounded, short-lived provider results.
const providerLifetime=6*60*60*1000;
const providerCache=new Map();
const providerRequests=new Map();
function cacheInput(value){
  if(typeof value==='string')return value.normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase();
  if(Array.isArray(value))return value.map(cacheInput).sort();
  if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,cacheInput(value[k])]));
  return value;
}
function providerKey(endpoint,query){
  return JSON.stringify([endpoint,cacheInput(query)]);
}
// Private notes, résumé text, interviews, personal messages and timetable contents
// have no shared key. Only the allowlisted automatic study request can be shared.
function studyKey(input,model,region){
  if(!['flashcards','guidance'].includes(input.activity))return null;
  let profile;
  try{profile=JSON.parse(input.brief);}catch{return null;}
  if(!profile||typeof profile!=='object'||Array.isArray(profile)||
    !(profile.major||profile.topic))return null;
  for(const [field,item] of Object.entries(profile)){
    if(['goals','courses'].includes(field)){
      if(!Array.isArray(item)||item.length>48||!item.every(s=>typeof s==='string'&&s.length<=150))return null;
    }else if(!['topic','major','year','duration','country','school','role'].includes(field)||
      typeof item!=='string'||item.length>150)return null;
  }
  const school=typeof input.school==='string'?input.school.slice(0,120):'';
  const country=typeof input.country==='string'?input.country.slice(0,96):'';
  return providerKey('kimi/'+input.activity,{model,region,profile,school,country,count:input.count,years:input.years});
}
function cachedProvider(key){
  const entry=providerCache.get(key);
  if(!entry)return;
  if(Date.now()-entry.saved>=providerLifetime){providerCache.delete(key);return;}
  return {...entry,cached:true};
}
function saveProvider(key,value,saved){
  const size=key.length+JSON.stringify(value).length;
  if(size>1000000)return;
  let total=size;
  for(const [id,entry] of providerCache){
    if(saved-entry.saved>=providerLifetime)providerCache.delete(id);
    else total+=entry.size;
  }
  while(providerCache.size&&(providerCache.size>=512||total>8000000)){
    const first=providerCache.keys().next().value;
    total-=providerCache.get(first).size;
    providerCache.delete(first);
  }
  providerCache.set(key,{value,saved,size});
}
async function loadProvider(key,load,keep=()=>true){
  const cached=key&&cachedProvider(key);
  if(cached)return cached;
  if(!key)return {value:await load(),saved:Date.now(),cached:false};
  const pending=providerRequests.get(key);
  if(pending)return {...await pending,cached:true,joined:true};
  // Publish the promise before starting I/O. A failure must leave the key retryable.
  const result=Promise.resolve().then(load).then(value=>{
    const saved=Date.now();
    if(keep(value))saveProvider(key,value,saved);
    return {value,saved,cached:false};
  });
  providerRequests.set(key,result);
  try{return await result;}
  finally{providerRequests.delete(key);}
}
export {providerCache,providerKey,studyKey,loadProvider,providerLifetime};
