import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,openSync,closeSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {spawnSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {runInNewContext,Script} from 'node:vm';
import worker from '../dist/server/index.js';
import {localRequest,demoHosts} from '../server.mjs';
import {providerCache,providerLifetime,providerBuckets} from '../src/provider-cache.js';
// Provider tests always inject a transport. A missing mock must never spend credits.
globalThis.fetch=async()=>{throw Error('The test suite cannot use the network.');};
test.beforeEach(()=>{providerCache.clear();providerBuckets.clear();});
const source = file=>readFileSync(file,'utf8');
const shared = source('src/countries.js').replace(/^export .*;$/gm,'')+'\n'+source('src/model.js')+'\n'+source('src/work.js')+'\n'+source('src/evidence.js').replace(/^export /gm,'');
const student = {
  name:'Student Example',school:'Example University',country:'Ghana',age:'19',
  major:'Computer Science',duration:'4',year:'2',goals:['career','people','events','resume'],role:'Engineer'
};
const site = 'https://gradtwin.example';
const tests = new DatabaseSync(':memory:');
tests.exec(source('drizzle/0000_students.sql'));
const DB = {
  prepare(sql){
    const statement=tests.prepare(sql);
    return {bind(...args){return {first:()=>statement.get(...args),run:()=>statement.run(...args)}}};
  }
};
function send(id,method='GET',profile,origin=site,path='/api/profile') {
  return worker.fetch(new Request(site+path,{
    method, headers:{origin,...(id?{'oai-authenticated-user-id':id}:{}),'content-type':'application/json'},
    body:profile===undefined?undefined:JSON.stringify(profile)
  }),{DB});
}
function mapStorage(){
  const map = new Map();
  return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k),snapshot:()=>[...map]};
}
const web={TextEncoder,TextDecoder,crypto:globalThis.crypto,btoa,atob,URL,AbortSignal,structuredClone,FormData};
const model=runInNewContext(shared+'\n;({checkStep,readProfile,countries})',web);

test('Allows optional answers and enforces a current year in range',()=>{
  assert.ok(model.countries.length>240);
  assert.ok(model.readProfile({...student, age:'', goals:[],role:''}));
  assert.ok(model.readProfile({...student,year:'1',duration:'1'}));
  assert.ok(model.readProfile({...student,duration:'6',year:'5',name:'李明'}));
  for(const invalid of [{name:'  '},{school:''},{major:''},{country:'unknown'},{age:'1.5'},{age:'-7'},{age:'121'},
    {duration:'0'},{year:'0'},{year:'5'},{year:'2.5'},{goals:['other']},{goals:['plan','plan']}]) {
    assert.equal(model.readProfile({...student,...invalid}),null);
  }
});

test('Saved local profile can be unlocked, updated, and reopened',async()=>{
  const localStorage=mapStorage();
  const device=runInNewContext(shared+'\n'+source('src/device.js')+'\n;({saveDevice,deviceKey,openDevice,profileKey})',{...web,localStorage});
  const session=await device.deviceKey('demo passphrase');
  await device.saveDevice(student,session);
  assert.doesNotMatch(localStorage.getItem(device.profileKey),/Student Example|demo passphrase|Ghana/);
  await assert.rejects(device.openDevice('oops'));
  const opened=await device.openDevice('demo passphrase');
  assert.deepEqual(structuredClone(opened.profile),student);
  await device.saveDevice({...student,school:'Another University'},opened.session);
  assert.equal((await device.openDevice('demo passphrase')).profile.school,'Another University');
});

test('Hosted first login, save, edit, reload, per-account isolation and deletion',async()=>{
  assert.equal((await send('')).status,401);
  assert.equal((await send('','GET',undefined,site,'/')).status,302);
  assert.equal((await (await send('one')).json()).profile,null);
  assert.equal((await send('one','PUT',{...student,year:'5'})).status,400);
  assert.equal((await send('one','PUT',student,'https://other.example')).status,403);
  assert.equal((await send('one','PUT',{...student,another:'ignored'})).status,200);
  assert.deepEqual((await (await send('one')).json()).profile,student);
  assert.equal((await (await send('two')).json()).profile,null);
  assert.equal((await send('two','PUT',{...student,year:'3'})).status,200);
  assert.equal((await send('one','PUT',{...student,year:'4'})).status,200);
  assert.equal((await (await send('one')).json()).profile.year,'4');
  assert.equal((await send('one','DELETE')).status,200);
  assert.equal((await (await send('one')).json()).profile,null);
  assert.equal((await (await send('two')).json()).profile.year,'3');
});

const scriptContent = html=>html.match(/<script>([\s\S]*?)<\/script>/)[1];
test('All builds embed both pets in the study scene, local fonts and executable scripts',async()=>{
  const hosted=await (await send('one','GET',undefined,site,'/')).text();
  const demo=source('GradTwin.html');
  const preview=source('GradTwin-preview.html');
  for (const html of [hosted,demo,preview]){
    const illustration=readFileSync('assets/study-night.webp','base64');
    assert.ok(html.includes('data:image/webp;base64,'+illustration));
    assert.ok(html.includes('data:font/ttf;base64,'+readFileSync('assets/GrapeNuts-Regular.ttf','base64')));
    assert.ok(html.includes('data:font/ttf;base64,'+readFileSync('assets/AdwaitaSans.ttf','base64')));
    assert.ok(html.includes('SIL OPEN FONT LICENSE'));
    assert.ok(!/__(NIGHT|HAND|FONT|STYLE|JS|PAGE)__|--academy:|--meander:/.test(html));
    assert.doesNotThrow(()=>new Script(scriptContent(html)));
  }
  assert.ok(preview.includes('data-preview="sample"'));
  assert.ok(!demo.includes('data-preview="sample"')&&!hosted.includes('data-preview="sample"'));
  assert.doesNotMatch(hosted,/const profileKey/);
  assert.match(demo,/const local = true/);
});

// A minimal DOM for exercising the actual bundled rendering functions without a network listener.
function uiContext(webFetch,location,preview=false,AudioContext){
  const nodes = new Map();
  const events={};
  class FormValues extends FormData {
    constructor(form) { super(); for(const [k,v] of form.values) this.append(k,v); }
  }
  function node(key) {
    if (!nodes.has(key)) nodes.set(key,{
      innerHTML:'',hidden:false,textContent:'',dataset:{},classList:{remove(){},add(){}},
      focus(){},scrollIntoView(){},addEventListener(){},showModal(){this.open=true;}, close(){this.open=false;},
      querySelector:node,removeAttribute(){},setAttribute(){},append(){},replaceChildren(){}
    });
    return nodes.get(key);
  }
  const store=mapStorage();
  const win={location,AudioContext,crypto:globalThis.crypto,scrollTo(){},addEventListener(){},localStorage:store};
  if(location){
    const change=(_,__,url)=>Object.assign(location,new URL(url,location.href).hash ? {hash:new URL(url,location.href).hash}:{pathname:url,hash:''});
    win.history={pushState:change,replaceState:change};
  }
  const ctx={...web,Blob,events,fetch:webFetch,FormData:FormValues,localStorage:store,window:win,setInterval(){},
    document:{documentElement:{dataset:{preview:preview?'sample':''}},querySelector:node,querySelectorAll:()=>[],addEventListener(k,fn){events[k]=fn;},getElementById:id=>node('#'+id)},
    setTimeout:fn=>{queueMicrotask(fn);},clearTimeout(){}};
  return runInNewContext(scriptContent(source(preview?'GradTwin-preview.html':'GradTwin.html')).replace(/boot\(\);\s*$/,'')+
    '\n;({boot,events,navigate,room,loadFeed,showMap,tabbyPose,forecast,yearPlan,simulate:()=>scenario,interview:()=>practice,readFile:getMaterial,useFile,submitHomework,mailFiles,gmailMessage,reviewLetter,doc:document,win:window,tickSession,toggleRadio,submitChat,runPanel,searchCampus,sampleWorkspace,importProfile,store:localStorage,pageAction,saveTask,saveResume,rememberForm,profile:()=>profile,persisted:()=>saving,showStep,savePrompt,signIn,finish,storeLocal,unlock,clearProfile,'+
    'guestMode(){guest=true},setDraft(input){draft=input},modal:dialog,el:$,body:content,tour:()=>tourStep,jobCards,studyStats,commonsPhotos,sourceState:()=>deskSources,dailyItems,sourceCacheKey,programResults,resultList,currentDeck,subjectReady:()=>Promise.all([generatedSubject?.ready,generatedSubject?.guiding]),persist})',ctx);
}

test('Setup, optional guest path, and dashboard render the entered details',async()=>{
  const ui=uiContext();
  await ui.boot();
  assert.match(ui.body.innerHTML,/Full name/);
  assert.match(ui.body.innerHTML,/Country of study/);
  assert.match(ui.body.innerHTML,/Age/);
  ui.setDraft({...student,school:'Example <School>'});
  ui.showStep(1);
  assert.match(ui.body.innerHTML,/Example &lt;School&gt;/);
  assert.match(ui.body.innerHTML,/value="2" selected>Year 2/);
  assert.doesNotMatch(ui.body.innerHTML,/Year 5<\/option>/);
  ui.showStep(2);
  assert.match(ui.body.innerHTML,/Create my twin/);
  await ui.finish();
  assert.ok(ui.modal.open);
  ui.modal.close();ui.guestMode();await ui.finish();
  assert.match(ui.body.innerHTML,/Year 2 of 4/);
  assert.match(ui.body.innerHTML,/From class to career/);
  assert.match(ui.body.innerHTML,/Living Résumé/);
  assert.doesNotMatch(ui.body.innerHTML,/card pathway|campus-note|focus-room/);
  assert.doesNotMatch(ui.body.innerHTML,/<School>/);
});
test('Stored profile goes to sign-in, sign-in skips setup and deletion restores first login',async()=>{
  const ui=uiContext();
  await ui.boot();
  ui.setDraft(student);
  ui.savePrompt(true);
  ui.el('#newPass').value=ui.el('#confirm').value='sample-testing-password';
  await ui.storeLocal(ui.el('#save'));
  assert.match(ui.body.innerHTML,/Hi, Student!/);
  await ui.boot();
  assert.match(ui.body.innerHTML,/Welcome back/);
  ui.el('#pass').value='sample-testing-password';
  await ui.unlock(ui.el('#unlock'));
  assert.match(ui.body.innerHTML,/Year 2 of 4/);
  await ui.clearProfile();
  await ui.boot();
  assert.match(ui.body.innerHTML,/Let’s get to know you/);
});

test('Submit, change, and back handlers preserve answers and reset out-of-range years',async()=>{
  const ui=uiContext();
  const submit=values=>{
    const form=ui.el('#setup');
    form.id='setup';
    form.values=values;
    ui.events.submit({target:form,preventDefault(){}});
  };
  const changeDuration=(value,previous)=>{
    ui.el('#year').value=previous;
    ui.events.change({target:{id:'duration',value}});
  };
  await ui.boot();
  submit([['name','   '],['age','']]);
  assert.match(ui.el('#name-error').textContent,/name/);
  assert.match(ui.el('#country-error').textContent,/country/);
  submit([['name','   Taylor   '],['age',''],['country','Ghana']]);
  assert.match(ui.body.innerHTML,/University or college/);
  changeDuration('4','');
  assert.match(ui.el('#yearField').innerHTML,/Year 4/);
  changeDuration('3','4');
  assert.doesNotMatch(ui.el('#yearField').innerHTML,/Year 4/);
  assert.match(ui.el('#yearField').innerHTML,/disabled selected>Year/);
  submit([['school','Example University'],['major','Math'],['duration','3'],['year','3']]);
  assert.match(ui.body.innerHTML,/Target career/);
  const choices = [['goals','career'],['goals','resume'],['role','Data analyst']];
  ui.el('#setup').values=choices;
  ui.events.click({target:{closest:()=>({dataset:{action:'back'}})}});
  assert.match(ui.body.innerHTML,/value="Math"/);
  assert.match(ui.body.innerHTML,/value="3" selected>Year 3/);
  submit([['school','Example University'],['major','Math'],['duration','3'],['year','3']]);
  assert.match(ui.body.innerHTML,/value="resume" checked/);
  assert.match(ui.body.innerHTML,/value="Data analyst"/);
  submit(choices);
  assert.equal(ui.modal.open,true);
  ui.events.click({target:{closest:()=>({dataset:{action:'guest'}})}});
  await new Promise(resolve=>setImmediate(resolve));
  assert.match(ui.body.innerHTML,/Hi, Taylor!/);
  assert.match(ui.body.innerHTML,/Career Radar/);
  assert.match(ui.body.innerHTML,/Living Résumé/);
});

const logic=runInNewContext(shared+'\n;({newWork,readProfile,readGrades,gradeStats,dayKey,shiftDay,buildSchedule,asCalendar,skillGaps,blindText})',{...web});
const local='http://127.0.0.1:4173';
const sampleEnv={KIMI_API_KEY:'example-test-only'};
function localFetch(env,transport) {
  return (path,init={})=>localRequest(new Request(new URL(path,local),{...init,headers:{origin:local,...init.headers}}),env,transport);
}
// Isolate request-count assertions for user-initiated workflows from background generation.
function interactiveFetch(env,transport){
  const request=localFetch(env,transport);
  return (url,init)=>url==='/api/kimi'&&init?.body&&['flashcards','guidance'].includes(JSON.parse(init.body).activity)
    ?Response.json({error:'No automatic deck for this test'},{status:503}):request(url,init);
}
const modelReply=content=>Response.json({choices:[{message:{content}}]});
async function signInGuest(ui){
  await ui.boot();
  ui.setDraft(student);
  ui.guestMode();
  await ui.finish();
  click(ui,'skipTour');
}

test('All thirteen app URLs work on local and hosted handlers, and files outside the app are not served',async()=>{
  for (const path of ['/home','/twin','/planner','/grades','/roadmap','/library','/interview','/career','/resume','/panel','/campus','/admissions','/profile']){
    const [dev,hosted]=await Promise.all([localFetch({})(path),send('one','GET',undefined,site,path)]);
    assert.equal(dev.status,200);
    assert.equal(hosted.status,200);
    assert.match(dev.headers.get('Content-Type'),/text\/html/);
  }
  assert.equal((await localFetch({})('/unknown')).status,404);
});
test('In-app links open different views on both file and HTTP URLs',async()=>{
  for(const loc of [new URL('file:///demo/GradTwin.html'),new URL(local+'/home')]){
    const ui=uiContext(localFetch({}),loc);
    await signInGuest(ui);
    const pages={twin:'Ask about a lecture',planner:'Coming up',grades:'GPA monitor',library:'Learning Library',roadmap:'Road to graduation',interview:'Interview Prep',career:'Compare a job posting',resume:'Build your résumé',panel:'One AI model reviews',campus:'Find events for',profile:'Student details',home:'Today’s plan'};
    for(const [page,copy] of Object.entries(pages)){
      ui.events.click({target:{closest:()=>({dataset:{action:'nav',key:page}})},preventDefault(){}});
      assert.ok(ui.body.innerHTML.includes(copy),page);
      assert.equal(loc.protocol==='file:'?loc.hash:loc.pathname,(loc.protocol==='file:'?'#':'')+'/'+page);
    }
  }
});
test('Recurring classes, calendar reminders and skill comparisons use saved information',()=>{
  const work=logic.newWork();
  work.tasks=logic.buildSchedule({title:'AI, lab',kind:'Class',count:4,remind:15,date:'2026-12-22',time:'13:40'});
  assert.equal(work.tasks.length,4);
  assert.equal(work.tasks[3].when,'2027-01-12T13:40');
  assert.match(logic.asCalendar(work.tasks[1]),/TRIGGER:-PT15M/);
  assert.match(logic.asCalendar(work.tasks[1]),/SUMMARY:AI\\, lab/);
  work.skills='Python, Git, JavaScript';
  work.projects='Built a SQL dashboard using C++.';
  work.job='Python and SQL. Java, JavaScript, C++, TensorFlow, 数据结构';
  const terms=logic.skillGaps(work);
  assert.deepEqual(Array.from(terms.present),['Python','JavaScript','C++','SQL']);
  assert.deepEqual(Array.from(terms.missing),['Java','TensorFlow','数据结构']);
  assert.ok(logic.readProfile({...student,work}));
  work.tasks[1].when='not-a-date';
  assert.equal(logic.readProfile({...student,work}),null);
});
test('Kimi requests use the selected platform and return useful key and rate limit errors',async()=>{
  const get=localFetch(sampleEnv);
  assert.deepEqual(await (await get('/api/kimi')).json(),{configured:true,region:'cn',model:'kimi-k2.6'});
  const msg={context:'study',messages:[{role:'user',content:'How do I review linear algebra?'}]};
  const request={method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(msg)};
  assert.equal((await localFetch({})('/api/kimi',request)).status,503);
  for(const [region,host] of [['cn','api.moonshot.cn'],['global','api.moonshot.ai']]){
    let url,body;
    const res=await localFetch({...sampleEnv,KIMI_REGION:region},async(address,init)=>{
      url=address;body=JSON.parse(init.body);
      return modelReply('Review vectors first.');
    })('/api/kimi',request);
    assert.equal(url,'https://'+host+'/v1/chat/completions');
    assert.deepEqual(body.thinking,{type:'disabled'});
    assert.equal((await res.json()).text,'Review vectors first.');
  }
  const limited=await localFetch(sampleEnv,async()=>new Response('limited',{status:429}))('/api/kimi',request);
  assert.equal(limited.status,429);
  assert.match((await limited.json()).error,/quota/);
});
test('A multi-turn chat remembers prior answers, excludes profile identity, and renders plain text',async()=>{
  const requests=[];
  const ui=uiContext(interactiveFetch(sampleEnv,async(_,init)=>{
    requests.push(JSON.parse(init.body));
    return modelReply('Review 2 < 5 and **practice**.');
  }),new URL(local+'/twin'));
  await signInGuest(ui);
  await ui.submitChat('Give me a study plan.');
  await ui.submitChat('Can you make it shorter?');
  assert.equal(requests.length,2);
  const thread=requests[1].messages;
  assert.match(thread[0].content,/^You are TOBULUS,/);
  assert.match(ui.el('#utility').innerHTML,/TOBULUS/);
  assert.match(ui.body.innerHTML,/<b>TOBULUS<\/b>/);
  assert.doesNotMatch(ui.body.innerHTML,/Kimi/);
  assert.equal(thread[2].content,'Review 2 < 5 and **practice**.');
  assert.equal(thread[3].content,'Can you make it shorter?');
  assert.match(thread[1].content,/Computer Science/);
  assert.doesNotMatch(thread[1].content,/Example University|Student Example/);
  assert.match(ui.body.innerHTML,/2 &lt; 5 and <strong>practice/);
  assert.equal(ui.profile().work.messages.length,4);
});
test('Blind Panel sends separate briefs and the reviewed document, with no chat or previous evaluations',async()=>{
  const requests=[];
  const ui=uiContext(interactiveFetch(sampleEnv,async(_,init)=>{
    const body=JSON.parse(init.body);
    requests.push(body.messages);
    return modelReply('78\nStrength: clear.\nGap: result.\nNext step: add an outcome.');
  }),new URL(local+'/panel'));
  await signInGuest(ui);
  const work=ui.profile().work;
  work.skills='Python';
  work.projects='Student Example at Example University, student@example.net and https://example.net\nBuilt a local library search and checked the results with six classmates using their reading lists.';
  const evidence=logic.blindText(ui.profile());
  assert.doesNotMatch(evidence,/Student Example|Example University|example.net/);
  await ui.runPanel(evidence);
  assert.equal(requests.length,5);
  assert.equal(new Set(requests.map(m=>m[0].content)).size,5);
  for(const m of requests){
    assert.equal(m.length,2);
    assert.equal(m[1].content,evidence);
  }
  assert.equal(Object.keys(work.reviews).length,5);
  assert.match(ui.body.innerHTML,/78<small>\/100/);
  ui.navigate('resume');
  ui.rememberForm({form:{id:'resume-form',values:[['skills','Python, SQL']]}});
  ui.saveResume();
  assert.equal(Object.keys(work.reviews).length,0);
});
test('An encrypted profile keeps cards, large chats and edited tasks across sign-out',async()=>{
  const ui=uiContext();
  await ui.boot();
  ui.setDraft(student);ui.savePrompt(true);
  ui.el('#newPass').value=ui.el('#confirm').value='local-testing-password';
  await ui.storeLocal(ui.el('#save'));
  const work=ui.profile().work;
  work.messages=Array.from({length:12},(_,i)=>({role:i%2?'assistant':'user',content:'学生'.repeat(3500)}));
  work.cards.push(['What is a vertex?','A point in a graph.']);
  ui.navigate('planner');
  ui.saveTask({dataset:{},values:[['title','AI lab'],['kind','Class'],['date',logic.shiftDay(logic.dayKey(),2)],['time','09:00'],['repeat','4'],['remind','10']]});
  ui.pageAction('complete',{dataset:{id:work.tasks[0].id}});
  await ui.persisted();
  ui.signIn();ui.el('#pass').value='local-testing-password';
  await ui.unlock(ui.el('#unlock'));
  assert.equal(ui.profile().work.messages[0].content.length,7000);
  assert.equal(ui.profile().work.cards[0][1],'A point in a graph.');
  assert.equal(ui.profile().work.tasks[0].done,true);
  assert.equal(ui.profile().work.tasks.length,4);
});

