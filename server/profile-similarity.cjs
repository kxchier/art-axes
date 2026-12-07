// Compare personal labels only on shared objects. AI estimates are excluded.
function normalize(value){return value.normalize('NFKC').trim().toLocaleLowerCase().replace(/\s+/gu,' ');}
function cosine(a,b){if(!a||!b)return 0;let dot=0,aa=0,bb=0;for(let i=0;i<a.length;i++){dot+=a[i]*b[i];aa+=a[i]*a[i];bb+=b[i]*b[i];}return Math.max(0,Math.min(1,dot/(Math.sqrt(aa*bb)||1)));}
function compare(left,right,vectors=new Map()){
 const shared=left.items.filter(id=>right.items.includes(id));
 const profiles=(profile,id)=>profile.labels.flatMap(label=>{
  const i=profile.items.indexOf(id),rating=label.ratings[i];
  return rating>0&&!label.inferred.includes(i)?[{label:normalize(label.label),strength:rating/100}]:[];
 });
 const matching=(a,b)=>a.reduce((sum,x)=>sum+Math.max(0,...b.map(y=>{
  const similarity=x.label===y.label?1:cosine(vectors.get(x.label),vectors.get(y.label));
  return similarity>=.55?similarity*Math.min(x.strength,y.strength):0;
 })),0);
 let overlap=0,total=0,comparedItems=0,semanticReady=true;
 for(const id of shared){const a=profiles(left,id),b=profiles(right,id);if(!a.length&&!b.length)continue;
  if(a.some(x=>b.some(y=>x.label!==y.label&&(!vectors.has(x.label)||!vectors.has(y.label)))))semanticReady=false;
  comparedItems++;overlap+=(matching(a,b)+matching(b,a))/2;total+=(a.reduce((s,x)=>s+x.strength,0)+b.reduce((s,x)=>s+x.strength,0))/2;
 }
 return {score:total?Math.round(100*overlap/total):null,sharedItems:shared.length,comparedItems,semanticReady,method:'Semantic label overlap weighted by personal strengths, on shared objects. AI-filled values excluded.'};
}
module.exports={compare,normalize};
