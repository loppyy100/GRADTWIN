import {countries} from './countries.js';
const discoveryTypes = {
  admissions:{label:'Admissions',icon:'cap'},
  updates:{label:'School',icon:'school'},
  regional:{label:'Region',icon:'pin'},
  events:{label:'Events',icon:'calendar'},
  groups:{label:'Student groups',icon:'users'},
  jobs:{label:'Opportunities',icon:'briefcase'}
};
function needsTranslation(value){return /[\p{Script=Han}]/u.test(value);}
function cleanSnippet(value,chat=false){
  let text=String(value??'').replace(/&(?:amp|lt|gt|nbsp|quot|#39);/gi,s=>({'&amp;':'&','&lt;':'<','&gt;':'>','&nbsp;':' ','&quot;':'"','&#39;':"'"})[s.toLowerCase()])
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,' ')
    .replace(/<\/?[a-z][^>\n]{0,600}>/gi,' ')
    .replace(/(?:^|\s)[.#]?[\w:.-]+[ \t]*\{[^{}\n]*:[^{}\n]*\}/g,' ')
    .replace(/#[a-f\d]{3,8}\b|\b(?:btn|button|text|bg|hover|focus|border)-(?:primary|secondary|active|hover|[#\w-]+-\d{2,3})\b(?:\s+hover\b)?/gi,' ')
    .replace(/!?\[([^\]\n]+)\]\([^)\n]*\)/g,'$1')
    .replace(/(^|\s)#{1,6}\s+/g,'$1').replace(/^```[^\n]*$/gm,'')
    .replace(/^\s*\|?[\s:|-]*-{3}[\s:|-]*\|?\s*$/gm,'')
    .replace(/^[ \t]*\|[ \t]*|[ \t]*\|[ \t]*$/gm,'').replace(/[ \t]+\|[ \t]+/g,' · ')
    .replace(/__([^_\n]+)__|~~([^~\n]+)~~|`([^`\n]+)`/g,'$1$2$3');
  if(!chat)text=text.replace(/\*\*?|(?:^|\s)_[^_\n]+_(?=\s|$)/g,s=>s.replace(/[*_]/g,'')).replace(/\s+/g,' ');
  return text.trim();
}
function safeSource(raw){
  if(typeof raw!=='string')return '';
  try{
    const url=new URL(raw);
    if(!['https:','http:'].includes(url.protocol)||url.username||url.password||url.href.length>2500)return '';
    if(/(^|\.)(google\.\w+|bing\.com|baidu\.com|duckduckgo\.com)$/i.test(url.hostname)&&['/search','/s','/'].includes(url.pathname))return '';
    return url.href;
  }catch{return '';}
}

// Shared by browser suggestions and server searches. Only search terms live here.
function relatedRoles(term,major=''){
  const families=[
    [/\b(arts?|artists?|painter|illustrat\w*|graphic|design\w*|animation|creative|studio|visual|fine arts?)\b|美术|艺术|设计/i,
      ['UI artist intern','illustrator','design intern','creative intern','gallery assistant','art teacher assistant','graphic designer','museum education assistant','digital artist']],
    [/nurs\w*|midwi\w*|medical|health|caregiv\w*|medicine|clinical|护理|医学/i,
      ['nursing intern','clinical placement','healthcare assistant','student nurse','community health intern','patient services assistant','graduate nurse','hospital volunteer']],
    [/comput|software|developer|engineer.*(?:ml|ai)|machine learning|data scien|algorithm|informatics|artificial intelligence|\b(cs|ai|ml|web|it)\b|计算机|人工智能|算法|软件/i,
      ['software engineering intern','junior developer','data analyst intern','AI intern','web developer','QA intern','IT support intern','research assistant']],
    [/engineer|mechanic|electri|civil|robotic|industrial|工程|机械/i,
      ['engineering intern','design assistant','graduate engineer','CAD trainee','manufacturing intern','engineering technician','quality assurance trainee']],
    [/business|market\w*|finance|account\w*|sales|commerce|econom\w*|management|商科|会计|金融/i,
      ['business analyst intern','operations assistant','marketing intern','finance trainee','accounts assistant','project coordinator','graduate trainee']],
    [/education|teach\w*|tutor|教育/i,['teaching assistant','education intern','tutor','learning support assistant','curriculum intern','classroom assistant']],
    [/media|writing|communicat|journalis|literature|english|history|language|新闻|文学/i,['editorial assistant','research intern','content writer','communications intern','copy editor','archive assistant']],
    [/biolog|chemistry|physics|mathematic|science|research|科学|生物|化学/i,['research intern','laboratory assistant','science tutor','data assistant','research technician']]
  ];
  const field=families.find(([pattern])=>pattern.test(term))||families.find(([pattern])=>pattern.test(major));
  const topic=(term||major).trim();
  return [...new Set([topic,...(field?.[1]||['intern','assistant','graduate trainee','research assistant','coordinator','entry level'].map(s=>topic+' '+s))])].filter(Boolean);
}
const locationFacts=[
  ['Hong Kong',/\bhong kong\b|香港/i],['China',/\b(shanghai|beijing|harbin|guangzhou|shenzhen|hangzhou|nanjing|chengdu|wuhan|china)\b|上海|北京|哈尔滨|深圳|中国/i],
  ['Bahamas',/\b(nassau|freeport|bahamas)\b/i],['Nigeria',/\b(lagos|abuja|ibadan|kano|benin city|port harcourt|nigeria)\b/i],
  ['India',/\b(bengaluru|bangalore|pune|hyderabad|chennai|delhi|mumbai|india)\b/i],
  ['Canada',/\b(ontario|toronto|montreal|vancouver|alberta|canada)\b/i],['Australia',/\b(sydney|melbourne|perth|australia)\b/i],
  ['United Kingdom',/\b(london|manchester|england|scotland|united kingdom|uk)\b/i],
  ['United States',/\b(new york|san francisco|boston|seattle|chicago|california|washington dc|los angeles|texas|florida|usa|united states)\b/i],
  ['Singapore',/\bsingapore\b/i],['Germany',/\b(berlin|munich|germany)\b/i],['France',/\b(paris|france)\b/i],
  ['Japan',/\b(tokyo|japan)\b/i],['Ghana',/\b(accra|ghana)\b/i],['Kenya',/\b(nairobi|kenya)\b/i]
];
const listedCountries=new Map(countries.map(c=>[c.toLowerCase(),c]));
const countryPattern=new RegExp('(?<![\\p{L}\\p{N}])(?:'+countries.slice().sort((a,b)=>b.length-a.length)
  .map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')(?![\\p{L}\\p{N}])','giu');
function locateSource(title,text,requested,kind,site=''){
  const requestedKey=requested.replace(/^the /i,'').toLowerCase();
  const expected=listedCountries.get(requestedKey)||locationFacts.find(([country])=>country.toLowerCase()===requestedKey)?.[0]||requested;
  const tagged=text.match(/(?:\blocation\b|\bbased in\b|\bworkplace\b|工作地点|工作城市)\s*[:：·|–-]?\s*([^\n.;|]{2,54})/i)?.[1];
  const remote=/\b(remote worldwide|worldwide remote|work from anywhere|open worldwide|all countries|globally remote)\b/i.test(title+' '+text);
  const chinese={上海:'Shanghai',北京:'Beijing',哈尔滨:'Harbin',深圳:'Shenzhen',中国:'China',香港:'Hong Kong'};
  const countryHost=site.match(/\.(au|ng|cn|bs|uk|ca|in|hk)$/i)?.[1]?.toLowerCase();
  const hostCountry={au:'Australia',ng:'Nigeria',cn:'China',bs:'Bahamas',uk:'United Kingdom',ca:'Canada',in:'India',hk:'Hong Kong'}[countryHost];
  for(const segment of [tagged,title,text].filter(Boolean)){
    const matches=locationFacts.flatMap(([country,pattern])=>{
      const m=segment.match(pattern)||(country==='United States'&&segment.match(/\bUS\b|\bU\.S\.(?:A\.)?/));
      return m?[{country,at:m.index,city:chinese[m[0]]||m[0]}]:[];
    }).sort((a,b)=>a.at-b.at);
    for(const match of segment.matchAll(countryPattern)){
      const country=listedCountries.get(match[0].toLowerCase());
      if(!country||matches.some(m=>m.country===country))continue;
      const city=segment===tagged&&segment.slice(0,match.index).match(/^([\p{L} .'-]{2,42}),\s*$/u)?.[1]||country;
      matches.push({country,city,at:match.index});
    }
    if(!matches.length)continue;
    const local=matches.find(x=>x.country===expected);
    const {country,city}=local||matches[0];
    if(!local&&expected&&(listedCountries.has(requestedKey)||locationFacts.some(([c])=>c===expected))){
      if(kind==='jobs'&&remote)return 'Worldwide remote · '+country;
      if(['jobs','admissions','events','groups','regional'].includes(kind))return null;
    }
    return city.toLowerCase()===country.toLowerCase()||/^(us|usa|uk)$/i.test(city)?country:city+', '+country;
  }
  if(kind==='admissions'&&hostCountry&&expected&&hostCountry!==expected)return null;
  if(kind==='jobs'&&remote)return 'Worldwide remote';
  return '';
}
function roleTitle(title){
  return /\b(?:intern(?:ship)?|assistant|associate|trainee|graduate|junior|engineer|developer|designer|nurse|nursing officer|clinical placement|health worker|caregiver|nurse aide|healthcare aide|volunteer|artist|illustrator|animator|curator|photographer|analyst|programmer|scientist|coordinator|accountant|technician|specialist|researcher|consultant|officer|teacher|tutor|writer|editor|architect|pharmacist|apprentice|fellow|traineeship|placement)\b|实习|工程师|校招|设计师/i.test(title);
}
function jobPage(url,title){
  return !/(?:^|\.)(?:tiktok|instagram|facebook|youtube|pinterest|reddit|quora|x|twitter|scribd)\./i.test(new URL(url).hostname)&&
    !/\b(?:cvs?|resumes?|résumés?|cover letters?|sample answers?|templates?|career guides?|job descriptions? examples?|how to|tips for|courses?|salary|salaries|interview questions|certificate|job alerts?|job boards?|vacancies in|jobs in|list of|top \d+)\b/i.test(title);
}
function sourceURLKey(url){
  const parsed=new URL(url);
  parsed.hash='';
  for(const key of [...parsed.searchParams.keys()])if(/^(utm_|ref$|trk$|fbclid$|gclid$|source$|trackingId$)/i.test(key))parsed.searchParams.delete(key);
  parsed.searchParams.sort();
  return parsed.hostname.replace(/^www\./,'')+parsed.pathname.replace(/\/$/,'')+parsed.search;
}
function sourceTitleKey(name){
  return name.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
function listedDate(value){
  const date=typeof value==='string'?value.match(/\b(20\d\d)-(\d\d)-(\d\d)(?=\b|T)/)?.[0]:'';
  return date&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().startsWith(date)?date:'';
}
// Apply the same expiry policy at discovery and when restoring public results.
function expiredSource(text,kind,today){
  // A posting timestamp is different from an application deadline or semester.
  if(kind==='jobs')text=text.replace(/\b(?:posted|published|updated|date posted|posting date)\s*(?:on\s+)?[:·-]?\s*(20\d\d-\d\d-\d\d)\b/gi,
    (label,date)=>date<=today&&Date.parse(today)-Date.parse(date)<=30*86400000?'':label);
  if(/\b(?:closed (?:for applications|vacancy|job|position)|(?:applications?|registration|position|vacancy|job|listing|opportunity|intake|posting)(?:\s+\w+){0,3}\s+(?:closed|filled|expired|ended|cancelled|canceled)|no longer (?:active|open|available|accepting|taking)|deadline (?:has )?passed|sold out|registration ended)\b|已截止|已结束|已过期|停止招聘/i.test(text))return true;
  if(!['jobs','admissions','events','regional'].includes(kind))return false;
  const months='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
  const seasons={spring:5,summer:8,fall:11,autumn:11,winter:12};
  for(const d of text.matchAll(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|summer|spring|fall|autumn|winter)[\s,/-]+(20\d\d)\b/gi)){
    const label=d[1].toLowerCase(),month=seasons[label]||months.indexOf(label.slice(0,3))+1;
    if(d[2]+'-'+String(month).padStart(2,'0')<today.slice(0,7))return true;
  }
  if(kind!=='jobs')return false;
  if(/(?:^|\s)[[(]?(?:closed|expired|filled)[\])!.,]*(?:\s*$|[ |·-])/i.test(text))return true;
  for(const d of text.matchAll(/\b(20\d\d)\b/g)){
    if(+d[1]<+today.slice(0,4)&&!/(?:since|established|founded|©)\s*$/i.test(text.slice(0,d.index))&&!/^[-–/](?:20)?\d{2}\b/.test(text.slice(d.index+4)))return true;
  }
  return [...text.matchAll(/\b20\d\d-\d\d-\d\d\b/g)].some(d=>d[0]<today);
}
function rejectedVenue(raw){
  return /(?:conferencealerts?|conferenceindex|internationalconferencealerts?|allconferencealert|conferenceineurope|conferenceworld|conferencefora|conferencealertz|iiter|iser|iserd|iastem|researchfora|waset|academicsera|academicsworld|theiier|conference2go|worldconferencealerts|allconferencealert|conferenceinfo|conferenceon|internationalconference)\./i.test(new URL(raw).hostname);
}
function academicSite(url){
  return /(?:^|\.)(?:edu|gov|ac|gob|gouv|sch)(?:\.[a-z]{2})?$/i.test(new URL(url).hostname);
}
function jobBoards(term,country,graduate){
  const q=encodeURIComponent(term+(graduate?' graduate':' internship')),loc=encodeURIComponent(country);
  const localBoard={
    Bahamas:['Bahamas Online Skills Bank','https://jobseekers.bahamas.gov.bs/'],
    China:['National College Student Employment Service','https://www.ncss.cn/student/jobs/internindex.html'],
    Nigeria:['Jobberman Nigeria','https://www.jobberman.com/jobs'],
    Canada:['Job Bank Canada','https://www.jobbank.gc.ca/jobsearch/jobsearch?searchstring='+q],
    'United Kingdom':['Find a job','https://findajob.dwp.gov.uk/search?q='+q],
    'United States':['USAJOBS','https://www.usajobs.gov/Search/Results?k='+q],
    India:['Internshala','https://internshala.com/internships/']
  }[country];
  return [Array.isArray(localBoard)&&localBoard,
    ['Search LinkedIn for '+term+' · '+country,'https://www.linkedin.com/jobs/search/?keywords='+q+'&location='+loc],
    ['Indeed · '+country,'https://www.indeed.com/jobs?q='+q+'&l='+loc],
    ['Search employer career pages','https://www.google.com/search?q='+q+'+'+loc+'+careers+apply']
  ].filter(Boolean);
}
export {discoveryTypes,safeSource,relatedRoles,sourceURLKey,sourceTitleKey,listedDate,jobBoards,rejectedVenue,academicSite,expiredSource,roleTitle,jobPage,cleanSnippet,needsTranslation,locateSource};
