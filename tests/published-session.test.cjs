const test = require('node:test');
const assert = require('node:assert/strict');
const { magnetsFromPublication, vectorsFromPublication, applyLayout } = require('../dist/published-session.js');

const titles = ['Alpha', 'Beta', 'Gamma'];
const publication = {
  id: 'pub-1',
  collection: 'berkeley',
  items: ['Gamma', 'Alpha'],
  labels: [{ label: '  usual  ', ratings: [80, 20], inferred: [0] }, { label: '', ratings: [1, 1] }]
};

test('published labels follow the current collection order', () => {
  const magnets = magnetsFromPublication(publication, titles);
  assert.equal(magnets.length, 1);
  assert.equal(magnets[0].label, 'usual');
  assert.deepEqual(magnets[0].ratings, [20, 0, 80]);
  assert.deepEqual(magnets[0].inferred, [2]);
  assert.deepEqual(magnets[0].manualRatings, [0]);
  assert.deepEqual(magnets[0].groupMembers, [0, 2]);
});

test('published layout restores sliders, magnet positions, and moved objects', () => {
  const session = { weights: { personal: 60, cuisine: 25 }, magnetPositions: {}, itemPositions: {}, yelpRatings: {}, showMagnets: true, magnetCount: null, umap: { nNeighbors: 4 } };
  applyLayout(session, { weights: { personal: 15, cuisine: 101 }, magnetPositions: { usual: { x: 0.25, y: 0.4 } }, itemPositions: { Beta: { x: 0.5, y: 0.8 } }, magnetCount: 3, showMagnets: false }, ['Alpha', 'Beta']);
  assert.equal(session.weights.personal, 15);
  assert.equal(session.weights.cuisine, 100);
  assert.deepEqual(session.magnetPositions.usual, { x: 0.25, y: 0.4 });
  assert.deepEqual(session.itemPositions[1], { x: 0.5, y: 0.8 });
  assert.equal(session.magnetCount, 3);
  assert.equal(session.showMagnets, false);
});

test('kate’s berkeley map restores the saved arrangement', () => {
  const layout = require('../dist/published-session.js').arrangementFor({ collection: 'berkeley', username: 'kate' });
  assert.equal(layout.weights.personal, 60);
  assert.equal(layout.weights.yelp, 20);
  assert.equal(layout.weights.cuisine, 0);
  assert.equal(layout.preview.items.length, 13);
  assert.equal(layout.preview.magnets.length, 6);
  assert.equal(layout.magnetCount, 6);
  const session = { weights: { personal: 0, cuisine: 25, price: 10, year: 5, yelp: 0 }, magnetPositions: {}, itemPositions: { 0: { x: 0.1, y: 0.1 } }, displayPositions: { 1: { x: 0.2, y: 0.2 } }, showMagnets: true, umap: { nNeighbors: 8, minDist: 0.9, seed: 7 } };
  applyLayout(session, layout, layout.preview.items.map(item => item.title));
  assert.equal(session.weights.personal, 60);
  assert.equal(session.weights.cuisine, 0);
  assert.equal(session.weights.price, 0);
  assert.equal(session.weights.year, 0);
  assert.equal(session.weights.yelp, 20);
  assert.equal(Object.keys(session.itemPositions).length, 0);
  assert.equal(Object.keys(session.displayPositions).length, 0);
  assert.equal(session.umap.seed, 42);
  assert.ok(session.magnetPositions['soupy noodles']);
  assert.equal(require('../dist/published-session.js').arrangementFor({ collection: 'ghibli', username: 'kate' }), null);
});

test('published vectors keep finite MiniLM embeddings only', () => {
  const vector = Array(384).fill(0.1);
  assert.equal(vectorsFromPublication({ labelVectors: { usual: vector, bad: [1, 2] } }).length, 1);
  assert.deepEqual(vectorsFromPublication({ labelVectors: null }), []);
});

