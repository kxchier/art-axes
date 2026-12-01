const test=require('node:test'),assert=require('node:assert/strict'),{validate}=require('../server/published-schema.cjs');
const good={collection:'berkeley',owner:'Kate',title:'My places',items:['a','b'],labels:[{label:'usual',ratings:[70,0],inferred:[]}],secret:'discard'};
test('published snapshot validates bounded input and excludes private session fields',()=>{
 const result=validate(good);assert.equal(result.secret,undefined);
 assert.throws(()=>validate({...good,labels:[{label:'x',ratings:[101,0]}]}));
 assert.throws(()=>validate({...good,items:['a','a']}));
 assert.throws(()=>validate({...good,labels:[]}));
 assert.throws(()=>validate({...good,collection:'arbitrary'}));
});
