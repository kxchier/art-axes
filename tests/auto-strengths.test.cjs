const test=require('node:test'),assert=require('node:assert/strict');
const {fill}=require('../dist/auto-strengths.js');
const C=require('../dist/corrections.js');
test('AI fills all unassigned objects while preserving user examples and explicit zero',()=>{
 const items=['a','b','c','d'],vectors=new Map([['comfort',[1,0]],['a',[1,0]],['b',[.9,.1]],['c',[0,1]],['d',[.8,.2]]]);
 const m={aiAssist:true,label:'comfort',ratings:[70,0,0,0],groupMembers:[0],manualRatings:[3]};
 assert.equal(fill(m,items,vectors,x=>x),true);
 assert.equal(m.ratings[0],70);assert.equal(m.ratings[3],0);assert.ok(m.ratings[1]>m.ratings[2]);assert.deepEqual(m.inferred,[1,2]);
 C.setRating(m,1,0);fill(m,items,vectors,x=>x);
 assert.equal(m.ratings[1],0);assert.ok(!m.inferred.includes(1));
 assert.equal(fill(m,items,vectors,x=>x),false);
});
test('pending embeddings never invent ratings and renamed labels recompute only AI values',()=>{
 const m={aiAssist:true,label:'a',ratings:[70,0],groupMembers:[0]},items=['x','y'];
 assert.equal(fill(m,items,new Map(),x=>x),false);assert.deepEqual(m.ratings,[70,0]);
 const vectors=new Map([['a',[1,0]],['b',[0,1]],['x',[1,0]],['y',[0,1]]]);
 fill(m,items,vectors,x=>x);const before=m.ratings[1];m.label='b';fill(m,items,vectors,x=>x);
 assert.equal(m.ratings[0],70);assert.ok(m.ratings[1]>before);
});
test('confirming all slider values protects untouched zeros from later AI filling',()=>{
 const m={aiAssist:true,label:'comfort',ratings:[70,0,0],groupMembers:[0]};
 const draft=m.ratings.slice();draft.forEach((value,i)=>C.setRating(m,i,value));
 const vectors=new Map([['comfort',[1,0]],['a',[1,0]],['b',[1,0]],['c',[1,0]]]);
 fill(m,['a','b','c'],vectors,x=>x);
 assert.deepEqual(m.ratings,[70,0,0]);assert.deepEqual(m.inferred,[]);
 m.label='a';fill(m,['a','b','c'],vectors,x=>x);
 assert.deepEqual(m.ratings,[70,0,0]);
});

test('manual-only labels never infer values, even with all embeddings available',()=>{
 const m={label:'comfort',ratings:[70,0],groupMembers:[0]},vectors=new Map([['comfort',[1,0]],['a',[1,0]],['b',[1,0]]]);
 assert.equal(fill(m,['a','b'],vectors,x=>x),false);assert.deepEqual(m.ratings,[70,0]);
 m.aiAssist=true;assert.equal(fill(m,['a','b'],vectors,x=>x),true);assert.ok(m.ratings[1]>0);
 m.aiAssist=false;const saved=m.ratings.slice();m.label='new';fill(m,['a','b'],vectors,x=>x);assert.deepEqual(m.ratings,saved);
});
