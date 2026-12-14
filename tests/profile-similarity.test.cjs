const test=require('node:test'),assert=require('node:assert/strict');
const {compare}=require('../server/profile-similarity.cjs');
const p=(label,ratings,inferred=[])=>({items:['a','b'],labels:[{label,ratings,inferred}]});
test('public profile comparison respects strengths, semantic matches and coverage',()=>{
 assert.equal(compare(p('usual',[100,0]),p('usual',[100,0])).score,100);
 assert.equal(compare(p('usual',[100,0]),p('usual',[0,100])).score,0);
 assert.ok(compare(p('usual',[100,0]),p('usual',[30,0])).score<100);
 const vectors=new Map([['cozy',[1,0]],['comfortable',[.99,.01]]]);
 assert.ok(compare(p('cozy',[70,0]),p('comfortable',[70,0]),vectors).score>95);
 assert.equal(compare(p('usual',[0,70],[1]),p('usual',[0,70],[1])).score,null);
 assert.equal(compare(p('usual',[0,0]),p('usual',[0,0])).score,null);
});
test('independently named overrated magnets match semantically on shared restaurants',()=>{
 const vectors=new Map([['overrated',[1,0]],['prolly overrated',[.98,.02]],['not good / overhyped',[.9,.1]]]);
 for(const label of ['prolly overrated','not good / overhyped']) {
  const result=compare(p('overrated',[100,50]),p(label,[80,50]),vectors);
  assert.ok(result.score>80);
  assert.equal(result.semanticReady,true);
  assert.equal(compare(p('overrated',[100,0]),p(label,[0,100]),vectors).score,0);
 }
 assert.equal(compare(p('overrated',[100,0]),p('prolly overrated',[100,0])).semanticReady,true);
 assert.equal(compare(p('overrated',[100,0]),p('overrated',[100,0])).semanticReady,true);
});
test('unrelated extra perspectives do not lower agreement within a matching perspective',()=>{
 const a={items:['a','b'],labels:[{label:'overrated',ratings:[100,30],inferred:[]},{label:'dance',ratings:[70,0],inferred:[]}]};
 const b={items:['a','b'],labels:[{label:'overrated',ratings:[100,30],inferred:[]},{label:'brunch',ratings:[0,100],inferred:[]}]};
 const result=compare(a,b);assert.equal(result.sharedPerspectives,1);assert.equal(result.score,100);assert.equal(result.matches[0].leftLabel,'overrated');
 assert.equal(compare(p('dance',[100,0]),p('brunch',[100,0])).score,null);
});
test('zero agreement means actual disagreement and shared zero ratings never inflate it',()=>{
 const a={items:['a','b','c','d'],labels:[{label:'usual',ratings:[100,0,0,0],inferred:[]}]};
 const b={items:['a','b','c','d'],labels:[{label:'usual',ratings:[0,100,0,0],inferred:[]}]};
 const result=compare(a,b);assert.equal(result.sharedPerspectives,1);assert.equal(result.score,0);assert.equal(result.comparedItems,2);
 assert.equal(compare(p('usual',[0,0]),p('usual',[0,0])).sharedPerspectives,0);
});
test('matches are one-to-one, symmetric, and selected by meaning rather than rating agreement',()=>{
 const vectors=new Map([['cozy',[1,0]],['comfortable',[.99,.01]],['comfort',[.98,.02]]]);
 const a={items:['a','b'],labels:[{label:'cozy',ratings:[100,0],inferred:[]},{label:'comfort',ratings:[0,100],inferred:[]}]},b=p('comfortable',[0,100]);
 const ab=compare(a,b,vectors),ba=compare(b,a,vectors);assert.equal(ab.sharedPerspectives,1);assert.equal(ab.score,ba.score);assert.equal(ab.score,0,'closest meaning wins even when its ratings differ');
 assert.equal(compare(p('usual',[100,0],[0]),p('usual',[100,0])).score,null);
});
test('not-yet-visited synonyms count as one shared perspective without embeddings',()=>{
 for(const label of ['havent gone',"haven't been",'haven’t been','never been','not been','never tried','have not tried yet']){
  const result=compare(p('never tried',[100,0]),p(label,[100,0]));
  assert.equal(result.sharedPerspectives,1,label);assert.equal(result.score,100,label);assert.equal(result.semanticReady,true,label);
 }
 const duplicate={items:['a','b'],labels:[{label:'never been',ratings:[100,0],inferred:[]},{label:'havent gone',ratings:[100,0],inferred:[]}]};
 assert.equal(compare(duplicate,duplicate).sharedPerspectives,1);
 assert.equal(compare(p('never been',[100,0]),p('never been',[0,100])).score,0);
 const {meaningKey}=require('../server/profile-similarity.cjs');
 assert.notEqual(meaningKey('never been'),meaningKey('been'));
 assert.notEqual(meaningKey('never been'),meaningKey("haven't been in years"));
 assert.notEqual(meaningKey('never been'),meaningKey("haven't been/ don't go often"));
});
test('requested overrated and fancy equivalents match without embeddings, while qualifiers stay distinct',()=>{
 const {meaningKey}=require('../server/profile-similarity.cjs');
 for(const [a,b] of [['overrated','overhyped'],['overrated','not good / overhyped'],['prolly overrated','overhyped'],['fancy','fancy expensive bougie']]){
  const result=compare(p(a,[80,0]),p(b,[80,0]));assert.equal(result.sharedPerspectives,1);assert.equal(result.score,100);assert.equal(result.semanticReady,true);
 }
 assert.notEqual(meaningKey('overrated'),meaningKey('not overrated'));
 assert.notEqual(meaningKey('fancy'),meaningKey('fancy breakfast'));
});
