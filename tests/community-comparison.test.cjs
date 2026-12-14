const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {compare}=require('../hosted-community/lib/community/profile-similarity.cjs');
const PersonalSimilarity=require('../dist/personal-similarity.js');
test('community comparison sends draft label embeddings to hosted semantic comparison',()=>{
 const source=fs.readFileSync('dist/community.js','utf8');
 const vector=[1,...Array(383).fill(0)];
 const context={PersonalSimilarity,embeddings:new Map([['overrated',vector]])};
 vm.createContext(context);
 vm.runInContext(source.slice(source.indexOf(' function compareSnapshot('),source.indexOf(' function percent('))+'\nthis.snapshot=compareSnapshot;',context);
 const current=context.snapshot({name:'Jingyi',items:['a','b'],magnets:[{label:' Overrated ',ratings:[100,50],inferred:[]}]},'berkeley');
 assert.deepEqual(Array.from(current.labelVectors.overrated),vector);
 const other={items:['a','b'],labels:[{label:'prolly overrated',ratings:[100,50],inferred:[]}]};
 const vectors=new Map(Object.entries({...{'prolly overrated':vector},...current.labelVectors}));
 assert.equal(compare(current,other,vectors).score,100);
 assert.equal(compare(current,other,vectors).semanticReady,true);
});
test('community distinguishes no shared perspective from actual zero agreement',()=>{
 const source=fs.readFileSync('dist/community.js','utf8');
 const context={scores:new Map(),session:null,esc:x=>x};
 vm.createContext(context);
 vm.runInContext(source.slice(source.indexOf(' function similarityText('),source.indexOf(' function pageUrl('))+'\nthis.text=similarityText;',context);
 const publication={id:'p',username:'other'},draft={name:'kate'};
 context.scores.set('p',{score:null,sharedPerspectives:0,semanticReady:true});assert.equal(context.text(publication,draft),'no shared perspectives yet');
 context.scores.set('p',{score:0,sharedPerspectives:1,semanticReady:true});assert.equal(context.text(publication,draft),'1 shared perspective · 0% agreement');
 context.scores.set('p',{score:78,sharedPerspectives:2,semanticReady:true});assert.equal(context.text(publication,draft),'2 shared perspectives · 78% agreement');
});
