const test=require('node:test'),assert=require('node:assert/strict'),{Readable}=require('node:stream');
const {createCommunityProxy}=require('../server/community-proxy.cjs');
async function call(handler,{path='/api/publications?collection=berkeley',method='GET',body='',headers={}}={}){
 const request=Readable.from(body?[body]:[]);request.method=method;request.headers={host:'127.0.0.1:8083',...headers};let status,result;
 const response={writeHead(s){status=s;return this;},end(value){result=value;}};
 const handled=await handler(request,response,new URL('http://127.0.0.1:8083'+path));return {handled,status,result};
}
test('localhost Community uses the live API and forwards edit tokens without local cookies',async()=>{
 const calls=[],handler=createCommunityProxy({fetchImpl:async(url,options)=>{calls.push({url:String(url),options});return Response.json({publications:[]});}});
 const result=await call(handler);assert.equal(result.status,200);assert.equal(calls[0].url,'https://art-axes-community.katechier.chatgpt.site/api/publications?collection=berkeley');
 await call(handler,{path:'/api/publications/id',method:'PUT',body:'{"title":"mine"}',headers:{authorization:'Bearer edit-token',cookie:'private-local-cookie',origin:'http://127.0.0.1:8083'}});
 assert.equal(calls[1].options.headers.Authorization,'Bearer edit-token');assert.equal(calls[1].options.headers.cookie,undefined);assert.equal(calls[1].options.headers.Origin,undefined);assert.equal(calls[1].options.body,'{"title":"mine"}');
 assert.equal((await call(handler,{path:'/api/label-embeddings'})).handled,false);
});
test('live proxy rejects foreign origins and gives a usable network error',async()=>{
 const handler=createCommunityProxy({fetchImpl:async()=>{throw new Error('offline');}});
 assert.equal((await call(handler,{headers:{origin:'https://other.example'}})).status,403);
 const result=await call(handler);assert.equal(result.status,502);assert.match(result.result,/live Community service/);
});
