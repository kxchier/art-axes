// Local drafts and inference stay local; Community requests use the live API.
function createCommunityProxy({fetchImpl=fetch}={}){
 return async function handle(request,response,url){
  if(url.pathname!=='/api/publications'&&!url.pathname.startsWith('/api/publications/'))return false;
  const send=(status,body)=>response.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(body));
  const origin=request.headers.origin;
  if(origin&&new URL(origin).host!==request.headers.host){send(403,{error:'Use the local app’s own server.'});return true;}
  try {
   const target=new URL('https://art-axes-community.katechier.chatgpt.site');target.pathname=url.pathname;target.search=url.search;
   let body='';for await(const chunk of request){body+=chunk;if(Buffer.byteLength(body)>500000){send(413,{error:'Snapshot is too large.'});return true;}}
   const headers={'Content-Type':'application/json'};
   if(request.headers.authorization)headers.Authorization=request.headers.authorization;
   const result=await fetchImpl(target,{method:request.method,headers,...(!['GET','HEAD'].includes(request.method)&&body?{body}:{}),redirect:'manual',signal:AbortSignal.timeout(30000)});
   response.writeHead(result.status,{'Content-Type':result.headers.get('Content-Type')||'application/json','Cache-Control':'no-store'}).end(await result.text());
  }catch(error){send(502,{error:'The live Community service could not be reached. Please try again.'});}
  return true;
 };
}
module.exports={createCommunityProxy};
