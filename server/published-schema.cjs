const fail=message=>{throw Object.assign(new Error(message),{status:400});};
function validate(input){
 if(!input||typeof input!=='object')fail('Expected a collection snapshot.');
 const text=(value,max,name)=>{if(typeof value!=='string'||!value.trim()||value.length>max)fail(`Invalid ${name}.`);return value.trim();};
 const collection=text(input.collection,60,'collection');
 if(!['ghibli','english','berkeley'].includes(collection))fail('Unknown collection.');
 const owner=text(input.owner,60,'display name'),title=text(input.title,100,'title');
 if(!Array.isArray(input.items)||input.items.length<2||input.items.length>100)fail('Invalid object list.');
 const items=input.items.map(item=>text(item,160,'object title'));
 if(new Set(items).size!==items.length)fail('Object titles must be unique.');
 if(!Array.isArray(input.labels)||input.labels.length<1||input.labels.length>100)fail('Add at least one label (maximum 100).');
 const labels=input.labels.map(entry=>{
  const label=text(entry.label,100,'label');
  if(!Array.isArray(entry.ratings)||entry.ratings.length!==items.length||entry.ratings.some(n=>!Number.isInteger(n)||n<0||n>100))fail('Strengths must be integers from 0 to 100 for every object.');
  const inferred=Array.isArray(entry.inferred)?[...new Set(entry.inferred)]:[];
  if(inferred.some(i=>!Number.isInteger(i)||i<0||i>=items.length))fail('Invalid estimate provenance.');
  return {label,ratings:entry.ratings.slice(),inferred};
 });
 if(new Set(labels.map(l=>l.label.toLocaleLowerCase())).size!==labels.length)fail('Label names must be unique.');
 const layout=layoutOf(input.layout,items,new Set(labels.map(l=>l.label)));
 return layout?{collection,owner,title,items,labels,layout}:{collection,owner,title,items,labels};
}
function point(value){
 if(!value||typeof value!=='object')return null;
 const x=Number(value.x),y=Number(value.y);
 if(!Number.isFinite(x)||!Number.isFinite(y))return null;
 return {x:Math.max(-20,Math.min(20,Math.round(x*1000)/1000)),y:Math.max(-20,Math.min(20,Math.round(y*1000)/1000))};
}
function layoutOf(raw,items,labelNames){
 if(raw==null)return undefined;
 if(typeof raw!=='object'||Array.isArray(raw))fail('Invalid map layout.');
 const weights={};
 if(raw.weights&&typeof raw.weights==='object')for(const [key,value] of Object.entries(raw.weights)){
  if(!['personal','metadata','synopsis','title','visual','clip','cuisine','price','year','yelp'].includes(key))continue;
  const n=Number(value);if(!Number.isInteger(n)||n<0||n>100)fail('Influence sliders must be integers from 0 to 100.');
  weights[key]=n;
 }
 const placed=(source,allow)=>Object.fromEntries(Object.entries(source&&typeof source==='object'?source:{}).flatMap(([name,value])=>{
  if(typeof name!=='string'||name.length>160||(allow&&!allow(name)))return [];
  const p=point(value);return p?[[name,p]]:[];
 }));
 const previewList=(entries,field)=>{
  if(!Array.isArray(entries))return [];
  return entries.slice(0,100).flatMap(entry=>{
   const name=typeof entry?.[field]==='string'?entry[field].trim():'';
   const p=point(entry);
   return name&&name.length<=160&&p?[{[field]:name,...p}]:[];
  });
 };
 const groups=(value,min)=>Array.isArray(value)?value.slice(0,40).filter(group=>Array.isArray(group)&&group.length>=min&&group.length<=20&&group.every(label=>typeof label==='string'&&label.trim()&&label.length<=100)).map(group=>group.map(label=>label.trim())):[];
 const umap={};
 if(raw.umap&&typeof raw.umap==='object'){
  if(Number.isInteger(raw.umap.nNeighbors)&&raw.umap.nNeighbors>=2&&raw.umap.nNeighbors<=30)umap.nNeighbors=raw.umap.nNeighbors;
  if(Number.isFinite(raw.umap.minDist)&&raw.umap.minDist>=0&&raw.umap.minDist<=1)umap.minDist=Math.round(raw.umap.minDist*100)/100;
  if(Number.isInteger(raw.umap.seed)&&raw.umap.seed>=0&&raw.umap.seed<=4294967295)umap.seed=raw.umap.seed;
 }
 const yelpRatings={};
 if(raw.yelpRatings&&typeof raw.yelpRatings==='object')for(const [title,rating] of Object.entries(raw.yelpRatings)){
  if(!items.includes(title))continue;
  const value=Number(rating?.value??rating);
  if(Number.isFinite(value)&&value>=1&&value<=5)yelpRatings[title]={value:Math.round(value*10)/10};
 }
 const axisPositions={};
 for(const key of ['price','year','yelp']) {
  const low=point(raw.axisPositions?.[key]?.low),high=point(raw.axisPositions?.[key]?.high);
  if(low&&high)axisPositions[key]={low,high};
 }
 return {
  weights,magnetPositions:placed(raw.magnetPositions,name=>labelNames.has(name)||name.length<=100),itemPositions:placed(raw.itemPositions,name=>items.includes(name)),
  displayPositions:placed(raw.displayPositions,name=>items.includes(name)),axisPositions,
  preview:{items:previewList(raw.preview?.items,'title').filter(item=>items.includes(item.title)),magnets:previewList(raw.preview?.magnets,'label')},
  magnetCount:Number.isInteger(raw.magnetCount)&&raw.magnetCount>0&&raw.magnetCount<=100?raw.magnetCount:null,
  showMagnets:raw.showMagnets!==false,umap,themeSeparations:groups(raw.themeSeparations,2),themeMerges:groups(raw.themeMerges,2),yelpRatings
 };
}
module.exports={validate};
