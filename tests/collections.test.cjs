const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const {chooseId,storageKey}=require('../dist/collections.js');
const files=['films.js','synopsis-scores.js','media-scores.js','books.js','books-synopsis-scores.js','books-media-scores.js','restaurants.js','collections.js'];
function collection(search,saved){
 const memory=new Map(saved?[['art-axes-active-collection',saved]]:[]);
 const context=vm.createContext({window:{},URLSearchParams,location:{search},localStorage:{getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)}});
 vm.runInContext(files.map(f=>fs.readFileSync('dist/'+f,'utf8')).join('\n')+'\nglobalThis.selected={activeCollection,films,synopsisData,mediaData};',context);
 return context.selected;
}
test('collection selection validates IDs and keeps existing film storage namespace',()=>{
 assert.equal(chooseId('english','ghibli',['ghibli','english']),'english');
 assert.equal(chooseId('bad','english',['ghibli','english']),'english');
 assert.equal(chooseId('bad','bad',['ghibli','english']),'ghibli');
 assert.equal(storageKey('ghibli'),'art-axes-film-sessions-v3');
 assert.notEqual(storageKey('english'),storageKey('ghibli'));
});
test('both collections load their own items, summaries, images and all similarity matrices',()=>{
 for(const id of ['ghibli','english']){
  const {activeCollection,films,synopsisData,mediaData}=collection('?collection='+id);
  assert.equal(activeCollection.id,id);assert.equal(films.length,10);
  assert.equal(synopsisData.scores.length,10);
  films.forEach((item,i)=>{
   assert.equal(synopsisData.inputs[i],item.synopsis);
   assert.equal(mediaData.filmTitles[i],item.title);
   assert.equal(mediaData.posterHashes[i],crypto.createHash('sha256').update(fs.readFileSync('dist/'+item.poster)).digest('hex'));
  });
  for(const matrix of [synopsisData.scores,...Object.values(mediaData.sources).map(v=>v.scores)]){
   assert.equal(matrix.length,10);
   matrix.forEach((row,i)=>{assert.equal(row.length,10);assert.ok(Math.abs(row[i]-1)<1e-5);row.forEach((score,j)=>{assert.ok(Number.isFinite(score)&&score>=0&&score<=1);assert.ok(Math.abs(score-matrix[j][i])<1e-10);});});
  }
 }
});
test('English collection has all requested books and uses author/publication metadata',()=>{
 const {activeCollection,films}=collection('?collection=english');
 assert.equal(activeCollection.creatorWord,'author');assert.equal(activeCollection.imageWord,'cover');
 for(const title of ['To Kill a Mockingbird','The Great Gatsby','Lord of the Flies','1984','Animal Farm','Romeo and Juliet','Of Mice and Men','Pride and Prejudice','Macbeth','Fahrenheit 451'])assert.ok(films.some(f=>f.title===title));
 assert.ok(films.every(f=>typeof f.author==='string'&&Number.isInteger(f.year)&&f.isbn.length===13));
 assert.equal(collection('','english').activeCollection.id,'english');
});

test('Berkeley restaurant sources stay finite and each influence changes distances',()=>{
 const {films}=collection('?collection=berkeley');assert.equal(films.length,13);
 const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('dist/restaurants.js','utf8')+'\nglobalThis.api=RestaurantCollection;globalThis.items=berkeleyRestaurants;',ctx);
 const {api,items}=ctx, U=require('../dist/umap-layout.js');
 assert.equal(api.hasRatings(),true);assert.equal(items.find(x=>x.title==='Mezzo').yelpRating,4.2);assert.equal(api.score('year',items[0],{...items[4],year:null}),null);
 const ratings=Object.fromEntries(items.map((x,i)=>[x.title,{value:1+i/3}]));assert.equal(api.hasRatings(ratings),true);
 const matrices=api.matrices(ratings),distances=[];
 for(const key of ['cuisine','price','year','yelp']){
  const result=U.layoutMovies({synopsis:matrices.cuisine,scoreMatrices:matrices,weights:{[key]:100},targets:items.map(()=>null)});
  assert.ok(result.positions.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
  distances.push(JSON.stringify(result.distances));
 }
 assert.equal(new Set(distances).size,4);
 for(const item of items)assert.ok(fs.existsSync('dist/'+item.poster));
});
test('pair selector covers every distinct pair for odd and even collections',()=>{
 const app=fs.readFileSync('dist/app.js','utf8'),fn=app.slice(app.indexOf('function makePairs()'),app.indexOf('const pairs = makePairs();'));
 for(const n of [10,13,15]) {
  const ctx=vm.createContext({films:Array(n).fill({})});vm.runInContext(fn+'\nglobalThis.pairs=makePairs();',ctx);
  assert.equal(ctx.pairs.length,n*(n-1)/2);
  assert.ok(ctx.pairs.every(([a,b])=>a!==b));
  assert.equal(new Set(ctx.pairs.map(pair=>[...pair].sort((a,b)=>a-b).join('-'))).size,ctx.pairs.length);
 }
});