const searchEnv={...sampleEnv,TAVILY_API_KEY:'example-tavily-value'};
const discoveryQuery={kind:'events',school:'Harbin Institute of Technology',country:'China',topic:'AI'};
const postSearch=async(env,input,transport)=>{
  const res=await localFetch(env,transport)('/api/discover',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({day:logic.dayKey(),...input})});
  assert.equal(res.status,200);
  return res.json();
};
const tavilyExample=()=>Response.json({results:[
  {url:'https://campus.example/events',title:'Student meetings',content:'Campus AI club. AI workshop Fridays at 3pm in the library. Apply by '+logic.shiftDay(logic.dayKey(),3)+'.'},
  {url:'',title:'No reference',content:'Skip.'}
]});
const cardExample={name:'AI Workshop',description:'Learn together.',time:logic.shiftDay(logic.dayKey(),3),location:'Library',sourceId:1};
test('Tavily precedes Kimi and the model cannot choose a different source link',async()=>{
  for(const kind of ['events','groups','jobs','admissions']){
    const requests=[];
    const payload=await postSearch(searchEnv,{...discoveryQuery,kind,name:'Private name',age:'88'},async(url,init)=>{
      requests.push({url,body:JSON.parse(init.body)});
      if(url.includes('tavily'))return kind==='jobs'?Response.json({results:[
        {url:'https://campus.example/position',title:'Campus AI intern',content:'Campus hiring AI interns. Apply by '+cardExample.time}
      ]}):tavilyExample();
      const name=kind==='jobs'?'Campus · AI intern':kind==='groups'?'AI Club':cardExample.name;
      return modelReply(JSON.stringify({cards:[{...cardExample,name,url:'https://unrelated.example'},{name:'Unsupported',sourceId:9}]}));
    });
    assert.equal(requests.length,kind==='jobs'?9:6);
    assert.equal(requests[0].url,'https://api.tavily.com/search');
    assert.match(requests[0].body.query,/China AI/);
    if(kind!=='jobs')assert.match(requests[0].body.query,/Harbin/);
    assert.ok(requests.at(-1).url.endsWith('/v1/chat/completions'));
    assert.doesNotMatch(JSON.stringify(requests),/Private name|88/);
    assert.equal(payload.mode,'live');
    assert.equal(payload.cards.length,1);
    assert.equal(payload.cards[0].url,kind==='jobs'?'https://campus.example/position':'https://campus.example/events');
    assert.equal(payload.cards[0].time,kind==='admissions'?'Check deadline':cardExample.time);
  }
});

test('Missing keys, failed searches and malformed provider results never create fake listings',async()=>{
  const failed=async()=>new Response(null,{status:500});
  for(const env of [{},sampleEnv,{TAVILY_API_KEY:'example'}]){
    let calls=0;
    const result=await postSearch(env,discoveryQuery,()=>{calls++;return failed();});
    assert.equal(calls,0);assert.equal(result.mode,'unavailable');assert.deepEqual(result.cards,[]);
  }
  for(const transport of [
    failed,async()=>{throw new Error('Offline');},async()=>Response.json({results:[]}),
    async url=>url.includes('tavily')?tavilyExample():failed(),
    async url=>url.includes('tavily')?tavilyExample():modelReply('invalid'),
    async url=>url.includes('tavily')?tavilyExample():modelReply('{"cards":[]}')
  ]){
    providerCache.clear();
    const data=await postSearch(searchEnv,{...discoveryQuery,refresh:true},transport);
    assert.equal(data.mode,'unavailable');
    assert.deepEqual(data.cards,[]);
  }
  for(const kind of ['groups','events','jobs','admissions']){
    const data=await postSearch({}, {...discoveryQuery,kind},failed);
    assert.deepEqual(data,{mode:'unavailable',reason:'unconfigured',cards:[]});
  }
});

test('Judge mode runs without a personal profile or key and displays a loading state with in-app results',async()=>{
  const ui=uiContext(localFetch(searchEnv,async url=>url.includes('tavily')?tavilyExample():modelReply(JSON.stringify({cards:[{...cardExample,name:'AI Club'}]}))),new URL(local+'/home'));
  await ui.boot();
  assert.match(ui.el('#utility').innerHTML,/Try demo/);
  ui.sampleWorkspace();
  assert.match(ui.body.innerHTML,/Sample workspace/);
  assert.match(ui.body.innerHTML,/Resource search/);
  const pending=ui.searchCampus('groups','AI');
  assert.match(ui.body.innerHTML,/Searching for student groups/);
  await pending;
  const html=ui.el('#search-results').innerHTML;
  for(const term of ['AI Club','Learn together',cardExample.time,'Library','https://campus.example/events'])assert.ok(html.includes(term),term);
  assert.equal(ui.store.getItem('gradtwin.profile.v1'),null);
  const file=uiContext(undefined,new URL('file:///demo/GradTwin.html'));
  await file.boot();file.sampleWorkspace();await file.searchCampus('events','');
  assert.match(file.el('#search-results').innerHTML,/live sources/i);
});
test('Encrypted transfer opens an original profile on the local server without posting it',async()=>{
  const sourceUI=uiContext();
  await sourceUI.boot();sourceUI.setDraft(student);sourceUI.savePrompt(true);
  sourceUI.el('#newPass').value=sourceUI.el('#confirm').value='demo backup pass';
  await sourceUI.storeLocal(sourceUI.el('#save'));
  const raw=sourceUI.store.getItem('gradtwin.profile.v1');
  const ui=uiContext();
  await ui.boot();
  ui.el('#imported').files=[{size:raw.length,text:async()=>raw}];
  ui.el('#import-password').value='demo backup pass';
  await ui.importProfile(ui.el('#import-form'));
  assert.equal(ui.profile().name,student.name);
  assert.match(ui.body.innerHTML,/Today’s plan/);
});
test('Judge invites target local network interfaces and omit loopback and public addresses',()=>{
  const addresses=['127.0.0.1','10.1.2.3','192.168.1.4','172.17.1.2','203.0.113.72'];
  const hosts=demoHosts(4173,{sample:addresses.map(address=>({address,family:'IPv4'}))});
  assert.deepEqual(hosts,['10.1.2.3:4173','192.168.1.4:4173','172.17.1.2:4173']);
});

function click(ui,action,props={}) {
  ui.events.click({target:{closest:()=>({dataset:{action,...props}})},preventDefault(){}});
}
async function openPreview(){
  const ui=uiContext(undefined,new URL('file:///demo/GradTwin-preview.html'),true);
  await ui.boot();
  return ui;
}
test('Offline panel examples lead to the chosen task and local interview without adding scores',async()=>{
  const ui=await openPreview();
  ui.navigate('panel');
  const work=ui.profile().work;
  assert.match(ui.body.innerHTML,/View example reviews/);
  click(ui,'panelExamples');
  assert.match(ui.body.innerHTML,/prewritten/);
  assert.equal(ui.body.innerHTML.match(/Practice this gap/g).length,5);
  assert.doesNotMatch(ui.body.innerHTML,/\/100/);
  click(ui,'follow',{id:'technical'});
  assert.match(ui.modal.innerHTML,/Test three routes by hand/);
  click(ui,'close');
  click(ui,'practiceGap',{id:'technical'});
  const brief=ui.interview().draft;
  assert.match(brief,/^Selected gap\nHow did you check that each route was shortest\?/);
  assert.doesNotMatch(brief,/Test three routes|Alex Chen|user feedback/);
  await submitPanel(ui,'interview-form',{brief});
  assert.equal(ui.interview().questions[0],'How did you check that each route was shortest?');
  assert.match(ui.body.innerHTML,/LOCAL PRACTICE/);
  assert.equal(Object.keys(work.reviews).length,0);
  ui.navigate('home');
  assert.doesNotMatch(ui.body.innerHTML,/\/100 average/);
  ui.navigate('panel');
  click(ui,'panelExamples');
  assert.doesNotMatch(ui.body.innerHTML,/Practice this gap/);
});
test('Example feedback is exclusive to unmodified sample evidence and never shown on a guest profile',async()=>{
  const ui=await openPreview();
  ui.navigate('panel');click(ui,'panelExamples');
  click(ui,'practiceGap',{id:'technical'});
  ui.navigate('resume');
  ui.rememberForm({form:{id:'resume-form',values:[['projects','An unrelated project']]}});
  ui.saveResume();ui.navigate('panel');click(ui,'panelExamples');
  assert.doesNotMatch(ui.body.innerHTML,/panelExamples|Test three routes|Practice this gap/);
  assert.equal(ui.interview(),null);
  ui.sampleWorkspace();ui.navigate('panel');click(ui,'panelExamples');
  ui.navigate('career');
  ui.el('#role-input').value='Engineer';ui.el('#job-text').value='Job description';
  submitPanel(ui,'job-form',{});ui.navigate('panel');
  assert.match(ui.body.innerHTML,/Test three routes/);
  click(ui,'out');click(ui,'confirmGuestEnd');
  await signInGuest(ui);ui.navigate('panel');
  assert.doesNotMatch(ui.body.innerHTML,/panelExamples|Example feedback/);
});
test('Starting real panel requests exits the examples and keeps provider feedback separate',async()=>{
  let requests=0;
  const ui=uiContext(interactiveFetch(sampleEnv,async(_,init)=>{
    requests++;
    assert.doesNotMatch(init.body,/Test three routes|prewritten/);
    return modelReply('81\nStrength: Useful app.\nGap: Explain weights.\nNext step: Document weights.');
  }),new URL(local+'/panel'));
  await ui.boot();ui.sampleWorkspace();click(ui,'panelExamples');
  assert.match(ui.body.innerHTML,/Example feedback/);
  assert.equal(requests,0);
  await ui.runPanel(logic.blindText(ui.profile()));
  assert.equal(requests,5);
  assert.match(ui.body.innerHTML,/81<small>\/100/);
  assert.doesNotMatch(ui.body.innerHTML,/panelExamples|prewritten|Test three routes/);
  click(ui,'follow',{id:'technical'});
  assert.match(ui.modal.innerHTML,/Document weights/);
});
test('Study desk preview starts with a sample and synchronizes the selected day with Planner',async()=>{
  const ui=await openPreview();
  assert.match(ui.body.innerHTML,/My study desk/);
  assert.match(ui.body.innerHTML,/Sample workspace/);
  assert.match(ui.body.innerHTML,/Machine learning lecture/);
  const agenda=ui.el('#home-agenda');
  const [lecture,,,seminar]=ui.profile().work.tasks;
  click(ui,'complete',{id:lecture.id});
  assert.equal(lecture.done,true);
  assert.match(agenda.innerHTML,/1 of 3 complete/);
  click(ui,'next');
  assert.match(agenda.innerHTML,/Your schedule is clear/);
  click(ui,'previous');
  assert.match(agenda.innerHTML,/1 of 3 complete/);
  const day=seminar.when.slice(0,10);
  click(ui,'day',{day});
  assert.match(agenda.innerHTML,/Data structures seminar/);
  click(ui,'add');
  assert.ok(ui.modal.innerHTML.includes('value="'+day+'"'));
  click(ui,'close');
  click(ui,'nav',{key:'planner'});
  assert.match(ui.body.innerHTML,/Data structures seminar/);
  click(ui,'today');
  assert.match(ui.body.innerHTML,/task done/);
  assert.equal(ui.store.getItem('gradtwin.profile.v1'),null);
});
test('Offline flashcards flip, wrap around and let students try before revealing the answer',async()=>{
  const ui=await openPreview();
  assert.match(ui.body.innerHTML,/What is overfitting/);
  const section=ui.el('#review-deck');
  click(ui,'cardFlip');
  assert.match(section.innerHTML,/performs poorly on new examples/);
  click(ui,'cardPrev');
  assert.match(section.innerHTML,/Question · 15 \/ 15/);
  click(ui,'cardNext');
  assert.match(section.innerHTML,/What is overfitting/);
  ui.events.change({target:{id:'deck-selector',value:'cs'}});
  assert.match(section.innerHTML,/binary search/);
  click(ui,'cardAsk');
  assert.match(ui.modal.innerHTML,/binary search/);
  assert.doesNotMatch(ui.modal.innerHTML,/eliminate the half/);
  click(ui,'checkPractice');
  assert.match(section.innerHTML,/eliminate the half/);
  assert.equal(ui.profile().work.messages.length,0);
});
test('A user can create, edit and remove personal flashcards without altering course cards',async()=>{
  const ui=await openPreview();
  const submit=(edit,q,a)=>ui.events.submit({preventDefault(){},target:{
    id:'card-form',dataset:{edit:String(edit)},values:[['question',q],['answer',a]]}});
  const section=ui.el('#review-deck');
  click(ui,'cardNew');
  assert.match(ui.modal.innerHTML,/New flashcard/);
  submit(false,'  Graphs <A>  ','Vertices');
  assert.match(section.innerHTML,/Graphs &lt;A&gt;/);
  click(ui,'cardEdit');
  assert.match(ui.modal.innerHTML,/Vertices/);
  submit(true,'Graphs','Edges');
  assert.equal(ui.profile().work.cards.length,1);
  click(ui,'cardFlip');
  assert.match(section.innerHTML,/Edges/);
  click(ui,'cardEdit');
  click(ui,'cardDelete');
  assert.match(ui.modal.innerHTML,/Delete this flashcard/);
  click(ui,'cardRemove');
  assert.equal(ui.profile().work.cards.length,0);
  assert.match(section.innerHTML,/What is overfitting/);
});
test('Earlier profiles gain an empty personal deck and imported cards are validated',()=>{
  const work=logic.newWork();
  delete work.cards;
  assert.equal(logic.readProfile({...student,work}).work.cards.length,0);
  for(const cards of [[['','empty']], [['why?','a'.repeat(501)]], [['only a question']], [['q','a','extra']], Array(301).fill(['q','a'])]){
    assert.equal(logic.readProfile({...student,work:{...work,cards}}),null);
  }
});

test('Grouped navigation keeps profile and status personal and splits mobile destinations between tabs and Menu',async()=>{
  const ui=await openPreview();
  const navigation=()=>ui.el('#utility').innerHTML;
  const keys=html=>Array.from(html.matchAll(/data-key="(\w+)"/g),match=>match[1]);
  const desktop=navigation().split('<nav class="mobile-tabs"')[0];
  const tabs=navigation().split('<nav class="mobile-tabs"')[1];
  assert.deepEqual(keys(desktop),['twin','home','planner','grades','library','roadmap','career','resume','panel','interview','admissions','campus','profile']);
  assert.deepEqual(Array.from(desktop.matchAll(/class="nav-heading">([^<]+)/g),m=>m[1]),['My Study Desk','Career Prep','Campus Life']);
  assert.match(desktop,/Alex<small>My profile<\/small>[^]*TOBULUS preview/);
  assert.deepEqual(keys(tabs),['home','planner','roadmap','career','profile']);
  assert.match(tabs,/data-key="home" aria-current="page"/);
  ui.navigate('admissions');
  click(ui,'menu');
  assert.ok(ui.modal.open);
  assert.deepEqual(keys(ui.modal.innerHTML),['twin','grades','library','resume','panel','interview','admissions','campus']);
  assert.match(ui.modal.innerHTML,/data-key="admissions" aria-current="page"/);
  assert.equal(new Set([...keys(tabs),...keys(ui.modal.innerHTML)]).size,13);
  click(ui,'nav',{key:'twin'});
  assert.equal(ui.modal.open,false);
  assert.match(ui.body.innerHTML,/TOBULUS preview/);
  click(ui,'aiHelp');
  assert.match(ui.modal.innerHTML,/Open GradTwin online/);
  assert.doesNotMatch(ui.modal.innerHTML,/npm run setup/);
});

test('The local server returns the current study room and paper loader on every page',async()=>{
  const res=await localFetch({})('/home');
  assert.equal(res.headers.get('cache-control'),'no-store');
  const html=await res.text();
  assert.ok(html===source('GradTwin.html'));
  assert.ok(html.includes('data:image/svg+xml;base64,'+readFileSync('assets/desk-paper.svg','base64')));
  assert.ok(html.includes('id="folded"'));
  assert.ok(html.includes('Replay paper intro'));
  assert.ok(!html.includes('__PAPER__'));
});
test('The connected study path links all five steps and reflects changes made to the agenda',async()=>{
  const ui=await openPreview();
  const board=ui.body.innerHTML.split('<ol id="study-path"')[1].split('</ol>')[0];
  for(const key of ['planner','twin','career','resume','panel']){
    assert.ok(board.includes('href="#/'+key+'"'));
    assert.ok(board.includes('id="status-'+key+'"'));
  }
  assert.match(board,/3 of 3 left/);
  assert.match(board,/4 of 5 sections/);
  click(ui,'complete',{id:ui.profile().work.tasks[0].id});
  assert.equal(ui.el('#status-planner').textContent,'2 of 3 left');
  ui.pageAction('foldPath',ui.el('.fold-path'));
  assert.equal(ui.el('#study-path').hidden,true);
  ui.navigate('planner');ui.navigate('home');
  assert.match(ui.body.innerHTML,/<ol id="study-path" hidden>/);
  ui.pageAction('foldPath',ui.el('.fold-path'));
  assert.equal(ui.el('#study-path').hidden,false);
});
test('One study timer survives navigation, logs once on completion and resets on logout',async()=>{
  const ui=await openPreview();
  assert.equal(ui.room.playing,false);
  assert.doesNotMatch(ui.body.innerHTML,/data-action="room"/);
  click(ui,'studyMode');
  assert.match(ui.modal.innerHTML,/Lo-fi hip-hop/);
  click(ui,'duration',{minutes:'5'});
  assert.equal(ui.el('#time-left').textContent,'05:00');
  click(ui,'timer');
  const until=ui.room.until;
  click(ui,'duration',{minutes:'50'});
  assert.equal(ui.room.duration,300);
  click(ui,'close');ui.navigate('resume');
  ui.tickSession(until-1000);
  assert.equal(ui.el('#room-label').textContent,'00:01');
  ui.tickSession(until+2);
  assert.equal(ui.room.seconds,0);
  assert.equal(ui.room.until,0);
  assert.equal(ui.profile().work.studyLog[0].seconds,300);
  assert.equal(ui.profile().work.pin,'seed');
  click(ui,'studyMode');click(ui,'timer');click(ui,'timer');
  assert.equal(ui.room.until,0);
  click(ui,'stopTimer');assert.equal(ui.room.seconds,300);
  assert.equal(ui.profile().work.studyLog.length,1);
  click(ui,'close');click(ui,'out');click(ui,'confirmGuestEnd');
  assert.equal(ui.room.duration,1500);
});
test('The lo-fi score and rain produce independent audio only after play and stop on sign-out',async()=>{
  const sources=[],gains=[];
  let closed=false,paused=false;
  class TestAudio {
    createBuffer(n,length,rate){
      const samples=new Float32Array(length);
      return {getChannelData(){return samples},rate};
    }
    createBufferSource(){
      return {connect(){},start(){sources.push(this.buffer.getChannelData(0))}};
    }
    createGain(){
      const gain={value:0,setTargetAtTime(value){this.value=value}};
      gains.push(gain);
      return {gain,connect(){}};
    }
    async suspend(){paused=true;}
    async resume(){paused=false;}
    async close(){closed=true;}
  }
  const ui=uiContext(undefined,new URL('file:///GradTwin-preview.html'),true,TestAudio);
  await ui.boot();
  assert.equal(sources.length,0);
  await ui.toggleRadio();
  assert.equal(sources.length,2);
  for(const track of sources){
    assert.ok(track.some(x=>Math.abs(x)>.1));
    assert.ok(track.every(x=>Number.isFinite(x)&&Math.abs(x)<1));
  }
  ui.events.input({target:{id:'music-level',value:'20'}});
  ui.events.input({target:{id:'rain-level',value:'0'}});
  assert.deepEqual(gains.map(g=>g.value),[.2,0]);
  await ui.toggleRadio();assert.ok(paused);
  await ui.toggleRadio();assert.equal(sources.length,2);
  click(ui,'out');assert.ok(!closed);click(ui,'confirmGuestEnd');assert.ok(closed);
});
test('The paper folds into a ball and descends through the basket opening',()=>{
  const motion=runInNewContext(source('src/paper.js')+'\n;({paperMesh,paperPose,paperFacets,paperTiming})',{Math});
  const mesh=motion.paperMesh(),times=motion.paperTiming;
  const width=ms=>{
    const xs=motion.paperFacets(mesh,ms).flatMap(f=>[f.a.x,f.b.x,f.c.x]);
    return Math.max(...xs)-Math.min(...xs);
  };
  assert.ok(width(0)>230&&width(times.crush)<80);
  assert.ok(motion.paperPose(times.crush+times.flight*.4).y<100);
  const impact=motion.paperPose(times.impact);
  assert.ok(impact.x>466&&impact.x<543&&impact.y>=250&&impact.y<280);
  const end=motion.paperPose(times.end);
  assert.equal(end.x,507);assert.equal(end.y,325);
  for(let ms=0;ms<times.end;ms+=25){
    for(const face of motion.paperFacets(mesh,ms)){
      assert.ok(Number.isFinite(face.shade)&&Number.isFinite(face.depth));
      assert.ok(face.a.x>0&&face.a.x<640&&face.a.y>0&&face.a.y<400);
    }
  }
});


