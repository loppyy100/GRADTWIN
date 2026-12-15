// Shared by the review form and the API. Exclude profile metadata and pasted job ads.
export function reviewProblem(evidence){
  if(typeof evidence!=='string')return 'Enter your résumé before requesting a review.';
  const headings=/^(Role|Field of study|Year|Summary|Skills|Projects|Experience|Job posting)\s*$/i;
  let include=true;
  const body=evidence.split(/\r?\n/).filter(line=>{
    const header=line.trim().match(headings);
    if(header)include=/^(Summary|Skills|Projects|Experience)$/i.test(header[1]);
    return !header&&include;
  }).join(' ').replace(/\[(?:withheld|email|link|phone)\]/gi,' ');
  const chars=body.match(/[\p{L}\p{N}]/gu)||[];
  if(chars.length<60)return 'Add at least 60 letters or digits of résumé detail. Describe a project, what you did and its outcome. Profile fields and job descriptions don’t count.';
  const words=body.toLowerCase().match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[\p{L}\p{M}\p{N}]+/gu)||[];
  if(new Set(words).size<6||new Set(chars).size<8||!/\p{L}/u.test(body))return 'Describe your own work in a few different words. Repeated text or numbers alone can’t be reviewed.';
  return '';
}
