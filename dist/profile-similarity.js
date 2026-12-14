/* Shared perspectives and agreement are separate: extra labels are not disagreement. */
(function(root){
 const MATCH_THRESHOLD=.55;
 function normalize(value){return String(value).normalize('NFKC').trim().toLocaleLowerCase().replace(/\s+/gu,' ');}
 // Explicit equivalents complement embedding matches for short, easily missed phrases.
 function meaningKey(value){
  const text=normalize(value).replace(/[’']/gu,'').replace(/[.!?]+$/u,'').trim();
  if(/^(?:i )?(?:never (?:been|gone|tried|visited)|(?:have not|havent) (?:been|gone|tried|visited)|not (?:been|gone|tried|visited))(?: (?:there|it|before|yet))?$/u.test(text))return 'not-yet-visited';
  if(/^(?:(?:prolly|probably) )?(?:overrated|over[ -]?hyped)$/u.test(text)||/^not good\s*\/\s*over[ -]?hyped$/u.test(text))return 'overrated';
  if(/^fancy(?:[\s,/]+expensive[\s,/]+bougie)?$/u.test(text))return 'fancy';
  return text.replace(/[-_/]+/gu,' ').replace(/\s+/gu,' ').trim();
 }
 function labelSimilarity(a,b,vectors=new Map()){
  if(meaningKey(a)===meaningKey(b))return 1;
  return cosine(vectors.get(normalize(a)),vectors.get(normalize(b)));
 }
 function cosine(a,b){if(!a||!b||a.length!==b.length)return 0;let dot=0,aa=0,bb=0;for(let i=0;i<a.length;i++){dot+=a[i]*b[i];aa+=a[i]*a[i];bb+=b[i]*b[i];}return Math.max(0,Math.min(1,dot/(Math.sqrt(aa*bb)||1)));}
 function compare(left,right,vectors=new Map()){
  const shared=[...new Set(left.items.filter(id=>right.items.includes(id)))];
  function labels(profile){
   const merged=new Map();
   for(const entry of profile.labels||[]){
    const key=meaningKey(entry.label);if(!key)continue;
    if(!merged.has(key))merged.set(key,{key,label:entry.label,vectorKey:normalize(entry.label),originalLabels:new Set(),values:new Map()});
    merged.get(key).originalLabels.add(entry.label);
    shared.forEach(id=>{const i=profile.items.indexOf(id),value=entry.ratings?.[i];if((entry.inferred||[]).includes(i)||!Number.isFinite(value))return;const values=merged.get(key).values;if(!values.has(id))values.set(id,[]);values.get(id).push(Math.max(0,Math.min(100,value)));});
   }
   return [...merged.values()].map(label=>({...label,label:[...label.originalLabels].join(' / '),values:new Map([...label.values].map(([id,values])=>[id,values.reduce((s,v)=>s+v,0)/values.length]))})).filter(label=>[...label.values.values()].some(v=>v>0));
  }
  const a=labels(left),b=labels(right),candidates=[];
  let semanticReady=true;
  a.forEach((x,i)=>b.forEach((y,j)=>{
   const exact=x.key===y.key;
   if(!exact&&(!vectors.has(x.vectorKey)||!vectors.has(y.vectorKey)))semanticReady=false;
   const similarity=exact?1:cosine(vectors.get(x.vectorKey),vectors.get(y.vectorKey));
   if(similarity<MATCH_THRESHOLD)return;
   let difference=0,total=0;const objects=[];
   for(const id of shared){const av=x.values.get(id),bv=y.values.get(id);if(av===undefined||bv===undefined||Math.max(av,bv)===0)continue;difference+=Math.abs(av-bv);total+=Math.max(av,bv);objects.push(id);}
   if(!total)return;
   candidates.push({i,j,leftLabel:x.label,rightLabel:y.label,similarity,score:Math.round(100*(1-difference/total)),objects,exact,tie:[x.key,y.key].sort().join('\u0000')});
  }));
  // Match label meaning first, never choose a perspective because its ratings agree.
  // One-to-one matching prevents duplicate synonyms counting as multiple shared lenses.
  candidates.sort((x,y)=>Number(y.exact)-Number(x.exact)||y.similarity-x.similarity||x.tie.localeCompare(y.tie));
  const usedA=new Set(),usedB=new Set(),matches=[],compared=new Set();
  for(const candidate of candidates){if(usedA.has(candidate.i)||usedB.has(candidate.j))continue;usedA.add(candidate.i);usedB.add(candidate.j);candidate.objects.forEach(id=>compared.add(id));matches.push({leftLabel:candidate.leftLabel,rightLabel:candidate.rightLabel,similarity:Math.round(candidate.similarity*100),score:candidate.score,comparedItems:candidate.objects.length});}
  return {score:matches.length?Math.round(matches.reduce((sum,m)=>sum+m.score,0)/matches.length):null,sharedPerspectives:matches.length,matches,sharedItems:shared.length,comparedItems:compared.size,semanticReady,method:'One-to-one equivalent phrases or label meaning matches (cosine ≥ 0.55); mean agreement within shared perspectives only. Per perspective: 1 − sum absolute rating differences / sum maximum ratings on common human-rated objects. Joint zeros and AI-filled values excluded. Extra labels do not reduce agreement.'};
 }
 const api={compare,normalize,meaningKey,labelSimilarity,MATCH_THRESHOLD};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ProfileSimilarity=api;
})(globalThis);
