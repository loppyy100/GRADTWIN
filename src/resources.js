// Evergreen destinations are labeled separately from dated announcements and openings.
function campusDirectories(school,country,major){
  let urls=[];
  if(/university of (?:the )?bahamas/i.test(school)&&/bahamas/i.test(country))
    urls=['https://www.ub.edu.bs/academics/colleges/annual-events-comm-creative-arts/','https://www.ub.edu.bs/student-life/clubs-organizations/','https://www.ub.edu.bs/admissions/','https://www.ub.edu.bs/admissions/financial-aid-scholarships/'];
  else if(/harbin institute of technology|哈尔滨工业大学/i.test(school)&&country==='China')
    urls=['https://en.hit.edu.cn/11955/list.htm','https://en.hit.edu.cn/2025/0812/c11969a239051/page.htm','https://studyathit.hit.edu.cn/main.htm','https://en.hit.edu.cn/11959/list.htm'];
  else if(/university of lagos|\bunilag\b/i.test(school)&&country==='Nigeria')
    urls=['https://unilag.edu.ng/events/','https://unilag.edu.ng/student-portal/','https://unilag.edu.ng/admission/'];
  const names=['Campus events calendar','Clubs and student life','Program requirements','Scholarships and financial aid'];
  const tasks=['Find a talk or workshop that fits a gap in your week.','Look for a group where you can try a project with other students.','Check prerequisites and the next intake for '+major+'.','Check funding criteria and make a list of required documents.'];
  return names.map((title,i)=>({
    title,text:tasks[i],label:urls[i]?'University resource':'Resource search',
    group:['events','groups','admissions','admissions'][i],
    url:urls[i]||'https://www.google.com/search?q='+encodeURIComponent([school,country,major,title,'official'].join(' '))
  }));
}
function studyChallenge(major){
  const list=[
    [/\b(?:art|arts|artist|illustration|design|painting)\b|美术|艺术|设计/i,'Draw three thumbnail compositions','Keep the subject fixed. Move the focal point and compare how your eye travels across each sketch.'],
    [/nurs|medicine|health|护理|医学/i,'Practice a clear handover','Write a fictional shift handover. Highlight observed facts and separate them from assumptions. Omit personal details.'],
    [/comput|software|programming|artificial intelligence|data science|\bcs\b|计算机|人工智能/i,'Trace a program by hand','Take a loop from your notes and predict its output on an empty input and a one-item input. Then run the two examples.'],
    [/business|finance|econom|commerce|account|商科/i,'Check a break-even example','Invent a small campus printing project. Separate fixed and variable costs and calculate the number of orders needed to cover costs.'],
    [/engineer|工程/i,'Check the units','Pick a formula from your latest lecture. Derive the units on both sides and test one limiting case.']
  ];
  const [,title,text]=list.find(([pattern])=>pattern.test(major))||[null,'Make a '+major+' concept map','Link three ideas from your last lecture. For each connection, write a concrete example and an exception.'];
  return {title,text};
}
