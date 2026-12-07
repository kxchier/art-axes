/* UMAP proposes computational positions; personal magnets then pull those positions.
   Poster collision offsets never change the underlying semantic coordinates. */
(function(root) {
  const UMAPClass = typeof module !== 'undefined' && module.exports ? require('umap-js').UMAP : root.UMAP.UMAP;
  const layout = typeof module !== 'undefined' && module.exports ? require('./movie-layout.js') : root.MovieLayout;
  function settings(value = {}, count = 10) {
    return {
      nNeighbors: Math.max(2, Math.min(count - 1, Math.round(Number(value.nNeighbors) || 4))),
      minDist: Math.max(0, Math.min(.99, Number.isFinite(value.minDist) ? value.minDist : .2)),
      seed: Number.isInteger(value.seed) ? value.seed >>> 0 : 42
    };
  }
  function seededRandom(seed) {
    let state = seed >>> 0;
    return () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
  }
  const cache = new Map();
  function project(distances, options) {
    const n = distances.length;
    if (n < 3) return Array.from({length:n}, (_, i) => ({x:i, y:0}));
    const config = settings(options, n);
    const key = JSON.stringify([distances, config]);
    if (!cache.has(key)) {
      // Supply exact neighbors from our combined distances, not Euclidean distances
      // between rows of a similarity matrix. Include self as expected by umap-js.
      const neighbors = distances.map((row, i) => row.map((d,j) => ({d,j})).sort((a,b) => a.d-b.d || (a.j === i ? -1 : b.j === i ? 1 : a.j-b.j)).slice(0,config.nNeighbors));
      const umap = new UMAPClass({...config, nComponents:2, nEpochs:400, random:seededRandom(config.seed)});
      umap.setPrecomputedKNN(neighbors.map(row=>row.map(v=>v.j)), neighbors.map(row=>row.map(v=>v.d)));
      const points = umap.fit(distances.map((_,i)=>[i])).map(([x,y])=>({x,y}));
      if (!points.every(p => Number.isFinite(p.x) && Number.isFinite(p.y))) throw new Error('UMAP returned invalid positions');
      if (cache.size >= 24) cache.delete(cache.keys().next().value);
      cache.set(key, points);
    }
    return cache.get(key).map(p => ({...p}));
  }
  function normalizeProjection(points) {
    const cx=points.reduce((s,p)=>s+p.x,0)/points.length,cy=points.reduce((s,p)=>s+p.y,0)/points.length;
    const radius=Math.sqrt(points.reduce((s,p)=>s+(p.x-cx)**2+(p.y-cy)**2,0)/points.length)||1;
    return points.map(p=>({x:(p.x-cx)/radius,y:(p.y-cy)/radius}));
  }
  // Remove arbitrary UMAP rotation/reflection without altering neighborhood geometry.
  function alignProjection(points, reference) {
    const input=normalizeProjection(points), target=normalizeProjection(reference);
    let best=null;
    for (const reflection of [1,-1]) {
      let dot=0,cross=0;
      input.forEach((p,i)=>{ const y=p.y*reflection; dot+=p.x*target[i].x+y*target[i].y; cross+=p.x*target[i].y-y*target[i].x; });
      const length=Math.hypot(dot,cross),c=length>1e-12?dot/length:1,s=length>1e-12?cross/length:0;
      const aligned=input.map(p=>({x:c*p.x-s*p.y*reflection,y:s*p.x+c*p.y*reflection}));
      const error=aligned.reduce((sum,p,i)=>sum+(p.x-target[i].x)**2+(p.y-target[i].y)**2,0);
      if (!best || error<best.error) best={points:aligned,error};
    }
    return best.points;
  }
  function blendProjections(matrices, weights, options) {
    const entries=Object.entries(matrices).filter(([,scores])=>Array.isArray(scores));
    const reference=normalizeProjection(project(layout.distancesFromScores(matrices.synopsis || entries[0][1]),options));
    const aligned=entries.map(([key,scores])=>({key,points:alignProjection(project(layout.distancesFromScores(scores),options),reference)}));
    const total=aligned.reduce((sum,{key})=>sum+Math.max(0,weights[key]||0),0);
    const points=reference.map((p,i)=>total ? aligned.reduce((sum,source)=>{
      const fraction=Math.max(0,weights[source.key]||0)/total;
      return {x:sum.x+source.points[i].x*fraction,y:sum.y+source.points[i].y*fraction};
    },{x:0,y:0}) : p);
    // Fixed bounds across weights: moving one slider cannot resize the entire map.
    return {points,frame:aligned.flatMap(source=>source.points)};
  }
  function separatePosters(anchors, width, height) {
    // Keep most of each poster visible, allowing a small overlap at its edges.
    return layout.displayOffsets(anchors,width*.85,height*.85);
  }
  function combineSources(matrices, weights, count) {
    const enabled = Object.entries(matrices).filter(([key, scores]) => Array.isArray(scores) && Number.isFinite(weights[key]) && weights[key] > 0);
    const total = enabled.reduce((sum,[key])=>sum+weights[key],0);
    const distances = Array.from({length:count},(_,i)=>Array.from({length:count},(_,j)=>{
      if (i === j || !total) return 0;
      const distance = enabled.reduce((sum,[key,scores])=>sum+weights[key]*Math.sqrt(2*(1-Math.max(0,Math.min(1,scores[i][j])))),0)/total;
      return Number(distance.toFixed(12));
    }));
    return {distances, total};
  }
  function numericSource(numericValues, matrices, weights, count) {
    const enabled=Object.keys(matrices).filter(key=>Array.isArray(matrices[key]) && weights[key]>0);
    const key=enabled[0],values=numericValues[key];
    return enabled.length===1 && Array.isArray(values) && values.length===count && values.every(Number.isFinite) ? key : null;
  }
  function numericAxis(value, source) {
    const valid=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)&&Math.abs(p.x)<=20&&Math.abs(p.y)<=20;
    return valid(value?.low)&&valid(value?.high)&&Math.hypot(value.high.x-value.low.x,value.high.y-value.low.y)>.04
      ? {low:{...value.low},high:{...value.high}} : {low:{x:.12,y:({price:.3,yelp:.85}[source]??.65)},high:{x:.88,y:({price:.3,yelp:.85}[source]??.65)}};
  }
  function layoutMovies({metadata,synopsis,scoreMatrices={},numericValues={},axisPositions={},weights,targets,umap,width=1180,height=793,cardWidth=78,cardHeight=150}) {
    const n = synopsis.length;
    const {distances, total:computationalWeight} = combineSources({metadata,synopsis,...scoreMatrices},weights,n);
    const matrices={metadata,synopsis,...scoreMatrices};
    const numericKeys=Object.keys(numericValues).filter(key=>weights[key]>0&&Array.isArray(matrices[key])&&numericValues[key].length===n&&numericValues[key].every(Number.isFinite));
    const otherKeys=Object.keys(matrices).filter(key=>weights[key]>0&&Array.isArray(matrices[key])&&!numericKeys.includes(key));
    if(numericKeys.length && (numericKeys.length>1 || otherKeys.length)) {
      // Numeric sources always use their own magnets, including in a mixed map.
      // Blend source layouts by the same relative weights used for comparisons.
      const input={metadata,synopsis,scoreMatrices,numericValues,axisPositions,targets,umap,width,height,cardWidth,cardHeight};
      const components=numericKeys.map(key=>({weight:weights[key],result:layoutMovies({...input,weights:{[key]:weights[key],personal:0}})}));
      if(otherKeys.length)components.push({weight:otherKeys.reduce((sum,key)=>sum+weights[key],0),result:layoutMovies({...input,numericValues:{},weights:Object.fromEntries(otherKeys.map(key=>[key,weights[key]]))})});
      const anchors=Array.from({length:n},(_,i)=>components.reduce((p,c)=>({x:p.x+c.result.anchorPixels[i].x*c.weight/computationalWeight,y:p.y+c.result.anchorPixels[i].y*c.weight/computationalWeight}),{x:0,y:0}));
      const display=Array.from({length:n},(_,i)=>components.reduce((p,c)=>({x:p.x+c.result.positions[i].x*width/100*c.weight/computationalWeight,y:p.y+c.result.positions[i].y*height/100*c.weight/computationalWeight}),{x:0,y:0}));
      anchors.forEach((p,i)=>{
        const personal=targets[i]?(weights.personal||0)*(targets[i].strength??1):0,pull=personal?personal/(personal+computationalWeight):0;
        if(pull)for(const point of [p,display[i]]){point.x=point.x*(1-pull)+targets[i].x*width*pull;point.y=point.y*(1-pull)+targets[i].y*height*pull;}
      });
      const percent=points=>points.map(p=>({x:p.x/width*100,y:p.y/height*100}));
      return {positions:percent(separatePosters(display,cardWidth,cardHeight)),anchors:percent(anchors),anchorPixels:anchors,projection:anchors.map(p=>({x:p.x/width,y:p.y/height})),distances,axisSource:null,axis:null,axes:components.flatMap(c=>c.result.axes||[])};
    }
    const axisSource=numericSource(numericValues,matrices,weights,n);
    const values=axisSource ? numericValues[axisSource] : null;
    const low=values ? Math.min(...values) : 0,high=values ? Math.max(...values) : 0;
    const axisPoints=values?.map(value=>({x:high===low ? 0 : (value-low)/(high-low)*2-1,y:0}));
    const blended=axisSource ? {points:axisPoints,frame:[{x:-1,y:0},{x:1,y:0}]} : blendProjections(matrices,weights,umap);
    const points=computationalWeight ? blended.points : Array.from({length:n},(_,i)=>({x:Math.cos(i/n*2*Math.PI),y:Math.sin(i/n*2*Math.PI)}));
    const frame=computationalWeight ? blended.frame : points;
    const xs=frame.map(p=>p.x),ys=frame.map(p=>p.y);
    const cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2;
    const scale=Math.min(Math.max(100,width-160)/Math.max(.1,Math.max(...xs)-Math.min(...xs)),Math.max(100,height-240)/Math.max(.1,Math.max(...ys)-Math.min(...ys)));
    const pixels=points.map((p,i)=>{
      const base={x:(p.x-cx)*scale+width/2,y:(p.y-cy)*scale+height/2};
      const personal=targets[i] ? weights.personal*(targets[i].strength ?? 1) : 0;
      const pull=personal ? personal/(personal+computationalWeight) : 0;
      return {x:base.x*(1-pull)+(targets[i]?.x || 0)*width*pull,y:base.y*(1-pull)+(targets[i]?.y || 0)*height*pull};
    });
    const percent=items=>items.map(p=>({x:p.x/width*100,y:p.y/height*100}));
    let display;
    let axis=null;
    if(axisSource) {
      axis={...numericAxis(axisPositions[axisSource],axisSource),source:axisSource,min:low,max:high};
      const start={x:axis.low.x*width,y:axis.low.y*height};
      const dx=(axis.high.x-axis.low.x)*width,dy=(axis.high.y-axis.low.y)*height,length=Math.hypot(dx,dy);
      const ux=dx/length,uy=dy/length;
      values.forEach((value,i)=>{
        const t=high===low ? .5 : (value-low)/(high-low);
        pixels[i]={x:start.x+dx*t,y:start.y+dy*t};
      });
      // Keep numeric order and one row, including tied values. Packing affects
      // cards only; anchors retain the actual numeric spacing.
      display=pixels.map(p=>({...p}));
      const order=values.map((value,i)=>i).sort((a,b)=>values[a]-values[b] || a-b);
      const gap=Math.min((cardWidth*.85+10)/Math.max(1e-9,Math.abs(ux)),(cardHeight*.85+10)/Math.max(1e-9,Math.abs(uy)));
      const ideal=values.map(value=>(high===low ? .5 : (value-low)/(high-low))*length),packed=ideal.slice();
      for(let j=1;j<n;j++) packed[order[j]]=Math.max(packed[order[j]],packed[order[j-1]]+gap);
      const shift=packed.reduce((sum,p,i)=>sum+p-ideal[i],0)/n;
      display.forEach((p,i)=>{p.x+=(packed[i]-ideal[i]-shift)*ux;p.y+=(packed[i]-ideal[i]-shift)*uy;});
      // Personal influence bends the numeric layout toward magnets instead of
      // switching back to a separately clustered UMAP projection.
      pixels.forEach((p,i)=>{
        const personal=targets[i] ? (weights.personal||0)*(targets[i].strength ?? 1) : 0;
        const pull=personal ? personal/(personal+computationalWeight) : 0;
        if(!pull)return;
        const target={x:targets[i].x*width,y:targets[i].y*height};
        for(const point of [p,display[i]]) {
          point.x=point.x*(1-pull)+target.x*pull;
          point.y=point.y*(1-pull)+target.y*pull;
        }
      });
      display=separatePosters(display,cardWidth,cardHeight);
    } else display=separatePosters(pixels,cardWidth,cardHeight);
    return {positions:percent(display),anchors:percent(pixels),projection:points,anchorPixels:pixels,distances,axisSource,axis,axes:axis?[axis]:[]};
  }
  const api={settings,project,layoutMovies,combineSources,alignProjection,blendProjections,separatePosters,numericSource,numericAxis};
  if(typeof module !== 'undefined' && module.exports) module.exports=api; else root.UmapLayout=api;
})(globalThis);
