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

// Reject incoherent practice answers before either scoring path can reward buzzwords.
export function interviewIssue(answer){
  const normalized=answer.normalize('NFKC').toLowerCase();
  const tokens=normalized.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[\p{L}\p{M}\p{N}]+/gu)||[];
  const unique=new Set(tokens);
  const repetitions=tokens.some((w,i)=>w===tokens[i+1]&&w===tokens[i+2]);
  const english=/^[\x00-\x7F\s’“”–—]+$/.test(answer);
  const connective=/\b(i|we|he|she|they|team|my|our|this|the|a|was|is|to|for|in|by|with|from|on)\b/.test(normalized);
  const action=/\b(?:\w{2,}(?:ed|ing)|built|made|ran|took|wrote|led|found|saw|gave|cut|grew|won|kept|chose|used|did|sent|drew|read|can|would|will|use|do|try|test|check|compare|measure|learn|work|design|plan|is|are|was|were|have|had)\b/.test(normalized);
  if(repetitions||unique.size<6||unique.size<tokens.length*.38||/(.)\1{6,}/u.test(normalized)||
      english&&(!connective||!action||!/\b(?:a|an|the|to|in|by|with|for|our|my|on|from|that|it|when|and|as)\b/.test(normalized))){
    return {score:0,strength:'This attempt needs a clearer example.',gap:'A repeated phrase or list of keywords cannot demonstrate your work.',
      practice:'Try a complete sentence describing something you did, why you did it and what changed.'};
  }
  if(/\b\d{3,}(?:\.\d+)?\s*%/.test(normalized)&&!/\b(?:baseline|from\s+\d|out of|compared (?:with|to)|before|previously)\b/.test(normalized)){
    return {score:25,strength:'You mentioned a measurable result.',gap:'The percentage needs evidence and a starting value.',
      practice:'Give the before and after figures, describe the measurement or remove the unsupported claim.'};
  }
  return null;
}
