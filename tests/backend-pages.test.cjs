const test=require('node:test'),assert=require('node:assert/strict');
test('backend redirects every frontend URL to GitHub while preserving Community APIs',async()=>{
 const {redirectBackendPage}=await import('../server/backend-pages.mjs');
 for(const path of ['/','/app?collection=berkeley','/app.html?user=Kate%20Chier','/app.js','/restaurants/0.png']){
  const request=new Request('https://art-axes-community.katechier.chatgpt.site'+path),response=redirectBackendPage(request);
  assert.equal(response.status,302);
  const target=new URL(response.headers.get('location'));
  assert.equal(target.origin,'https://kxchier.github.io');assert.equal(target.pathname,'/art-axes/');assert.equal(target.search,new URL(request.url).search);
 }
 for(const path of ['/api/publications','/api/publications/compare','/api/publications/abc'])assert.equal(redirectBackendPage(new Request('https://backend.example'+path)),null);
});
