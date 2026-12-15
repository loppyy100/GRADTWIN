// The model transcribes periods as P1 … P12. Only the student’s clock table supplies times.
const timetableFields={
  day:{type:'string',enum:['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday','']},
  course:{type:'string',minLength:1,maxLength:200},
  start:{type:'string',pattern:'^(?:[01][0-9]:[0-5][0-9]|2[0-3]:[0-5][0-9]|P[1-9][0-9]?|)$'},
  weeks:{type:'string',maxLength:160},room:{type:'string',maxLength:90},teacher:{type:'string',maxLength:90}
};
timetableFields.end=timetableFields.start;
const timetableSchema={type:'object',additionalProperties:false,required:['classes'],properties:{
  classes:{type:'array',maxItems:80,items:{type:'object',additionalProperties:false,required:Object.keys(timetableFields),properties:timetableFields}}
}};
function timetableHeader(line){
  if(/^(?:(?:spring|fall|summer|winter|autumn)\s+(?:term|semester)|footer\b|header\b|(?:university|college) of\b|(?:\d{4}\s*[-–/]\s*\d{2,4}\s*)?学年)|(?:\b(?:class schedule|timetable|university)|课程表|学期课表|大学|学院|学年.*学期)\s*$/i.test(line.trim()))return true;
  return /^(?:notes?\b|page\s*\d+|printed\b|print date|generated\b|sample only\b|total\b|copyright|last updated|office hours|lunch break|break time|student (?:name|id)|academic year|(?:weekly |course |class |student )?(?:time ?table|schedule)\b|week 1 starts|term starts|备注|说明|打印|制表|学号|姓名|学生姓名|合计|总计|午休|课间|教务处|第\s*\d+\s*页|课程表|学期课表|学生课表|导出时间|下载时间|作息时间)/i.test(line.trim())||
    /^(?:day|weekday|time|period|weeks?|course|subject|room|teacher|instructor|class|周次|星期|时间|节次|课程|课程名称|教师|教室|地点|学期|学年|任课教师|周[一二三四五六日天]|mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\s*$/i.test(line.trim());
}
const compactScheduleText=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
function checkedTimetable(data,raw){
  if(!data||Object.keys(data).length!==1||!Array.isArray(data.classes)||data.classes.length>80)return null;
  const source=compactScheduleText(raw.split(/\r?\n/).filter(line=>!timetableHeader(line)).join('\n'));
  const classes=[];
  for(const c of data.classes){
    if(!c||Object.keys(c).length!==7)return null;
    for(const [field,rule] of Object.entries(timetableFields)){
      const s=c[field];
      if(typeof s!=='string'||s.length>rule.maxLength||s.trim().length<rule.minLength||/[\n\r\u0000]/.test(s)||
        rule.enum&&!rule.enum.includes(s)||rule.pattern&&!new RegExp(rule.pattern).test(s))return null;
    }
    const name=compactScheduleText(c.course);
    if(name.length<2||timetableHeader(c.course)||!source.includes(name))continue;
    const supported=value=>source.includes(compactScheduleText(value))?value.trim():'';
    classes.push({...c,course:c.course.trim(),room:supported(c.room),teacher:supported(c.teacher)});
  }
  return {classes};
}
export {timetableSchema,timetableHeader,compactScheduleText,checkedTimetable};
