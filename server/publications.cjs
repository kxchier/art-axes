const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const {validate}=require('./published-schema.cjs'),{compare,normalize}=require('./profile-similarity.cjs');
const username=value=>{if(typeof value!=='string'||!value.trim()||value.trim().length>60)throw Object.assign(new Error('Enter a name of up to 60 characters.'),{status:400});return value.trim();};
function createPublications({directory,embed}){
 let queue=Promise.resolve();
 const file=path.join(directory,'publications.json');
 async function read(){try{return JSON.parse(await fs.readFile(file,'utf8'));}catch(e){if(e.code==='ENOENT')return [];throw e;}}
 async function mutate(action){const pending=queue.then(async()=>{const records=await read(),result=action(records);await fs.mkdir(directory,{recursive:true});const temporary=file+'.'+crypto.randomUUID()+'.tmp';await fs.writeFile(temporary,JSON.stringify(records),{mode:0o600});await fs.rename(temporary,file);return result;});queue=pending.catch(()=>{});return pending;}
 const publicRecord=record=>{const {editHash,...publicData}=record;return publicData;};
 const hash=token=>crypto.createHash('sha256').update(token).digest('hex');
 return async function handle(request,response,url){
  if(url.pathname!=='/api/publications'&&!url.pathname.startsWith('/api/publications/'))return false;
  const send=(status,body)=>{response.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(body));};
  try{
   const origin=request.headers.origin;
   if(origin&&new URL(origin).host!==request.headers.host){send(403,{error:'Use this app’s own server.'});return true;}
   const suffix=url.pathname.slice('/api/publications'.length),id=suffix.startsWith('/')?suffix.slice(1):'';
   if(request.method==='GET'){
    const records=await read();
    if(id){const record=records.find(r=>r.id===id);send(record?200:404,record?publicRecord(record):{error:'Publication not found.'});}
    else {const user=url.searchParams.get('user'),collection=url.searchParams.get('collection');send(200,{publications:records.filter(r=>(!user||r.username===user)&&(!collection||r.collection===collection)).sort((a,b)=>b.updated.localeCompare(a.updated)).slice(0,100).map(publicRecord)});}
    return true;
   }
   if(!['POST','PUT','DELETE'].includes(request.method)){send(405,{error:'Method not supported.'});return true;}
   let body='';for await(const chunk of request){body+=chunk;if(Buffer.byteLength(body)>250000){send(413,{error:'Snapshot is too large.'});return true;}}
   let input;try{input=body?JSON.parse(body):{};}catch{send(400,{error:'Invalid JSON.'});return true;}
   if(id==='compare'&&request.method==='POST'){
    const current=validate(input.snapshot),records=(await read()).filter(r=>r.collection===current.collection&&r.username!==username(current.owner));
    const labels=[...new Set([current,...records].flatMap(p=>p.labels.map(l=>normalize(l.label))))];
    if(labels.length>450){send(400,{error:'Too many labels to compare at once.'});return true;}
    const embedded=await embed(labels),vectors=new Map(embedded.labels.map((label,i)=>[label,embedded.vectors[i]]));
    send(200,{comparisons:records.map(record=>({id:record.id,username:record.username,owner:record.owner,title:record.title,...compare(current,record,vectors)})).sort((a,b)=>(b.score??-1)-(a.score??-1))});return true;
   }
   const token=request.headers.authorization?.replace(/^Bearer /,'');
   if(id){
    const result=await mutate(records=>{
     const index=records.findIndex(r=>r.id===id);if(index<0)throw Object.assign(new Error('Publication not found.'),{status:404});
     const tokenHash=token?hash(token):'';
     const ownerName=String(records[index].username||'').toLocaleLowerCase();
     const ownsOne=records.some(record=>String(record.username||'').toLocaleLowerCase()===ownerName&&record.editHash===tokenHash);
     if(!ownsOne)throw Object.assign(new Error('This browser does not own that publication.'),{status:403});
     if(request.method==='DELETE'){records.splice(index,1);return {deleted:true};}
     if(request.method!=='PUT')throw Object.assign(new Error('Use PUT to update.'),{status:405});
     records[index]={...records[index],...validate(input),username:username(input.owner),updated:new Date().toISOString()};return publicRecord(records[index]);
    });send(200,result);return true;
   }
   if(request.method!=='POST'){send(405,{error:'Use POST to publish.'});return true;}
   const snapshot=validate(input),user=username(snapshot.owner),editToken=crypto.randomBytes(32).toString('hex');
   const record={...snapshot,id:crypto.randomUUID(),username:user,updated:new Date().toISOString(),editHash:hash(editToken)};
   await mutate(records=>{records.push(record);});send(201,{...publicRecord(record),editToken});
  }catch(error){send(error.status||500,{error:error.status?error.message:'The backend could not complete this request.'});console.error('Publications:',error.message);}
  return true;
 };
}
module.exports={createPublications,username};
