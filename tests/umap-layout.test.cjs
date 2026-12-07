const test = require('node:test'), assert = require('node:assert/strict');
const vm = require('node:vm'), fs = require('node:fs');
const U = require('../dist/umap-layout.js');
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync('dist/synopsis-scores.js','utf8')+'\nglobalThis.scores=synopsisData.scores;',ctx);
const scores = ctx.scores;
const args = { metadata:scores, synopsis:scores, weights:{personal:0,metadata:0,synopsis:100}, targets:scores.map(()=>null) };
test('UMAP is finite and repeatable, with dataset-safe settings', () => {
  assert.deepEqual(U.settings({nNeighbors:100,minDist:2}),{nNeighbors:9,minDist:.99,seed:42});
  assert.deepEqual(U.settings({nNeighbors:-3,minDist:-1}),{nNeighbors:2,minDist:0,seed:42});
  const a=U.layoutMovies(args), b=U.layoutMovies(args);
  assert.deepEqual(a.projection,b.projection);
  assert.ok(a.positions.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
});
test('neighborhood, packing and seed controls each change the projection', () => {
  const a=U.layoutMovies(args).projection;
  for(const umap of [{nNeighbors:8},{minDist:.8},{seed:43}]) assert.notDeepEqual(a,U.layoutMovies({...args,umap}).projection);
});
test('UMAP uses relative source weights and keeps projection independent of viewport', () => {
  const a=U.layoutMovies({...args,width:700,height:600});
  const b=U.layoutMovies({...args,width:1400,height:900,weights:{personal:0,metadata:0,synopsis:10}});
  assert.deepEqual(a.projection,b.projection);
});
test('personal ratings blend from UMAP to magnets; personal-only reaches target', () => {
  const target={x:.1,y:.2,strength:1};
  const weak=U.layoutMovies({...args,weights:{personal:60,metadata:0,synopsis:40},targets:scores.map(()=>({...target,strength:.1}))});
  const strong=U.layoutMovies({...args,weights:{personal:60,metadata:0,synopsis:40},targets:scores.map(()=>target)});
  const distance=p=>Math.hypot(p.x-.1*1180,p.y-.2*793);
  assert.ok(distance(strong.anchorPixels[0]) < distance(weak.anchorPixels[0]));
  const personal=U.layoutMovies({...args,weights:{personal:100,metadata:0,synopsis:0},targets:scores.map(()=>target)});
  assert.ok(personal.anchors.every(p=>Math.abs(p.x-10)<1e-9 && Math.abs(p.y-20)<1e-9));
  const empty=U.layoutMovies({...args,weights:{personal:0,metadata:0,synopsis:0}});
  assert.ok(empty.positions.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
});
test('identical inputs remain finite at control extremes', () => {
 const same=scores.map(()=>scores.map(()=>1));
 for(const nNeighbors of [2,9]) for(const minDist of [0,.99]) assert.ok(U.layoutMovies({...args,synopsis:same,umap:{nNeighbors,minDist}}).positions.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
});
test('alignment removes arbitrary rotations and reflections without changing shape',()=>{
 const reference=[{x:-2,y:1},{x:1,y:3},{x:3,y:-2},{x:-1,y:-2}];
 const transformed=reference.map(p=>({x:10-p.y*4,y:20-p.x*4}));
 const aligned=U.alignProjection(transformed,reference),identity=U.alignProjection(reference,reference);
 aligned.forEach((p,i)=>assert.ok(Math.hypot(p.x-identity[i].x,p.y-identity[i].y)<1e-10));
});
test('source sliders blend continuously in a fixed coordinate frame',()=>{
 const fs=require('node:fs'),vm=require('node:vm'),context={};
 vm.runInNewContext(fs.readFileSync('dist/media-scores.js','utf8')+'\nthis.media=mediaData.sources;',context);
 const scoreMatrices=Object.fromEntries(Object.entries(context.media).map(([key,v])=>[key,v.scores]));
 const layout=value=>U.layoutMovies({...args,scoreMatrices,weights:{personal:0,metadata:0,synopsis:100-value,title:value,visual:0,clip:0}});
 const a=layout(20),b=layout(40),c=layout(60);
 b.anchorPixels.forEach((p,i)=>assert.ok(Math.hypot(p.x-(a.anchorPixels[i].x+c.anchorPixels[i].x)/2,p.y-(a.anchorPixels[i].y+c.anchorPixels[i].y)/2)<1e-8));
 // Returning a slider to a prior setting restores the same map, regardless of path.
 assert.deepEqual(layout(20),a);
 for(const key of ['title','visual','clip']) {
  let previous;
  for(let value=0;value<=100;value++) {
   const r=U.layoutMovies({...args,scoreMatrices,weights:{personal:0,metadata:15,synopsis:25,title:0,visual:0,clip:0,[key]:value}});
   if(previous)r.anchorPixels.forEach((p,i)=>assert.ok(Math.hypot(p.x-previous[i].x,p.y-previous[i].y)<20,`${key} jumped at ${value}`));
   previous=r.anchorPixels;
  }
 }
});
test('poster spacing allows slight overlap while keeping posters readable',()=>{
 const separated=[{x:0,y:0},{x:200,y:0},{x:0,y:300},{x:200,y:300}];
 const reversed=separated.slice().reverse();
 assert.deepEqual(U.separatePosters(separated,78,150),separated);
 assert.deepEqual(U.separatePosters(reversed,78,150),reversed);
 const a=U.separatePosters(Array.from({length:4},()=>({x:100,y:100})),78,150);
 for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++)assert.ok(Math.abs(a[i].x-a[j].x)>=78*.85+10-1e-4 || Math.abs(a[i].y-a[j].y)>=150*.85+10-1e-4);
 assert.ok(new Set(a.map(p=>JSON.stringify(p))).size>1);
});
test('changing the dominant source visibly rearranges displayed posters',()=>{
 const context={};
 vm.runInNewContext(fs.readFileSync('dist/media-scores.js','utf8')+'\nthis.media=mediaData.sources;',context);
 const scoreMatrices=Object.fromEntries(Object.entries(context.media).map(([key,v])=>[key,v.scores]));
 const base=U.layoutMovies({...args,scoreMatrices});
 for(const key of ['title','visual','clip']) {
   const different=U.layoutMovies({...args,scoreMatrices,weights:{personal:0,metadata:0,synopsis:0,[key]:100}});
   const movement=different.positions.map((p,i)=>Math.hypot((p.x-base.positions[i].x)*11.8,(p.y-base.positions[i].y)*7.93));
   assert.ok(movement.reduce((a,b)=>a+b,0)/movement.length>100,`${key} should make a visible difference`);
 }
});
test('single restaurant numeric sources stay ordered in one row, including ties',()=>{
 const context={};
 vm.runInNewContext(fs.readFileSync('dist/restaurants.js','utf8')+'\nthis.items=berkeleyRestaurants;this.matrices=RestaurantCollection.matrices();',context);
 const numericValues=Object.fromEntries(['price','year','yelp'].map(key=>[key,Array.from(context.items,item=>key==='yelp'?item.yelpRating:item[key])]));
 const input={metadata:context.matrices.cuisine,synopsis:context.matrices.cuisine,scoreMatrices:context.matrices,numericValues,targets:context.items.map(()=>null)};
 for(const key of ['price','year','yelp']) {
  const result=U.layoutMovies({...input,weights:{personal:0,[key]:41}});
  assert.equal(result.axisSource,key);
  assert.equal(new Set(result.positions.map(p=>p.y)).size,1);
  const order=numericValues[key].map((_,i)=>i).sort((a,b)=>numericValues[key][a]-numericValues[key][b] || a-b);
  order.slice(1).forEach((i,j)=>assert.ok(result.positions[i].x>result.positions[order[j]].x));
  assert.deepEqual(result.positions,U.layoutMovies({...input,weights:{personal:0,[key]:100}}).positions);
  const equal=U.layoutMovies({...input,numericValues:{[key]:numericValues[key].map(()=>1)},weights:{[key]:100}});
  assert.ok(equal.positions.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
  assert.equal(new Set(equal.positions.map(p=>p.y)).size,1);
 }
 for(const weights of [{year:50,yelp:50},{cuisine:100},{}]) {
  const result=U.layoutMovies({...input,weights});
  assert.equal(result.axisSource,null);
  assert.ok(result.positions.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
 }
});
test('numeric axis endpoints rotate and stretch anchors while packing keeps numeric order',()=>{
 const values=[4,1,3,3,2],matrix=values.map(a=>values.map(b=>1-Math.abs(a-b)/4));
 for(const ends of [{low:{x:.1,y:.8},high:{x:.9,y:.2}},{low:{x:.5,y:.9},high:{x:.5,y:.1}},{low:{x:.9,y:.5},high:{x:.1,y:.5}}]) {
  const result=U.layoutMovies({synopsis:matrix,scoreMatrices:{year:matrix},numericValues:{year:values},axisPositions:{year:ends},weights:{year:100},targets:values.map(()=>null)});
  assert.deepEqual(result.axis.low,ends.low);
  const dx=(ends.high.x-ends.low.x)*1180,dy=(ends.high.y-ends.low.y)*793,length=Math.hypot(dx,dy);
  const along=p=>(p.x*11.8*dx+p.y*7.93*dy)/length;
  const order=values.map((_,i)=>i).sort((a,b)=>values[a]-values[b] || a-b);
  order.slice(1).forEach((i,j)=>assert.ok(along(result.positions[i])>along(result.positions[order[j]])));
  const a=result.anchorPixels[1],b=result.anchorPixels[0];
  assert.ok(Math.hypot(a.x-ends.low.x*1180,a.y-ends.low.y*793)<1e-8);
  assert.ok(Math.hypot(b.x-ends.high.x*1180,b.y-ends.high.y*793)<1e-8);
  assert.ok(Math.abs(b.x-a.x-dx)<1e-8&&Math.abs(b.y-a.y-dy)<1e-8);
 }
 assert.deepEqual(U.numericAxis({low:{x:1,y:1},high:{x:1,y:1}}),U.numericAxis());
});
test('personal influence blends smoothly from numeric axes without UMAP clusters',()=>{
 const values=[1966,1971,1985,1997,2012,2017,2024];
 const matrix=values.map(a=>values.map(b=>Math.max(0,1-Math.abs(a-b)/60)));
 for(const key of ['year','yelp','price']) {
  const targets=values.map((_,i)=>i===0?null:{x:.3,y:.2,strength:i===1?.1:1});
  const input={synopsis:matrix,scoreMatrices:{[key]:matrix},numericValues:{[key]:values},targets};
  const base=U.layoutMovies({...input,weights:{[key]:60,personal:0}});
  for(const personal of [.001,1,10,40,100]) {
   const result=U.layoutMovies({...input,weights:{[key]:60,personal}});
   assert.equal(result.axisSource,key);
   assert.deepEqual(result.axis,base.axis);
   assert.deepEqual(result.projection,base.projection);
   result.anchorPixels.forEach((p,i)=>{
    const pull=targets[i]?personal*targets[i].strength/(60+personal*targets[i].strength):0;
    const expected=targets[i]?{x:base.anchorPixels[i].x*(1-pull)+targets[i].x*1180*pull,y:base.anchorPixels[i].y*(1-pull)+targets[i].y*793*pull}:base.anchorPixels[i];
    assert.ok(Math.hypot(p.x-expected.x,p.y-expected.y)<1e-8);
   });
   if(personal===.001)result.positions.forEach((p,i)=>assert.ok(Math.hypot((p.x-base.positions[i].x)*11.8,(p.y-base.positions[i].y)*7.93)<1));
  }
  assert.equal(U.layoutMovies({...input,weights:{personal:100}}).axisSource,null);
 }
});
test('all active numeric magnet pairs contribute independently to mixed layouts',()=>{
 const values=[1,2,3,4],matrix=values.map(a=>values.map(b=>1-Math.abs(a-b)/4));
 const input={synopsis:matrix,scoreMatrices:{year:matrix,price:matrix,yelp:matrix,cuisine:matrix},numericValues:{year:values,price:values.slice().reverse(),yelp:[2,4,1,3]},weights:{year:50,price:25,yelp:10,cuisine:15,personal:10},targets:values.map(()=>({x:.5,y:.4,strength:1}))};
 const base=U.layoutMovies(input);
 assert.deepEqual(base.axes.map(axis=>axis.source).sort(),['price','year','yelp']);
 assert.equal(new Set(base.axes.map(axis=>axis.low.y)).size,3);
 for(const source of ['year','price','yelp']) {
  const axis=base.axes.find(axis=>axis.source===source);
  const moved=U.layoutMovies({...input,axisPositions:{[source]:{low:axis.low,high:{x:axis.high.x,y:axis.high.y+.05}}}});
  assert.ok(moved.anchorPixels.some((p,i)=>Math.hypot(p.x-base.anchorPixels[i].x,p.y-base.anchorPixels[i].y)>1));
  assert.equal(U.layoutMovies({...input,weights:{...input.weights,[source]:0}}).axes.some(axis=>axis.source===source),false);
 }
 const low=U.layoutMovies({...input,weights:{...input.weights,price:.001}}),off=U.layoutMovies({...input,weights:{...input.weights,price:0}});
 low.anchorPixels.forEach((p,i)=>assert.ok(Math.hypot(p.x-off.anchorPixels[i].x,p.y-off.anchorPixels[i].y)<1));
});