test('validated publication round-trips zero weights, label positions and display placements', () => {
  const {validate} = require('../server/published-schema.cjs');
  const layout = {weights:{personal:60,cuisine:0,price:0,year:0,yelp:20},magnetPositions:{usual:{x:.23,y:.71}},displayPositions:{Beta:{x:.62,y:.44}},showMagnets:true};
  const saved = validate({collection:'berkeley',owner:'Eli',title:'Saved map',items:['Alpha','Beta'],labels:[{label:'usual',ratings:[100,0]}],layout});
  const restored = {weights:{personal:60,cuisine:25,price:10,year:5,yelp:0},showMagnets:false};
  applyLayout(restored, saved.layout, ['Beta','Alpha']);
  assert.deepEqual(restored.weights, layout.weights);
  assert.deepEqual(restored.magnetPositions, layout.magnetPositions);
  assert.deepEqual(restored.displayPositions, {0:{x:.62,y:.44}});
  assert.equal(restored.showMagnets,true);
  assert.deepEqual(require('../hosted-community/lib/community/published-schema.cjs').validate({...saved}),saved);
});
test('published numeric axis endpoints survive validation and restore',()=>{
 const {validate}=require('../server/published-schema.cjs');
 const axisPositions={year:{low:{x:.12,y:.65},high:{x:.88,y:.25}}};
 const saved=validate({collection:'berkeley',owner:'Preview',title:'Axis map',items:['Alpha','Beta'],labels:[{label:'usual',ratings:[100,0]}],layout:{axisPositions}});
 const restored={weights:{year:100}};
 applyLayout(restored,saved.layout,['Alpha','Beta']);
 assert.deepEqual(restored.axisPositions,axisPositions);
});
test('publication builder preserves the complete displayed arrangement through both backend schemas',()=>{
 const fs=require('node:fs'),vm=require('node:vm'),app=fs.readFileSync('dist/app.js','utf8');
 const session={weights:{personal:23,cuisine:7,price:31,year:64,yelp:18},magnetPositions:{usual:{x:.23,y:.71}},axisPositions:{year:{low:{x:-.1,y:.5},high:{x:1.2,y:.4}}},itemPositions:{0:{x:1.1,y:.4}},displayPositions:{},magnetCount:1,showMagnets:false,umap:{nNeighbors:5,minDist:.3,seed:43}};
 const scope=vm.createContext({session,films:[{title:'Alpha'},{title:'Beta'}],mapPositions:[{x:110,y:40},{x:62,y:44}],mapAxes:[{source:'price',low:{x:.12,y:.3},high:{x:.88,y:.3}},{source:'yelp',low:{x:.12,y:.85},high:{x:.88,y:.85}}],getMagnets:()=>new Map([['usual',{x:.23,y:.71}]]),themeGroups:[{id:'usual',labels:['usual']}]});
 vm.runInContext(app.slice(app.indexOf('function publishedMapLayout() {'),app.indexOf('function save() {'))+'\nthis.layout=publishedMapLayout();',scope);
 const layout=JSON.parse(JSON.stringify(scope.layout));
 assert.deepEqual(layout.displayPositions,{Alpha:{x:1.1,y:.4},Beta:{x:.62,y:.44}});
 for(const path of ['../server/published-schema.cjs','../hosted-community/lib/community/published-schema.cjs']) {
  const saved=require(path).validate({collection:'berkeley',owner:'Preview',title:'Complete map',items:['Alpha','Beta'],labels:[{label:'usual',ratings:[100,0]}],layout});
  const restored={weights:{personal:0,cuisine:0,price:0,year:0,yelp:0}};
  applyLayout(restored,saved.layout,['Alpha','Beta']);
  for(const field of ['weights','axisPositions','magnetPositions','showMagnets','magnetCount','umap'])assert.deepEqual(restored[field],layout[field],field);
  assert.deepEqual(restored.itemPositions,{0:{x:1.1,y:.4}});
  assert.deepEqual(restored.displayPositions,{0:{x:1.1,y:.4},1:{x:.62,y:.44}});
 }
});
