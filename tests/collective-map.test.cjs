const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../dist/collective-map.js');
const items=[{title:'Imm Thai'},{title:'Freshroll'}];
const pub=(username,labels,updated='2026-12-14')=>({username,collection:'berkeley',items:items.map(i=>i.title),labels,updated});
test('averages matching labels equally per person, preserves zero and excludes inferred or absent ratings',()=>{
 const result=C.aggregate([pub('a',[{label:'Comfort',ratings:[100,0]}]),pub('b',[{label:' comfort ',ratings:[0,80],inferred:[1]},{label:'Dance',ratings:[50,20]}])],items);
 const comfort=result.labels.find(l=>l.key==='comfort');
 assert.deepEqual(comfort.means,[50,0]);assert.equal(comfort.ratings[1].length,1);
 assert.deepEqual(result.labels.find(l=>l.key==='dance').means,[50,20]);
});
test('latest snapshot per owner wins, other collections excluded, item order respected',()=>{
 const fresh=pub('A',[{label:'x',ratings:[70,20]}],'2026-12-15');fresh.items=['Freshroll','Imm Thai'];
 const result=C.aggregate([pub('a',[{label:'old',ratings:[100,100]}]),fresh,{...pub('b',[]),collection:'english'}],items);
 assert.equal(result.people.length,1);assert.equal(result.labels.length,1);assert.deepEqual(result.labels[0].means,[20,70]);
});
test('duplicate labels within one publication count once per person and missing is not zero',()=>{
 const result=C.aggregate([pub('a',[{label:'x',ratings:[100]},{label:'X',ratings:[0]}]),pub('b',[{label:'x',ratings:[100,40]}])],items);
 assert.deepEqual(result.labels[0].means,[75,40]);assert.equal(result.labels[0].ratings[0].length,2);
});
test('layout is deterministic, finite, bounded, and connects only positive human strengths',()=>{
 const data=C.aggregate([pub('a',[{label:'Comfort',ratings:[100,0]},{label:'AI only',ratings:[90,20],inferred:[0,1]}])],items);
 const graph=C.layout(data);assert.deepEqual(graph,C.layout(data));assert.equal(graph.edges.length,1);
 for(const node of graph.nodes){assert.ok(Number.isFinite(node.x)&&Number.isFinite(node.y));assert.ok(node.x>=110&&node.x<=1690);}
 assert.equal(C.layout(C.aggregate([],items)).edges.length,0);
});
test('semantic merging requires all pairs to meet the threshold and retains original ratings',()=>{
 const data=C.aggregate([pub('a',[{label:'x',ratings:[100,0]},{label:'y',ratings:[0,40]}]),pub('b',[{label:'y',ratings:[100,80]},{label:'z',ratings:[30,20]}])],items);
 const vectors={x:[1,0],y:[.9,.436],z:[.62,.785]};
 const grouped=C.condense(data,vectors,.8);
 assert.equal(grouped.labels.length,2,'no transitive chaining from x through y to z');
 const merged=grouped.labels.find(l=>l.members.length===2);
 assert.equal(merged.ratings[0].find(r=>r.owner==='a').originals.length,2);
 assert.equal(merged.means[0],75,'one vote per person even with multiple grouped labels');
 assert.equal(C.condense(data,{},.8).labels.length,3,'missing vectors never trigger a merge');
 assert.equal(C.condense(data,vectors,.99).labels.length,3);
});
test('spatial layout keeps semantically related labels nearer than unrelated labels',()=>{
 const data=C.aggregate([pub('a',[{label:'comfort',ratings:[0,0]},{label:'cozy',ratings:[0,0]},{label:'expensive',ratings:[0,0]}])],items);
 const grouped=C.condense(data,{comfort:[1,0],cozy:[.98,.2],expensive:[0,1]},1.01);
 const graph=C.layout(grouped),get=label=>graph.nodes.find(n=>n.kind==='label'&&n.label===label);
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 assert.ok(distance(get('comfort'),get('cozy'))<distance(get('comfort'),get('expensive')));
 for(const node of graph.nodes)assert.ok(Number.isFinite(node.x)&&Number.isFinite(node.y));
});
test('broad overview reduces labels without dropping originals or merging missing embeddings',()=>{
 const labels=Array.from({length:20},(_,i)=>({label:`label ${i}`,ratings:[i,0]}));
 const data=C.aggregate([pub('a',labels)],items),vectors=Object.fromEntries(labels.map((l,i)=>[l.label,[1,i/20]]));
 const broad=C.condense(data,vectors,.99,4);
 assert.equal(broad.labels.length,4);assert.equal(broad.labels.flatMap(l=>l.members).length,20);
 assert.equal(C.condense(data,{},.78,4).labels.length,20);
});
test('placement blends meaning and common rating patterns with safe missing-data fallbacks',()=>{
 const a={vector:[1,0],means:[100,0,50]},same={vector:[1,0],means:[100,0,50]},different={vector:[1,0],means:[0,100,0]};
 assert.ok(Math.abs(C.placementSimilarity(a,same)-1)<1e-10);
 assert.equal(C.placementSimilarity(a,different),.7);
 assert.equal(C.placementSimilarity(a,{vector:[1,0],means:[null,100,0]}),1);
 assert.equal(C.placementSimilarity(a,{vector:[1,0],means:[0,0,0]}),1);
});
test('overview grouping rejects loosely connected label chains',()=>{
 const data=C.aggregate([pub('a',[{label:'x',ratings:[80,0]},{label:'y',ratings:[20,0]},{label:'z',ratings:[0,80]}])],items);
 const vectors={x:[1,0],y:[.8,.6],z:[.1,.995]};
 const grouped=C.condense(data,vectors,.78,1);
 assert.equal(grouped.labels.length,2,'a low-similarity endpoint cannot be absorbed into a broad theme');
});
test('not-yet-visited labels group together without semantic vectors and retain original wording',()=>{
 const labels=['never tried','havent gone','havent been','never been'].map(label=>({label,ratings:[70,0]}));
 const result=C.condense(C.aggregate([pub('a',labels)],items),{},.78);
 assert.equal(result.labels.length,1);assert.equal(result.labels[0].members.length,4);assert.equal(result.labels[0].means[0],70);
 assert.equal(C.condense(C.aggregate([pub('a',labels)],items),{},1.01).labels.length,4,'all labels mode preserves individual wording');
});
test('overhyped and overrated share a theme, and fancy includes fancy expensive bougie',()=>{
 const names=['overhyped','overrated','not good / overhyped','prolly overrated','fancy','fancy expensive bougie'];
 const data=C.condense(C.aggregate([pub('a',names.map(label=>({label,ratings:[80,0]})))],items),{},.78);
 assert.deepEqual(data.labels.map(l=>l.members.length).sort(),[2,4]);
 assert.equal(data.labels.flatMap(l=>l.members).length,6);
});
test('new semantic equivalents automatically group at the community threshold without aliases',()=>{
 const labels=['reading nook','quiet corner','loud music'].map(label=>({label,ratings:[70,0]}));
 const data=C.aggregate([pub('a',labels)],items);
 const result=C.condense(data,{'reading nook':[1,0],'quiet corner':[.7,.714],'loud music':[-1,0]});
 assert.equal(result.labels.length,2);
 assert.deepEqual(result.labels.find(l=>l.members.length===2).members.map(m=>m.key).sort(),['quiet corner','reading nook']);
});
test('explicit equivalents are kept together before grouping other semantically similar labels',()=>{
 const labels=['never tried','never been','new place'].map(label=>({label,ratings:[70,0]}));
 const result=C.condense(C.aggregate([pub('a',labels)],items),{'never tried':[1,0],'never been':[0,1],'new place':[1,0]});
 const visited=result.labels.find(l=>l.members.some(m=>m.key==='never tried'));
 assert.ok(visited.members.some(m=>m.key==='never been'));
 assert.equal(visited.members.length,2,'a similar third label cannot split an equivalent pair');
});
