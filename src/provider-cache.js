// Server only. Each warm process shares bounded, short-lived provider results.
const providerLifetime=6*60*60*1000;
const providerCache=new Map();
const providerRequests=new Map();
const providerBuckets=new Map();
const bucketCapacity=30,tokenInterval=3600000/bucketCapacity;
function spendToken(request){
  const h=request.headers;
  const forwarded=h.get('x-vercel-forwarded-for')||h.get('x-forwarded-for')||h.get('cf-connecting-ip')||h.get('x-real-ip')||'local';
  const ip=forwarded.split(',',1)[0].trim().toLowerCase().replace(/^::ffff:/,'').slice(0,64);
  const now=Date.now(),bucket=providerBuckets.get(ip);
  const balance=bucket?Math.min(bucketCapacity,bucket.tokens+Math.max(0,now-bucket.updated)/tokenInterval):bucketCapacity;
  if(balance<1)return Math.ceil((1-balance)*tokenInterval/1000);
  // Bound memory on busy deployments. A full bucket needs no saved state.
  if(!bucket&&providerBuckets.size>=4096){
    for(const [id,b] of providerBuckets)if(now-b.updated>=3600000)providerBuckets.delete(id);
    if(providerBuckets.size>=4096)return 120;
  }
  providerBuckets.set(ip,{tokens:balance-1,updated:now});
  return 0;
}
// Charge once, at the first real provider call. Hits, followers and local
// answers cost no tokens. A search may issue multiple provider calls.
function providerUsage(request,transport){
  const usage={retryAfter:0};
  let checked=false,tavily=0,kimi=0;
  usage.call=async(url,init)=>{
    if(!checked){checked=true;usage.retryAfter=spendToken(request);}
    if(usage.retryAfter)throw Error('Rate limited');
    if(url==='https://api.tavily.com/search')tavily++;else kimi++;
    return transport(url,init);
  };
  // Only fixed route names and counts leave this module. Count attempts,
  // including retries, exactly where the transport is invoked.
  usage.report=(endpoint,result)=>{
    console.info(JSON.stringify({endpoint,hit:+result.cached,miss:+!result.cached,upstreamCalls:tavily+kimi,tavily,kimi}));
  };
  return usage;
}
function limitedResponse(seconds){
  return Response.json({mode:'unavailable',reason:'rate_limited',cards:[],
    error:'Too many requests from this network. Please try again in a couple of minutes.'},
    {status:429,headers:{'cache-control':'no-store','retry-after':String(seconds)}});
}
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
  const size=input.activity==='guidance'?input.years:[15,20].includes(input.count)?input.count:5;
  return providerKey('kimi/'+input.activity,{model,region,profile,school,country,size});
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
const preloadPaused=env=>String(env.PRELOAD_ENABLED).trim().toLowerCase()==='false';
async function loadProvider(key,load,keep=()=>true,cacheOnly=false){
  const cached=key&&cachedProvider(key);
  if(cached)return cached;
  if(cacheOnly)return {value:null,cached:false};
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
export {providerCache,providerKey,studyKey,loadProvider,providerLifetime,providerUsage,providerBuckets,limitedResponse,preloadPaused};
