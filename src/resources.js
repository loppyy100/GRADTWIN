// These are search shortcuts. They never enter the source cache or listing counts.
function campusDirectories(school,country,major){
  return [
    ['events','Campus events calendar','Find a talk or workshop that fits a gap in your week.'],
    ['groups','Clubs and student life','Look for a group where you can try a project with other students.'],
    ['admissions','Program requirements','Check prerequisites and the next intake for '+major+'.'],
    ['admissions','Scholarships and financial aid','Check funding criteria and required documents.']
  ].map(([group,title,text])=>({
    title,text,label:'Resource search',group,
    url:'https://www.google.com/search?q='+encodeURIComponent([school,country,major,title,'official'].filter(Boolean).join(' '))
  }));
}
function studyChallenge(major){
  const topic=courseNames()[0]||major;
  return {title:'Map one idea from '+topic,text:'Connect it to two other concepts. For each connection, give a concrete example and an exception.'};
}
function deskResults(kind,state){
  return state?.cards||[];
}
function resultCount(state,cards){
  return cards.length+(state?.cached||state?.reason?' cached':' live');
}
function directoryLinks(kind,school,country,major){
  const other={
    events:['Public lectures','Career fairs','Student workshops'],
    groups:['Subject society','Student union','Peer mentoring'],
    admissions:['Undergraduate entry','Master’s programs']
  };
  return [...campusDirectories(school,country,major).filter(d=>d.group===kind).map(d=>['Search · '+d.title,d.url]),
    ...(other[kind]||[]).map(topic=>['Search · '+topic,'https://www.google.com/search?q='+encodeURIComponent([school,country,major,topic,'official'].filter(Boolean).join(' '))])];
}
