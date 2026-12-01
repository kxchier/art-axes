const test=require('node:test'),assert=require('node:assert/strict');
test('GitHub Pages can preflight and use the backend without allowing unrelated origins',async()=>{
 const {withCommunityCors}=await import('../server/community-cors.mjs');
 const handler=async()=>Response.json({publications:[]});
 const url='https://art-axes-community.katechier.chatgpt.site/api/publications';
 const preflight=await withCommunityCors(new Request(url,{method:'OPTIONS',headers:{Origin:'https://kxchier.github.io','Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization,content-type'}}),handler);
 assert.equal(preflight.status,204);assert.equal(preflight.headers.get('Access-Control-Allow-Origin'),'https://kxchier.github.io');assert.match(preflight.headers.get('Access-Control-Allow-Headers'),/Authorization/);
 const response=await withCommunityCors(new Request(url,{headers:{Origin:'https://kxchier.github.io'}}),handler);
 assert.deepEqual(await response.json(),{publications:[]});assert.equal(response.headers.get('Access-Control-Allow-Origin'),'https://kxchier.github.io');
 assert.equal((await withCommunityCors(new Request(url,{headers:{Origin:'https://other.example'}}),handler)).status,403);
});
