const discoveryTypes = {
  admissions:{label:'Admissions',icon:'cap'},
  updates:{label:'School',icon:'school'},
  regional:{label:'Region',icon:'pin'},
  events:{label:'Events',icon:'calendar'},
  groups:{label:'Student groups',icon:'users'},
  jobs:{label:'Opportunities',icon:'briefcase'}
};
function safeSource(raw){
  try{
    const url=new URL(raw);
    if(!['https:','http:'].includes(url.protocol)||url.username||url.password||url.href.length>2500)return '';
    if(/(^|\.)(google\.\w+|bing\.com|baidu\.com|duckduckgo\.com)$/i.test(url.hostname)&&['/search','/s','/'].includes(url.pathname))return '';
    return url.href;
  }catch{return '';}
}

export {discoveryTypes,safeSource};