function submitPanel(ui,id,values,dataset={}){
  const form=ui.el('#'+id);
  Object.assign(form,{id,values:Object.entries(values),dataset:{index:'',result:'',...dataset}});
  return ui.events.submit({target:form,preventDefault(){}});
}
test('GPA is credit weighted, keeps a zero distinct from pending and uses the latest score per topic',()=>{
  const work=logic.newWork(),g=work.grades;
  assert.equal(logic.gradeStats(g).confirmed,null);
  assert.equal(logic.gradeStats(g).projected,null);
  g.prior=3.6;g.priorCredits=10;
  const c={name:'Stats',term:'Year 2',credits:2,points:0,final:true,tests:[]};
  g.subjects.push(c,{...c,name:'Writing',points:null,credits:0},
    {...c,name:'ML',points:3.8,credits:3,final:false,tests:[
      {date:'2026-02-01',topic:'Bias',score:50},{date:'2026-02-08',topic:'bias',score:80},
      {date:'2026-02-02',topic:'Variance',score:60}
    ]},{...c,name:'Algebra',credits:2,points:null,final:false});
  const s=logic.gradeStats(logic.readGrades(g));
  assert.equal(s.confirmed,3);
  assert.equal(s.projected,(36+3*3.8)/15);
  assert.equal(s.unrated,2);
  assert.equal(s.ongoing,5);
  assert.equal(s.required,4.7);
  assert.equal(s.alerts.length,1);
  assert.equal(s.alerts[0].weak.length,1);
  assert.equal(s.alerts[0].weak[0].topic,'Variance');
  for(const change of [{points:4.1},{points:null},{credits:-1},{tests:[{topic:'X',date:'2026-02-31',score:5}]}]){
    assert.equal(logic.readGrades({...g,subjects:[{...c,...change}]}),null);
  }
  const old=logic.newWork();delete old.grades;delete old.region;delete old.daily;
  assert.deepEqual(structuredClone(logic.readProfile({...student,work:old}).work),structuredClone(logic.newWork()));
});
test('Grades and feed settings survive encrypted save and hosted profile round trips',async()=>{
  const ui=uiContext();
  await ui.boot();ui.setDraft(student);ui.savePrompt(true);
  ui.el('#newPass').value=ui.el('#confirm').value='grade-test-passphrase';
  await ui.storeLocal(ui.el('#save'));
  click(ui,'feedSettings');
  submitPanel(ui,'feed-form',{region:'Accra'});
  click(ui,'nav',{key:'grades'});
  click(ui,'gradeSettings');
  submitPanel(ui,'grade-form',{scale:'5',prior:'4.0',priorCredits:'20',target:'4.3',threshold:'70'},{kind:'settings'});
  click(ui,'subjectNew');
  submitPanel(ui,'grade-form',{name:'Topology',term:'Semester 3',credits:'3',points:'',status:'current'},{kind:'subject'});
  click(ui,'testNew',{index:'0'});
  submitPanel(ui,'grade-form',{topic:'Open sets',score:'66',date:logic.dayKey(),estimate:'3.4'},{kind:'result',index:'0'});
  assert.match(ui.body.innerHTML,/Open sets · 66%/);
  assert.match(ui.body.innerHTML,/3\.92/);
  await ui.persisted();
  assert.doesNotMatch(ui.store.getItem('gradtwin.profile.v1'),/Topology|Accra|Open sets/);
  click(ui,'out');
  ui.el('#pass').value='grade-test-passphrase';
  await ui.unlock(ui.el('#unlock'));
  const saved=ui.profile();
  assert.equal(saved.work.grades.scale,5);
  assert.equal(saved.work.region,'Accra');assert.equal(saved.work.daily,false);
  assert.equal(saved.work.grades.subjects[0].tests[0].score,66);
  assert.equal((await send('grade-storage','PUT',saved)).status,200);
  assert.deepEqual((await (await send('grade-storage')).json()).profile,structuredClone(saved));
  click(ui,'nav',{key:'grades'});
  click(ui,'testNew',{index:'0'});
  submitPanel(ui,'grade-form',{topic:'Open sets',score:'82',date:logic.dayKey(),estimate:'4.5'},{kind:'result',index:'0'});
  assert.doesNotMatch(ui.body.innerHTML,/Open sets · 66%/);
  assert.equal(logic.gradeStats(saved.work.grades).alerts.length,0);
  click(ui,'testHistory',{index:'0'});
  assert.match(ui.modal.innerHTML,/Open sets · 66%/);
  click(ui,'testEdit',{index:'0',result:'0'});
  click(ui,'gradeDelete',{index:'0',result:'0'});
  assert.equal(saved.work.grades.subjects[0].tests.length,2);
  click(ui,'gradeRemove',{index:'0',result:'0'});
  assert.equal(saved.work.grades.subjects[0].tests.length,1);
  await ui.persisted();
});
test('Daily searches reject stale, invalid and undated listings and respect the six-hour cache even on refresh',async()=>{
  const queries=[];
  const day=logic.dayKey(),input={kind:'updates',day,school:'Example Campus',country:'France'};
  const transport=async(url,init)=>{
    const body=JSON.parse(init.body);
    if(url.includes('tavily')){
      queries.push(body);
      return Response.json({results:[{url:'https://campus.example/news',title:'Student meetings',content:'Workshop today '+day+' 18:00. Announced '+logic.shiftDay(day,-2)}]});
    }
    return modelReply(JSON.stringify({cards:[
      {...cardExample,name:'Yesterday',time:logic.shiftDay(day,-1)},
      {...cardExample,name:'Wrong date',time:'2050-02-31'},
      {...cardExample,name:'Undated',time:''},{...cardExample,name:'Old story',time:logic.shiftDay(day,-31),type:'news'},
      {...cardExample,name:'Today',time:day+' 18:00'},
      {...cardExample,name:'Announced',time:logic.shiftDay(day,-2),type:'news'}
    ]}));
  };
  const a=await postSearch(searchEnv,input,transport);
  assert.deepEqual(a.cards.map(c=>c.name),['Today','Announced']);
  assert.equal(queries[0].time_range,'month');
  await postSearch(searchEnv,input,transport);
  assert.equal(queries.length,1);
  await postSearch(searchEnv,{...input,refresh:true},transport);
  assert.equal(queries.length,1);
  await postSearch(searchEnv,{...input,kind:'regional',topic:'Paris'},transport);
  assert.match(queries[1].query,/Paris/);
  assert.doesNotMatch(queries[1].query,/Example Campus/);
});
test('Daily feed runs on visible Home, filters, plans and degrades per section without sharing grades',async()=>{
  const calls=[];
  const ui=uiContext(async(path,init)=>{
    if(path!=='/api/discover')return Response.json({configured:false});
    const input=JSON.parse(init.body);calls.push(input);
    if(input.kind==='regional')throw new Error('Offline');
    return Response.json({mode:'live',cards:[{...cardExample,time:logic.shiftDay(logic.dayKey(),1)+' 16:10',type:'event',url:'https://school.example/workshop'}]});
  },new URL(local+'/home'));
  await ui.boot();
  ui.doc.visibilityState='visible';
  ui.sampleWorkspace();
  assert.match(ui.el('#feed-body').innerHTML,/Finding new/);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(calls.map(c=>c.kind).sort(),['regional','updates']);
  assert.doesNotMatch(JSON.stringify(calls),/Alex|Overfitting|subjects|grades|Machine learning/);
  assert.equal(calls.find(c=>c.kind==='updates').school,'Harbin Institute of Technology');
  assert.equal(calls.find(c=>c.kind==='regional').school,undefined);
  assert.equal(calls.find(c=>c.kind==='regional').topic,'Harbin');
  assert.match(ui.el('#feed-body').innerHTML,/AI Workshop/);
  assert.match(ui.el('#feed-body').innerHTML,/Only one feed returned results/);
  assert.doesNotMatch(ui.el('#feed-body').innerHTML,/Heilongjiang Provincial Museum/);
  click(ui,'feedTab',{key:'study'});
  assert.match(ui.el('#feed-body').innerHTML,/Overfitting · 62%/);
  assert.doesNotMatch(ui.el('#feed-body').innerHTML,/AI Workshop/);
  click(ui,'feedTab',{key:'updates'});
  click(ui,'planResult',{kind:'updates',index:'0'});
  assert.match(ui.modal.innerHTML,/AI Workshop/);
  assert.equal(ui.el('#task-form [name=time]').value,'16:10');
  click(ui,'close');
  ui.navigate('grades');ui.navigate('home');await ui.loadFeed();
  assert.equal(calls.length,2);
  click(ui,'feedSettings');submitPanel(ui,'feed-form',{region:'New City'});
  await ui.loadFeed();
  assert.equal(calls.length,2);
  await ui.loadFeed(true);
  assert.equal(calls.length,4);
  assert.equal(calls.at(-1).topic,'New City');
});
test('Maps use an offline locator for known landmarks and query other public venues only on demand',async()=>{
  const ui=await openPreview();
  assert.doesNotMatch(ui.body.innerHTML,/Approximate Harbin landmarks/);
  ui.win.navigator={onLine:false};
  await ui.showMap({...cardExample,location:'Heilongjiang Provincial Museum, Harbin'},'regional');
  assert.match(ui.el('#venue-map').innerHTML,/Approximate Harbin landmarks/);
  assert.match(ui.el('#venue-map').innerHTML,/HIT metro/);
  ui.win.navigator.onLine=true;
  await ui.showMap({...cardExample,location:'Harbin Institute of Technology'},'updates');
  assert.match(ui.el('#venue-map').innerHTML,/www.openstreetmap.org\/export\/embed.html/);
  assert.match(ui.el('#venue-map').innerHTML,/marker=45\.74157,126\.62671/);
  assert.match(ui.el('#venue-map').innerHTML,/Approximate Harbin landmarks/);
  assert.doesNotMatch(ui.el('#venue-map').innerHTML,/<iframe/);
  const calls=[];
  const live=uiContext(async path=>{
    if(path==='/api/kimi')return Response.json({configured:true});
    if(path==='/api/discover')return Response.json({mode:'unavailable',cards:[]});
    calls.push(path);
    return Response.json({features:[{geometry:{type:'Point',coordinates:[-0.2,5.6]},properties:{name:'Main Library',city:'Accra'}}]});
  },new URL(local+'/campus'));
  await signInGuest(live);
  assert.equal(calls.length,0);
  const card={...cardExample,url:'https://example.edu/events'};
  await live.showMap(card,'events');
  assert.match(live.el('#venue-map').innerHTML,/marker=5\.6,-0\.2/);
  assert.match(live.el('#venue-map').innerHTML,/Possible match via Photon/);
  assert.match(live.el('#venue-map').innerHTML,/Open street map.*|5\.60000, -0\.20000/);
  await live.showMap(card,'events');
  assert.equal(calls.length,1);
  assert.doesNotMatch(calls[0],/Student%20Example/);
  await ui.showMap(card,'events');
  assert.match(ui.el('#venue-map').innerHTML,/Search OpenStreetMap/);
});
test('Study mode takes a topic to TOBULUS, shares the timer and keeps grades out of live chat',async()=>{
  const requests=[];
  const ui=uiContext(interactiveFetch(sampleEnv,async(_,init)=>{
    requests.push(JSON.parse(init.body));
    return modelReply('How would you test a model on fresh examples?');
  }),new URL(local+'/home'));
  await ui.boot();ui.sampleWorkspace();
  click(ui,'studySubject',{index:'2'});
  assert.match(ui.modal.innerHTML,/id="desk-cat"/);
  assert.match(ui.el('#mode-text').value,/Machine learning · Overfitting/);
  assert.equal(requests.length,0);
  click(ui,'duration',{minutes:'5'});click(ui,'timer');
  const end=ui.room.until;
  ui.tickSession(end-2000);
  assert.equal(ui.el('#time-left').textContent,'00:02');
  await submitPanel(ui,'mode-form',{});
  assert.equal(requests.length,1);
  assert.doesNotMatch(JSON.stringify(requests[0]),/62%|2\.9|priorCredits|threshold/);
  assert.match(ui.el('#mode-log').innerHTML,/fresh examples/);
  assert.equal(ui.profile().work.messages.length,2);
  click(ui,'close');
  assert.equal(ui.modal.open,false);
  assert.equal(ui.room.until,end);
  click(ui,'studyMode');
  ui.tickSession(end);
  assert.match(ui.el('#timer-note').textContent,/Time’s up/);
  click(ui,'studyPrompt',{index:'2'});
  assert.match(ui.el('#mode-log').innerHTML,/Check your answer/);
  click(ui,'returnChat');assert.match(ui.el('#mode-log').innerHTML,/fresh examples/);
  click(ui,'close');click(ui,'planSubject',{index:'2'});
  assert.match(ui.modal.innerHTML,/Review Machine learning · Overfitting/);
});
test('The tabby walks and sits, purring only when requested, and offline practice keeps the timer available',async()=>{
  let samples,closed=false;
  class Audio {
    sampleRate=8000;
    createBuffer(n,length){samples=new Float32Array(length);return {getChannelData:()=>samples};}
    createBufferSource(){return {connect(){},start(){}}}
    createGain(){return {gain:{},connect(){}}}
    async resume(){}
    async close(){closed=true;}
  }
  const ui=uiContext(undefined,new URL('file:///GradTwin-preview.html'),true,Audio);
  await ui.boot();
  let frame;
  ui.win.requestAnimationFrame=fn=>{frame=fn;return 1;};
  ui.win.cancelAnimationFrame=()=>{frame=null;};
  const svg=ui.el('#desk-cat');svg.style={};
  click(ui,'studyMode');frame(0);
  const start=svg.innerHTML;
  frame(2700);assert.notEqual(svg.innerHTML,start);
  frame(7000);assert.match(svg.innerHTML,/#ffbaad/);
  assert.equal(svg.style.left,'100%');
  frame(17200);assert.equal(svg.style.transform,'scaleX(-1)');
  assert.equal(samples,undefined);
  click(ui,'purr');await Promise.resolve();
  assert.equal(samples.length,48000);
  assert.ok(samples.some(n=>Math.abs(n)>.05));
  assert.ok(samples.every(n=>Number.isFinite(n)&&Math.abs(n)<1));
  ui.el('#mode-text').value='Quiz me';
  await submitPanel(ui,'mode-form',{});
  assert.ok(ui.modal.open);assert.match(ui.el('#mode-note').textContent,/Practice|practice/);
  click(ui,'close');assert.ok(closed);assert.equal(frame,null);
});


test('GPA scenarios include pending scores, exclude finals, reset and leave the transcript intact',async()=>{
  const ui=await openPreview();
  ui.navigate('grades');
  const g=ui.profile().work.grades,original=JSON.stringify(g);
  const s=ui.forecast(g,{0:0,2:3.8,4:4});
  assert.equal(s.before.toFixed(2),'3.42');
  assert.equal(s.after.toFixed(2),'3.74');
  assert.equal(s.need,null);
  ui.events.input({target:{type:'range',dataset:{guess:'2'},value:'3.8'}});
  assert.match(ui.el('#forecast-result').innerHTML,/3\.68/);
  assert.equal(ui.el('#guess-2').value,3.8);
  assert.equal(ui.forecast(g,{2:0,4:null}).future.unrated,3);
  assert.equal(JSON.stringify(g),original);
  click(ui,'resetScenario');assert.equal(Object.keys(ui.simulate()).length,0);
  assert.doesNotMatch(ui.body.innerHTML,/id="guess-0"/);
});
test('The roadmap adapts to duration, links study and planner and preserves edited milestones',async()=>{
  const ui=await openPreview();
  ui.navigate('roadmap');
  assert.equal((ui.body.innerHTML.match(/data-action="pickYear"/g)||[]).length,4);
  assert.match(ui.body.innerHTML,/Overfitting/);
  assert.match(ui.body.innerHTML,/PyTorch/);
  click(ui,'pickYear',{year:'4'});click(ui,'milestoneToggle',{index:'0'});
  assert.equal(ui.yearPlan(4).done,0);
  assert.match(ui.body.innerHTML,/data-action="milestoneToggle" disabled/);
  click(ui,'pickYear',{year:'1'});click(ui,'milestoneToggle',{index:'0'});
  assert.equal(ui.yearPlan(1).done,1);
  click(ui,'pickYear',{year:'3'});
  click(ui,'milestoneNew');
  submitPanel(ui,'milestone-form',{title:'Present my shortest-path benchmark'});
  assert.match(ui.body.innerHTML,/Present my shortest-path benchmark/);
  click(ui,'milestonePlan',{index:'3'});assert.match(ui.modal.innerHTML,/Present my shortest-path benchmark/);
  click(ui,'close');click(ui,'milestoneStudy',{index:'3'});
  assert.match(ui.el('#mode-text').value,/benchmark/);click(ui,'close');
  const updated=logic.readProfile(ui.profile());
  assert.equal(updated.work.milestones.length,2);
  assert.equal((await send('road','PUT',updated)).status,200);
  ui.profile().duration='1';ui.profile().year='1';ui.navigate('roadmap');
  assert.equal((ui.body.innerHTML.match(/data-action="pickYear"/g)||[]).length,1);
  click(ui,'roadSuggest');
  await submitPanel(ui,'road-form',{brief:'Review my algorithms'});
  assert.match(ui.body.innerHTML,/Built-in suggestions/);
  click(ui,'acceptTip',{year:'1'});
  assert.equal(ui.profile().work.milestones.at(-1).year,1);
});
test('Personalized milestones use only the reviewed brief and require acceptance',async()=>{
  const requests=[];
  const ui=uiContext(interactiveFetch(sampleEnv,async(_,init)=>{
    requests.push(JSON.parse(init.body));
    return modelReply(JSON.stringify({goals:['Prepare a poster','Test it with classmates','Publish the case study']}));
  }),new URL(local+'/roadmap'));
  await signInGuest(ui);click(ui,'roadSuggest');
  await submitPanel(ui,'road-form',{brief:'AI only'});
  assert.match(ui.body.innerHTML,/Prepare a poster/);
  assert.equal(ui.profile().work.milestones.length,0);
  assert.deepEqual(JSON.parse(requests[0].messages[1].content),{brief:'AI only'});
  click(ui,'acceptTip',{year:'4'});
  assert.equal(ui.yearPlan(4).goals.at(-1).title,'Publish the case study');
});
test('The AI interview uses a selected panel gap, isolates answers and saves just a practice recap',async()=>{
  const requests=[];
  const ui=uiContext(interactiveFetch(sampleEnv,async(_,init)=>{
    const messages=JSON.parse(init.body).messages;
    requests.push(messages);
    const item=JSON.parse(messages[1].content);
    return modelReply(JSON.stringify(item.answer?{score:item.answer.includes('second')?92:75,strength:'Good evidence.',gap:'Explain the choice.',practice:'Describe the benchmark.'}:
      {questions:['Why this approach?','How did you measure it?','What did you learn?']}));
  }),new URL(local+'/panel'));
  await ui.boot();ui.sampleWorkspace();
  const work=ui.profile().work;
  work.reviews.technical={score:70,text:'Strength: project\\nGap: Benchmark design\\nNext step: Add detail.'.replaceAll('\\n','\n')};
  work.reviews.hr={score:64,text:'unselected feedback'};
  ui.navigate('panel');assert.match(ui.body.innerHTML,/Practice this gap/);
  click(ui,'practiceGap',{id:'technical'});
  const brief=ui.interview().draft;
  assert.match(brief,/Benchmark design/);
  assert.doesNotMatch(brief,/unselected feedback|Alex Chen|Harbin Institute|Overfitting/);
  assert.equal(requests.length,0);
  await submitPanel(ui,'interview-form',{brief});
  assert.match(ui.body.innerHTML,/Why this approach/);assert.doesNotMatch(ui.body.innerHTML,/How did you measure/);
  await submitPanel(ui,'answer-form',{answer:'My private first example used a shorter route to reduce walking time.'});
  assert.match(ui.body.innerHTML,/75\/100/);
  click(ui,'retryPractice');
  await submitPanel(ui,'answer-form',{answer:'My second try worked because I checked every route on the map.'});
  assert.match(ui.body.innerHTML,/Previous 75/);
  assert.doesNotMatch(JSON.stringify(requests.at(-1)),/private first/);
  click(ui,'practiceTask',{index:'0'});assert.match(ui.modal.innerHTML,/Describe the benchmark/);
  click(ui,'close');click(ui,'nextPractice');
  for(let i=1;i<3;i++){
    await submitPanel(ui,'answer-form',{answer:'I compared the two routes and measured walking times for each.'});
    click(ui,'nextPractice');
  }
  assert.equal(work.practice.length,1);
  assert.equal(work.practice[0].score,81);
  assert.equal(work.practice[0].mode,'AI');
  assert.equal(work.messages.length,0);
  assert.doesNotMatch(JSON.stringify(work),/private first|My second try/);
  assert.equal(logic.readProfile(ui.profile()).work.practice[0].score,81);
});
test('Invalid model output uses locally labeled practice and a limited transparent checklist',async()=>{
  const ui=uiContext(interactiveFetch(sampleEnv,async()=>modelReply('{"questions":["Only one?"]}')),new URL(local+'/interview'));
  await signInGuest(ui);
  await submitPanel(ui,'interview-form',{brief:'Role\nEngineer\nProjects\nRobot'});
  assert.match(ui.body.innerHTML,/LOCAL PRACTICE/);
  await submitPanel(ui,'answer-form',{answer:'I built a demo because the original failed. I measured 12 tests and improved the result.'});
  assert.match(ui.body.innerHTML,/Local wording score/);
  assert.equal(ui.interview().attempts[0].score,100);
  const response=await localFetch(sampleEnv,async()=>assert.fail('bad input should never reach provider'))('/api/kimi',
    {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({activity:'feedback',brief:'x',answer:'hello'})});
  assert.equal(response.status,400);
});
function memoryFiles(win){
  const map=new Map();
  win.indexedDB={open(){
    const op={result:{close(){},transaction(){
      const tx={objectStore:()=>({
        get(id){const got={result:map.get(id)};queueMicrotask(()=>tx.oncomplete());return got;},
        put(value,id){map.set(id,value);queueMicrotask(()=>tx.oncomplete());return {};},
        delete(id){map.delete(id);queueMicrotask(()=>tx.oncomplete());return {};}
      })};
      return tx;
    }}};
    queueMicrotask(()=>op.onsuccess());return op;
  }};
  return map;
}
async function noteExample(ui){
  ui.navigate('library');click(ui,'fileNote');
  await submitPanel(ui,'file-form',{course:'Calculus',title:'Exercise 4',note:'Private text ∫π'}, {note:'true'});
  return ui.profile().work.materials[0];
}
test('Learning Library keeps file bytes out of profile JSON, encrypts on guest upgrade and reads after unlock',async()=>{
  const ui=uiContext(undefined,new URL('file:///demo/GradTwin.html'));
  const storage=memoryFiles(ui.win);
  await signInGuest(ui);
  const m=await noteExample(ui);
  assert.equal(m.name,'Exercise 4.txt');assert.equal(storage.size,0);
  assert.doesNotMatch(JSON.stringify(ui.profile()),/Private text/);
  await ui.useFile(m,'fileStudy');
  assert.match(ui.el('#mode-text').value,/Private text/);
  assert.equal(ui.profile().work.messages.length,0);click(ui,'close');
  ui.savePrompt(false);
  ui.el('#newPass').value=ui.el('#confirm').value='materials-test-only';
  await ui.storeLocal(ui.el('#save'));
  assert.equal(storage.size,1);assert.ok(storage.get(m.id).bytes);
  assert.ok(!Buffer.from(storage.get(m.id).bytes).toString().includes('Private text'));
  ui.signIn();ui.el('#pass').value='materials-test-only';await ui.unlock(ui.el('#unlock'));
  assert.equal(await (await ui.readFile(ui.profile().work.materials[0])).text(),'Private text ∫π');
  await ui.clearProfile();assert.equal(storage.size,0);
});
test('PDFs and notes can be searched and handed to manual Gmail without any automatic send',async()=>{
  const ui=await openPreview();
  const [reading]=ui.profile().work.materials;
  assert.equal(reading.type,'pdf');assert.ok((await ui.readFile(reading)).size>10000);
  const first=await noteExample(ui);
  click(ui,'fileNew');
  const original=new Blob(['%PDF-1.7\\nTesting']);
  ui.el('#file-picker').files=[{name:'not-allowed.html',size:1}];
  await submitPanel(ui,'file-form',{course:'ML'},{note:'false'});
  assert.equal(ui.profile().work.materials.length,3);
  ui.el('#file-picker').files=[Object.assign(original,{name:'Coursework.pdf'})];
  await submitPanel(ui,'file-form',{course:'ML'},{note:'false'});
  const m=ui.profile().work.materials[0];
  assert.equal((await ui.readFile(m)).type,'application/pdf');
  ui.events.input({target:{id:'file-search',value:'coursework'}});
  assert.match(ui.el('#materials').innerHTML,/Coursework\.pdf/);
  click(ui,'filePick',{id:m.id});click(ui,'mailOpen');
  assert.match(ui.modal.innerHTML,/Coursework/);
  assert.doesNotMatch(ui.modal.innerHTML,/Exercise 4/);
  submitPanel(ui,'mail-form',{to:'tutor@example.org',subject:'ML',body:'Attached'});
  assert.match(ui.modal.innerHTML,/Open Gmail draft/);
  assert.doesNotMatch(ui.modal.innerHTML,/Send with Gmail/);
  await assert.rejects(ui.gmailMessage('me@example.org',{to:'x@example.org\r\nBcc: y@example.org',subject:'test',body:'hello'},[first]));
});
test('Direct Gmail requires review, uses exactly selected files, guards duplicate clicks and resets after success',async()=>{
  const outgoing=[];
  const ui=uiContext(async(path,init)=>{
    if(path==='/api/kimi')return Response.json({configured:false});
    if(path==='/api/gmail')return Response.json({clientId:'sample.apps.googleusercontent.com'});
    if(path==='https://openidconnect.googleapis.com/v1/userinfo')return Response.json({email:'demo@example.org',email_verified:true});
    assert.equal(path,'https://gmail.googleapis.com/gmail/v1/users/me/messages/send');
    outgoing.push(JSON.parse(init.body));
    return Response.json({id:'test-id'});
  },new URL(local+'/library'));
  let grant;
  ui.win.google={accounts:{oauth2:{initTokenClient(opts){grant=opts;return {requestAccessToken(){}};}}}};
  await signInGuest(ui);const m=await noteExample(ui);
  click(ui,'filePick',{id:m.id});click(ui,'mailOpen');
  await new Promise(resolve=>setImmediate(resolve));
  const draft={to:'tutor@example.org',subject:'Assignment π',body:'See my work.'};
  ui.el('#mail-form').values=Object.entries(draft);
  click(ui,'mailConnect');
  assert.match(grant.scope,/gmail.send/);assert.doesNotMatch(grant.scope,/gmail.read|gmail.modify/);
  await grant.callback({access_token:'mock',expires_in:3600,scope:grant.scope});
  assert.equal(outgoing.length,0);
  submitPanel(ui,'mail-form',draft);
  assert.match(ui.modal.innerHTML,/Review your submission/);
  assert.match(ui.modal.innerHTML,/demo@example.org/);
  assert.equal(outgoing.length,0);
  await Promise.all([ui.submitHomework(),ui.submitHomework()]);
  assert.equal(outgoing.length,1);
  const message=Buffer.from(outgoing[0].raw,'base64url').toString();
  assert.match(message,/To: tutor@example\.org/);
  assert.match(message,/filename="Exercise 4.txt"/);
  assert.ok(message.includes(Buffer.from('Private text ∫π').toString('base64')));
  assert.match(ui.modal.innerHTML,/Gmail accepted/);
  assert.equal(ui.mailFiles().length,0);
  assert.doesNotMatch(JSON.stringify(ui.profile()),/demo@example.org|tutor@example.org/);
});
test('Gmail configuration endpoint exposes only the public OAuth client ID',async()=>{
  const clientId='1234-test.apps.googleusercontent.com';
  assert.deepEqual(await (await localFetch({...sampleEnv,GOOGLE_CLIENT_ID:clientId,GOOGLE_CLIENT_SECRET:'private'})('/api/gmail')).json(),{clientId});
  assert.deepEqual(await (await localFetch({GOOGLE_CLIENT_ID:'invalid'})('/api/gmail')).json(),{clientId:''});
});


test('Old workspaces migrate safely and invalid academic history or library metadata is rejected',()=>{
  const old=logic.newWork();
  delete old.milestones;delete old.practice;delete old.materials;
  const updated=logic.readProfile({...student,work:old});
  assert.equal(updated.work.materials.length+updated.work.practice.length+updated.work.milestones.length,0);
  const m={id:'a'.repeat(32),size:123,type:'pdf',course:'ML',name:'Chapter.pdf',date:'2026-12-12'};
  for(const extra of [{materials:[m,m]},{materials:[{...m,type:'html'}]},{materials:[{...m,size:22000000}]},
    {milestones:[{year:14,title:'Example',done:true,key:'step0'}]},{practice:[{score:101,mode:'AI',tip:'',day:'2026-12-01',role:'AI'}]}]){
    assert.equal(logic.readProfile({...student,work:{...old,...extra}}),null);
  }
});
test('Missing attachments and extra recipients abort mail preparation before a request can be sent',async()=>{
  const ui=await openPreview();
  const draft={to:'teacher@example.org',subject:'Homework',body:'Hi'};
  let reads=0;
  const missing=async()=>{reads++;throw new Error('File missing');};
  await assert.rejects(ui.gmailMessage('me@example.org',{...draft,to:'one@example.org,two@example.org'},ui.profile().work.materials,missing));
  assert.equal(reads,0);
  await assert.rejects(ui.gmailMessage('me@example.org',draft,ui.profile().work.materials,missing));
  assert.equal(reads,1);
  const payload=await ui.gmailMessage('me@example.org',draft,ui.profile().work.materials);
  const raw=Buffer.from(payload,'base64url').toString();
  assert.equal(raw.match(/Content-Disposition: attachment/g).length,2);
  assert.match(raw,/application\/pdf/);assert.match(raw,/Shortest paths.txt/);
  assert.ok(raw.replace(/\r\n/g,'').includes(readFileSync('assets/overfitting.pdf','base64')));
});


const schedule=runInNewContext([shared,source('src/schedule-schema.js').replace(/^export .*;$/gm,''),source('src/sheets.js'),source('src/today.js'),source('src/timetable.js'),
  ';({readTimetableRows,parseTimetableText,weekNumbers,classPlan,semesterWeek,reconcileTimetable,defaultPeriods,periodHours,checkedTimetable,delimitedRows,sheetColumns,classStudySlots})'].join('\n'),{...web,document:{addEventListener(){}},setInterval(){}});

test('The bundled offline PDF reader reconstructs weekday columns and schedules a full semester',async()=>{
  const compressed=source('GradTwin.html').match(/const compressed=Uint8Array.from\(atob\('([a-zA-Z0-9+/=]+)'\)/)[1];
  const workerCode=gunzipSync(Buffer.from(compressed,'base64')).toString()+'\nexport {readTimetablePdf};';
  const pdf=await import('data:text/javascript;base64,'+Buffer.from(workerCode).toString('base64'));
  const pages=await pdf.readTimetablePdf(readFileSync('docs/sample-timetable.pdf'));
  const {monday,rows}=schedule.readTimetableRows(pages);
  assert.equal(monday,'2027-03-01');
  assert.equal(rows.length,5);
  const plan=schedule.classPlan(rows,monday,[]);
  assert.equal(plan.entries.length,59);
  assert.equal(plan.conflicts.length+plan.errors.length,0);
  const first=plan.entries[0];
  assert.equal(first.when,'2027-03-01T08:00');
  assert.equal(first.number,'CS201');assert.equal(first.room,'A301');assert.equal(first.end,'09:35');
  assert.equal(first.title,'Algorithms');
  assert.ok(!plan.entries.some(t=>t.title==='Algorithms'&&t.week===9));
  assert.equal(plan.entries.find(t=>t.number==='DS209').when,'2027-03-12T10:00');
  assert.equal(plan.entries.find(t=>t.number==='CS205').when,'2027-03-02T10:00');
  assert.equal(schedule.classPlan(rows,monday,plan.entries).duplicates,59);
  assert.match(logic.asCalendar({...first,id:'test'}),/LOCATION:A301/);
  const work=logic.newWork();
  work.tasks=plan.entries.map(t=>({...t,id:crypto.randomUUID(),batch:'semester-1'}));
  assert.equal(model.readProfile({...student,work}).work.tasks.length,59);
  work.tasks[0].end='07:55';
  assert.equal(model.readProfile({...student,work}),null);
});
test('Schedule review handles Chinese periods, AM and PM, week exclusions, conflicts and invalid weeks',()=>{
  const {rows}=schedule.parseTimetableText('星期三 第3-4节 CS230 数据结构 1-16周(双) 教室 A301\nTue 1:00 to 2:15pm MA203 Statistics Room North 205 weeks 1-9');
  assert.equal(rows[0].title,'数据结构');assert.equal(rows[0].day,2);
  assert.equal(rows[0].time,'10:00');assert.equal(rows[0].end,'11:45');assert.equal(rows[0].weeks,'1-16 even');
  assert.equal(rows[1].time,'13:00');assert.equal(rows[1].end,'14:15');
  assert.equal(rows[1].room,'North 205');
  for(const pattern of ['0','5-2','54','1.5','-1','1-16 even odd'])assert.equal(schedule.weekNumbers(pattern).length,0);
  assert.deepEqual([...schedule.weekNumbers('1-6,9,11-14 odd')],[1,3,5,9,11,13]);
  const monday='2027-03-01';
  const conflicting=[{title:'Seminar',kind:'Class',when:'2027-03-02T12:30',end:'13:01'}];
  assert.equal(schedule.classPlan(rows,monday,conflicting).conflicts.length,1);
  assert.equal(schedule.classPlan(rows,monday,[]).errors.length,0);
  assert.equal(schedule.classPlan(rows,'2027-03-02',[]).entries.length,0);
  assert.equal(schedule.semesterWeek('2027-03-21',monday),3);
  assert.equal(schedule.readTimetableRows([[]]).rows.length,0);
});
test('Stopping a paused session records its topic and exact active seconds, without rewarding restarts',async()=>{
  const ui=await openPreview();
  click(ui,'studyMode');ui.el('#study-topic').value='Networks';
  click(ui,'timer');ui.tickSession(ui.room.until-1440000);
  click(ui,'timer');assert.equal(ui.room.until,0);
  ui.tickSession(Date.now()+3600000);
  click(ui,'timer');ui.tickSession(ui.room.until-1367000);
  click(ui,'stopTimer');click(ui,'stopTimer');
  const w=ui.profile().work;
  assert.equal(w.studyLog.length,1);assert.equal(w.studyLog[0].topic,'Networks');
  assert.equal(w.studyLog[0].seconds,133);
  assert.equal(ui.studyStats(w).total,133);assert.equal(w.pin,'');
  w.studyDays={'2027-04-01':1500,'2027-04-03':620,'2027-04-04':707,'2027-04-07':800,'2027-04-10':23};
  const stats=ui.studyStats(w,'2027-04-07');
  assert.equal(stats.weekly,3627);
  assert.deepEqual([...stats.awards.filter(a=>a.earned).map(a=>a.id)],['seed','page','return','rhythm']);
  click(ui,'wearPin',{id:'sky'});assert.equal(w.pin,'');
  click(ui,'wearPin',{id:'rhythm'});assert.equal(w.pin,'rhythm');
  assert.equal(model.readProfile(ui.profile()).work.pin,'rhythm');
});
test('A first-login tour, theme and earned minutes belong to a single encrypted profile',async()=>{
  const ui=uiContext(undefined,new URL('file:///demo/GradTwin.html'));
  await ui.boot();click(ui,'theme');
  ui.setDraft(student);ui.savePrompt(true);
  ui.el('#newPass').value=ui.el('#confirm').value='another test password';
  await ui.storeLocal(ui.el('#save'));
  assert.equal(ui.tour(),0);
  assert.equal(ui.profile().work.theme,'day');
  click(ui,'nextTour');click(ui,'nextTour');
  assert.match(ui.body.innerHTML,/Import timetable PDF/);
  click(ui,'prevTour');click(ui,'skipTour');assert.equal(ui.tour(),-1);
  click(ui,'studyMode');click(ui,'duration',{minutes:'5'});click(ui,'timer');ui.tickSession(ui.room.until);
  click(ui,'close');await ui.persisted();ui.signIn();
  ui.el('#pass').value='another test password';await ui.unlock(ui.el('#unlock'));
  assert.equal(ui.tour(),-1);assert.equal(ui.profile().work.tourSeen,true);
  assert.equal(ui.profile().work.theme,'day');assert.equal(ui.studyStats(ui.profile().work).total,300);
  click(ui,'tourStart');for(let i=0;i<9;i++)click(ui,'nextTour');
  assert.equal(ui.tour(),-1);assert.match(ui.body.innerHTML,/Today’s plan/);
  ui.sampleWorkspace();assert.equal(ui.profile().work.theme,'night');assert.equal(ui.profile().work.studyLog.length,0);
});
test('Career Radar loads postings on arrival, keeps the draft separate and never sends student identity',async()=>{
  const searches=[];
  const ui=uiContext(async(path,init)=>{
    if(path==='/api/discover'){
      const data=JSON.parse(init.body);
      if(data.kind==='jobs'){
        searches.push(data);
        return Response.json({mode:'live',cards:[{name:'Example · AI intern',location:'Beijing',description:'Python',url:'https://example.org/position',time:'2027'}]});
      }
    }
    return new Response('{}');
  },new URL(local+'/home'));
  await ui.boot();ui.sampleWorkspace();ui.navigate('career');
  assert.match(ui.body.innerHTML,/Checking current listings/);
  assert.doesNotMatch(ui.body.innerHTML,/Saved postings|jobs\.apple\.com/);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(searches,[{kind:'jobs',country:'China',topic:'Algorithm engineer',major:'Artificial Intelligence',graduate:false,refresh:false,day:logic.dayKey(),role:'Algorithm engineer',year:'2',duration:'4',goals:['study','career','events','resume']}]);
  assert.match(ui.el('#search-results').innerHTML,/Example · AI intern/);
  const saved=structuredClone(ui.profile());
  ui.el('#discovery-query').value='Algorithms for graphics';
  click(ui,'compareListing',{index:'0'});assert.match(ui.el('#job-text').value,/Python/);
  assert.match(ui.el('#job-comparison').innerHTML,/1 of 1 recognized terms/);
  assert.deepEqual(structuredClone(ui.profile()),saved);
  assert.equal(ui.el('#discovery-query').value,'Algorithms for graphics');
  ui.navigate('resume');ui.navigate('career');assert.equal(searches.length,1);
  click(ui,'out');click(ui,'confirmGuestEnd');
  ui.setDraft({...student,country:'Ghana',role:'',major:'Architecture',work:{...logic.newWork(),daily:false,tourSeen:true}});
  ui.guestMode();await ui.finish();ui.navigate('career');
  assert.match(ui.body.innerHTML,/Search LinkedIn for Architecture · Ghana/);
  assert.doesNotMatch(ui.body.innerHTML,/jobs\.apple\.com/);assert.equal(searches.length,1);
});
test('Campus photos must have a Commons source, attribution and landscape format',async()=>{
  const ui=await openPreview();
  const pic={title:'File:Campus lake.jpg',imageinfo:[{width:2048,height:1100,thumburl:'https://upload.wikimedia.org/wikipedia/commons/thumb/a/photo.jpg',
    extmetadata:{Artist:{value:'<b>Example</b>'},LicenseShortName:{value:'CC BY-SA 4.0'}}}]};
  const images=ui.commonsPhotos([pic,{...pic,title:'File:University logo.jpg'},
    {...pic,imageinfo:[{...pic.imageinfo[0],thumburl:'https://example.org/campus.jpg'}]},
    {...pic,imageinfo:[{...pic.imageinfo[0],width:400}]}]);
  assert.equal(images.length,1);assert.equal(images[0].author,'Example');
  const work=logic.newWork();
  work.photo='data:image/jpeg;base64,YWJj';assert.equal(model.readProfile({...student,work}).work.photo,work.photo);
  work.photo='data:text/html,arbitrary';assert.equal(model.readProfile({...student,work}),null);
});

const features=runInNewContext([shared,...['today','grades','career','admissions','interview','study','search'].map(n=>source('src/'+n+'.js')),
  ';({dailySnapshot,openBlocks,forecastResults,scoreTrend,recommendRoles,resumeSignals,localChecklist,nextProbe,cardQueue,recallKey,practiceComparison,eventFit})'
].join('\n'),{...web,document:{addEventListener(){}},setInterval(){},profile:{work:{tasks:[{when:'2027-03-01T10:00',kind:'Class',title:'Lab'}]}},icon:()=>'',esc:s=>s});
test('Next up distinguishes a current class, a missed task and the next day',()=>{
  const tasks=[{kind:'Task',title:'Due',when:'2027-03-01T09:00'},{kind:'Class',title:'Today',when:'2027-03-01T10:00'},
    {kind:'Study',title:'Tomorrow',when:'2027-03-02T12:00'}, {kind:'Task',when:'2027-03-01T11:00',done:true}];
  const snap=features.dailySnapshot(tasks,new Date('2027-03-01T10:15'));
  assert.equal(snap.active.title,'Today');
  assert.equal(snap.late[0].title,'Due');assert.equal(snap.next.title,'Tomorrow');
  assert.equal(features.dailySnapshot(tasks,new Date('2027-03-01T11:00')).active,undefined);
});
test('Study openings respect overlapping bookings, buffers, deadlines, completed items and study hours',()=>{
  const opts={start:'2027-03-01',now:new Date('2027-03-01T07:59'),from:8,to:12,deadline:'2027-03-01T10:35'};
  const busy=[{kind:'Class',when:'2027-03-01T08:00',end:'09:55'},{kind:'Study',when:'2027-03-01T09:30'},
    {kind:'Task',when:'2027-03-01T10:10',done:true}];
  const slots=features.openBlocks(busy,opts);
  assert.equal(slots.length,1);assert.equal(slots[0].time,'10:05');assert.equal(slots[0].end,'10:30');
  assert.equal(features.openBlocks(busy,{...opts,duration:50}).length,0);
  assert.equal(features.openBlocks(busy,{...opts,deadline:'2027-03-01T10:34'}).length,0);
  assert.equal(features.openBlocks(busy,{...opts,duration:17}).length,0);
});
test('Break weeks do not shift academic week numbers and unknown end times still count as conflicts',()=>{
  const {rows}=schedule.parseTimetableText('Monday 08:45-09:30 CS201 Algorithms Room 107 weeks 1-6');
  const plan=schedule.classPlan(rows,'2027-03-01',[{kind:'Class',when:'2027-03-01T08:00',title:'Art'}],'2,4-5');
  assert.deepEqual(Array.from(plan.entries,t=>t.week),[1,3,6]);
  assert.equal(plan.conflicts.length,1);
  assert.ok(schedule.classPlan(rows,'2027-03-01',[],'7-5').errors.length);
});
test('Scans are host-only, same-origin, binary and size limited',async()=>{
  const scan=(url,origin,body='text',type='application/octet-stream')=>localRequest(new Request(url+'/api/scan',{method:'POST',headers:{origin,'content-type':type},body}));
  assert.equal((await scan(site,site)).status,403);
  assert.equal((await scan(local,site)).status,403);
  assert.equal((await scan(local,local,'text','text/plain')).status,403);
  assert.equal((await scan(local,local,new Uint8Array(12582913))).status,413);
  assert.equal((await send('one','POST',{},site,'/api/scan')).status,404);
});
test('Application checklists, course attendance and assessments survive a profile round trip',()=>{
  const w=logic.newWork();
  w.applications.push({name:'Data',url:'https://school.example/degree',checks:5,deadline:'2027-04-15'});
  for(const kind of ['Class','Exam','Assignment'])w.tasks.push(...logic.buildSchedule({title:'A',kind,date:'2027-03-01',time:'11:00',course:'Analytics',remind:10}));
  w.tasks[0].attendance='Present';
  const restore=()=>model.readProfile({...student,work:w});
  assert.equal(restore().work.tasks[2].course,'Analytics');
  assert.equal(restore().work.tasks[0].attendance,'Present');
  assert.equal(restore().work.applications[0].checks,5);
  w.tasks[1].attendance='Absent';assert.equal(restore(),null);delete w.tasks[1].attendance;
  w.applications[0].url='javascript:alert(1)';assert.equal(restore(),null);
  w.applications[0].url='https://student:secret@example.org';assert.equal(restore(),null);
});
test('Admission comparison isolates the supplied brief and rejects incomplete model output',async()=>{
  const answer={supported:'Degree',verify:'Transcript status',next:'Confirm the deadline'};
  const ask=content=>localFetch(sampleEnv,async(_,init)=>{
    assert.doesNotMatch(init.body,/Private School|private-name/);
    assert.match(init.body,/No IELTS record/);return modelReply(JSON.stringify(content));
  })('/api/kimi',{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({activity:'admission',brief:'No IELTS record',school:'Private School',name:'private-name'})});
  assert.deepEqual((await (await ask(answer)).json()).data,answer);
  assert.equal((await ask({supported:'Yes'})).status,502);
  assert.match(features.localChecklist('Transcript and references','Transcript attached'),/Only in the criteria · Reference/);
  const ui=await openPreview();
  ui.navigate('admissions');
  assert.match(ui.body.innerHTML,/Search · Program requirements/);
  assert.doesNotMatch(ui.body.innerHTML,/class="tracker program-card"|Apply by|Curated/);
  assert.equal(ui.profile().work.applications?.length||0,0);
  click(ui,'newProgram');
  assert.match(ui.modal.innerHTML,/id="application-form"/);
});
test('Forecast excludes future dates, averages the same day and evaluates chronologically',()=>{
  const tests=[100,95,90,85,80,75].map((score,i)=>({score,date:logic.shiftDay('2027-03-01',i)}));
  tests.push({score:85,date:'2027-03-06'},{score:0,date:'2027-03-28'});
  assert.equal(features.forecastResults(tests,'2027-03-05').needed,1);
  const m=features.forecastResults([...tests].reverse(),'2027-03-07');
  assert.equal(m.scores.at(-1),80);assert.equal(m.checks,3);
  assert.equal(m.lastError,10/3);
  const manual=[3,4,5].reduce((sum,i)=>sum+Math.abs(features.scoreTrend(m.scores.slice(0,i))-m.scores[i]),0)/3;
  assert.equal(m.trendError,manual);
  assert.ok(m.next>=0&&m.next<=100);
  const stable=features.forecastResults(tests.slice(0,6).map(t=>({...t,score:75})),'2027-03-08');
  assert.equal(stable.useTrend,false);assert.equal(stable.next,75);
});
test('Sample forecast and learning plan surface the same priority and preserve GPA',async()=>{
  const ui=await openPreview(),g=ui.profile().work.grades;
  ui.navigate('grades');assert.match(ui.body.innerHTML,/68\.4%/);
  assert.match(ui.body.innerHTML,/6\.9 percentage points/);assert.match(ui.body.innerHTML,/Review Overfitting/);
  assert.equal(logic.gradeStats(g).projected.toFixed(2),'3.42');
  ui.navigate('roadmap');assert.match(ui.body.innerHTML,/Find study time/);
  assert.match(ui.body.innerHTML,/fileStudy/);
});
test('Career recommendations reflect evidence, support non-computing majors and connect to saved milestones',async()=>{
  const w=logic.newWork();w.projects='Edited a campus story';w.skills='Writing, editing';
  assert.equal(features.recommendRoles({...student,work:w,major:'Journalism',role:''})[0].role,'Editorial assistant');
  assert.match(features.recommendRoles({...student,work:logic.newWork(),major:'Archaeology',role:''})[0].role,/Archaeology/);
  const ui=await openPreview();ui.navigate('career');
  click(ui,'rankCareers');assert.match(ui.modal.innerHTML,/Machine learning engineer/);
  const role=ui.profile().role;
  click(ui,'roleProject',{index:0});
  assert.match(ui.profile().work.milestones[0].title,/Compare two models/);assert.equal(ui.profile().role,role);
});
test('Résumé evidence distinguishes listed terms from project mentions and logs counts only',async()=>{
  const ui=await openPreview();ui.navigate('resume');
  ui.rememberForm({form:{id:'resume-form',values:[['projects','Built a Python tool for 15 students.']]}});
  ui.saveResume();
  const w=ui.profile().work,analysis=features.resumeSignals(w);
  assert.equal(analysis.actions,1);assert.equal(analysis.outcomes,1);
  assert.ok(analysis.unsupported.includes('SQL'));assert.ok(!analysis.unsupported.includes('Python'));
  assert.doesNotMatch(JSON.stringify(w.resumeHistory),/Python/);
  assert.equal(model.readProfile(ui.profile()).work.resumeHistory.length,1);
});
test('Flashcard ratings require a reveal, advance due cards and survive reload',async()=>{
  const ui=await openPreview(),w=ui.profile().work;
  click(ui,'easyCard');assert.equal(w.recalls.length,0);
  click(ui,'cardFlip');click(ui,'easyCard');
  assert.equal(w.recalls[0].due,logic.shiftDay(logic.dayKey(),3));
  assert.equal(model.readProfile(ui.profile()).work.recalls[0].step,2);
  click(ui,'cardFlip');click(ui,'againCard');
  assert.equal(w.recalls[0].due,logic.dayKey());
  w.recalls[0].step=42;assert.equal(model.readProfile(ui.profile()),null);
});
test('Interview probes respond to missing detail and progress comparisons use the same role and mode',()=>{
  assert.match(features.nextProbe('The team shipped it.'),/own/);
  assert.match(features.nextProbe('I built a tool because it saved time.'),/assumption/);
  const now={role:'Designer',mode:'Local',score:83},then={...now,score:67,day:'2027-01-01'};
  assert.equal(features.practiceComparison(now,[now,{...then,mode:'AI'}]),'');
  assert.match(features.practiceComparison(now,[now,then]),/\+16 points/);
});
test('Campus fit flags the first half-hour only for scheduled events',()=>{
  assert.match(features.eventFit({time:'2027-03-01 09:40'}),/overlap · Lab/);
  assert.match(features.eventFit({time:'2027-03-01 11:00'}),/free/);
  assert.equal(features.eventFit({time:'Check dates'}),'');
  assert.equal(features.eventFit({time:'2027-02-31 09:40'}),'');
});

test('A whole timetable exports to one calendar with distinct events, folded Unicode text and class reminders',()=>{
  const tasks=logic.buildSchedule({kind:'Class',title:'数据科学与编程'.repeat(9)+'\nRoom',room:'First, floor',count:3,date:'2027-03-01',time:'10:00',end:'11:30',remind:5});
  const file=logic.asCalendar(tasks);
  assert.equal(file.match(/BEGIN:VCALENDAR/g).length,1);
  assert.equal(file.match(/BEGIN:VEVENT/g).length,3);
  assert.equal(new Set(file.match(/UID:.+/g)).size,3);
  assert.equal(file.match(/TRIGGER:-PT5M/g).length,3);
  assert.match(file,/LOCATION:First\\, floor/);
  assert.ok(file.split('\r\n').every(line=>Buffer.byteLength(line)<=75));
  assert.ok(file.replaceAll('\r\n ','').includes(tasks[0].title.replace('\n',' ')));
});

test('Manual and listing comparisons preserve the career goal, query, review scores and interview draft',async()=>{
  const ui=await openPreview(),p=ui.profile();
  p.work.reviews.ats={score:87,text:'Reviewed my original role'};
  ui.navigate('interview');
  const brief=ui.body.innerHTML;
  const saved=structuredClone(p),evidence=logic.blindText(p);
  ui.navigate('career');
  ui.el('#discovery-query').value='Indie games';
  ui.rememberForm({id:'discovery-query',value:'Indie games'});
  ui.el('#role-input').value='3D illustrator';
  ui.el('#job-text').value='Figma and Python';
  submitPanel(ui,'job-form',{});
  assert.match(ui.el('#job-comparison').innerHTML,/3D illustrator/);
  assert.match(ui.el('#job-comparison').innerHTML,/Figma/);
  assert.equal(ui.el('#discovery-query').value,'Indie games');
  assert.deepEqual(structuredClone(p),saved);
  assert.equal(logic.blindText(p),evidence);
  click(ui,'learn',{index:0});
  assert.match(ui.modal.innerHTML,/Practice Figma for 3D illustrator/);
  click(ui,'close');click(ui,'jobChat');
  assert.match(ui.body.innerHTML,/Figma and Python/);
  ui.navigate('panel');
  assert.match(ui.body.innerHTML,/87\/100/);
  assert.doesNotMatch(ui.body.innerHTML,/3D illustrator/);
  ui.navigate('interview');assert.equal(ui.body.innerHTML,brief);
  ui.rememberForm({id:'practice-brief',value:'Keep my edited draft'});
  ui.navigate('career');assert.match(ui.body.innerHTML,/id="discovery-query" value="Indie games"/);
  submitPanel(ui,'job-form',{});ui.navigate('interview');
  assert.match(ui.body.innerHTML,/Keep my edited draft/);
});
test('Guest end can be cancelled, and confirmation clears only the guest session',async()=>{
  const ui=uiContext();
  await signInGuest(ui);
  const before=ui.profile();
  ui.navigate('profile');click(ui,'out');
  assert.ok(ui.modal.open);assert.match(ui.modal.innerHTML,/End guest session\?/);
  assert.equal(ui.profile(),before);
  click(ui,'close');assert.equal(ui.profile(),before);
  click(ui,'out');click(ui,'confirmGuestEnd');
  assert.equal(ui.profile(),null);
  assert.match(ui.body.innerHTML,/Full name/);
});
test('Production help and planner use student-facing copy with no setup commands',async()=>{
  const ui=uiContext(localFetch(sampleEnv),new URL('https://gradtwin.vercel.app/home'));
  await signInGuest(ui);click(ui,'aiHelp');
  assert.doesNotMatch(ui.modal.innerHTML,/npm |\.env|laptop|127\.0\.0\.1|API key|demo host/i);
  click(ui,'close');ui.navigate('planner');
  assert.match(ui.body.innerHTML,/primary compact timetable-import[^>]*data-action="importSchedule"/);
  click(ui,'importSchedule');
  assert.match(ui.modal.innerHTML,/id="schedule-pdf"/);
  assert.doesNotMatch(ui.modal.innerHTML,/server|laptop|npm |\.env/i);
});
test('Blind Panel rejects profile-only, pasted-job-only and repetitive evidence before any AI calls',async()=>{
  let calls=0;
  const ui=uiContext(interactiveFetch(sampleEnv,async()=>{calls++;return modelReply('20\nJunk');}),new URL(local+'/panel'));
  await signInGuest(ui);
  const w=ui.profile().work;
  w.skills='SQL';w.job='Looking for experience in finance and business reporting. '.repeat(5);
  ui.navigate('panel');
  assert.match(ui.body.innerHTML,/at least 60/);
  assert.match(ui.body.innerHTML,/data-action="prepareReview" disabled/);
  await ui.runPanel(logic.blindText(ui.profile()));
  for(const evidence of ['ok','abc '.repeat(60),logic.blindText(ui.profile())]){
    const res=await localFetch(sampleEnv,async()=>{calls++;return modelReply('20\nJunk');})('/api/kimi',
      {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({judge:'ats',evidence})});
    assert.equal(res.status,400);
  }
  assert.equal(calls,0);assert.deepEqual(Object.keys(w.reviews),[]);
});
test('A bad draft, malformed provider output or an incomplete run cannot wipe the last Home score',async()=>{
  let calls=0;
  const ui=uiContext(interactiveFetch(sampleEnv,async()=>{
    calls++;
    return modelReply(calls===8?'1\nNo résumé supplied.':'85\nStrength: Good.\nGap: Scope.\nNext step: Add a case.');
  }),new URL(local+'/panel'));
  await ui.boot();ui.sampleWorkspace();
  const w=ui.profile().work,evidence=logic.blindText(ui.profile());
  await ui.runPanel(evidence);
  assert.equal(calls,5);
  const prior=structuredClone(w.reviews);
  click(ui,'prepareReview');await ui.runPanel('hello');
  assert.equal(calls,5);assert.equal(ui.modal.open,true);
  assert.match(ui.el('#review-error').textContent,/at least 60/);
  assert.deepEqual(structuredClone(w.reviews),prior);
  await ui.runPanel(evidence);assert.equal(calls,10);
  assert.match(ui.body.innerHTML,/incomplete/);
  assert.deepEqual(structuredClone(w.reviews),prior);
  ui.navigate('home');assert.match(ui.body.innerHTML,/85\/100 average/);
  ui.navigate('resume');
  ui.rememberForm({form:{id:'resume-form',values:[['summary','x'],['skills',''],['projects',''],['experience','']]}});
  ui.saveResume();ui.navigate('home');
  assert.match(ui.body.innerHTML,/85\/100 last review/);
  assert.equal(logic.readProfile(ui.profile()).work.lastPanelScore,85);
  ui.navigate('panel');await ui.runPanel(evidence);assert.equal(calls,10);
});
test('Ending interviews shows honest zero, partial and retry summaries and cannot double-save',async()=>{
  const ui=await openPreview();
  ui.navigate('interview');
  const begin=()=>submitPanel(ui,'interview-form',{brief:'Role\nIllustrator',local:'on'});
  await begin();click(ui,'endPractice');
  assert.match(ui.body.innerHTML,/INTERVIEW SUMMARY · 0 of 3 answered/);
  assert.match(ui.body.innerHTML,/No score was saved/);
  assert.equal(ui.profile().work.practice.length,0);
  click(ui,'restartPractice');await begin();
  await submitPanel(ui,'answer-form',{answer:'I wrote a booklet because people needed an example. I saved time.'});
  const first=ui.interview().attempts[0].score;
  click(ui,'nextPractice');click(ui,'endPractice');
  assert.match(ui.body.innerHTML,/1 of 3 answered/);
  assert.equal(ui.interview().score,first);
  assert.equal(ui.profile().work.practice[0].answered,1);
  click(ui,'endPractice');assert.equal(ui.profile().work.practice.length,1);
  assert.equal(logic.readProfile(ui.profile()).work.practice[0].score,first);
  click(ui,'restartPractice');await begin();
  await submitPanel(ui,'answer-form',{answer:'I explained how I revised the layout.'});
  click(ui,'retryPractice');click(ui,'endPractice');
  assert.match(ui.body.innerHTML,/1 of 3 answered/);
  assert.equal(ui.profile().work.practice.length,2);
});
test('Planner rejects past starts, checks every repeat, and requires fresh consent for changed conflicts',async()=>{
  const ui=await openPreview(),w=ui.profile().work,day=logic.dayKey(),date=logic.shiftDay(day,3);
  const next=logic.shiftDay(date,7);
  const existing={id:'art-1',title:'Art seminar',kind:'Class',when:next+'T11:00',end:'12:00',remind:0,done:false};
  w.tasks=[existing];ui.navigate('planner');
  const form=ui.el('#task-form');
  const add=extra=>{form.values=Object.entries({title:'Group work',kind:'Task',time:'10:45',date,repeat:'4',remind:'0',...extra});ui.saveTask(form);};
  add({date:logic.shiftDay(day,-1)});assert.match(form.querySelector('.error').textContent,/future/);
  add({date:'2027-02-30'});assert.match(form.querySelector('.error').textContent,/valid date/);
  add();assert.match(form.querySelector('.error').textContent,/Overlaps Art seminar/);
  assert.equal(w.tasks.length,1);
  add({time:'11:40',allowOverlap:'on'});assert.equal(w.tasks.length,1);
  add({time:'11:40',allowOverlap:'on'});assert.equal(w.tasks.length,5);
  add({time:'10:30',repeat:'1',date:next});assert.equal(w.tasks.length,6);
  existing.when=logic.shiftDay(day,-2)+'T11:00';
  form.dataset.id=existing.id;
  add({title:existing.title,date:existing.when.slice(0,10),time:'11:00',end:'12:00',kind:'Class',attendance:'Present',repeat:'1'});
  assert.equal(w.tasks[0].attendance,'Present');
});
test('Follow-up uses the paired student turn, the day it was sent and the requested time',async()=>{
  const ui=await openPreview();ui.navigate('twin');
  for(const [request,name,date,time] of [
    ['Please add a task called "Revise probability" tomorrow at 7:30 pm','Revise probability','2027-03-02','19:30'],
    ['Schedule a study session for Linear algebra on 2027-03-15 at 09:15','Linear algebra','2027-03-15','09:15'],
    ['Remind me to submit the report on Friday at 5pm','submit the report','2027-03-05','17:00'],
    ['Add portfolio critique to my planner for March 16 at 13:30','portfolio critique','2027-03-16','13:30'],
    ['明天下午3点提醒我复习概率论','复习概率论','2027-03-02','15:00']
  ]){
    ui.profile().work.messages=[{role:'user',content:request,sentOn:'2027-03-01'},
      {role:'assistant',content:'I can’t add anything to your calendar.'},
      {role:'user',content:'Another task today'},{role:'assistant',content:'A different answer.'}];
    click(ui,'chatTask',{index:'1'});
    assert.ok(ui.modal.innerHTML.includes('value="'+name+'"'),request);
    assert.ok(ui.modal.innerHTML.includes('value="'+date+'"'),request);
    assert.ok(ui.modal.innerHTML.includes('value="'+time+'"'),request);
    assert.doesNotMatch(ui.modal.innerHTML,/I can’t|different answer/);
    click(ui,'close');
  }
  assert.equal(logic.readProfile(ui.profile()).work.messages[0].sentOn,'2027-03-01');
});

test('The Vercel SPA fallback preserves the root rewrite, all screens and the API namespace',async()=>{
  const {rewrites}=JSON.parse(source('vercel.json'));
  const resolve=path=>rewrites.find(rule=>new RegExp('^'+rule.source+'$','i').test(new URL(path,site).pathname))?.destination;
  assert.deepEqual(rewrites[0],{source:'/',destination:'/GradTwin.html'});
  for(const path of ['/','/home','/twin','/planner','/planner/','/grades','/library','/roadmap','/career',
    '/resume','/panel','/interview','/campus','/admissions','/profile','/twin?refresh=1','/a/deep/link','/apiary']){
    assert.equal(resolve(path),'/GradTwin.html',path);
  }
  for(const path of ['/api','/api/','/api/kimi','/api/kimi?status=1','/api/discover','/api/scan',
    '/api/sub/path','/api/not-a-function','/GradTwin.html'])assert.equal(resolve(path),undefined,path);
  for(const name of ['kimi','discover','scan']){
    const handler=await import('../api/'+name+'.mjs');
    assert.equal(typeof handler.POST,'function',name);
    assert.equal(typeof handler.GET,'function',name);
    const response=await handler.POST(new Request(site+'/api/'+name,{method:'POST',headers:{origin:'https://other.example'}}));
    assert.equal(response.status,403);
    assert.match(response.headers.get('content-type'),/application\/json/);
  }
});
test('Direct navigation and fresh page loads select the requested screen after onboarding',async()=>{
  for(const path of ['/planner','/twin','/home','/planner/?from=test']){
    const loc=new URL(path,'https://gradtwin.vercel.app');
    const key=loc.pathname.split('/')[1];
    for(let reload=0;reload<2;reload++){
      const ui=uiContext(localFetch({}),loc);
      await ui.boot();ui.sampleWorkspace();
      assert.equal(loc.pathname,'/'+key);
      assert.match(ui.el('#utility').innerHTML,new RegExp('data-key="'+key+'"[^>]*aria-current="page"'),path);
      assert.match(ui.body.innerHTML,{planner:/Import timetable PDF/,twin:/Ask about a lecture/,home:/Today’s plan/}[key]);
    }
  }
});

const personas=[
  {major:'Fine Art',country:'Bahamas',role:'Artist',school:'University of The Bahamas'},
  {major:'Computer Science',country:'China',role:'Software developer',school:'Harbin Institute of Technology'},
  {major:'Nursing',country:'Nigeria',role:'Nurse',school:'University of Lagos'}
];
async function visitStudentPages(person,transport,cache){
  const ui=uiContext((path,init)=>path==='/api/discover'?transport(JSON.parse(init.body)):Response.json({configured:false}),new URL(site+'/home'));
  if(cache)ui.store.setItem(ui.sourceCacheKey,cache);
  await ui.boot();ui.guestMode();
  ui.setDraft({...student,...person,work:{...logic.newWork(),tourSeen:true}});
  await ui.finish();
  ui.navigate('career');ui.navigate('campus');
  click(ui,'search',{kind:'groups'});click(ui,'search',{kind:'events'});
  ui.navigate('admissions');ui.navigate('home');
  return ui;
}
const sampleSource=(query,i=1)=>({...cardExample,name:query.major+' '+query.kind+' '+i,location:query.country,
  time:logic.shiftDay(logic.dayKey(),i),url:'https://example.edu/'+query.kind+'/'+i});
test('Page visits hydrate six scoped caches and protects them against stale searches and profile switches',async()=>{
  let cache;
  for(const person of personas){
    const calls=[];
    const ui=await visitStudentPages(person,async q=>{
      calls.push(q);return Response.json({mode:'live',cards:[sampleSource(q)]});
    },cache);
    await ui.sourceState().pending;
    assert.equal(calls.length,6);
    assert.ok(calls.every(q=>q.country===person.country&&q.major===person.major));
    assert.doesNotMatch(JSON.stringify(calls),/Student Example|messages|grades|projects|skills|age"/);
    assert.equal(ui.jobCards()[0].location,person.country);
    assert.equal(ui.programResults()[0].location,person.country);
    for(const k of ['events','groups','updates','regional'])assert.equal(ui.resultList(k)[0].location,person.country);
    cache=ui.store.getItem(ui.sourceCacheKey);
    assert.ok(cache);assert.doesNotMatch(cache,/Student Example|work"|messages|skills"/);
    const cached=await visitStudentPages(person,()=>assert.fail('fresh results should not refetch'),cache);
    for(const route of ['career','admissions','campus','home']){
      cached.navigate(route);
      assert.match(cached.body.innerHTML,/Updated \d\d:\d\d/);
    }
    const old=JSON.parse(cache);
    for(const s of Object.values(old[0].sources))s.checkedAt-=7*3600000;
    const offline=await visitStudentPages(person,async()=>{throw Error('fixture outage')},JSON.stringify(old));
    await offline.sourceState().pending;
    assert.equal(offline.jobCards()[0].location,person.country);
    offline.navigate('career');assert.match(offline.body.innerHTML,/Saved results/);
  }
  assert.equal(JSON.parse(cache).length,3);
});

test('Career searches broaden, deduplicate, rank, date-filter and paginate real source URLs for each profile',async()=>{
  for(const p of personas){
    const queries=[],today=logic.dayKey(),soon=logic.shiftDay(today,4),later=logic.shiftDay(today,8),before=logic.shiftDay(today,-1);
    const listing=i=>({title:p.role+' intern at Studio '+i,content:'Applications open. Requirements include teamwork. '+p.country+
      (i===1?' Application deadline '+before:i===2?' Start date '+before:i===3?' Applications are closed.':i===5?' Apply by '+soon:i%2?' Closing date '+later:''),
      url:'https://jobs.example/'+i});
    const input={kind:'jobs',country:p.country,major:p.major,topic:p.role,refresh:true};
    const result=await postSearch(searchEnv,input,async(url,init)=>{
      if(url.includes('tavily')){
        const body=JSON.parse(init.body);
        queries.push(body.query);assert.equal(body.max_results,20);
        const start=(queries.length-1)*6;
        return Response.json({results:[...Array.from({length:8},(_,i)=>listing(i+start)),{...listing(5),url:listing(5).url+'?utm_source=feed'}]});
      }
      return modelReply('{"cards":[{"sourceId":1,"name":"Unrelated · Artist","description":"Unsubstantiated"}]}');
    });
    assert.equal(new Set(queries).size,8);
    if(p.role==='Artist')assert.match(queries.join(' '),/gallery assistant/);
    if(p.role==='Nurse')assert.match(queries.join(' '),/clinical placement/);
    assert.ok(result.cards.length>=20,p.role);
    assert.equal(new Set(result.cards.map(c=>c.url)).size,result.cards.length);
    assert.ok(result.cards.every(c=>!['1','2','3'].includes(c.url.split('/').at(-1))&&!c.name.includes('Unrelated')));
    assert.equal(result.cards[0].time,soon);
    assert.ok(result.cards.some(c=>c.time==='Check deadline'));
    let searches=0;
    const ui=await visitStudentPages(p,q=>{
      if(q.kind==='jobs')searches++;
      if(q.country==='Canada')return Response.json({mode:'live',cards:[{...sampleSource(q),name:'Museum · Curator',location:'Toronto, Canada'}]});
      return Response.json(q.kind==='jobs'?result:{mode:'unavailable',cards:[]});
    });
    await ui.sourceState().pending;
    ui.navigate('career');
    assert.equal((ui.body.innerHTML.match(/class="listing"/g)||[]).length,20);
    click(ui,'moreJobs');
    assert.equal((ui.el('#search-results').innerHTML.match(/class="listing"/g)||[]).length,Math.min(40,result.cards.length));
    if(result.cards.length>40)click(ui,'moreJobs');
    assert.equal((ui.el('#search-results').innerHTML.match(/class="listing"/g)||[]).length,result.cards.length);
    await ui.searchCampus('jobs','Curator','Canada');
    await ui.searchCampus('jobs','Curator','Canada');
    assert.equal(searches,2);
    assert.equal(ui.profile().country,p.country);
    assert.match(ui.body.innerHTML,/Find opportunities in Canada/);
    click(ui,'defaultJobs');assert.equal(ui.jobCards().length,result.cards.length);
  }
});
test('Thin career pages keep listings separate from localized board links and adjacent searches',async()=>{
  for(const [i,p] of personas.entries()){
    const ui=await visitStudentPages(p,q=>Response.json({mode:'live',cards:[sampleSource(q)]}));
    await ui.sourceState().pending;ui.navigate('career');
    assert.match(ui.body.innerHTML,/1 posting ·/);
    assert.match(ui.body.innerHTML,[/jobseekers.bahamas.gov.bs/,/www.ncss.cn/,/www.jobberman.com/][i]);
    assert.match(ui.body.innerHTML,/relatedJob/);
    assert.equal(ui.jobCards().length,1);
  }
});

test('Home gives each student actionable items immediately and publishes one stable mixed feed after refresh',async()=>{
  for(const person of personas){
    const release=[];
    const ui=await visitStudentPages(person,q=>new Promise(resolve=>{
      const cards=Array.from({length:20},(_,i)=>sampleSource(q,i+1));
      if(q.kind==='updates')Object.assign(cards[0],{type:'news',time:logic.dayKey()});
      cards.push({...cards[1],name:'Expired entry',time:logic.shiftDay(logic.dayKey(),-1)});
      const finish=()=>resolve(Response.json({mode:'live',cards}));
      if(q.kind==='regional')release.unshift(finish);else release.push(finish);
    }));
    const initial=ui.dailyItems().map(c=>c.title).join('|');
    assert.ok(ui.dailyItems().length>=15,person.major);
    assert.equal(release.length,6);
    for(const finish of release.slice(1))finish();
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(ui.dailyItems().map(c=>c.title).join('|'),initial);
    assert.equal(ui.el('#feed-refresh').disabled,false);
    release[0]();await ui.sourceState().pending;
    const w=ui.profile().work;
    w.tasks.push({id:'week-test',when:logic.shiftDay(logic.dayKey(),3)+'T14:45',kind:'Exam',title:'Studio assessment',done:false});
    w.applications.push({name:'Foundation scholarship',checks:0,url:'https://example.edu/scholarship',deadline:logic.shiftDay(logic.dayKey(),1)});
    const items=ui.dailyItems();
    assert.equal(items.length,18);
    assert.equal(new Set(items.map(c=>c.title)).size,18);
    assert.ok(items.every(c=>c.actions&&/(href=|data-action=)/.test(c.actions)));
    assert.ok(items.some(c=>c.title==='Studio assessment'));
    assert.ok(items.some(c=>c.title==='Foundation scholarship'));
    assert.ok(items.some(c=>c.label.startsWith('School news')));
    assert.equal(items.filter(c=>c.label.includes('TOBULUS tip')).length,1);
    assert.ok(items.every(c=>c.title!=='Expired entry'));
    for(const tab of ['study','updates','jobs','admissions','regional'])assert.ok(items.some(c=>c.tab===tab));
    const before=items.map(c=>c.title).join('|');
    const custom=ui.searchCampus('jobs','Architect','Canada');
    release.at(-1)();await custom;
    assert.equal(ui.dailyItems().map(c=>c.title).join('|'),before);
  }
});

test('School searches prefer official sources, reject stale or invented dates and keep 20 actionable results',async()=>{
  for(const p of personas){
    const bank={};
    for(const kind of ['events','groups','admissions']){
      let calls=0;
      const topic=p.major,day=logic.dayKey();
      const title=kind==='admissions'?'Bachelor of '+topic:kind==='groups'?topic+' club':topic+' workshop';
      const entry=i=>{
        const date=logic.shiftDay(day,i===2?-1:i+1);
        return {title:title+' '+i,raw_content:'Apply by '+date,content:'For students at '+p.school+'. '+(kind==='admissions'?'Apply by ':'Starts ')+date,
          url:'https://'+(i===0?'conferencealerts.com':i===1?'partners.example':'college.edu')+'/'+kind+'/'+i};
      };
      const input={kind,topic,school:p.school,country:p.country,day,refresh:true};
      bank[kind]=await postSearch(searchEnv,input,async(url,init)=>{
        const body=JSON.parse(init.body);
        if(url.includes('tavily')){
          const start=calls++*6;
          return Response.json({results:Array.from({length:9},(_,i)=>entry(start+i))});
        }
        const data=JSON.parse(body.messages.at(-1).content);
        return modelReply(JSON.stringify({cards:data.sources.map(s=>{
          const i=Number(s.title.split(' ').at(-1));
          return {sourceId:s.sourceId,name:s.title,description:'Study at '+p.school,location:p.country,
            time:i===4?'2099-11-29':s.text.slice(-10)};
        })}));
      });
      assert.ok(calls>=3);
      const cards=bank[kind].cards;
      assert.ok(cards.length>=20,kind+' '+p.major);
      assert.equal(cards.length,new Set(cards.map(c=>c.name)).size);
      assert.equal(new URL(cards[0].url).hostname,'college.edu');
      assert.ok(cards.every(c=>!c.url.includes('conferencealerts.com')&&c.time>=day&&c.time!=='2099-11-29'));
    }
    const ui=await visitStudentPages(p,q=>Response.json(bank[q.kind]||{mode:'unavailable'}));
    await ui.sourceState().pending;
    ui.navigate('campus');assert.equal((ui.body.innerHTML.match(/class="result-card"/g)||[]).length,20);
    click(ui,'search',{kind:'groups'});assert.equal((ui.body.innerHTML.match(/class="result-card"/g)||[]).length,20);
    ui.navigate('admissions');assert.equal((ui.body.innerHTML.match(/class="tracker program-card"/g)||[]).length,20);
    click(ui,'saveProgram',{index:'0'});
    assert.ok(ui.modal.innerHTML.includes('value="'+bank.admissions.cards[0].time+'"'));
  }
});

test('A Chinese grid, English list and embedded phone scan pass through the shipped PDF reader',async()=>{
  const payload=source('GradTwin.html').match(/const compressed=Uint8Array.from\(atob\('([a-zA-Z0-9+/=]+)'\)/)[1];
  const code=gunzipSync(Buffer.from(payload,'base64')).toString()+'\nexport {readTimetablePdf};';
  const pdf=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
  const load=async(file,scans=[])=>schedule.readTimetableRows(await pdf.readTimetablePdf(readFileSync('tests/fixtures/'+file),scans));
  const cn=await load('grid-cn.pdf'),en=await load('list-en.pdf'),scans=[];
  assert.deepEqual(Array.from(cn.rows,c=>[c.title,c.room,c.teacher,c.weeks,c.time,c.end]),[
    ['高等数学','A301','李明','1-8 odd','08:00','09:45'],['艺术史','B202','陈静','2-6','08:00','09:45'],
    ['数据结构','C305','王华','1-8 even','13:45','15:30']
  ]);
  const plan=schedule.classPlan(cn.rows,'2027-03-01',[]);
  assert.equal(plan.entries.length,13);
  assert.match(logic.asCalendar({...plan.entries[0],id:'test'}),/DESCRIPTION:李明/);
  assert.deepEqual(Array.from(en.rows,c=>c.title),['Studio Art','Algorithms','Ethics']);
  assert.equal(schedule.classPlan(en.rows,'2027-03-01',[]).entries.length,18);
  await load('scan.pdf',scans);
  assert.equal(scans.length,1);assert.ok(scans[0].height>2000);
});
test('Optional local OCR reads an actual phone screenshot without a model',t=>{
  const fd=openSync('tests/fixtures/phone.png','r');
  let result;
  try{result=spawnSync('python3',['-I','scripts/scan.py'],{stdio:[fd,'pipe','pipe'],timeout:18000});}
  finally{closeSync(fd);}
  if(result.error?.code==='ENOENT')return t.skip('Python not installed');
  assert.equal(result.status,0);
  const parsed=JSON.parse(result.stdout);
  if(/^Install Tesseract/.test(parsed.error))return t.skip('Local OCR libraries not installed');
  const {rows}=schedule.readTimetableRows(parsed.pages);
  assert.deepEqual(Array.from(rows,r=>[r.title,r.day,r.time,r.room]),[
    ['Studio Art',0,'08:30','A101'],['Algorithms',2,'14:00','C305'],['Ethics',4,'10:00','B202']
  ]);
  assert.equal(schedule.classPlan(rows,'2027-03-01',[]).entries.length,18);
});
test('Tabular headings, period times, missing fields and footer exclusion survive review',()=>{
  const text=schedule.sheetColumns(schedule.delimitedRows(source('tests/fixtures/table.csv'),','));
  const {rows}=schedule.parseTimetableText(text,[{range:'1-2',time:'09:00',end:'10:15'},...schedule.defaultPeriods.slice(1)]);
  assert.deepEqual(Array.from(rows,r=>[r.title,r.time,r.teacher]),[['Studio Art','09:00','Lee'],['Algorithms','13:45','Chen']]);
  const parsed=schedule.parseTimetableText('Monday 09:45 Illustration Room B201 Weeks 1-6\n11:00-12:00 Intro to Art\nPrinted Sunday 11:00-12:00\n第1页');
  assert.equal(parsed.rows.length,2);assert.equal(parsed.rows[0].title,'Illustration');
  const result=schedule.reconcileTimetable(parsed,[{day:'Monday',course:'Illustration',start:'09:45',end:'10:30',weeks:'1-6',teacher:'',room:'B201'}],schedule.defaultPeriods);
  assert.equal(result.rows[0].end,'');assert.equal(result.rows[1].day,-1);
  assert.equal(schedule.classPlan(result.rows,'2027-03-01',[]).errors.length,2);
});
test('Kimi schedule validation requires all seven fields and removes unsupported suggestions',async()=>{
  const brief='本科生课程表\n星期一 第 1-2 节 高等数学 1-8周 教室 A301 教师 李明\n周三 艺术史\n备注 Footer';
  const math={day:'Monday',course:'高等数学',start:'P1',end:'P2',weeks:'1-8',teacher:'李明',room:'A301'};
  const incomplete={...math,course:'艺术史',day:'Wednesday',teacher:'extra',room:'ghost',weeks:'',start:'',end:''};
  const call=classes=>localFetch(sampleEnv,async(_,init)=>{
    const body=JSON.parse(init.body);
    assert.equal(body.response_format.type,'json_object');
    assert.match(body.messages[0].content,/"additionalProperties":false/);
    return modelReply(JSON.stringify({classes}));
  })('/api/kimi',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({activity:'timetable',brief})});
  const res=await call([math,incomplete,...['本科生课程表','Footer','Secret course','教师'].map(course=>({...math,course}))]);
  assert.deepEqual((await res.json()).data.classes,[math,{...incomplete,room:'',teacher:''}]);
  for(const bad of [{...math,extra:true},{...math,day:'March'},{...math,end:'28:40'},{...math,room:undefined}])assert.equal((await call([bad])).status,502);
});

const newFields=[
  {major:'Law',country:'Ghana',role:'Legal assistant',school:'University of Ghana'},
  {major:'Architecture',country:'Vietnam',role:'Architectural intern',school:'Hanoi Architectural University'}
];
const modelCards=major=>Array.from({length:20},(_,i)=>({question:major+' question '+i,answer:'Private answer '+i}));
test('Every major uses Kimi with actual year, course titles and goals and sends only the quiz question',async()=>{
  const students=[...personas,...newFields,{...personas[0],major:'Business Administration'},{...personas[1],major:'Civil Engineering'},
    {...personas[1],major:'Artificial Intelligence'},{major:'Pharmacy',country:'Kenya',role:'Pharmacist',school:'University of Nairobi'}];
  for(const p of students){
    const requests=[];
    const ui=uiContext(localFetch(sampleEnv,async(_,init)=>{
      const body=JSON.parse(init.body);
      if(body.messages[0].content.includes('coaching plan'))return modelReply('{}');
      requests.push(body);
      return modelReply(body.messages[0].content.includes('flashcards')?JSON.stringify({cards:modelCards(p.major)}):'Can you illustrate that idea with an example?');
    }),new URL(local+'/home'));
    await ui.boot();ui.guestMode();
    const tasks=logic.buildSchedule({title:'Course A',kind:'Class',count:2,date:logic.dayKey(),time:'09:10',remind:5});
    ui.setDraft({...student,...p,goals:['study','career'],work:{...logic.newWork(),tasks,tourSeen:true}});
    await ui.finish();await ui.subjectReady();
    const [key,label,cards]=ui.currentDeck();
    assert.equal(key,'generated');assert.match(label,/Live/);
    assert.equal(new Set(cards.map(c=>c[0])).size,20,label);
    assert.ok(cards.every(c=>c.length===2&&c[0].length<=160&&c[1].length<=500));
    const brief=JSON.parse(JSON.parse(requests[0].messages[1].content).brief);
    assert.equal(brief.major,p.major);assert.equal(brief.year,'2');
    assert.deepEqual(brief.courses,['Course A']);assert.equal(brief.goals.length,2);
    assert.doesNotMatch(JSON.stringify(brief),/Student Example|teacher|room|grades|school|messages/);
    const [q,a]=cards[0];
    assert.ok(ui.dailyItems().some(t=>t.title===q));
    click(ui,'cardFlip');click(ui,'cardAsk');await new Promise(resolve=>setImmediate(resolve));
    const history=ui.profile().work.messages;
    assert.equal(history.length,2);assert.equal(requests.length,2);
    assert.ok(history[0].content.endsWith(q));assert.match(history[0].content,/Wait for my attempt/);
    for(const text of [JSON.stringify(requests[1]),JSON.stringify(history),ui.body.innerHTML])assert.ok(!text.includes(a));
    assert.equal(ui.win.location.pathname,'/twin');
  }
});
test('Generated decks follow the profile through reload, course changes, privacy settings and account switches',async()=>{
  let calls=0;
  const transport=interactiveGuidanceFreeFetch();
  function interactiveGuidanceFreeFetch(){
    return localFetch(sampleEnv,async(_,init)=>modelReply(init.body.includes('coaching plan')?'{}':JSON.stringify({cards:modelCards('Poetry '+ ++calls)})));
  }
  const start=async(record)=>{
    const ui=uiContext(transport,new URL(local+'/home'));
    if(record)ui.store.setItem('gradtwin.guest.v1',record);
    await ui.boot();
    if(!record){
      ui.guestMode();ui.setDraft({...student,major:'Poetry',work:{...logic.newWork(),tourSeen:true}});await ui.finish();
    }
    await ui.subjectReady();return ui;
  };
  const first=await start(),saved=first.store.getItem('gradtwin.guest.v1');
  assert.ok(saved);assert.equal(first.currentDeck()[2].length,20);
  const ui=await start(saved);
  assert.match(ui.currentDeck()[1],/Cached/);assert.equal(calls,1);
  const p=ui.profile();
  p.work.tasks.push(...logic.buildSchedule({title:'Rhyme',kind:'Class',count:1,date:logic.dayKey(),time:'09:10',remind:5}));
  ui.persist();await ui.subjectReady();assert.equal(calls,2);
  p.goals=['events'];ui.persist();await ui.subjectReady();assert.equal(calls,3);
  p.work.theme='day';ui.persist();assert.equal(calls,3);
  p.work.daily=false;p.year='3';ui.persist();assert.equal(ui.currentDeck()[0],'practice');assert.equal(calls,3);
  click(ui,'out');click(ui,'confirmGuestEnd');assert.equal(ui.store.getItem('gradtwin.guest.v1'),null);
  const other=await start();assert.equal(calls,3);assert.match(other.currentDeck()[2][0][0],/Poetry 1/);
  assert.equal(other.profile().work.tasks.length,0);assert.equal(other.profile().work.messages.length,0);
});

test('School directory search finds individual groups beyond the first snippet and filters navigation and unrelated campuses',async()=>{
  for(const [i,p] of personas.entries()){
    const site=['ub.edu.bs','hit.edu.cn','unilag.edu.ng'][i];
    const names=Array.from({length:20},(_,n)=>p.major+' Project '+(n+1)+' Club');
    const input={kind:'groups',topic:p.major,major:p.major,school:p.school,country:p.country,refresh:true};
    const requested=[];
    const result=await postSearch(searchEnv,input,async(url,init)=>{
      if(!url.includes('tavily'))return new Response(null,{status:503});
      const body=JSON.parse(init.body);
      const directory=body.include_raw_content==='markdown';
      if(directory)requested.push(body.query);
      const title='Clubs & Organizations - '+p.school;
      const link='https://www.'+site+'/clubs';
      const entry={url:link,title,content:'Student organizations listed here.'};
      if(directory)entry.raw_content=['# Clubs and Organizations','Join a club','How to start a club','- Contact a society',
        ...names.map(n=>'- ['+n+'](https://example.org)'),names[1],'Email us'].join('\n');
      return Response.json({results:[entry,{...entry,url:'https://unrelated.edu/clubs',raw_content:'Another College Club'}]});
    });
    assert.ok(requested.some(q=>q.includes(p.school)&&q.includes(p.country)));
    assert.equal(result.cards.length,20);
    assert.deepEqual(result.cards.map(c=>c.name),names);
    assert.ok(result.cards.every(c=>c.time==='Check next meeting'&&c.url.includes(site)));
  }
});
test('Role variants reach the evidence window even after full first batches, with native titles and old openings filtered',async()=>{
  let calls=0,summary;
  const day=logic.dayKey(),old=logic.shiftDay(day,-1);
  const result=await postSearch(searchEnv,{...personas[1],kind:'jobs',topic:'Software developer',refresh:true},async(url,init)=>{
    const body=JSON.parse(init.body);
    if(!url.includes('tavily')){
      summary=JSON.parse(body.messages[1].content);
      const sourceId=summary.sources.find(s=>s.title.includes('软件开发')).sourceId;
      return modelReply(JSON.stringify({cards:[{sourceId,name:'Example Company · Software developer intern',sourceName:'示例公司 · 软件开发实习生',description:'Test software.'}]}));
    }
    calls++;
    const results=Array.from({length:20},(_,n)=>({title:'Career resource '+calls+' #'+n,content:'For students.',url:'https://example.edu/'+calls+'/'+n}));
    if(body.query.includes('软件开发'))results.unshift({title:'软件开发实习生-示例公司',content:'岗位职责 测试软件 立即投递',url:'https://example.cn/offer'});
    if(calls===1)results.unshift({title:'Software developer at Sample',content:'Applications close '+old,url:'https://example.cn/closed'});
    if(calls===2)results.unshift({title:'Senior Software developer at Sample',content:'Apply online',url:'https://example.cn/advanced'});
    return Response.json({results});
  });
  assert.equal(calls,8);
  assert.ok(summary.sources.some(s=>s.title.includes('软件开发')));
  assert.deepEqual(result.cards.map(c=>c.name),['Example Company · Software developer intern']);
});

test('Guest refresh preserves planner, classes, chat and theme on every deep link and confirmed exit wipes it',async()=>{
  const ui=uiContext(async()=>Response.json({configured:false}),new URL(site+'/home'));
  await signInGuest(ui);
  ui.profile().work.tasks.push(...logic.buildSchedule({title:'Submit report',kind:'Task',date:logic.shiftDay(logic.dayKey(),2),time:'12:00',remind:0}));
  ui.profile().work.messages=[{role:'user',content:'Question'},{role:'assistant',content:'Saved answer'}];
  click(ui,'theme');
  const saved=ui.store.getItem('gradtwin.guest.v1');assert.ok(saved);
  for(const route of ['planner','home','career','grades','twin']){
    const next=uiContext(async()=>Response.json({configured:false}),new URL(site+'/'+route));
    next.store.setItem('gradtwin.guest.v1',saved);await next.boot();
    assert.equal(next.profile().name,student.name);assert.equal(next.profile().work.theme,'day');
    assert.equal(next.profile().work.tasks[0].title,'Submit report');
    assert.equal(next.profile().work.messages[1].content,'Saved answer');
    assert.match(next.body.innerHTML,new RegExp(route+'-page'));
    click(next,'out');click(next,'close');assert.ok(next.store.getItem('gradtwin.guest.v1'));
    click(next,'out');click(next,'confirmGuestEnd');
    assert.equal(next.store.getItem('gradtwin.guest.v1'),null);await next.boot();assert.equal(next.profile(),null);
  }
});

test('Author and GitHub are visible in navigation, menu, footer and About',async()=>{
  const ui=await openPreview();
  const verify=html=>{assert.ok(html.includes('GradTwin by Tobi Adepoju'));assert.ok(html.includes('https://github.com/loppyy100/GRADTWIN'));};
  verify(ui.el('#utility').innerHTML);verify(ui.body.innerHTML);
  click(ui,'menu');verify(ui.modal.innerHTML);click(ui,'about');verify(ui.modal.innerHTML);
  assert.match(ui.modal.innerHTML,/About GradTwin/);
});

test('Expired and closed sources never survive search or cached Apply links',async()=>{
  const {expiredSource}=await import('../src/discovery.js');
  for(const label of ['Summer 2026','Dec 2025','Gallery assistant (closed)','Applications are now closed','May 2026','Apply by 2026-05-15','Expired listing','Position filled','Internship 2025'])
    assert.equal(expiredSource(label,'jobs','2026-12-15'),true,label);
  assert.equal(expiredSource('Summer 2027','jobs','2026-12-15'),false);
  for(const kind of ['events','admissions','regional'])assert.equal(expiredSource('Registration closed',kind,'2026-12-15'),true);
  const ui=await visitStudentPages(personas[0],q=>Response.json({mode:'live',cards:[{...sampleSource(q),name:'Gallery assistant · applications closed'}]}));
  await ui.sourceState().pending;
  assert.ok(!ui.dailyItems().some(c=>c.title.includes('Gallery assistant')));
  assert.equal(ui.jobCards().length,0);assert.equal(ui.programResults().length,0);
});

test('Admissions only carries official closing evidence into the shortlist',async()=>{
  const future=logic.shiftDay(logic.dayKey(),40),next=logic.shiftDay(logic.dayKey(),60);
  const texts=['Opens '+future,'Estimated deadline '+future,'Apply by '+future,'Deadline for applications: '+next,'Deadline: opening on '+future,''];
  const data=await postSearch(searchEnv,{kind:'admissions',country:'Bahamas',topic:'Design',refresh:true},async url=>{
    if(url.includes('tavily'))return Response.json({results:texts.map((raw_content,i)=>({
      title:'Bachelor of Design '+i,content:'Admission office. Apply by '+future,raw_content,
      url:'https://'+(i===2?'other.example':'college.edu')+'/'+i}))});
    return modelReply('{"cards":[]}');
  });
  assert.equal(data.cards.length,5);
  assert.ok(data.cards.every(c=>c.url.includes('college.edu')));
  for(const c of data.cards)assert.equal(c.time,c.name.endsWith('3')?next:'Check deadline');
  const ui=await visitStudentPages(personas[0],q=>Response.json(q.kind==='admissions'?data:{mode:'unavailable'}));
  await ui.sourceState().pending;ui.navigate('admissions');
  const i=ui.programResults().findIndex(c=>!c.verified);click(ui,'saveProgram',{index:String(i)});
  assert.match(ui.modal.innerHTML,/name="deadline"[^>]+value=""/);
});

test('Nonsense cannot score on either the interview model or local checklist',async()=>{
  const ui=await openPreview();ui.navigate('interview');
  assert.doesNotMatch(ui.body.innerHTML,/I worked on…/);
  await submitPanel(ui,'interview-form',{brief:'Role\nDesigner'});
  const answer='I built banana banana banana because tested improved saved result 999%';
  await submitPanel(ui,'answer-form',{answer});
  assert.equal(ui.interview().attempts[0].score,0);
  for(const [text,score] of [[answer,0],['I built because improved saved tested 999%',0],['I improved the response rate by 999% by adding a form.',25]]){
    const res=await localFetch(sampleEnv,async()=>assert.fail('Junk sent to the provider'))('/api/kimi',{
      method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({activity:'feedback',brief:'Example',question:'Which result?',answer:text})});
    assert.equal((await res.json()).data.score,score);
  }
});

test('Thin nursing searches broaden to nearby jobs while discarding social media, CVs and directories',async()=>{
  let searches=0;
  const result=await postSearch(searchEnv,{kind:'jobs',topic:'Nurse',major:'Nursing',country:'Nigeria',refresh:true},async(url,init)=>{
    if(!url.includes('tavily'))return modelReply('{"cards":[]}');
    searches++;
    const titles=['Nurse CV sample at Clinic','Nurse at Hospital','Top 10 nurse jobs in Lagos','Journal of Nursing','Which nurse salary is best?'];
    if(searches>=6)titles.push(...Array.from({length:8},(_,i)=>'Clinic '+searches+'A'+i+' hiring Healthcare assistant'));
    return Response.json({results:titles.map((title,i)=>({title,content:'Vacancy, apply in Lagos, Nigeria.',url:(i===1?'https://www.tiktok.com/':'https://work.example/')+searches+'/'+i}))});
  });
  assert.ok(searches>=6);assert.equal(result.cards.length,24);
  assert.ok(result.cards.every(c=>c.name.includes('Healthcare assistant')));
});

test('Guest files restore across a fresh tab, and leave storage after exit',async()=>{
  const ui=uiContext(undefined,new URL(site+'/library'));
  const indexed=memoryFiles(ui.win);await signInGuest(ui);
  const note=await noteExample(ui);assert.equal(indexed.size,1);
  const next=uiContext(undefined,new URL(site+'/library'));next.win.indexedDB=ui.win.indexedDB;
  next.store.setItem('gradtwin.guest.v1',ui.store.getItem('gradtwin.guest.v1'));await next.boot();
  assert.equal((await next.readFile(note)).size,note.size);click(next,'out');click(next,'confirmGuestEnd');
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(indexed.size,0);
});

test('No persona receives invented listings when providers are unavailable',async()=>{
  for(const p of [...personas,...newFields]){
    const ui=await visitStudentPages(p,q=>Response.json({mode:'unavailable'}));await ui.sourceState().pending;
    for(const kind of ['events','groups','admissions']){
      const cards=kind==='admissions'?ui.programResults():ui.resultList(kind);
      assert.equal(cards.length,0);
      ui.navigate(kind==='admissions'?'admissions':'campus');
      if(kind==='groups')click(ui,'search',{kind});
      assert.doesNotMatch(ui.body.innerHTML,/curated|seeded|class="tracker program-card"|class="result-card"/i);
      assert.match(ui.body.innerHTML,/Search links are separate from results/);
      assert.ok(ui.body.innerHTML.includes(encodeURIComponent(p.school)));
    }
    assert.equal(ui.jobCards().length,0);
    assert.ok(ui.dailyItems().every(x=>['Local','Search link'].includes(x.origin)));
  }
  const data=await postSearch(searchEnv,{kind:'groups',country:'Nigeria',school:personas[2].school,refresh:true},async url=>url.includes('tavily')?Response.json({results:[{title:'Nursing Journal Conference',content:'Nursing Association',url:'https://unilag.edu.ng/papers'}]}):modelReply('{"cards":[]}'));
  assert.equal(data.cards.length,0);
});

test('Snippets and TOBULUS strip HTML, markdown tables and CSS without losing content',async()=>{
  const {cleanSnippet}=await import('../src/discovery.js');
  const raw='# Machine Learning Intern ## About\n| Location | Shanghai |\n|---|---|\n#000000 button-secondary hover <i>Studio</i> [Source](https://example.org/)';
  for(const chat of [true,false]){
    const text=cleanSnippet(raw,chat);
    assert.match(text,/Machine Learning Intern About/);assert.match(text,/Location · Shanghai/);
    assert.doesNotMatch(text,/[#|<>]|button-secondary|hover|https/);
  }
  const ui=uiContext(interactiveFetch(sampleEnv,async()=>modelReply(raw)),new URL(local+'/twin'));
  await signInGuest(ui);await ui.submitChat('Explain the posting.');
  assert.match(ui.body.innerHTML,/Location · Shanghai/);
  assert.doesNotMatch(ui.body.innerHTML,/button-secondary|#000000/);
});

test('English discovery surfaces suppress untranslated cached results',async()=>{
  const ui=await visitStudentPages(personas[1],q=>Response.json({mode:'live',cards:[{...sampleSource(q),description:'学校活动'}]}));
  await ui.sourceState().pending;
  for(const s of Object.values(ui.sourceState().defaults))assert.equal(s.cards.length,0);
  assert.ok(ui.dailyItems().every(t=>!t.text.includes('学校活动')));
});

test('Campus and careers use source locations rather than the search country',async()=>{
  const {locateSource}=await import('../src/discovery.js');
  for(const place of ['Toronto, Canada','Hong Kong','India','US','New York','California'])
    assert.equal(locateSource('Artist intern','Location: '+place,'Bahamas','jobs'),null);
  assert.equal(locateSource('Software intern in Shanghai','Apply today','China','jobs'),'Shanghai, China');
  assert.equal(locateSource('Software intern','工作地点：上海','China','jobs'),'Shanghai, China');
  assert.equal(locateSource('US vacancy','Remote worldwide','China','jobs'),'Worldwide remote · United States');
  assert.equal(locateSource('Nursing','University of Sydney','Nigeria','admissions'),null);
  assert.equal(locateSource('Nursing','','Nigeria','admissions','college.edu.au'),null);
  assert.equal(locateSource('Nurse','Join us today','Nigeria','jobs'),'');
});

test('Assessment substitution stops before any outline while tutoring stays available',async()=>{
  let calls=0;
  const fetcher=localFetch(sampleEnv,async()=>modelReply(++calls===1?'ACADEMIC_INTEGRITY\n1. Here is an outline.':'Try a new example.'));
  const send=async content=>(await (await fetcher('/api/kimi',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({context:'study',messages:[{role:'user',content}]})})).json()).text;
  for(const text of ['Write my graded essay for me','Give me the answers to this live exam','I want to copy and paste this as my own','Do my homework for me'])assert.match(await send(text),/different practice/);
  assert.equal(calls,0);
  assert.doesNotMatch(await send('Prepare the exact response.'),/outline|1\./);
  assert.equal(await send('Help me study for my exam. Quiz me on probability.'),'Try a new example.');
});

test('An empty planner never implies free time',async()=>{
  const ui=await visitStudentPages(personas[0],()=>Response.json({mode:'unavailable'}));
  const tip=()=>ui.dailyItems().find(c=>c.label.includes('TOBULUS tip')).text;
  assert.doesNotMatch(tip(),/25|free|gap|week looks full/);
  ui.profile().work.tasks.push({when:logic.shiftDay(logic.dayKey(),1)+'T14:00',kind:'Class',title:'Studio'});
  assert.match(tip(),/25-minute gap/);
});

test('Active subject totals are independent of alerts and credits respect per-course bounds',async()=>{
  const ui=await openPreview();const g=ui.profile().work.grades;
  g.subjects=[{name:'Painting',term:'Spring',credits:3,final:false,points:4,tests:[]}];
  ui.navigate('grades');
  assert.match(ui.body.innerHTML,/Active subjects<\/small><strong>1<\/strong><small>Needs attention · 0/);
  click(ui,'subjectNew');assert.match(ui.modal.innerHTML,/max="30"[^>]*name="credits"/);
  g.subjects[0].credits=100;assert.equal(logic.readGrades(g),null);
});

test('Library shows actual bytes, filters counts, clears empty searches and studies the chosen title',async()=>{
  const ui=await openPreview();ui.navigate('library');click(ui,'fileNote');
  await submitPanel(ui,'file-form',{course:'Art',title:'Value studies',note:'x'},{note:'true'});
  ui.events.change({target:{id:'file-filter',value:'Art'}});
  assert.match(ui.el('#file-count').textContent,/1 file · 1 byte/);
  assert.doesNotMatch(ui.el('#materials').innerHTML,/Overfitting/);
  ui.events.input({target:{id:'file-search',value:'No such title'}});
  assert.match(ui.el('#materials').innerHTML,/No matching materials/);
  click(ui,'fileReset');assert.match(ui.body.innerHTML,/Overfitting/);
  await ui.useFile(ui.profile().work.materials[0],'fileStudy');
  assert.match(ui.el('#mode-text').value,/Art · Value studies/);
});

test('Onboarding rejects flood strings and flags a missing goal on submit',async()=>{
  for(const key of ['name','major','school','role'])for(const n of [60,250])assert.equal(model.readProfile({...student,[key]:'x'.repeat(n)}),null);
  const ui=uiContext();await ui.boot();ui.setDraft(student);ui.showStep(2);
  const form=ui.el('#setup');form.id='setup';form.values=[['role','Engineer']];
  ui.events.submit({target:form,preventDefault(){}});
  assert.match(ui.el('#goals-error').textContent,/at least one goal/);
  assert.ok(!ui.modal.open);
});

test('Blind Panel explains that a single model provides the five reviews',async()=>{
  const ui=uiContext(interactiveFetch(sampleEnv,async()=>modelReply('')),new URL(local+'/panel'));
  await ui.boot();await new Promise(resolve=>setImmediate(resolve));ui.sampleWorkspace();ui.navigate('panel');
  assert.match(ui.body.innerHTML,/One AI model reviews/);assert.doesNotMatch(ui.body.innerHTML,/independent reviewers/);
  click(ui,'prepareReview');assert.match(ui.modal.innerHTML,/One model runs five reviews/);
});

test('Single-item weeks, AI roles and the milestone title use clear labels',async()=>{
  const ui=await openPreview(),p=ui.profile();
  p.role='AI Engineer';p.work.tasks=[{id:'one',title:'Solo',when:logic.dayKey()+'T16:00',kind:'Study'}];
  ui.navigate('planner');assert.match(ui.body.innerHTML,/Full week · 1 item</);
  assert.doesNotMatch(JSON.stringify(ui.dailyItems()),/\ba AI Engineer/);
  ui.navigate('roadmap');click(ui,'milestoneNew');
  assert.match(ui.modal.innerHTML,/Milestone title · Year 2<textarea name="title"/);
});

test('Setup preserves four-digit age input for validation and only signals errors after submit',async()=>{
  const ui=uiContext();await ui.boot();ui.showStep(0);
  assert.match(ui.body.innerHTML,/id="age" name="age" maxlength="12"/);
  assert.doesNotMatch(ui.body.innerHTML,/aria-invalid|<select[^>]* required/);
  const form=ui.el('#setup');form.id='setup';form.values=[['age','9999'],['name','Alex'],['country','China']];
  ui.events.submit({target:form,preventDefault(){}});
  assert.match(ui.el('#age-error').textContent,/120/);
});

test('Prepare email requires at least one selected file',async()=>{
  const ui=await openPreview();ui.navigate('library');
  assert.match(ui.body.innerHTML,/id="mail-open" data-action="mailOpen" disabled/);
  const id=ui.profile().work.materials[0].id;
  click(ui,'filePick',{id});assert.equal(ui.el('#mail-open').disabled,false);
  click(ui,'filePick',{id});assert.equal(ui.el('#mail-open').disabled,true);
});

test('Wrapped PDF list keeps course versions, rooms and full teacher names through Kimi review',()=>{
  const list=['Monday, 08:00-09:45, Drawing (2), Weeks 1-5, Room North 14, Teacher Ali',
    'Chen','Wednesday, 13:45-15:30, Design, Weeks 2-9, Room','South 204, Teacher Jo Wu',
    'Thursday, 15:45-17:30, Sculpture, Weeks 3-3, Room West 11,','Teacher Lee Pat',
    'Friday, 08:00-09:45, Illustration, Weeks 1-4, Teacher','Chris Alex','Page 1 of 1'];
  const parsed=schedule.parseTimetableText(list.join('\n'));
  const expected=[
    ['Monday','08:00','09:45','Drawing (2)','1-5','North 14','Ali Chen'],
    ['Wednesday','13:45','15:30','Design','2-9','South 204','Jo Wu'],
    ['Thursday','15:45','17:30','Sculpture','3-3','West 11','Lee Pat'],
    ['Friday','08:00','09:45','Illustration','1-4','','Chris Alex']
  ];
  const classes=expected.map(([day,start,end,course,weeks,room,teacher])=>({day,start,end,course,weeks,room,teacher}));
  const checked=schedule.checkedTimetable({classes},parsed.source);
  for(const result of [parsed,schedule.reconcileTimetable(parsed,checked.classes,schedule.defaultPeriods)]){
    assert.equal(result.rows.length,4);
    result.rows.forEach((r,i)=>{
      assert.deepEqual([r.time,r.end,r.title,r.weeks,r.room,r.teacher],expected[i].slice(1));
      assert.ok(!r.warning);
    });
    assert.equal(schedule.classPlan(result.rows,'2026-12-21',[]).entries.length,18);
  }
});

test('A seeded response cannot enter a real profile, its source cache or the daily feed',async()=>{
  for(const p of newFields){
    const ui=await visitStudentPages(p,q=>Response.json({mode:'live',cards:[{...sampleSource(q),seeded:true}]}));
    await ui.sourceState().pending;
    assert.ok(Object.values(ui.sourceState().defaults).every(s=>s.cards.length===0));
    assert.equal(ui.store.getItem(ui.sourceCacheKey),null);
    assert.ok(ui.dailyItems().every(x=>!x.url?.includes('example.edu')));
  }
});

test('Timetable review suggests only future study slots with buffers around combined bookings',()=>{
  const entries=['08:00','10:00','13:00'].map((time,i)=>({kind:'Class',title:'Studio',when:'2027-01-04T'+time,end:['09:45','11:45','14:45'][i]}));
  entries.push({...entries[0],when:'2027-01-05T08:00'});
  const existing=[{kind:'Task',when:'2027-01-04T11:50',end:'12:20'}];
  const slots=schedule.classStudySlots(entries,existing,new Date('2027-01-04T07:30'));
  assert.deepEqual(Array.from(slots,s=>[s.date,s.time,s.end]),[['2027-01-04','12:25','12:50'],['2027-01-05','09:50','10:15']]);
  assert.equal(schedule.classStudySlots(entries,existing,new Date('2027-01-05T11:30')).length,0);
  assert.equal(existing.length,1);assert.equal(schedule.classStudySlots([],existing).length,0);
});

const makeGuide=major=>({
  practice:'Practice a concept in '+major,library:'Read a chapter on '+major,planner:'Plan two examples for '+major,
  grades:'Test your understanding of '+major,interview:'Why this project in '+major+'?',resume:'Show evidence of '+major,
  milestones:[1,2,3].map(i=>major+' project '+i),
  careers:[{role:major+' assistant',reasons:'Use your '+major+' background',exercise:'Make a sample of '+major+' work'}]
});
test('Personal coaching arrives automatically without private evidence, stays advisory and survives reloading',async()=>{
  for(const p of newFields){
    const guide=makeGuide(p.major),requests=[];
    const api=localFetch(sampleEnv,async(_,init)=>{
      const body=JSON.parse(init.body);
      const brief=JSON.parse(JSON.parse(body.messages[1].content).brief);requests.push(brief);
      return modelReply(JSON.stringify(body.messages[0].content.includes('coaching plan')?guide:{cards:modelCards(brief.major)}));
    });
    const ui=uiContext(api,new URL(local+'/home'));await ui.boot();ui.guestMode();
    ui.setDraft({...student,...p,work:{...logic.newWork(),projects:'Private project',tourSeen:true}});
    await ui.finish();await ui.subjectReady();assert.equal(requests.length,1);
    ui.navigate('library');await ui.subjectReady();
    assert.equal(requests.length,2);assert.doesNotMatch(JSON.stringify(requests),/Private project|Student Example/);
    assert.ok(requests.some(b=>b.school===p.school&&b.country===p.country));
    assert.ok(ui.dailyItems().some(c=>c.text===guide.practice));
    for(const [page,key] of Object.entries({library:'library',resume:'resume',panel:'resume',interview:'interview',grades:'grades',planner:'planner'})){
      ui.navigate(page);assert.ok(ui.body.innerHTML.includes(guide[key]),page);
    }
    ui.navigate('career');click(ui,'rankCareers');assert.ok(ui.modal.innerHTML.includes(guide.careers[0].reasons));
    click(ui,'close');ui.navigate('roadmap');assert.ok(ui.body.innerHTML.includes(guide.milestones[0]));
    assert.equal(ui.profile().work.milestones.length,0);assert.equal(ui.profile().work.projects,'Private project');
    click(ui,'acceptTip',{year:'2'});assert.equal(ui.profile().work.milestones[0].title,guide.milestones[0]);
    const next=uiContext(api,new URL(local+'/roadmap'));next.store.setItem('gradtwin.guest.v1',ui.store.getItem('gradtwin.guest.v1'));
    await next.boot();await next.subjectReady();assert.equal(requests.length,2);
    assert.match(next.body.innerHTML,/Kimi · Cached/);assert.ok(next.body.innerHTML.includes(guide.milestones[1]));
    assert.equal(next.profile().work.milestones.length,1);
  }
});
test('Broken coaching responses cannot manufacture opportunities or overwrite study records',async()=>{
  for(const invalid of [{practice:'Apply by 2028-11-01'},{milestones:['Unknown']},{careers:[{role:'Unverified'}]}]){
    const response=await localFetch(sampleEnv,async()=>modelReply(JSON.stringify({...makeGuide('Biology'),...invalid})))('/api/kimi',
      {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({activity:'guidance',years:3,brief:'Biology'})});
    assert.equal(response.status,502);
  }
});

test('Location checks work across the country selector and recent publication dates are distinct from deadlines',async()=>{
  const {locateSource,expiredSource}=await import('../src/discovery.js');
  for(const country of ['Vietnam','Iceland','Tunisia','Peru','Slovakia','Jordan','Cameroon','Ecuador']){
    assert.equal(locateSource('Job','Location: '+country,'Ghana','jobs'),null);
    assert.equal(locateSource('Job','Location: '+country,country,'jobs'),country);
  }
  assert.equal(locateSource('Intern','Location: Hanoi, Vietnam','Vietnam','jobs'),'Hanoi, Vietnam');
  const today=logic.dayKey(),yesterday=logic.shiftDay(today,-1),later=logic.shiftDay(today,8);
  assert.equal(expiredSource('Posted on '+yesterday+' · Apply by '+later,'jobs',today),false);
  assert.equal(expiredSource('Posted '+logic.shiftDay(today,-70),'jobs',today),true);
  const result=await postSearch(searchEnv,{kind:'jobs',country:'Vietnam',topic:'Architect',refresh:true},async url=>
    url.includes('tavily')?Response.json({results:['Posted on','Apply by','Start date'].map((label,i)=>({
      title:'Architect at Studio '+i,url:'https://studio.example/'+i,content:'Location: Hanoi, Vietnam. '+label+' '+yesterday+'. Apply by '+later
    }))}):modelReply('{"cards":[]}'));
  assert.equal(result.cards.length,1);assert.equal(result.cards[0].time,later);
});

test('New fields broaden thin results using generated roles without treating role ideas as openings',async()=>{
  const p={major:'Geodesy',country:'Peru',school:'National University of Engineering',role:'Cartographer'};
  const sent=[];
  const ui=uiContext(async(url,init)=>{
    if(url==='/api/kimi'){
      if(!init?.body)return Response.json({configured:true});
      const input=JSON.parse(init.body),guide=makeGuide(p.major);
      guide.careers[0].role='Surveyor';
      return Response.json({data:input.activity==='guidance'?guide:{cards:[['A?','B']]}});
    }
    const q=JSON.parse(init.body);
    if(q.kind!=='jobs')return Response.json({mode:'unavailable'});
    sent.push(q);
    if(!q.extraRoles)return Response.json({mode:'live',cards:[{...sampleSource(q),name:'A · Cartographer'}]});
    return Response.json({mode:'live',cached:true,cards:Array.from({length:20},(_,i)=>({...sampleSource(q,i+1),name:'Studio '+i+' · Surveyor'}))});
  },new URL(site+'/home'));
  await ui.boot();ui.guestMode();ui.setDraft({...student,...p,work:{...logic.newWork(),tourSeen:true}});
  await ui.finish();await ui.subjectReady();assert.equal(sent.length,0);
  ui.navigate('career');await ui.subjectReady();await ui.sourceState().pending;await ui.sourceState().expanding;
  assert.equal(sent.length,2);assert.deepEqual(sent[1].extraRoles,['Surveyor']);
  assert.equal(ui.jobCards().length,20);assert.equal(ui.jobCards().filter(c=>c.cached).length,19);
  ui.navigate('career');assert.match(ui.body.innerHTML,/Live and cached/);
  const jobs=await postSearch(searchEnv,{...sent[1],refresh:true},async(url,init)=>{
    if(!url.includes('tavily'))return modelReply('{"cards":[]}');
    assert.match(JSON.parse(init.body).query,/Surveyor/);
    return Response.json({results:[{title:'Surveyor at Field Office',content:'Apply for a vacancy in Peru.',url:'https://example.org/position'}]});
  });
  assert.equal(jobs.cards.length,1);assert.equal(jobs.cards[0].name,'Field Office · Surveyor');
});

const studyRequest=(major='Law')=>({activity:'flashcards',count:20,
  brief:JSON.stringify({major,year:'2',duration:'4',role:'Paralegal',courses:['Torts','Civil procedure'],goals:['Study support']})});
const sendStudy=(transport,input=studyRequest(),env=sampleEnv,headers={})=>localFetch(env,transport)('/api/kimi',
  {method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(input)});
test('Six-hour server cache normalizes profile fields and never caches personal Kimi operations',async()=>{
  assert.equal(providerLifetime,21600000);
  let count=0;
  const upstream=async()=>{count++;return modelReply(JSON.stringify({cards:modelCards('Law')}));};
  const a=await (await sendStudy(upstream)).json();
  const b=await (await sendStudy(upstream,studyRequest('  LAW  '))).json();
  assert.equal(a.cached,false);assert.equal(b.cached,true);assert.equal(count,1);
  assert.equal(a.checkedAt,b.checkedAt);
  for(const entry of providerCache.values())entry.saved-=providerLifetime;
  await sendStudy(upstream);assert.equal(count,2);
  await sendStudy(upstream,studyRequest('Geology'));assert.equal(count,3);
  const before=providerCache.size;
  for(const [input,out] of [
    [{messages:[{role:'user',content:'Study volcanoes'}],context:''},'Volcanoes'],
    [{activity:'timetable',brief:'Tuesday Science'},'{"classes":[]}'],
    [{activity:'flashcards',brief:'My private excerpt'},'{"cards":[{"question":"Why?","answer":"Example"}]}']
  ]){
    for(let i=0;i<2;i++)assert.equal((await sendStudy(async()=>{count++;return modelReply(out);},input)).status,200);
  }
  assert.equal(count,9);assert.equal(providerCache.size,before);
});
test('Both provider layers reuse normalized searches, including a valid empty result',async()=>{
  let calls=0;
  const noHits=async()=>{calls++;return Response.json({results:[]});};
  const q={kind:'updates',topic:'Study  groups',country:'Ghana',school:'University of Ghana',major:'Law'};
  await postSearch(searchEnv,q,noHits);
  const result=await postSearch(searchEnv,{...q,topic:' study groups ',refresh:true},noHits);
  assert.ok(result.cached);assert.equal(calls,1);
  await postSearch(searchEnv,{...q,year:'3'},noHits);
  assert.equal(calls,1);
  await postSearch(searchEnv,{...q,country:'Kenya'},noHits);assert.equal(calls,2);
  for(const entry of providerCache.values())entry.saved-=providerLifetime;
  await postSearch(searchEnv,q,noHits);assert.equal(calls,3);
});

test('Twenty simultaneous identical requests coalesce to one upstream call at either endpoint',async()=>{
  let kimi=0,tavily=0;
  const deck=async()=>{kimi++;await new Promise(resolve=>setImmediate(resolve));return modelReply(JSON.stringify({cards:modelCards('Law')}));};
  const responses=await Promise.all(Array.from({length:20},()=>sendStudy(deck).then(res=>res.json())));
  assert.equal(kimi,1);assert.equal(responses.filter(r=>!r.cached).length,1);
  assert.ok(responses.every(r=>r.data.cards.length===20));
  const search=async()=>{tavily++;await new Promise(resolve=>setImmediate(resolve));return Response.json({results:[]});};
  const q={kind:'updates',school:'Example College',country:'Ghana',major:'Law'};
  const pages=await Promise.all(Array.from({length:20},()=>postSearch(searchEnv,q,search)));
  assert.equal(tavily,1);assert.equal(pages.filter(p=>p.cached).length,19);
});
test('A failed shared request releases its key and personal chat never coalesces',async()=>{
  let calls=0;
  const fail=async()=>{calls++;throw Error('mock outage');};
  const responses=await Promise.all(Array.from({length:5},()=>sendStudy(fail)));
  assert.ok(responses.every(r=>r.status===502));assert.equal(calls,1);
  const retry=await sendStudy(async()=>{calls++;return modelReply(JSON.stringify({cards:modelCards('Law')}));});
  assert.equal(retry.status,200);assert.equal(calls,2);
  const chat={messages:[{role:'user',content:'Quiz me on torts'}],context:''};
  await Promise.all(Array.from({length:2},()=>sendStudy(async()=>{calls++;return modelReply('A question?');},chat)));
  assert.equal(calls,4);
});

test('A guest reload makes zero requests with a cached deck, valid feed and empty search',async()=>{
  const calls=[];
  const browser=async(path,init={})=>{
    const body=JSON.parse(init.body||'{}');
    calls.push(body.kind||body.activity||path);
    if(!init.body)return Response.json({configured:true});
    if(body.activity==='flashcards')return Response.json({data:{cards:[['Question?','Answer.']]}});
    if(body.activity==='guidance')return Response.json({data:makeGuide(student.major)});
    if(body.kind==='regional')return Response.json({mode:'unavailable',reason:'empty',cards:[]});
    return Response.json({mode:'live',cards:[sampleSource(body)]});
  };
  const first=uiContext(browser,new URL(local+'/home'));
  await first.boot();first.guestMode();
  first.setDraft({...student,work:{...logic.newWork(),tourSeen:true}});
  await first.finish();await first.subjectReady();await first.sourceState().pending;await first.sourceState().expanding;
  assert.ok(calls.includes('flashcards')&&calls.includes('updates')&&calls.includes('regional'));
  calls.length=0;
  const next=uiContext(browser,new URL(local+'/home'));
  for(const [key,value] of first.store.snapshot())next.store.setItem(key,value);
  await next.boot();await next.subjectReady();await next.sourceState().pending;
  assert.deepEqual(calls,[]);
  assert.match(next.currentDeck()[1],/Cached/);
  assert.equal(next.sourceState().defaults.regional.reason,'empty');
  assert.equal(next.resultList('updates').length,1);
});

test('The tour only loads Home and cards, even when students open other tabs while Home is pending',async()=>{
  const calls=[],release=[];
  const ui=uiContext(async(path,init)=>{
    if(!init?.body)return Response.json({configured:true});
    const {kind,activity,extraRoles}=JSON.parse(init.body);
    calls.push(extraRoles?'related roles':kind||activity);
    if(activity)return Response.json({data:activity==='guidance'?makeGuide(student.major):{cards:[['Question?','Answer']]}});
    if(['updates','regional'].includes(kind))await new Promise(resolve=>release.push(resolve));
    return Response.json({mode:'unavailable',reason:'empty',cards:[]});
  },new URL(local+'/home'));
  await ui.boot();ui.guestMode();ui.setDraft({...student,work:logic.newWork()});
  await ui.finish();await ui.subjectReady();
  assert.equal(ui.tour(),0);
  for(let i=0;i<9;i++)click(ui,'nextTour');
  assert.deepEqual(calls.sort(),['flashcards','regional','updates']);
  calls.length=0;
  ui.navigate('campus');ui.navigate('home');ui.navigate('campus');
  assert.deepEqual(calls,['events']);
  click(ui,'search',{kind:'groups'});
  ui.navigate('admissions');ui.navigate('admissions');
  assert.deepEqual(calls,['events','groups','admissions']);
  ui.navigate('career');ui.navigate('career');await ui.subjectReady();
  assert.deepEqual(calls.slice(3).sort(),['guidance','jobs','related roles']);
  for(const finish of release)finish();
  await ui.sourceState().pending;
  for(const path of ['home','campus','admissions','career'])ui.navigate(path);
  assert.equal(calls.length,6);
});

test('One IP shares a refilling budget across routes while cache hits and other networks still work',async()=>{
  const headers={'x-vercel-forwarded-for':'192.0.2.12','x-forwarded-for':'192.0.2.200'};
  let calls=0;
  const mock=async url=>{
    calls++;
    return url.includes('tavily')?Response.json({results:[]}):modelReply(JSON.stringify({cards:modelCards('Law')}));
  };
  const chat={messages:[{role:'user',content:'Review this topic'}],context:''};
  const search=(topic='Exhibitions')=>localFetch(searchEnv,mock)('/api/discover',{method:'POST',
    headers:{...headers,'content-type':'application/json'},body:JSON.stringify({kind:'updates',topic,country:'Ghana'})});
  await Promise.all(Array.from({length:20},()=>sendStudy(mock,studyRequest(),searchEnv,headers)));
  assert.equal(calls,1);
  await search();
  const chats=await Promise.all(Array.from({length:29},()=>sendStudy(mock,chat,searchEnv,headers)));
  assert.equal(calls,30);assert.equal(chats.filter(r=>r.status===200).length,28);
  const blocked=chats.find(r=>r.status===429);
  assert.ok(Number(blocked.headers.get('retry-after'))>0);
  assert.match((await blocked.json()).error,/try again/);
  assert.equal((await search('Debate')).status,429);
  assert.equal((await (await search()).json()).cached,true);
  assert.equal((await (await sendStudy(mock,studyRequest(),searchEnv,headers)).json()).cached,true);
  assert.equal(calls,30);
  assert.equal((await sendStudy(mock,chat,searchEnv,{'x-vercel-forwarded-for':'192.0.2.13'})).status,200);
  providerBuckets.get('192.0.2.12').updated-=120000;
  assert.equal((await search('Debate')).status,200);
  assert.equal((await sendStudy(mock,chat,searchEnv,headers)).status,429);
  assert.equal(calls,32);
});

test('PRELOAD_ENABLED=false serves cache only and never calls a provider across a cold guest and every tab',async()=>{
  const env={...searchEnv,PRELOAD_ENABLED:' false '};
  let calls=0;
  const deny=async()=>{calls++;throw Error('Unexpected provider request');};
  const mock=localFetch(env,deny);
  const ui=uiContext((path,init)=>path.startsWith('/api/')?mock(path,init):Response.json({}),new URL(local+'/home'));
  await ui.boot();ui.guestMode();ui.setDraft({...student,work:{...logic.newWork(),tourSeen:true}});
  await ui.finish();await ui.subjectReady();await ui.sourceState().pending;
  assert.ok(ui.dailyItems().length>=15);
  assert.equal(ui.currentDeck()[0],'practice');
  ui.navigate('career');await ui.subjectReady();
  ui.navigate('campus');click(ui,'search',{kind:'groups'});ui.navigate('admissions');
  await ui.sourceState().pending;
  assert.ok(Object.values(ui.sourceState().defaults).every(state=>state.reason==='disabled'&&!state.loading));
  ui.navigate('home');await ui.loadFeed(true);
  assert.equal((await (await sendStudy(deny,studyRequest(),env)).json()).reason,'disabled');
  assert.equal(calls,0);assert.equal(providerBuckets.size,0);assert.equal(providerCache.size,0);
});
test('The preload switch returns prior results, rejects expired entries and preserves deliberate private requests',async()=>{
  const paused={...searchEnv,PRELOAD_ENABLED:false};
  let calls=0;
  const mock=async url=>{
    calls++;
    return url.includes('tavily')?Response.json({results:[]}):modelReply(JSON.stringify({cards:modelCards('Law')}));
  };
  const q={kind:'updates',country:'Ghana',school:'Example College',topic:'Law'};
  await sendStudy(mock);await postSearch(searchEnv,q,mock);
  const deck=await (await sendStudy(mock,studyRequest(),paused)).json();
  assert.ok(deck.cached&&deck.data.cards.length===20);
  assert.equal((await postSearch(paused,q,mock)).cached,true);
  for(const entry of providerCache.values())entry.saved-=providerLifetime;
  assert.equal((await postSearch(paused,q,mock)).reason,'disabled');
  assert.equal((await (await sendStudy(mock,studyRequest(),paused)).json()).reason,'disabled');
  assert.equal(calls,2);
  const chat={messages:[{role:'user',content:'What should I review?'}],context:''};
  assert.equal((await sendStudy(async()=>{calls++;return modelReply('Review a topic.');},chat,paused)).status,200);
  const timetable={activity:'timetable',brief:'Thursday Studio'};
  assert.equal((await sendStudy(async()=>{calls++;return modelReply('{"classes":[]}');},timetable,paused)).status,200);
  assert.equal(calls,4);
});

test('Provider logs contain only fixed endpoint names, cache counts and actual outbound counts',async t=>{
  const logs=[];
  t.mock.method(console,'info',(...args)=>logs.push(args));
  const mock=async url=>url.includes('tavily')?tavilyExample():modelReply(JSON.stringify({cards:modelCards('Law')}));
  const input=studyRequest('Information science');
  await sendStudy(mock,input);await sendStudy(mock,input);
  await postSearch(searchEnv,{...discoveryQuery,kind:'updates'},mock);
  await sendStudy(mock,{messages:[{role:'user',content:'Private text'}],context:''},sampleEnv,{'x-forwarded-for':'192.0.2.3'});
  const counts=logs.map(args=>{assert.equal(args.length,1);return JSON.parse(args[0]);});
  const live={endpoint:'/api/kimi',hit:0,miss:1,upstreamCalls:1,tavily:0,kimi:1};
  assert.deepEqual(counts,[live,{...live,hit:1,miss:0,upstreamCalls:0,kimi:0},
    {...live,endpoint:'/api/discover',upstreamCalls:2,tavily:1},live]);
});

test('Two identical guests share both provider results and refresh never contacts the server for preloads',async()=>{
  const counts={tavily:0,kimi:0,browser:0};
  const upstream=async(url,init)=>{
    if(url.includes('tavily')){
      counts.tavily++;
      return tavilyExample();
    }
    counts.kimi++;
    const prompt=JSON.parse(init.body).messages[0].content;
    return modelReply(JSON.stringify({cards:prompt.includes('flashcards')?modelCards(student.major):[cardExample]}));
  };
  const browser=async(path,init)=>{
    counts.browser++;
    return localFetch(searchEnv,upstream)(path,init);
  };
  async function home(saved){
    const ui=uiContext(browser,new URL(local+'/home'));
    if(saved)for(const [k,v] of saved)ui.store.setItem(k,v);
    await ui.boot();
    if(!saved){
      ui.guestMode();ui.setDraft({...student,work:{...logic.newWork(),tourSeen:true}});
      await ui.finish();
    }
    await ui.sourceState().pending;await ui.subjectReady();
    assert.equal(ui.currentDeck()[2].length,20);
    assert.equal(ui.sourceState().defaults.jobs.attempt,undefined);
    return ui;
  }
  const first=await home();
  assert.deepEqual(counts,{tavily:2,kimi:3,browser:4});
  const second=await home();
  assert.deepEqual(counts,{tavily:2,kimi:3,browser:8});
  assert.match(second.currentDeck()[1],/Cached/);
  const saved=first.store.snapshot();
  providerCache.clear();
  await home(saved);
  assert.deepEqual(counts,{tavily:2,kimi:3,browser:8});
  const old=saved.map(([key,value])=>[key,value.replace(/"(checkedAt|saved)":(\d{13})/g,(_,field,time)=>'"'+field+'":'+(Number(time)-providerLifetime))]);
  await home(old);
  assert.deepEqual(counts,{tavily:4,kimi:6,browser:12});
});

test('An open Home tab does not repeatedly retry an outage while manual refresh still works',async()=>{
  let calls=0;
  const ui=uiContext(async path=>{
    if(path!=='/api/discover')return Response.json({configured:false});
    calls++;throw Error('Simulated outage');
  },new URL(local+'/home'));
  await ui.boot();ui.guestMode();
  ui.setDraft({...student,work:{...logic.newWork(),tourSeen:true}});
  await ui.finish();await ui.sourceState().pending;
  assert.equal(calls,2);
  for(const kind of ['regional','updates'])ui.sourceState().defaults[kind].attempt-=180000;
  await ui.loadFeed();assert.equal(calls,2);
  await ui.loadFeed(true);assert.equal(calls,4);
});
