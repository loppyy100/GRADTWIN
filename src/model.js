const focuses = {
  study: ['Study support', 'book'],
  plan: ['Time management', 'calendar'],
  people: ['Meet classmates', 'users'],
  events: ['Campus events', 'ticket'],
  career: ['Explore careers', 'briefcase'],
  resume: ['Build my résumé', 'paper']
};
const limits = {name:80, school:120, major:100, role:90};
const fresh = () => ({
  name:'', age:'', country:'', school:'', major:'', duration:'', year:'', role:'', goals:[]
});
const positiveInt = (value, max) => typeof value === 'string' && /^[1-9]\d{0,2}$/.test(value) && Number(value) <= max;
function checkStep(data, page) {
  const errors = {};
  const validText = key => typeof data[key] === 'string' && data[key].trim().length > 0 &&
    data[key].length <= limits[key] && !/[\u0000-\u001f\u007f]|(\S)\1{9,}|\S{61,}/u.test(data[key]);
  if (page === 0) {
    if (!validText('name')) errors.name = 'Enter your name.';
    if (data.age !== '' && !positiveInt(data.age,120)) errors.age = 'Enter an age in whole years up to 120, or leave this blank.';
    if (!countries.includes(data.country)) errors.country = 'Choose the country where you study.';
  }
  if (page === 1) {
    if (!validText('school')) errors.school = 'Enter your university or college.';
    if (!validText('major')) errors.major = 'Enter your major or write “Undeclared”.';
    if (!positiveInt(data.duration,12)) errors.duration = 'Select a program length.';
    if (!positiveInt(data.year,12) || Number(data.year) > Number(data.duration)) errors.year = 'Choose a year within your program.';
  }
  if (page === 2) {
    if (data.role !== '' && !validText('role')) errors.role = 'Enter a shorter role or leave it blank.';
    if (!Array.isArray(data.goals) || data.goals.length > Object.keys(focuses).length ||
        data.goals.some(g => typeof g !== 'string' || !Object.hasOwn(focuses,g)) ||
        new Set(data.goals).size !== data.goals.length) errors.goals = 'Choose from the listed goals.';
  }
  return errors;
}

function readProfile(input) {
  if (!input || typeof input !== 'object') return null;
  const profile = fresh();
  for (const key of Object.keys(profile)) {
    const value = input[key];
    profile[key] = typeof value === 'string' ? value.trim() : value;
  }
  if(input.work!==undefined){
    profile.work=readWork(input.work);
    if(!profile.work)return null;
  }
  return [0,1,2].some(i => Object.keys(checkStep(profile, i)).length) ? null : profile;
}
