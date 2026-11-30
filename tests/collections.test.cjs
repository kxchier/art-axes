const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const {chooseId,storageKey}=require('../dist/collections.js');
const files=['films.js','synopsis-scores.js','media-scores.js','books.js','books-synopsis-scores.js','books-media-scores.js','collections.js'];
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
