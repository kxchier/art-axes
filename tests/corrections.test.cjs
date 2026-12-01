const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../dist/corrections.js');
test('magnet sliders include original members at zero and newly associated items only',()=>{
 const magnet={groupMembers:[0,1,2,3],ratings:[0,25,50,100,0,0,75,0,0,0]};
 assert.deepEqual(C.members(magnet,10),[0,1,2,3,6]);
 assert.equal(C.members(magnet,10,true).length,10);
});
test('nearby magnet proposals affect only that personal label and require an increase',()=>{
 const magnets=[{id:'beasts',label:'magical beasts',ratings:[25,80]},{id:'war',label:'war',ratings:[60,50]}];
 const themes=[{x:.2,y:.3,labels:['magical beasts']},{x:.8,y:.8,labels:['war']}];
 const before=JSON.stringify({magnets,themes});
 const proposals=C.suggest(0,{x:.21,y:.3},themes,magnets,1000,700);
 assert.equal(proposals.length,1);assert.equal(proposals[0].id,'beasts');assert.ok(proposals[0].after>90);
 assert.equal(JSON.stringify({magnets,themes}),before,'a suggestion must not change evidence');
 assert.deepEqual(C.suggest(0,{x:-1,y:-1},themes,magnets,1000,700),[]);
 const alreadyStrong=[{...magnets[0],ratings:[100,80]}];
 assert.deepEqual(C.suggest(0,{x:.2,y:.3},themes,alreadyStrong,1000,700),[]);
});
test('applying a personal correction preserves other items and restores within-group ordering',()=>{
 const magnet={groupMembers:[0,1,2],rankOrder:[0,1,2],ratings:[25,50,100,0]};
 C.setRating(magnet,0,90);
 assert.deepEqual(magnet.ratings,[90,50,100,0]);assert.deepEqual(magnet.rankOrder,[1,0,2]);
 C.setRating(magnet,3,70);
 assert.deepEqual(C.members(magnet,4),[0,1,2,3]);
});
test('manual placements stay exact while other artwork moves out of the way',()=>{
 const positions=[{x:50,y:50},{x:50,y:50},{x:70,y:70}],anchors=positions.map(p=>({...p}));
 const original=JSON.stringify({positions,anchors});
 const result=C.place(positions,anchors,{0:{x:.5,y:.5}},1000,700,78,150);
 assert.deepEqual(result.positions[0],{x:50,y:50});assert.deepEqual(result.anchors[0],{x:50,y:50});
 assert.ok(Math.abs(result.positions[1].x-50)>=8.8 || Math.abs(result.positions[1].y-50)>=160/7-1e-6);
 assert.equal(JSON.stringify({positions,anchors}),original);
 const changed=C.place([{x:10,y:10},{x:20,y:20},{x:30,y:30}],anchors,{0:{x:.5,y:.5}},1000,700,78,150);
 assert.deepEqual(changed.positions[0],result.positions[0]);
});
test('invalid placements are rejected and ordinary layouts remain unchanged',()=>{
 assert.equal(C.position({x:Infinity,y:.5}),null);assert.equal(C.position({x:100,y:.5}),null);
 const input=[{x:10,y:20},{x:80,y:90}];
 assert.deepEqual(C.place(input,input,{},1000,700,78,150).positions,input);
});

test('object movement strengthens approached labels and weakens departed labels',()=>{
 const themes=[{x:.2,y:.5,labels:['comfort']},{x:.8,y:.5,labels:['special']}];
 const magnets=[{id:'a',label:'Comfort',ratings:[70,90]},{id:'b',label:'special',ratings:[20,40]}];
 const original=JSON.stringify(magnets);
 const changes=C.movementRatings(0,{x:.3,y:.5},{x:.7,y:.5},themes,magnets,1000,700);
 assert.equal(changes.find(x=>x.id==='a').after,0);
 assert.equal(changes.find(x=>x.id==='b').after,100);
 assert.equal(JSON.stringify(magnets),original);
 assert.deepEqual(C.movementRatings(0,{x:.3,y:.5},{x:.3,y:.5},themes,magnets,1000,700),[]);
 const reversed=C.movementRatings(0,{x:.7,y:.5},{x:.3,y:.5},themes,magnets,1000,700);
 assert.equal(reversed.find(x=>x.id==='a').after,100);assert.equal(reversed.find(x=>x.id==='b').after,0);
});
test('dragging can update every personal label, including previously unassociated labels',()=>{
 const themes=[{x:.2,y:.5,labels:['comfort']},{x:.8,y:.5,labels:['special']}];
 const magnets=[{id:'a',label:'comfort',ratings:[0]},{id:'b',label:'special',ratings:[0]}];
 const changes=C.movementRatings(0,{x:.5,y:.5},{x:.21,y:.5},themes,magnets,1000,700);
 assert.equal(changes.length,1);assert.equal(changes[0].id,'a');assert.equal(changes[0].after,100);
 const distant=C.movementRatings(0,{x:.1,y:.1},{x:.3,y:.1},[{x:.9,y:.9,labels:['special']}],magnets,1000,700);
 assert.equal(distant.length,1);assert.equal(distant[0].id,'b');assert.ok(distant[0].after>0);
});
