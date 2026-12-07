const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),{Readable}=require('node:stream');
const {createPublications}=require('../server/publications.cjs');
const snapshot={collection:'berkeley',owner:'Kate',title:'My Berkeley places',items:['A','B'],labels:[{label:'usual',ratings:[70,0],inferred:[]}]};
async function request(handler,method,suffix='',body,token){
 const req=Readable.from(body===undefined?[]:[JSON.stringify(body)]);req.method=method;req.headers={host:'localhost',...(token?{authorization:'Bearer '+token}:{})};
 let status,output;const res={writeHead(s){status=s;return this;},end(data){output=data?JSON.parse(data):null;}};
 await handler(req,res,new URL('http://localhost/api/publications'+suffix));return {status,body:output};
}
test('publishing persists across restarts, exposes public snapshots, and protects edits',async t=>{
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'art-axes-publications-'));t.after(()=>fs.rm(directory,{recursive:true,force:true}));
 const embed=async labels=>({labels,vectors:labels.map(()=>[1,0])});let handler=createPublications({directory,embed});
 const created=await request(handler,'POST','',{...snapshot,username:'kate'});assert.equal(created.status,201);assert.ok(created.body.editToken);assert.equal(created.body.editHash,undefined);
 handler=createPublications({directory,embed});
 const list=await request(handler,'GET','?user=Kate');assert.equal(list.body.publications.length,1);assert.equal(list.body.publications[0].editToken,undefined);assert.equal(list.body.publications[0].editHash,undefined);
 const id='/'+created.body.id;
 assert.equal((await request(handler,'PUT',id,snapshot)).status,403);
 assert.equal((await request(handler,'PUT',id,{...snapshot,title:'Updated'},created.body.editToken)).status,200);
 const compared=await request(handler,'POST','/compare',{snapshot:{...snapshot,owner:'Someone else'},username:'someone-else'});assert.equal(compared.body.comparisons[0].score,100);
 assert.equal((await request(handler,'DELETE',id,undefined,'bad')).status,403);
 const older=created.body,newer=await request(handler,'POST','',{...snapshot,title:'Second map',username:'kate'});
 assert.equal((await request(handler,'DELETE','/'+older.id,undefined,newer.body.editToken)).status,200);
 assert.equal((await request(handler,'GET','/'+older.id)).status,404);
 assert.equal((await request(handler,'DELETE','/'+newer.body.id,undefined,newer.body.editToken)).status,200);
 assert.equal((await request(handler,'GET')).body.publications.length,0);
});
test('publication uses signed-in name and rejects oversized payloads',async t=>{
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'art-axes-publications-'));t.after(()=>fs.rm(directory,{recursive:true,force:true}));
 const handler=createPublications({directory,embed:async()=>{}});
 const created=await request(handler,'POST','',{...snapshot,owner:'Kate Chier',username:'ignored'});
 assert.equal(created.status,201);assert.equal(created.body.username,'Kate Chier');
 assert.equal((await request(handler,'GET','?user=Kate%20Chier')).body.publications.length,1);
 assert.equal((await request(handler,'POST','',{...snapshot,username:'kate',title:'x'.repeat(260000)})).status,413);
});
test('published arrangements retain magnets, all sliders and item positions across server restarts',async t=>{
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'art-axes-arrangement-'));t.after(()=>fs.rm(directory,{recursive:true,force:true}));
 const layout={weights:{personal:23,cuisine:7,price:31,year:64,yelp:18},magnetPositions:{usual:{x:.23,y:.71}},axisPositions:{price:{low:{x:.1,y:.2},high:{x:.8,y:.3}},year:{low:{x:-.1,y:.5},high:{x:1.2,y:.4}},yelp:{low:{x:.2,y:.8},high:{x:.9,y:.7}}},itemPositions:{A:{x:1.1,y:.4}},displayPositions:{A:{x:1.1,y:.4},B:{x:.62,y:.44}},magnetCount:1,showMagnets:false,umap:{nNeighbors:5,minDist:.3,seed:43}};
 const created=await request(createPublications({directory}),'POST','',{...snapshot,layout});
 assert.equal(created.status,201);
 const reopened=await request(createPublications({directory}),'GET','/'+created.body.id);
 assert.equal(reopened.status,200);
 for(const field of Object.keys(layout))assert.deepEqual(reopened.body.layout[field],layout[field],field);
});
