const discoveryTypes = {
  admissions:{label:'Admissions',icon:'cap'},
  updates:{label:'School',icon:'school'},
  regional:{label:'Region',icon:'pin'},
  events:{label:'Events',icon:'calendar'},
  groups:{label:'Student groups',icon:'users'},
  jobs:{label:'Opportunities',icon:'briefcase'}
};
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
export {discoveryTypes,safeSource,relatedRoles,sourceURLKey,sourceTitleKey,listedDate,jobBoards,rejectedVenue,academicSite};
