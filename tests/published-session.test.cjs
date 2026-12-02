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
