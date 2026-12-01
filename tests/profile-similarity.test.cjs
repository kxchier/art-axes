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
