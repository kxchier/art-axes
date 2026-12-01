/* Personal corrections never mutate collection evidence or global influence weights. */
(function(root) {
  function members(magnet, count, includeAll=false) {
    if(includeAll)return Array.from({length:count},(_,i)=>i);
    return [...new Set([...(magnet.groupMembers||[]),...magnet.ratings.flatMap((rating,i)=>rating>0?[i]:[])])].filter(i=>Number.isInteger(i)&&i>=0&&i<count);
  }
  function position(value) {
    return Number.isFinite(value?.x)&&Number.isFinite(value?.y)&&Math.abs(value.x)<=20&&Math.abs(value.y)<=20 ? {x:value.x,y:value.y} : null;
  }
  function suggest(film, point, themes, magnets, width, height) {
    const radius=Math.min(width,height)*.3;
    const nearest=themes.map(theme=>({...theme,distance:Math.hypot((theme.x-point.x)*width,(theme.y-point.y)*height)})).sort((a,b)=>a.distance-b.distance)[0];
    if(!nearest || nearest.distance>radius)return [];
    const strength=Math.round(Math.max(0,Math.min(100,100*(1-nearest.distance/radius))));
    return magnets.filter(m=>nearest.labels.includes(m.label.normalize('NFKC').trim().toLocaleLowerCase().replace(/\s+/gu,' ')))
      .filter(m=>strength>m.ratings[film]).map(m=>({id:m.id,label:m.label,before:m.ratings[film],after:strength}));
  }
  function movementRatings(film, from, to, themes, magnets, width, height) {
    const radius=Math.max(1,Math.min(width,height)*.3),updates=[];
    const normalize=label=>label.normalize('NFKC').trim().toLocaleLowerCase().replace(/\s+/gu,' ');
    for(const magnet of magnets) {
      const theme=themes.find(t=>t.labels.includes(normalize(magnet.label)));
      if(!theme)continue;
      const distance=p=>Math.hypot((theme.x-p.x)*width,(theme.y-p.y)*height);
      const before=magnet.ratings[film]||0,near=distance(to);
      const delta=Math.round(100*(distance(from)-near)/radius);
      const after=Math.max(0,Math.min(100,before+delta));
      if(after!==before)updates.push({id:magnet.id,label:magnet.label,before,after});
    }
    return updates;
  }
  function setRating(magnet, film, rating) {
    magnet.manualRatings=[...new Set([...(magnet.manualRatings||[]),film])];
    magnet.inferred=(magnet.inferred||[]).filter(i=>i!==film);
    magnet.ratings[film]=Math.max(0,Math.min(100,Math.round(rating)));
    magnet.rankOrder=(magnet.groupMembers||[]).slice().sort((a,b)=>magnet.ratings[a]-magnet.ratings[b]);
  }
  function place(positions, anchors, saved, width, height, cardWidth, cardHeight) {
    const points=positions.map(p=>({x:p.x/100*width,y:p.y/100*height}));
    const semantic=anchors.map(p=>({...p})),pinned=new Set();
    for(const [key,value] of Object.entries(saved||{})) {
      const i=Number(key),p=position(value);
      if(!p||!Number.isInteger(i)||i<0||i>=points.length)continue;
      pinned.add(i);points[i]={x:p.x*width,y:p.y*height};semantic[i]={x:p.x*100,y:p.y*100};
    }
    if(pinned.size)for(let step=0;step<120;step++) {
      let overlaps=0;
      for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++) {
        if(pinned.has(i)&&pinned.has(j))continue;
        const dx=points[j].x-points[i].x,dy=points[j].y-points[i].y;
        const ox=cardWidth+10-Math.abs(dx),oy=cardHeight+10-Math.abs(dy);
        if(ox<=0||oy<=0)continue;
        overlaps++;
        const axis=ox<oy?'x':'y',delta=axis==='x'?dx:dy;
        const move=Math.sign(delta||((i+j)%2?1:-1))*((axis==='x'?ox:oy)+.1);
        if(pinned.has(i))points[j][axis]+=move;
        else if(pinned.has(j))points[i][axis]-=move;
        else {points[i][axis]-=move/2;points[j][axis]+=move/2;}
      }
      if(!overlaps)break;
    }
    return {positions:points.map(p=>({x:p.x/width*100,y:p.y/height*100})),anchors:semantic};
  }
  const api={members,position,suggest,movementRatings,setRating,place};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.MapCorrections=api;
})(globalThis);
