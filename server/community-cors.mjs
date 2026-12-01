// GitHub Pages is the public frontend; the API is hosted separately.
const frontendOrigin='https://kxchier.github.io';
export async function withCommunityCors(request,handler){
 const origin=request.headers.get('Origin'),sameOrigin=new URL(request.url).origin;
 if(origin&&origin!==sameOrigin&&origin!==frontendOrigin)return Response.json({error:'This origin is not allowed.'},{status:403});
 const headers=new Headers({'Vary':'Origin'});
 if(origin){headers.set('Access-Control-Allow-Origin',origin);headers.set('Access-Control-Allow-Methods','GET, POST, PUT, DELETE, OPTIONS');headers.set('Access-Control-Allow-Headers','Content-Type, Authorization');headers.set('Access-Control-Max-Age','86400');}
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 const response=await handler(request);
 for(const [name,value] of headers)response.headers.set(name,value);
 return response;
}
