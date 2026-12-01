/* Local semantic estimates extend user examples; explicit edits always take priority. */
(function(root){
  function fill(magnet,items,vectors,normalize) {
    if(magnet.aiAssist!==true)return false;
    const key=normalize(magnet.label),labelVector=vectors.get(key);
    if(!labelVector||items.some(item=>!vectors.has(item)))return false;
    const inferred=new Set(magnet.inferred||[]);
    const explicit=magnet.ratings.flatMap((value,i)=>(value>0&&!inferred.has(i))||(magnet.groupMembers||[]).includes(i)?[i]:[]);
    const manual=new Set([...(magnet.manualRatings||[]),...explicit]);
    const cosine=(a,b)=>{let dot=0,aa=0,bb=0;for(let j=0;j<a.length;j++){dot+=a[j]*b[j];aa+=a[j]*a[j];bb+=b[j]*b[j];}return Math.max(0,Math.min(1,dot/(Math.sqrt(aa*bb)||1)));};
    let changed=false;
    items.forEach((text,i)=>{
      if(manual.has(i))return;
      const vector=vectors.get(text),semantic=cosine(labelVector,vector);
      const neighbors=explicit.filter(j=>j!==i).map(j=>({score:cosine(vector,vectors.get(items[j])),rating:magnet.ratings[j]})).sort((a,b)=>b.score-a.score).slice(0,3);
      const total=neighbors.reduce((sum,n)=>sum+n.score*n.score,0);
      const example=total?neighbors.reduce((sum,n)=>sum+n.score*n.score*n.rating,0)/total:0;
      const closeness=neighbors.length?neighbors[0].score:0;
      const rating=Math.round(Math.max(0,Math.min(100,neighbors.length?.65*example*closeness+.35*semantic*100:semantic*100)));
      if(magnet.ratings[i]!==rating||!inferred.has(i))changed=true;
      magnet.ratings[i]=rating;inferred.add(i);
    });
    magnet.manualRatings=[...manual];magnet.inferred=[...inferred].filter(i=>!manual.has(i));
    return changed;
  }
  const api={fill};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AutoStrengths=api;
})(globalThis);
