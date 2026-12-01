function validate(input){
 const fail=message=>{throw Object.assign(new Error(message),{status:400});};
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
 return {collection,owner,title,items,labels};
}
module.exports={validate};
