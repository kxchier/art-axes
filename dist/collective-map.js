/* Collective views use public ratings, never private drafts or saved coordinates. */
(function(root){
  const matcher=typeof module!=='undefined'&&module.exports?require('./profile-similarity.js'):root.ProfileSimilarity;
  const normalize=text=>String(text).normalize('NFKC').trim().toLocaleLowerCase().replace(/\s+/gu,' ');
  function aggregate(publications,items){
    // One current snapshot per person prevents prolific publishers dominating the map.
    const latest=new Map();
    for(const publication of publications){
      if(publication.collection!=='berkeley')continue;
      const owner=normalize(publication.username||publication.owner||'');
      if(!owner)continue;
      const previous=latest.get(owner);
      if(!previous||String(publication.updated||'')>String(previous.updated||''))latest.set(owner,publication);
    }
    const labels=new Map();
    for(const [owner,publication] of latest){
      const own=new Map();
      for(const entry of publication.labels||[]){
        const key=normalize(entry.label||'');if(!key)continue;
        if(!own.has(key))own.set(key,{label:entry.label.trim(),values:items.map(()=>[])});
        const inferred=new Set(entry.inferred||[]);
        items.forEach((item,i)=>{
          const index=(publication.items||[]).indexOf(item.title),value=entry.ratings?.[index];
          if(index>=0&&!inferred.has(index)&&Number.isFinite(value))own.get(key).values[i].push(Math.max(0,Math.min(100,value)));
        });
      }
      for(const [key,entry] of own){
        if(!labels.has(key))labels.set(key,{key,label:entry.label,ratings:items.map(()=>[])});
        entry.values.forEach((values,i)=>{if(values.length)labels.get(key).ratings[i].push({owner,value:values.reduce((a,b)=>a+b,0)/values.length});});
      }
    }
    const result=[...labels.values()].sort((a,b)=>a.key.localeCompare(b.key)).map(label=>({...label,means:label.ratings.map(values=>values.length?values.reduce((sum,r)=>sum+r.value,0)/values.length:null)}));
    return {people:[...latest.keys()].sort(),labels:result,items};
  }
  function cosine(a,b){
    if(!a||!b||a.length!==b.length)return 0;
    let dot=0,aa=0,bb=0;for(let i=0;i<a.length;i++){dot+=a[i]*b[i];aa+=a[i]*a[i];bb+=b[i]*b[i];}
    return aa&&bb?dot/Math.sqrt(aa*bb):0;
  }
  function condense(data,vectors={},threshold=matcher.MATCH_THRESHOLD,targetCount=0){
    const equivalents=new Map();
    data.labels.forEach(label=>{
      const key=threshold>1?label.key:matcher.meaningKey(label.key);
      if(!equivalents.has(key))equivalents.set(key,[]);
      equivalents.get(key).push(label);
    });
    const groups=[...equivalents.values()];
    const vectorMap=new Map(Object.entries(vectors));
    const semantic=(a,b)=>matcher.labelSimilarity(a.key,b.key,vectorMap);
    // Complete linkage avoids merging dissimilar endpoints through a chain of labels.
    while(true){
      let best=null,score=threshold;
      for(let i=0;i<groups.length;i++)for(let j=i+1;j<groups.length;j++){
        const value=Math.min(...groups[i].flatMap(a=>groups[j].map(b=>semantic(a,b))));
        if(value>=score){best=[i,j];score=value;}
      }
      if(!best)break;groups[best[0]].push(...groups[best[1]]);groups.splice(best[1],1);
    }
    // Overview themes use average linkage, with a semantic floor to avoid arbitrary merges.
    while(targetCount>0&&groups.length>targetCount){
      let best=null,score=.55;
      for(let i=0;i<groups.length;i++)for(let j=i+1;j<groups.length;j++){
        const pairs=groups[i].flatMap(a=>groups[j].map(b=>semantic(a,b)));
        const value=pairs.reduce((sum,v)=>sum+v,0)/pairs.length;
        if(value>score&&Math.min(...pairs)>=matcher.MATCH_THRESHOLD){score=value;best=[i,j];}
      }
      if(!best)break;groups[best[0]].push(...groups[best[1]]);groups.splice(best[1],1);
    }
    const labels=groups.map(members=>{
      const representative=members.slice().sort((a,b)=>{
        const central=l=>members.reduce((sum,m)=>sum+semantic(l,m),0);
        return central(b)-central(a)||a.label.length-b.label.length;
      })[0];
      const ratings=data.items.map((_,i)=>{
        const owners=new Map();
        members.forEach(label=>label.ratings[i].forEach(r=>{if(!owners.has(r.owner))owners.set(r.owner,[]);owners.get(r.owner).push({...r,label:label.label});}));
        return [...owners].map(([owner,originals])=>({owner,value:originals.reduce((sum,r)=>sum+r.value,0)/originals.length,originals}));
      });
      const available=members.map(m=>vectors[m.key]).filter(Boolean);
      const vector=available.length?available[0].map((_,i)=>available.reduce((sum,v)=>sum+v[i],0)/available.length):null;
      return {...representative,members,vector,ratings,means:ratings.map(rs=>rs.length?rs.reduce((sum,r)=>sum+r.value,0)/rs.length:null)};
    });
    // Walk semantic neighbors so related groups occupy nearby cards without merging.
    const remaining=labels.slice(),ordered=[];
    while(remaining.length){
      let next=0;
      if(ordered.length){const previous=ordered[ordered.length-1];let best=-Infinity;remaining.forEach((label,i)=>{const score=semantic(previous,label);if(score>best){best=score;next=i;}});}
      ordered.push(remaining.splice(next,1)[0]);
    }
    return {...data,labels:ordered,originalCount:data.labels.length,threshold};
  }
  function placementSimilarity(a,b){
    const semantic=Math.max(0,cosine(a.vector,b.vector));
    const left=[],right=[];
    a.means.forEach((value,i)=>{if(value!==null&&Number.isFinite(value)&&b.means[i]!==null&&Number.isFinite(b.means[i])){left.push(value);right.push(b.means[i]);}});
    // Missing and all-zero profiles provide no positive rating evidence.
    if(left.length<3||!left.some(v=>v>0)||!right.some(v=>v>0))return semantic;
    const ratings=Math.max(0,cosine(left,right));
    if(!a.vector||!b.vector)return ratings;
    return .70*semantic+.30*ratings;
  }
  function layout(data,options={}){
    const count=data.items.length,edges=[];
    const labels=data.labels.map((label,i)=>({kind:'label',index:i,label:label.label,x:900+Math.cos(i*2.399963)*350,y:550+Math.sin(i*2.399963)*280}));
    const similarities=data.labels.map(a=>data.labels.map(b=>placementSimilarity(a,b)));
    // A semantic stress layout: similar themes have shorter preferred distances.
    // Theme neighborhoods blend text meaning with common human rating patterns (70/30).
    for(let step=0;step<650;step++){
      const forces=labels.map(n=>({x:(900-n.x)*.001,y:(550-n.y)*.001}));
      for(let i=0;i<labels.length;i++)for(let j=i+1;j<labels.length;j++){
        const a=labels[i],b=labels[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.max(1,Math.hypot(dx,dy));
        const similarity=Math.max(0,similarities[i][j]),rest=170+Math.pow(1-similarity,1.7)*1000;
        const force=(d-rest)*.018;
        forces[i].x+=dx/d*force;forces[i].y+=dy/d*force;forces[j].x-=dx/d*force;forces[j].y-=dy/d*force;
      }
      labels.forEach((n,i)=>{n.x+=Math.max(-10,Math.min(10,forces[i].x));n.y+=Math.max(-10,Math.min(10,forces[i].y));});
    }
    // Preserve semantic neighborhoods while separating readable label cards.
    for(let step=0;step<180;step++)for(let i=0;i<labels.length;i++)for(let j=i+1;j<labels.length;j++){
      const a=labels[i],b=labels[j],dx=b.x-a.x,dy=b.y-a.y,ox=290-Math.abs(dx),oy=165-Math.abs(dy);
      if(ox<=0||oy<=0)continue;
      const axis=ox<oy?'x':'y',move=Math.sign((axis==='x'?dx:dy)||1)*((axis==='x'?ox:oy)+1)/2;
      a[axis]-=move;b[axis]+=move;
    }
    const items=data.items.map((item,i)=>{
      const strongest=labels.map((node,l)=>({node,value:data.labels[l].means[i]||0})).filter(r=>r.value>0).sort((a,b)=>b.value-a.value).slice(0,3);
      const total=strongest.reduce((sum,r)=>sum+r.value*r.value,0);
      const angle=i*2.399963;
      return {kind:'item',index:i,label:item.title,x:(total?strongest.reduce((sum,r)=>sum+r.node.x*r.value*r.value,0)/total:180+i*120)+Math.cos(angle)*60,y:(total?strongest.reduce((sum,r)=>sum+r.node.y*r.value*r.value,0)/total:40)+Math.sin(angle)*60};
    });
    // Labels stay fixed and readable; only restaurant cards move to avoid overlap.
    const width=n=>n.kind==='item'?140:260,height=n=>n.kind==='item'?110:130;
    for(let step=0;step<180;step++)for(let i=0;i<items.length;i++){
      const a=items[i];
      for(const b of [...labels,...items.slice(0,i)]){
        const dx=a.x-b.x,dy=a.y-b.y,ox=(width(a)+width(b))/2-Math.abs(dx),oy=(height(a)+height(b))/2-Math.abs(dy);
        if(ox<=0||oy<=0)continue;
        const axis=ox<oy?'x':'y';a[axis]+=Math.sign((axis==='x'?dx:dy)||1)*((axis==='x'?ox:oy)+2);
      }
    }
    data.labels.forEach((label,l)=>label.means.forEach((value,i)=>{if(value>0)edges.push({a:i,b:count+l,value,label:l,item:i});}));
    return {nodes:[...items,...labels],edges};
  }
  const api={aggregate,condense,layout,cosine,placementSimilarity};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.CollectiveMap=api;
})(globalThis);
