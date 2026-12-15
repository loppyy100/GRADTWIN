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
  const [,title,text]=list.find(([pattern])=>pattern.test(major))||[null,'Make a concept map for '+major,'Link three ideas from your last lecture. For each connection, write a concrete example and an exception.'];
  return {title,text};
}

// Public calendars and subject directories checked on 15 December 2026.
// These are separate from provider responses. Never persist them as live hits.
function campusSeed(kind,school,country,today=dayKey()){
  const entries=[];
  const add=(url,name,time,description)=>entries.push({name,time,description,location:school,url,seeded:true});
  const dates=(url,items)=>items.forEach(([time,name,description])=>{
    if(time>=today&&(time.length===10||today!==dayKey()||time.replace(' ','T')>=localMinute(new Date())))
      add(url,name,time,description||'University calendar · Check campus notices for changes.');
  });
  const groups=(url,names)=>names.forEach(name=>add(url,name,'Check next meeting','University source · Confirm current membership and meeting arrangements.'));
  const programs=(url,names)=>names.forEach(name=>add(url,name,'Check deadline','Program directory · Check eligibility, intake and dates with the university.'));
  if(/university of (?:the )?bahamas/i.test(school)&&/bahamas/i.test(country)){
    const ub='https://www.ub.edu.bs/';
    if(kind==='events')dates(ub+'wp-content/uploads/Spring-2027-Academic-Calendar.pdf',[
      ['2027-01-04','Campus offices reopen'],['2027-01-05','Oakes Field orientation starts'],['2027-01-06','UB North orientation'],
      ['2027-01-06','Online enrollment opens for new students'],['2027-01-11','New student registration closes'],
      ['2027-01-12','Spring teaching starts'],['2027-01-12','Return of the Mingoes begins'],
      ['2027-01-13','Late registration opens'],['2027-01-15','Course changes open'],['2027-01-22','Independent study registration closes'],
      ['2027-01-29','Summer graduation evaluation forms due'],['2027-02-05','Fall admission applications due'],
      ['2027-02-25','Midterm recess starts'],['2027-03-19','March placement exam session begins'],
      ['2027-04-18','Last spring classes'],['2027-04-19','Final exam period opens'],['2027-04-30','Fall graduation evaluation forms due']
    ]);
    if(kind==='groups')groups(ub+'student-life/clubs-organizations/',[
      'Prosociety · Art Club','Japanese Visual Arts Society','Media Journalism Club','UB Blue Elite Dance','United Architects Movement',
      'Rotaract Club','Environmental Pride Club','Circle K International','Bahamas Youth Network','Student Nurses Association',
      'Business Club','The Eras · History Club','Spanish Club','Bahamas Red Cross · Collegiate Chapter','Athletics Club'
    ]);
    if(kind==='admissions'){
      programs(ub+'academics/colleges/communication-and-creative-arts/',['Visual Arts','Media Journalism','Music','French','Spanish']);
      programs(ub+'discover-your-degree-prog/',[
        'Bachelor · Architecture','Bachelor · Secondary art education','Bachelor · Art education for primary through grade 12',
        'Bachelor · English','Bachelor · History','Bachelor · Liberal Studies at UB North','Bachelor · Marketing',
        'Bachelor · Secondary English language and literature education','Post-baccalaureate certification · Art education'
      ]);
      programs(ub+'ub-private-scholarships/',['UB private scholarships']);
      programs(ub+'admissions/financial-aid-and-scholarships/',['University financial aid']);
    }
  }
  if(/harbin institute of technology|哈尔滨工业大学|^HIT$/i.test(school)&&country==='China'&&!/shenzhen|weihai|深圳|威海/i.test(school)){
    const hit='https://en.hit.edu.cn/';
    if(kind==='events')dates(hit+'11997/list.htm',[
      ['2026-12-21','Autumn teaching week 17 begins'],['2026-12-28','Autumn teaching week 18 begins'],
      ['2027-01-01','New Year’s Day'],['2027-01-04','Week 19 starts'],['2027-01-11','Winter break begins'],
      ['2027-02-05','Lunar New Year’s Eve'],['2027-02-06','Spring Festival']
    ]);
    if(kind==='events'){
      dates('https://eelab.hit.edu.cn/main.htm',[
        ['2026-12-17 16:30','Electrical lab final exam booking opens','Eligible students can book in the lab course system.'],
        ['2026-12-19 21:00','Electrical lab revision access ends','Check for available lab seats before visiting.']
      ]);
      dates('https://hitee.hit.edu.cn/2026/1201/c17101a408553/page.htm',[
        ['2026-12-21 14:00','Electrical Engineering open office · Room 30033','Meet the school leadership in the Electrical Engineering Building until 16:00.'],
        ['2026-12-28 14:00','Electrical Engineering open office · Room K814','Student drop-in session in the Innovation Building until 16:00.'],
        ['2027-01-04 14:00','Electrical Engineering open office · Room 30022-1','Meet the school leadership in the Electrical Engineering Building until 16:00.']
      ]);
      dates('https://hitgs.hit.edu.cn/2026/1215/c17528a409370/page.htm',[
        ['2026-12-23 20:00','Physics winter school registration closes','Check physics background and English requirements.'],
        ['2027-01-03','International physics winter school starts','For selected physics students, including eligible undergraduates.'],
        ['2027-01-04','Nanomedicine winter school starts','For selected graduate students with relevant research experience.']
      ]);
      dates('https://hituc.hit.edu.cn/_t967/2026/0928/c17860a402175/page.htm',[
        ['2027-01-11','Autumn undergraduate course evaluations end']
      ]);
    }
    if(kind==='groups'){
      groups('https://computing.hit.edu.cn/cxcy/list.htm',['Intelligent Robotics Club']);
      groups('https://computing.hit.edu.cn/wrxsjlb/list.htm',['Microsoft Student Club']);
      groups('https://cs.hit.edu.cn/HITznsjjlb/list.htm',['Intelligent Data Club']);
      groups('https://sme.hit.edu.cn/18324/list.htm',[
        'Competitive Robotics Team','Speedcubing Club','HIT Debate Association','Aimo Magic Club',
        'HIT Crew Street Dance','Rock Music Society','Tenth Floor A Cappella','Sanda Club','Graduate Tai Chi Association'
      ]);
      groups('https://studyathit.hit.edu.cn/2026/0923/c18336a401954/page.htm',['Hi-Talk Intercultural Communication Club']);
      groups(hit+'2025/0812/c11969a239051/page.htm',['Symphony Orchestra','Chinese Music Orchestra','Dance Team','Choir','Military Band']);
    }
    if(kind==='admissions'){
      programs('https://enenv.hit.edu.cn/Bachelor/list.htm',['Computer Science and Technology','Artificial Intelligence','Civil Engineering','Architecture','Intelligent Medical Engineering','Business Administration'].map(s=>'Bachelor · '+s));
      programs('https://studyathit.hit.edu.cn/18337/list.htm',['HIT International Students Scholarship','Chinese Government Scholarship · Type A']);
      programs('https://studyathit.hit.edu.cn/18358/list.htm',['China Link Scholarship Program']);
      programs('https://studyathit.hit.edu.cn/main.htm',['Chinese language program · Long term','Chinese language program · Short term','Exchange program','Pre-university program','Master · Business Administration','Master · Transportation Engineering']);
    }
  }
  if(/university of lagos|\bunilag\b/i.test(school)&&country==='Nigeria'){
    const unilag='https://unilag.edu.ng/';
    if(kind==='events')dates(unilag+'approved-academic-calendar-for-1st-and-2nd-semesters-2026-2027-academic-session/',[
      ['2026-12-21','Year-end break starts'],['2027-01-04','Classes resume'],['2027-01-15','First semester lectures finish'],
      ['2027-01-18','GST exams and revision week begin'],['2027-01-25','First semester undergraduate exams start'],
      ['2027-02-20','First semester ends'],['2027-02-22','Convocation week begins'],['2027-02-22','Online course registration opens'],
      ['2027-03-08','Second semester teaching begins'],['2027-03-28','Course registration closes'],['2027-04-05','Hall and faculty activities begin'],
      ['2027-04-12','Course changes open'],['2027-04-25','Last day to edit courses'],['2027-06-04','Second semester lectures finish'],
      ['2027-06-07','Second semester revision week starts'],['2027-06-14','Second semester undergraduate exams begin'],['2027-07-10','End of second semester']
    ]);
    if(kind==='groups'){
      groups(unilag+'experts-task-new-generation-of-medical-students-on-technology-use-for-improvement-of-healthcare-delivery/',['Medical Students Association · AMSUL','Dental Students Association · ULADS']);
      groups(unilag+'unilag-students-shine-at-pans-national-convention/',['Pharmacy students · PANS Lagos']);
      groups(unilag+'kb-club-members-pay-courtesy-call-on-vice-chancellor-seek-support-for-upcoming-stack-conference/',['KB Klub']);
      groups(unilag+'amsul-quiz-club-shines-in-inter-medical-school-competitions/',['AMSUL Quiz Club']);
      groups(unilag+'2025-compssa-provost-cup-begins-june-14/',['College of Medicine and Pharmaceutical Sciences Students Association']);
      groups(unilag+'see-what-you-are-doing-now-as-a-roadmap-to-what-you-want-to-be-in-another-10-15-20years-unilag-dsa-charges-fresh-students/',[
        'Red Cross · UNILAG Chapter','Green Hub','Anti-AIDS Club','Drug-Free Club','Man O’ War · UNILAG Chapter'
      ]);
      groups(unilag+'unilag-students-showcase-intellectual-excellence-t-2026-inter-faculty-academic-competitions/',[
        'Students’ Union · ULSU','Debate Society · ULDS','Junior Chamber International'
      ]);
      groups(unilag+'msa-unilag-hosts-debate-and-quiz-competition-may-1/',['Management Students Association']);
    }
    if(kind==='admissions')programs('https://www.admissions.unilag.edu.ng/programmes.html',[
      'Nursing','Physiology','Health Education','Physiotherapy','Pharmacy','Pharmacology','Medical Laboratory Science','Radiography','Medicine and Surgery',
      'Psychology','Dentistry','Biomedical Engineering','Cell Biology and Genetics','Microbiology','Education Biology'
    ].map(s=>'Undergraduate · '+s));
  }
  return kind==='events'?entries.sort((a,b)=>a.time.localeCompare(b.time)):entries;
}
function deskResults(kind,state){
  const cards=state?.cards||[];
  if(!profile||state!==deskSources?.defaults[kind]||cards.length>=20)return cards;
  const key=name=>sourceTitleKey(name).replace(/^(the|bachelor|undergraduate) /,'');
  const seen=new Set(cards.map(c=>key(c.name)));
  const more=campusSeed(kind,profile.school,profile.country).filter(c=>{
    const name=key(c.name);
    if(seen.has(name))return false;
    seen.add(name);return true;
  });
  const all=cards.concat(more.slice(0,20-cards.length));
  return kind==='events'?all.sort((a,b)=>a.time.localeCompare(b.time)):all;
}
function resultCount(state,cards){
  const seeded=cards.filter(c=>c.seeded).length;
  return [cards.length>seeded?(cards.length-seeded)+(state?.cached?' cached':' live'):'',seeded?seeded+' curated':''].filter(Boolean).join(' · ');
}
function directoryLinks(kind,school,country,major,count){
  const dirs=campusDirectories(school,country,major).filter(d=>d.group===kind);
  const paths={
    events:['Public lectures','Career fairs','Practical workshops','Student exhibitions','Meetups','Alumni talks','Open days','Arts calendar','Sports fixtures','Library events','Volunteer days','Student union calendar','Innovation showcases','Research seminars','Skills events'],
    groups:['Subject society','Student union','Peer mentoring','Volunteer groups','Technology clubs','Art collectives','Debating society','Sports clubs','Entrepreneurship clubs','Music ensembles','Photography clubs','International societies','Student publications','Community service','Professional chapters'],
    admissions:['Undergraduate entry','Master’s programs','Tuition awards','Graduate assistantships','Exchange options','Bridging programs','Diploma options','Merit scholarships','Research degrees','Transfer requirements','Study abroad','Tuition support','Department awards','International entry','Application dates']
  };
  const list=dirs.map(d=>[d.label==='Resource search'?'Search · '+d.title:d.title,d.url]);
  for(const topic of paths[kind]||[]){
    if(list.length+count>=15)break;
    list.push(['Search · '+topic,'https://www.google.com/search?q='+encodeURIComponent([school,country,major,topic,'official'].filter(Boolean).join(' '))]);
  }
  return list;
}
