const test=require('node:test'),assert=require('node:assert/strict'),{validate}=require('../server/published-schema.cjs');
const good={collection:'berkeley',owner:'Kate',title:'My places',items:['a','b'],labels:[{label:'usual',ratings:[70,0],inferred:[]}],secret:'discard'};
test('published snapshot validates bounded input and excludes private session fields',()=>{
 const result=validate(good);assert.equal(result.secret,undefined);
 assert.throws(()=>validate({...good,labels:[{label:'x',ratings:[101,0]}]}));
 assert.throws(()=>validate({...good,items:['a','a']}));
 assert.throws(()=>validate({...good,labels:[]}));
 assert.throws(()=>validate({...good,collection:'arbitrary'}));
 const saved=validate({...good,layout:{weights:{personal:25,secret:1},itemPositions:{a:{x:2,y:.4},nope:{x:.2,y:.2}},magnetPositions:{usual:{x:.1,y:.2}},preview:{items:[{title:'b',x:.3,y:.6}]}}});
 assert.deepEqual(saved.layout.weights,{personal:25});
 assert.deepEqual(saved.layout.itemPositions,{a:{x:2,y:.4}});
 assert.equal(saved.layout.preview.items[0].title,'b');
 assert.throws(()=>validate({...good,layout:{weights:{personal:101}}}));
});
