const $ = id => document.getElementById(id);
const escapeHTML = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));
// Group-based sessions start fresh; never migrate pairwise participant evidence.
const STORAGE_KEY = CollectionCatalog.storageKey(activeCollection.id);
const itemCreator = item => item.cuisine?.join(" / ") || item.author || item.director;
const isRestaurant = activeCollection.id === 'berkeley';
const sources = isRestaurant ? RestaurantCollection.sources : [
  ['personal', 'personal label meaning', `similar labels combine into shared theme magnets. each ${activeCollection.singular} is pulled toward its themes.`],
  ['metadata', 'factual metadata', `shared ${activeCollection.creatorWord} + ${activeCollection.id === 'english' ? 'first-publication' : 'release'}-year proximity.`],
  ['synopsis', 'synopsis similarity', 'meaning of the short plot summaries (MiniLM).'],
  ['title', 'title similarity', 'meaning of the words in the titles (MiniLM).'],
  ['visual', `${activeCollection.imageWord} appearance`, `colors and composition of the ${activeCollection.imageWord} artwork.`],
  ['clip', `${activeCollection.imageWord} meaning · CLIP`, `learned image features: subjects, scenes and concepts in the ${activeCollection.imageWord}s.`]
];

// Round-robin ordering supports odd collections with a bye, without self-pairs.
function makePairs() {
  const ring = Array.from({ length: films.length }, (_, i) => i);
  if(ring.length % 2)ring.push(null);
  const result = [];
  for (let round = 0; round < ring.length - 1; round++) {
    for (let i = 0; i < ring.length / 2; i++) {
      const a=ring[i],b=ring[ring.length-1-i];
      if(a!==null && b!==null)result.push([a,b]);
    }
    ring.splice(1, 0, ring.pop());
  }
  return result;
}
const pairs = makePairs();
const pairKey = (a, b) => [a, b].sort((x, y) => x - y).join('-');
const blankSession = name => ({
  name, selection: [], selectionLabel: '', suggestionCursor: 0, yelpRatings: {}, answers: {}, cursor: 0, view: 'groups', umap: { nNeighbors: 4, minDist: .2, seed: 42 }, groups: [], groupCursor: 0, groupScale: 3, magnets: [], weights: isRestaurant ? {personal:60,cuisine:25,price:10,year:5,yelp:0} : { personal: 60, metadata: 15, synopsis: 25, title: 0, visual: 0, clip: 0 }, magnetPositions: {}, axisPositions: {}, themeSeparations: [], themeMerges: [], magnetCount: null, showMagnets: true, itemPositions: {}, displayPositions: {}
});
let storage = { active: '', sessions: {} };
let storageAvailable = true;
try {
  if (activeCollection.id === 'ghibli') localStorage.removeItem('art-axes-film-sessions-v2');
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
  if (saved && typeof saved.sessions === 'object' && saved.sessions) {
    const sessions = {};
    for (const [key, session] of Object.entries(saved.sessions)) {
      if (!session || typeof session.name !== 'string') continue;
      const clean = blankSession(session.name.slice(0, 60));
      if(isRestaurant && session.yelpRatings) for(const item of films) {
        const rating=session.yelpRatings[item.title];
        if(Number.isFinite(rating?.value)&&rating.value>=1&&rating.value<=5)clean.yelpRatings[item.title]={value:rating.value,entered:String(rating.entered||'')};
      }
      for (const [source] of sources) {
        if (Number.isFinite(session.weights?.[source])) clean.weights[source] = Math.max(0, Math.min(100, session.weights[source]));
      }
      if (session.magnetPositions && typeof session.magnetPositions === 'object') {
        for (const [label, position] of Object.entries(session.magnetPositions)) {
          if (Number.isFinite(position?.x) && Number.isFinite(position?.y)) Object.defineProperty(clean.magnetPositions, label, { value: { x: Math.max(.06, Math.min(.94, position.x)), y: Math.max(.15, Math.min(.88, position.y)) }, enumerable: true, writable: true, configurable: true });
        }
      }
      if (Array.isArray(session.themeSeparations)) clean.themeSeparations = session.themeSeparations.filter(pair => Array.isArray(pair) && pair.length === 2 && pair.every(label => typeof label === 'string' && label.length <= 100));
      if (Array.isArray(session.themeMerges)) clean.themeMerges = session.themeMerges.filter(group => Array.isArray(group) && group.length >= 2 && group.every(label => typeof label === 'string' && label.length <= 100));
      if (Number.isInteger(session.magnetCount) && session.magnetCount > 0) clean.magnetCount = session.magnetCount;
      for (const field of ['itemPositions', 'displayPositions']) {
        if (session[field] && typeof session[field] === 'object') {
          for (const [id, value] of Object.entries(session[field])) {
            const position = MapCorrections.position(value), i = Number(id);
            if (position && Number.isInteger(i) && i >= 0 && i < films.length) clean[field][i] = position;
          }
        }
      }
      for (const key of ['price','year','yelp']) {
        if (session.axisPositions?.[key]) clean.axisPositions[key]=UmapLayout.numericAxis(session.axisPositions[key]);
      }
      clean.showMagnets = session.showMagnets !== false;
      if(isRestaurant && !RestaurantCollection.hasRatings(clean.yelpRatings))clean.weights.yelp=0;
      clean.cursor = Number.isInteger(session.cursor) ? Math.max(0, Math.min(45, session.cursor)) : 0;
      clean.view = ['map', 'groups'].includes(session.view) ? session.view : 'groups';
      clean.umap = UmapLayout.settings(session.umap, films.length);
      clean.groupScale = session.groupScale === 5 ? 5 : 3;
      clean.groupCursor = Number.isInteger(session.groupCursor) ? Math.max(0, Math.min(5, session.groupCursor)) : 0;
      clean.magnets = Array.isArray(session.magnets) ? session.magnets.filter(m => m && typeof m.id === 'string' && typeof m.label === 'string' && Array.isArray(m.ratings)).slice(0, 100).map(m => ({id: m.id, label: m.label.slice(0, 100), aiAssist: m.aiAssist===true, inferred: Array.isArray(m.inferred)?m.inferred.filter(i=>Number.isInteger(i)&&i>=0&&i<films.length):[], manualRatings: Array.isArray(m.manualRatings)?m.manualRatings.filter(i=>Number.isInteger(i)&&i>=0&&i<films.length):[], ratings: films.map((_, i) => Number.isFinite(m.ratings[i]) ? Math.max(0, Math.min(100, m.ratings[i])) : 0), groupMembers: Array.isArray(m.groupMembers) ? [...new Set(m.groupMembers.filter(i => Number.isInteger(i) && i >= 0 && i < films.length))] : [], rankOrder: Array.isArray(m.rankOrder) ? [...new Set(m.rankOrder.filter(i => Number.isInteger(i) && i >= 0 && i < films.length))] : []})) : [];
      clean.selection=Array.isArray(session.selection)?[...new Set(session.selection.filter(i=>Number.isInteger(i)&&i>=0&&i<films.length))]:[];
      clean.selectionLabel=typeof session.selectionLabel==='string'?session.selectionLabel.slice(0,100):'';
      clean.suggestionCursor=Number.isInteger(session.suggestionCursor)?Math.max(0,session.suggestionCursor):0;
      clean.groups = Array.isArray(session.groups) ? session.groups.filter(g => Array.isArray(g) && g.every(i => Number.isInteger(i) && i >= 0 && i < films.length)) : [];
      sessions[key] = clean;
    }
    storage = { active: Object.hasOwn(sessions, saved.active) ? saved.active : '', sessions };
  }
} catch { /* A fresh session remains usable if browser storage is unavailable. */ }
let session = storage.active ? storage.sessions[storage.active] : null;
let viewingSnapshot = false;
let viewingTitle = '';
let suspendedSession = null;
let inspection = null;
let mapPositions = null;
let mapAnchors = null;
let mapAxisSource = null;
let mapAxes = [];
let axisDrag = null;
let zoom = 1;
let pan = { x: 0, y: 0 };
let viewInitialized = false;
const mapPointers = new Map();
let pinchStart = null;
let nativeGesture = null;
let gestureConsumed = false;
let drag = null;
let magnetDrag = null;
let activeFilm = null;
let pinnedFilm = null;
let hoverTimer;
let defaultMagnets = new Map();
let magnetSignature = '';
let themeGroups = [];
let availableThemeCount = 0;
let themeByLabel = new Map();
let themeEmbeddings = new Map();
let magnetMoved = false;
let magnetStart = null;
let itemDrag = null;
let itemMoved = false;
let correctionDraft = null;
function getMagnets() {
  const labels = [...new Set(personalProfiles.flatMap(profile => [...profile.keys()]))];
  const mapWidth = $('mapWorld').clientWidth || 1000, mapHeight = $('mapWorld').clientHeight || 760;
  const signature = JSON.stringify([labels.slice().sort(), session.themeSeparations || [], session.themeMerges || [], session.magnetCount, profileSignature, mapWidth, mapHeight]) + ':' + embeddings.size;
  if (magnetSignature !== signature) {
    const baseThemes = PersonalSimilarity.buildThemes(labels, embeddings, session.themeSeparations || [], .6, [...preferredThemeGroups, ...(session.themeMerges || [])]);
    availableThemeCount = baseThemes.length;
    themeGroups = session.magnetCount ? PersonalSimilarity.themesAtCount(baseThemes, session.magnetCount, embeddings) : baseThemes;
    themeByLabel = new Map(themeGroups.flatMap(theme => theme.labels.map(label => [label, theme.id])));
    themeEmbeddings = new Map(themeGroups.map(theme => [theme.id, theme.vector]));
    const memberships = new Map(themeGroups.map(theme => [theme.id, new Set()]));
    personalProfiles.forEach((profile, film) => {
      for (const label of profile.keys()) memberships.get(themeByLabel.get(label))?.add(film);
    });
    const labelSizes = new Map(themeGroups.map(theme => [theme.id, {
      width: (Math.min(180, theme.id.length * 6.2 + 24 + (theme.labels.length > 1 ? 21 : 0)) + 8) / mapWidth,
      height: 36 / mapHeight
    }]));
    defaultMagnets = PersonalSimilarity.layoutMagnets(themeGroups.map(theme => theme.id), themeEmbeddings, memberships, labelSizes);
    magnetSignature = signature;
    personalScores.clear();
  }
  return new Map([...defaultMagnets].map(([id, position]) => {
    const members = themeGroups.find(theme => theme.id === id).labels;
    const moved = members.filter(label => Object.hasOwn(session.magnetPositions || {}, label)).map(label => session.magnetPositions[label]);
    return [id, moved.length ? { x: moved.reduce((s,p) => s + p.x, 0) / moved.length, y: moved.reduce((s,p) => s + p.y, 0) / moved.length } : position];
  }));
}

const embeddings = new Map();
const EMBEDDING_KEY = 'pairwise-label-embeddings-minilm-q8-v1';
try {
  for (const [label, vector] of JSON.parse(localStorage.getItem(EMBEDDING_KEY) || '[]')) {
    if (typeof label === 'string' && Array.isArray(vector) && vector.length === 384 && vector.every(Number.isFinite)) embeddings.set(label, vector);
  }
} catch { /* Recompute unavailable or outdated cached vectors. */ }
let personalProfiles = PersonalSimilarity.buildProfiles([], films.length);
let profileSignature = '';
let personalScores = new Map();
let worker = null;
let workerRequest = 0;
let activeRequest = 0;
let requestedSignature = '';
let labelStatus = '';
let labelError = false;
let labelTimeout;
let localLabelRequest = null;
let labelErrorDetails = '';
let labelServerError = '';
const localLabelServer = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);

function refreshPersonalProfiles(retry = false) {
  const itemTexts=films.map(item=>`${item.title}: ${item.cuisine?.join(', ')||''} ${item.synopsis}`.slice(0,100));
  let filled=false;
  for(const magnet of session.magnets)filled=AutoStrengths.fill(magnet,itemTexts,embeddings,PersonalSimilarity.normalizeLabel)||filled;
  if(filled){mapPositions=null;magnetSignature='';save();document.dispatchEvent(new Event('ai-strengths-ready'));}
  const relations = relationships();
  const signature = JSON.stringify([relations, session.magnets]);
  if (profileSignature !== signature) {
    profileSignature = signature;
    personalProfiles = PersonalSimilarity.buildProfiles([], films.length);
    for (const magnet of session.magnets || []) {
      const label = PersonalSimilarity.normalizeLabel(magnet.label);
      magnet.ratings.forEach((rating, i) => {
        if (rating > 0) {
          if (!personalProfiles[i].has(label)) personalProfiles[i].set(label, []);
          personalProfiles[i].get(label).push({ a: i, b: i, label, rating, magnet: magnet.id });
        }
      });
    }
    personalScores.clear();
  }
  const labels = [...new Set(personalProfiles.flatMap(profile => [...profile.keys()]))];
  const inferenceInputs=session.magnets.some(m=>m.aiAssist)?[...session.magnets.filter(m=>m.aiAssist).map(m=>PersonalSimilarity.normalizeLabel(m.label)),...itemTexts]:[];
  const missing = [...new Set([...labels,...inferenceInputs])].filter(label => !embeddings.has(label));
  if (!missing.length) {
    labelStatus = labels.length ? 'personal labels: semantic comparison ready' : 'add personal labels to shape the map';
    labelError = false;
    requestedSignature = '';
    activeRequest = 0;
    clearTimeout(labelTimeout);
    localLabelRequest?.abort();
    return;
  }
  if (!retry && requestedSignature === signature) return;
  requestedSignature = signature;
  labelError = false;
  labelErrorDetails = '';
  labelServerError = '';
  activeRequest = ++workerRequest;
  const id = activeRequest;
  localLabelRequest?.abort();
  armLabelTimeout(id);
  if (localLabelServer) {
    labelStatus = 'comparing your labels on the local server…';
    localLabelRequest = new AbortController();
    const signal = localLabelRequest.signal;
    fetch(new URL('./api/label-embeddings', document.baseURI), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ labels: missing }), signal
    }).then(async response => {
      if (!response.ok) {
        let reason = `local label service returned ${response.status}`;
        try { reason = (await response.json()).error || reason; } catch {}
        throw new Error(reason);
      }
      return response.json();
    }).then(data => receiveLabels({ ...data, id, type: 'result' }))
      .catch(error => {
        if (error.name === 'AbortError' || id !== activeRequest) return;
        startBrowserLabels(id, missing, error.message);
        updatePersonalMap();
      });
  } else startBrowserLabels(id, missing);
}
function armLabelTimeout(id) {
  clearTimeout(labelTimeout);
  labelTimeout = setTimeout(() => {
    if (id !== activeRequest) return;
    failLabels('The label model took too long to load. Check your connection and retry.');
    updatePersonalMap();
  }, 120000);
}
function receiveLabels(data) {
  if (data.type === 'result') {
    const valid = Array.isArray(data.labels) && Array.isArray(data.vectors) && data.labels.length === data.vectors.length &&
      data.labels.every(label => typeof label === 'string') &&
      data.vectors.every(vector => Array.isArray(vector) && vector.length === 384 && vector.every(Number.isFinite));
    if (!valid) {
      if (data.id === activeRequest) { failLabels('The label model returned incomplete embeddings. Retry to recompute them.'); updatePersonalMap(); }
      return;
    }
    data.labels.forEach((label, i) => embeddings.set(label, data.vectors[i]));
    personalScores.clear();
    document.dispatchEvent(new Event('label-embeddings-ready'));
    try { localStorage.setItem(EMBEDDING_KEY, JSON.stringify([...embeddings])); } catch { /* In-memory cache still works. */ }
  }
  if (data.id !== activeRequest) return;
  if (data.type === 'status') { labelStatus = data.message; armLabelTimeout(data.id); }
  if (data.type === 'result') {
    clearTimeout(labelTimeout);
    labelStatus = 'personal labels: semantic comparison ready' + (data.runtime ? ` / ${data.runtime}` : '');
    labelError = false;
    labelErrorDetails = '';
    activeRequest = 0;
    requestedSignature = '';
  }
  if (data.type === 'error') failLabels(data.message);
  if(data.type==='result'&&session)render();
  updatePersonalMap();
}
function startBrowserLabels(id, labels, serverError = '') {
  if (id !== activeRequest) return;
  labelStatus = 'loading the label model in your browser…';
  labelServerError = serverError;
  armLabelTimeout(id);
  try {
    if (!worker) {
      worker = new Worker(new URL('./label-worker.js', document.baseURI), { type: 'module' });
      worker.onmessage = ({ data }) => receiveLabels(data);
      worker.onerror = event => {
        event.preventDefault();
        failLabels(event.message || 'The browser could not start the label worker. A model file may be missing or blocked.');
        updatePersonalMap();
      };
    }
    worker.postMessage({ id, labels });
  } catch (error) {
    failLabels([serverError, error.message].filter(Boolean).join(' Browser fallback: '));
  }
}
function failLabels(message = 'The label model could not load.') {
  labelError = true;
  labelErrorDetails = labelServerError ? `${message} Local service: ${labelServerError}` : message;
  labelStatus = 'label comparison unavailable / retry to include personal labels';
  console.error('Label comparison failed:', message);
  activeRequest = 0;
  clearTimeout(labelTimeout);
  localLabelRequest?.abort();
  worker?.terminate();
  worker = null;
}
function updatePersonalMap() {
  mapPositions = null;
  if (session?.view === 'map') drawMap();
  if ($('inspector').open && inspection && session) {
    const draft = $('revisionLabel')?.value;
    inspect(...inspection);
    if (draft !== undefined) $('revisionLabel').value = draft;
  }
}
function personalEvidence(a, b) {
  getMagnets();
  const original = [personalProfiles[a], personalProfiles[b]];
  if (original.some(profile => !profile.size)) return { score: null, matches: [], reason: 'missing' };
  if (original.some(profile => [...profile.keys()].some(label => !embeddings.has(label)))) return { score: null, matches: [], reason: 'pending' };
  const grouped = index => new Map([...personalProfiles[index]].map(([label, origins]) => [themeByLabel.get(label) || label, origins]));
  const key = pairKey(a, b);
  if (!personalScores.has(key)) personalScores.set(key, PersonalSimilarity.compareProfiles(grouped(Math.min(a, b)), grouped(Math.max(a, b)), themeEmbeddings));
  return a <= b ? personalScores.get(key) : PersonalSimilarity.compareProfiles(grouped(a), grouped(b), themeEmbeddings);
}


function installPublishedSnapshot(publication) {
  const titles = films.map(film => film.title);
  const magnets = PublishedSession.magnetsFromPublication(publication, titles);
  if (!session || !magnets.length || publication?.collection !== activeCollection.id) return false;
  for (const [label, vector] of PublishedSession.vectorsFromPublication(publication)) embeddings.set(PersonalSimilarity.normalizeLabel(label), vector);
  session.magnets = magnets;
  PublishedSession.applyLayout(session, publication.layout || PublishedSession.arrangementFor(publication), titles);
  mapPositions = null;
  magnetSignature = '';
  return true;
}
function adoptPublishedSnapshot(publication) {
  if (!session || session.magnets.length || publication?.collection !== activeCollection.id) return false;
  if (!installPublishedSnapshot(publication)) return false;
  try { localStorage.setItem(EMBEDDING_KEY, JSON.stringify([...embeddings])); } catch { /* The in-memory vectors still shape this visit. */ }
  session.selectionNotice = `restored ${session.magnets.length} published ${session.magnets.length === 1 ? 'label' : 'labels'} from your public collection.`;
  save();
  render();
  return true;
}
function presentPublishedSnapshot(publication) {
  const previous = suspendedSession || session;
  const name = String(publication?.owner || publication?.username || 'published').slice(0, 60);
  session = blankSession(name);
  viewingSnapshot = true;
  viewingTitle = String(publication?.title || `${name}’s map`).slice(0, 100);
  if (!installPublishedSnapshot(publication)) { session = previous; viewingSnapshot = false; viewingTitle = ''; return false; }
  session.view = 'map';
  viewInitialized = false;
  render();
  return true;
}
function publishedMapLayout() {
  const round = value => ({ x: Math.max(-20, Math.min(20, Math.round(value.x * 1000) / 1000)), y: Math.max(-20, Math.min(20, Math.round(value.y * 1000) / 1000)) });
  const point = value => Number.isFinite(value?.x) && Number.isFinite(value?.y) ? round(value) : null;
  let positions = mapPositions;
  try { if (!positions) positions = computePositions(); } catch { positions = null; }
  const magnets = [];
  try { getMagnets().forEach((position, label) => { const next = point(position); if (next) magnets.push({ label, ...next }); }); } catch { /* A thumbnail can omit magnets before embeddings are ready. */ }
  const itemPositions = {}, displayPositions = {}, magnetPositions = {};
  // A publication is a snapshot of the arrangement, not a request to rerun
  // layout on a potentially different screen or version of the algorithm.
  if(positions)films.forEach((film,i)=>{
    const next=point({x:positions[i].x/100,y:positions[i].y/100});
    if(next)displayPositions[film.title]=next;
  });
  for (const [index, pos] of Object.entries(session.displayPositions || {})) { const title = films[Number(index)]?.title, next = point(pos); if (title && next) displayPositions[title] = next; }
  // Save every displayed theme, including automatically positioned and grouped labels.
  for (const { label, x, y } of magnets) {
    const members = themeGroups.find(theme => theme.id === label)?.labels || [label];
    for (const member of members) magnetPositions[member] = { x, y };
  }
  for (const [index, pos] of Object.entries(session.itemPositions || {})) { const title = films[Number(index)]?.title, next = point(pos); if (title && next) itemPositions[title] = next; }
  for (const [label, pos] of Object.entries(session.magnetPositions || {})) { const next = point(pos); if (next) magnetPositions[label] = next; }
  return {
    weights: Object.fromEntries(Object.entries(session.weights).map(([key, value]) => [key, Math.round(value)])),
    magnetPositions, itemPositions, displayPositions, axisPositions: {...Object.fromEntries(mapAxes.map(axis=>[axis.source,{low:axis.low,high:axis.high}])),...(session.axisPositions || {})},
    preview: { items: positions ? films.flatMap((film, i) => { const next = point({ x: positions[i].x / 100, y: positions[i].y / 100 }); return next ? [{ title: film.title, ...next }] : []; }) : [], magnets },
    magnetCount: session.magnetCount, showMagnets: session.showMagnets !== false, umap: session.umap,
    themeSeparations: session.themeSeparations || [], themeMerges: session.themeMerges || [], yelpRatings: session.yelpRatings || {}
  };
}
function save() {
  if (viewingSnapshot) return;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(storage)); }
  catch {
    storageAvailable = false;
    $('progressText').textContent = 'storage unavailable / saved for this visit only';
  }
}
function openParticipant(name) {
  viewingSnapshot = false;
  viewingTitle = '';
  activeFilm = pinnedFilm = null;
  clearTimeout(hoverTimer);
  const key = `participant:${name.trim().toLocaleLowerCase()}`;
  if (!Object.hasOwn(storage.sessions, key)) storage.sessions[key] = blankSession(name.trim());
  storage.active = key;
  session = storage.sessions[key];
  viewInitialized = false;
  mapPositions = null;
  save();
  render();
}
// Pairwise comparisons remain inspectable, but are no longer participant inputs.
function relationships() { return []; }
function reviewedCount() { return Object.keys(session.answers).length; }
function poster(index, className = '') {
  const film = films[index];
  return `<img class="${className}" src="${film.poster}" alt="${escapeHTML(film.title)} ${activeCollection.imageWord}" draggable="false">`;
}
function render() {
  $('placementCorrection').hidden=true;correctionDraft=null;
  const relating = !!session && session.view === 'pairs' && session.cursor < pairs.length;
  document.documentElement.classList.toggle('is-relating', relating);
  document.documentElement.classList.toggle('is-grouping', !!session && session.view === 'groups');
  document.documentElement.classList.toggle('is-mapping', !!session && session.view === 'map');
  $('welcome').hidden = !!session;
  $('groupView').hidden = !session || session.view !== 'groups';
  $('pairView').hidden = !session || session.view !== 'pairs' || session.cursor === pairs.length;
  $('completeView').hidden = !session || session.view !== 'pairs' || session.cursor !== pairs.length;
  $('mapView').hidden = !session || session.view !== 'map';
  $('mapButton').hidden = !session || session.view === 'map';
  $('pairsButton').hidden = !session || session.view !== 'map';
  $('personButton').hidden = !session;
  if (!session) {
    $('phase').textContent = '01 / discover connections';
    $('progressText').textContent = 'your interpretation, your connections';
    return;
  }
  $('personButton').textContent = session.name;
  $('phase').textContent = session.view === 'map' ? `${session.name}’s map` : `${session.name} / relating ${activeCollection.plural}`;
  $('progressText').textContent = storageAvailable && session.view === 'map' ? `${session.magnets.length} personal magnets · ${activeCollection.shortName} / ${films.length} ${activeCollection.plural}` : storageAvailable ? `${reviewedCount()} / 45 pairs visited · ${relationships().length} connections` : 'storage unavailable / saved for this visit only';
  if (session.view === 'groups') {
    $('phase').textContent = '01 / select items → 02 / add labels → 03 / explore';
    $('progressText').textContent = `${session.magnets.length} personal magnets · ${activeCollection.shortName} / ${films.length} ${activeCollection.plural}`;
  }
  if (viewingSnapshot) {
    $('phase').textContent = 'published snapshot';
    $('progressText').textContent = `${viewingTitle} · saved sliders, magnets, and placements`;
  }
  refreshPersonalProfiles();
  if (session.view === 'map') renderMapView();
  else if (session.view === 'groups') renderGroups();
  else if (session.cursor < pairs.length) renderPair();
  else $('completeSummary').textContent = `${relationships().length} connections, ${45 - relationships().length} skipped. let’s see how they sit alongside the films’ descriptions.`;
}
function renderPair() {
  const [a, b] = pairs[session.cursor];
  const answer = session.answers[pairKey(a, b)];
  $('pairNumber').textContent = `pair ${String(session.cursor + 1).padStart(2, '0')} / 45`;
  $('previousPair').disabled = session.cursor === 0;
  $('pairFilms').innerHTML = [a, b].map((i, side) => `${side ? '<span class="pair-bridge" aria-hidden="true">↔</span>' : ''}<article class="pair-film">${poster(i)}<h3>${escapeHTML(films[i].title)}</h3><p>${films[i].year ?? 'year unknown'} / ${escapeHTML(itemCreator(films[i]))}</p></article>`).join('');
  $('relationship').value = answer?.label || '';
  $('savePair').textContent = answer?.label ? 'update & next →' : 'save & next →';
  $('skipPair').textContent = answer?.label ? 'keep & next' : 'skip this pair';
  $('pairFeedback').textContent = answer?.skipped ? 'you skipped this pair. you can add a connection now.' : 'commas separate labels · enter saves or skips if blank.';
  $('relatedCount').textContent = `${relationships().length} connections / ${Object.values(session.answers).filter(a => a.skipped).length} skipped`;
}
function advance() {
  session.cursor = Math.min(pairs.length, session.cursor + 1);
  if (session.cursor === pairs.length) {
    const pending = pairs.findIndex(([a, b]) => !session.answers[pairKey(a, b)]);
    if (pending >= 0) session.cursor = pending;
  }
  mapPositions = null;
  save();
  render();
  if (session.cursor < pairs.length) $('relationship').focus({ preventScroll: true });
}
$('nameForm').onsubmit = event => {
  event.preventDefault();
  const name = $('personName').value.trim();
  if (!name) return;
  openParticipant(name);
  if (session.view === 'pairs' && session.cursor < pairs.length) $('relationship').focus();
};
$('pairForm').onsubmit = event => {
  event.preventDefault();
  const label = $('relationship').value.trim();
  if (!label) { skipCurrentPair(); return; }
  const [a, b] = pairs[session.cursor];
  session.answers[pairKey(a, b)] = { label, skipped: false };
  advance();
};
function skipCurrentPair() {
  const [a, b] = pairs[session.cursor];
  const key = pairKey(a, b);
  if (!session.answers[key]?.label) session.answers[key] = { label: '', skipped: true };
  advance();
}
$('skipPair').onclick = skipCurrentPair;
function movePair(offset) {
  session.cursor = Math.max(0, Math.min(pairs.length - 1, session.cursor + offset));
  save();
  render();
}
$('previousPair').onclick = () => movePair(-1);
function showMap() {
  activeFilm = pinnedFilm = null;
  clearTimeout(hoverTimer);
  session.view = 'map';
  save();
  render();
}
function showPairs() {
  session.view = 'groups';
  if (session.cursor === pairs.length) session.cursor = 0;
  save();
  render();
}
for (const id of ['mapButton', 'earlyMap', 'finishMap']) $(id).onclick = showMap;
for (const id of ['pairsButton', 'continuePairs', 'reviewPairs']) $(id).onclick = showPairs;
$('personButton').onclick = () => {
  $('newName').value = session.name;
  $('participantDialog').showModal();
};
$('cancelParticipant').onclick = () => $('participantDialog').close();
$('nameScreen').onclick = () => {
  $('participantDialog').close();
  storage.active = '';
  session = null;
  $('personName').value = '';
  save();
  render();
};
$('participantForm').onsubmit = event => {
  event.preventDefault();
  const name = $('newName').value.trim();
  if (!name) return;
  $('participantDialog').close();
  openParticipant(name);
};
$('collection').innerHTML = films.map((film, i) => `<figure>${poster(i)}<figcaption>${escapeHTML(film.title)}</figcaption><small>${film.year ?? 'year unknown'}</small></figure>`).join('');
$('collectionButton').onclick = () => {
  if(isRestaurant && session)renderRestaurantRatings();
  $('collectionPanel').hidden = !$('collectionPanel').hidden;
  $('collectionButton').setAttribute('aria-expanded', String(!$('collectionPanel').hidden));
};
$('closeCollection').onclick = () => {
  $('collectionPanel').hidden = true;
  $('collectionButton').setAttribute('aria-expanded', 'false');
};

// Personal label vectors run locally in a worker; public synopsis vectors were precomputed.
function evidence(a, b) {
  if(isRestaurant) return {personal:personalEvidence(a,b).score,personalDetails:personalEvidence(a,b),...Object.fromEntries(sources.filter(([key])=>key!=='personal').map(([key])=>[key,key==='yelp'&&!RestaurantCollection.hasRatings(session.yelpRatings)?null:RestaurantCollection.score(key,films[a],films[b],session.yelpRatings)]))};
  return {
    personal: personalEvidence(a, b).score,
    personalDetails: personalEvidence(a, b),
    label: '',
    skipped: false,
    metadata: ((itemCreator(films[a]) === itemCreator(films[b]) ? 1 : 0) + Math.max(0, 1 - Math.abs(films[a].year - films[b].year) / activeCollection.yearRange)) / 2,
    synopsis: synopsisData.scores[a][b],
    title: mediaData.sources.title.scores[a][b],
    visual: mediaData.sources.visual.scores[a][b],
    clip: mediaData.sources.clip.scores[a][b]
  };
}
function affinity(a, b) {
  const values = evidence(a, b);
  let weighted = 0, total = 0;
  for (const [source] of sources) {
    if (values[source] === null) continue;
    weighted += values[source] * session.weights[source];
    total += session.weights[source];
  }
  return total ? weighted / total : 0;
}
function computePositions() {
  const magnets = getMagnets();
  const targets = personalProfiles.map(profile => ratedMagnetTarget(profile, magnets, themeByLabel));
  const result = UmapLayout.layoutMovies({
    umap: session.umap,
    metadata: isRestaurant ? synopsisData.scores : films.map((_, a) => films.map((_, b) => evidence(a, b).metadata)),
    synopsis: synopsisData.scores,
    scoreMatrices: isRestaurant ? RestaurantCollection.matrices(session.yelpRatings) : Object.fromEntries(Object.entries(mediaData.sources).map(([key,source])=>[key,source.scores])),
    numericValues: isRestaurant ? Object.fromEntries(['price','year','yelp'].map(key=>[key,films.map(item=>key==='yelp' ? session.yelpRatings[item.title]?.value ?? item.yelpRating : item[key])])) : {},
    axisPositions: session.axisPositions || {},
    weights: session.weights, targets,
    width: $('mapWorld').clientWidth || 1000, height: $('mapWorld').clientHeight || 760,
    cardWidth: matchMedia('(max-width: 700px)').matches ? 55 : 78,
    cardHeight: matchMedia('(max-width: 700px)').matches ? 110 : 150
  });
  const corrected=MapCorrections.place(result.positions,result.anchors,{...(session.displayPositions||{}),...session.itemPositions},$('mapWorld').clientWidth||1000,$('mapWorld').clientHeight||760,matchMedia('(max-width: 700px)').matches?55:78,matchMedia('(max-width: 700px)').matches?110:150);
  mapAnchors=corrected.anchors;
  mapAxisSource=result.axisSource;
  mapAxes=result.axes || [];
  return corrected.positions;
}
function renderMapView() {
  if(isRestaurant) renderRestaurantRatings();
  $('clearPlacements').hidden=!Object.keys(session.itemPositions).length&&!Object.keys(session.displayPositions||{}).length;
  $('mapTitle').textContent = viewingSnapshot ? viewingTitle : `${session.name}’s map`;
  if (viewingSnapshot) $('artworkNote').textContent = 'This page is a published snapshot. The influence sliders, magnet positions, and objects someone moved are the saved ones.';
  $('sliders').innerHTML = sources.map(([key, title, description]) => `<div class="source"><label for="weight-${key}">${title}<output id="out-${key}">${session.weights[key]}</output></label><input ${isRestaurant && key==='yelp' && !RestaurantCollection.hasRatings(session.yelpRatings) ? 'disabled' : ''} id="weight-${key}" data-weight="${key}" type="range" min="0" max="100" value="${session.weights[key]}"><p>${description}</p></div>`).join('');
  renderUmapControls();
  renderRatingLinks();
  const relations = relationships();
  $('connectionCount').textContent = relations.length;
  $('contributions').innerHTML = relations.length ? relations.map(r => `<button class="relation" data-pair="${r.a},${r.b}"><b>${escapeHTML(r.label)}</b><small>${escapeHTML(films[r.a].title)} ↔ ${escapeHTML(films[r.b].title)}</small></button>`).join('') : '<p class="small-note">no personal connections yet. you can add them whenever you like.</p>';
  $('modelStatus').textContent = labelStatus;
  $('pairSelect').innerHTML = `<option value="">choose two ${activeCollection.plural}…</option>` + pairs.map(([a, b]) => `<option value="${a},${b}">${escapeHTML(films[a].title)} ↔ ${escapeHTML(films[b].title)}</option>`).join('');
  drawMap();
  if (!viewInitialized) { fitMapView(); viewInitialized = true; }
}
function renderNumericAxis() {
  for(const axis of mapAxes) {
    const labels={year:['older','newer'],yelp:['lower rated','higher rated'],price:['lower price','higher price']}[axis.source];
    const format=value=>axis.source==='yelp' ? `${value.toFixed(1)} ★` : axis.source==='price' ? '$'.repeat(Math.max(1,Math.round(value))) : String(value);
    $('mapWorld').insertAdjacentHTML('beforeend',['low','high'].map((end,i)=>`<button class="axis-endpoint" data-axis-source="${axis.source}" data-axis-end="${end}" style="left:${axis[end].x*100}%;top:${axis[end].y*100}%" aria-label="${labels[i]}: ${format(i ? axis.max : axis.min)}. Drag or use arrow keys to move numeric magnet." title="Drag to move; arrow keys move, Shift moves faster">${labels[i]} · ${format(i ? axis.max : axis.min)}</button>`).join(''));
  }
  $('resetNumericMagnets').hidden=!mapAxes.length;
}
function moveAxisEndpoint(source,end,point) {
  const axis=mapAxes.find(axis=>axis.source===source);
  if(!axis)return;
  const other=axis[end==='low'?'high':'low'];
  if(!MapCorrections.position(point)||Math.hypot((point.x-other.x)*$('mapWorld').clientWidth,(point.y-other.y)*$('mapWorld').clientHeight)<100)return;
  session.axisPositions ||= {};
  session.axisPositions[source]={low:{...axis.low},high:{...axis.high},[end]:point};
  session.displayPositions={};
  mapPositions=null;
  drawMap();
}
let mapMotionTimer;
function drawMap(animate = false) {
  const moving = animate && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const previous = moving ? new Map([...$('mapWorld').querySelectorAll('[data-film]')].map(node=>[node.dataset.film,node.getBoundingClientRect()])) : new Map();
  mapPositions ||= computePositions();
  const mapWidth = $('mapWorld').clientWidth || 1000;
  const mapHeight = $('mapWorld').clientHeight || 700;
  const unitX = mapWidth / 100, unitY = mapHeight / 100;
  $('modelStatus').textContent = Object.values(session.weights).some(weight => weight > 0)
    ? `${labelStatus} · comparisons: precomputed locally`
    : 'all sources are off / hover a poster to inspect its statements';
  $('modelStatus').textContent += mapAxes.length && !mapAxisSource ? ' · layout: numeric magnets + weighted sources' : mapAxisSource
    ? ` · layout: ${ {price:'price / lower → higher',year:'year opened / older → newer',yelp:'Yelp rating / lower → higher'}[mapAxisSource]} · drag white magnets`
    : ' · layout: UMAP + personal magnets';
  $('retryLabels').hidden = !labelError;
  $('labelErrorDetails').hidden = !labelError;
  $('labelErrorMessage').textContent = labelErrorDetails;
  const visible = new Set();
  for (let a = 0; a < films.length; a++) {
    const nearest = films.map((_, b) => ({ b, score: a === b ? -1 : affinity(a, b) })).sort((x, y) => y.score - x.score).slice(0, 2);
    nearest.filter(p => p.score > .4).forEach(p => visible.add(pairKey(a, p.b)));
  }
  relationships().forEach(r => visible.add(pairKey(r.a, r.b)));
  const lines = [...visible].map(key => {
    const [a, b] = key.split('-').map(Number), p = mapAnchors[a], q = mapAnchors[b];
    const values = evidence(a, b);
    const label = values.label;
    const semantic = !label && values.personal !== null && values.personal >= .45;
    return `<g class="edge-group" aria-hidden="true" data-pair="${a},${b}" role="button" tabindex="-1" aria-label="Inspect ${escapeHTML(films[a].title)} and ${escapeHTML(films[b].title)}"><title>${escapeHTML(label || (semantic ? 'similar personal label meanings' : 'computational connection'))}</title><line class="edge ${label ? 'personal' : semantic ? 'semantic' : ''}" x1="${p.x * unitX}" y1="${p.y * unitY}" x2="${q.x * unitX}" y2="${q.y * unitY}" stroke-width="${label ? 1.8 : 1}" ${label ? '' : 'stroke-dasharray="3 5"'}/><line x1="${p.x * unitX}" y1="${p.y * unitY}" x2="${q.x * unitX}" y2="${q.y * unitY}" stroke="transparent" stroke-width="16"/>${label ? `<text class="edge-label" text-anchor="middle" x="${(p.x + q.x) * unitX / 2}" y="${(p.y + q.y) * unitY / 2 - 7}">${escapeHTML(label.length > 28 ? label.slice(0, 27) + '…' : label)}</text>` : ''}</g>`;
  }).join('');
  const offsets = mapPositions.map((p, i) => {
    const q = mapAnchors[i];
    if (Math.hypot((p.x-q.x)*unitX, (p.y-q.y)*unitY) < 2) return '';
    return `<g class="poster-offset"><title>Semantic position of ${escapeHTML(films[i].title)}; ${activeCollection.imageWord} moved to avoid overlap</title><line x1="${p.x*unitX}" y1="${p.y*unitY}" x2="${q.x*unitX}" y2="${q.y*unitY}"/><circle cx="${q.x*unitX}" cy="${q.y*unitY}" r="3"/></g>`;
  }).join('');
  $('clearPlacements').hidden=!Object.keys(session.itemPositions).length&&!Object.keys(session.displayPositions||{}).length;
  $('mapWorld').innerHTML = `<svg viewBox="0 0 ${mapWidth} ${mapHeight}" preserveAspectRatio="none" aria-label="${activeCollection.singular} connections">${lines}${offsets}</svg>` + films.map((film, i) => `<button class="node" data-film="${i}" style="left:${mapPositions[i].x}%;top:${mapPositions[i].y}%" aria-label="Show connections for ${escapeHTML(film.title)}" aria-pressed="false">${poster(i)}<span class="node-title">${escapeHTML(film.title)}</span>${session.itemPositions[i]?'<span class="manual-position-badge">placed by you</span>':''}</button>`).join('');
  renderNumericAxis(mapWidth,mapHeight);
  const magnets = getMagnets();
  $('magnetCount').max = Math.max(1, availableThemeCount);
  $('magnetCount').value = themeGroups.length || 1;
  $('magnetCount').disabled = availableThemeCount < 2;
  $('magnetCountValue').textContent = themeGroups.length;
  $('magnetCountHint').textContent = availableThemeCount ? `1 broad theme ↔ ${availableThemeCount} specific themes` : 'add labels to create themes';
  $('mapWorld').insertAdjacentHTML('beforeend', [...magnets].map(([label, position]) => {
    const theme = themeGroups.find(theme => theme.id === label);
    return `<button class="magnet" data-magnet="${escapeHTML(label)}" style="left:${position.x * 100}%;top:${position.y * 100}%;--magnet-hue:${(themeGroups.indexOf(theme) * 137.508 + 12) % 360}" title="${escapeHTML(theme.labels.join(' · '))} — drag to move; click to inspect theme" aria-label="Inspect ${escapeHTML(label)} theme">${escapeHTML(label)}${theme.labels.length > 1 ? `<small class="theme-count">${theme.labels.length}</small>` : ''}</button>`;
  }).join(''));
  $('showMagnets').checked = session.showMagnets !== false;
  $('mapWorld').classList.toggle('magnets-hidden', session.showMagnets === false);
  applyView();
  revealConnections(pinnedFilm ?? activeFilm);
  if (previous.size) {
    $('mapWorld').classList.add('is-moving');
    clearTimeout(mapMotionTimer);
    $('mapWorld').querySelectorAll('[data-film]').forEach(node=>{
      const before=previous.get(node.dataset.film),after=node.getBoundingClientRect();
      if (!before) return;
      const dx=(before.left-after.left)/zoom,dy=(before.top-after.top)/zoom;
      node.animate([{transform:`translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`},{transform:'translate(-50%, -50%)'}],{duration:550,easing:'cubic-bezier(.22,.61,.36,1)'});
    });
    mapMotionTimer=setTimeout(()=>$('mapWorld').classList.remove('is-moving'),550);
  } else { clearTimeout(mapMotionTimer); $('mapWorld').classList.remove('is-moving'); }
  // Record defaults as well as dragged numeric magnets, so a future default
  // change cannot move an existing browser-saved arrangement.
  if(!viewingSnapshot) {
    session.axisPositions ||= {};
    for(const axis of mapAxes)session.axisPositions[axis.source]={low:{...axis.low},high:{...axis.high}};
    save();
  }
}
function revealConnections(film) {
  activeFilm = film;
  $('mapWorld').querySelectorAll('[data-pair]').forEach(edge => {
    const visible = film !== null && edge.dataset.pair.split(',').map(Number).includes(film);
    edge.classList.toggle('is-revealed', visible);
    edge.setAttribute('aria-hidden', String(!visible));
    edge.setAttribute('tabindex', visible ? '0' : '-1');
  });
  $('mapWorld').querySelectorAll('[data-film]').forEach(node => {
    node.classList.toggle('is-active', Number(node.dataset.film) === film);
    node.setAttribute('aria-pressed', String(Number(node.dataset.film) === pinnedFilm));
  });
}
$('map').onpointerover = event => {
  const node = event.target.closest('[data-film]');
  if (node) { clearTimeout(hoverTimer); revealConnections(Number(node.dataset.film)); }
  if (event.target.closest('[data-pair]')) clearTimeout(hoverTimer);
};
$('map').onpointerout = event => {
  if (pinnedFilm !== null) return;
  if (event.target.closest('[data-film], [data-pair]') && !event.relatedTarget?.closest?.('[data-film], [data-pair]')) {
    hoverTimer = setTimeout(() => revealConnections(null), 250);
  }
};
$('map').onpointerleave = () => { clearTimeout(hoverTimer); revealConnections(pinnedFilm); };
$('map').onfocusin = event => {
  const node = event.target.closest('[data-film]');
  if (node) revealConnections(Number(node.dataset.film));
};
$('map').onfocusout = event => {
  if (!event.relatedTarget?.closest?.('[data-film], [data-pair]')) revealConnections(pinnedFilm);
};
$('showMagnets').onchange = event => {
  session.showMagnets = event.target.checked;
  $('mapWorld').classList.toggle('magnets-hidden', !session.showMagnets);
  save();
};
$('magnetCount').oninput = event => {
  session.displayPositions={};
  session.magnetCount = Number(event.target.value);
  magnetSignature = '';
  mapPositions = null;
  activeFilm = pinnedFilm = null;
  drawMap();
  save();
};
$('resetNumericMagnets').onclick=()=>{session.axisPositions={};session.displayPositions={};mapPositions=null;save();drawMap();};
$('resetMagnets').onclick = () => {
  session.displayPositions={};
  session.magnetPositions = {};
  mapPositions = null;
  save(); drawMap();
};
let influenceFrame = null;
$('sliders').oninput = event => {
  const key = event.target.dataset.weight;
  if (!sources.some(([source]) => source === key)) return;
  session.weights[key] = Number(event.target.value);
  session.displayPositions={};
  $('out-' + key).textContent = event.target.value;
  renderUmapControls();
  mapPositions = null;
  if (influenceFrame !== null) cancelAnimationFrame(influenceFrame);
  influenceFrame = requestAnimationFrame(() => { influenceFrame = null; if (session?.view === 'map') drawMap(true); });
  save();
};
$('contributions').onclick = event => {
  const pair = event.target.closest('[data-pair]');
  if (pair) inspect(...pair.dataset.pair.split(',').map(Number));
};
$('pairSelect').onchange = event => {
  if (event.target.value) inspect(...event.target.value.split(',').map(Number));
};
function inspectTheme(id, settings = false) {
  const theme = themeGroups.find(group => group.id === id);
  if (!theme) return;
  const associated=session.magnets.filter(m=>theme.labels.includes(PersonalSimilarity.normalizeLabel(m.label)));
  if(!settings&&associated.length){openRatings(associated[0].id,false,{themeId:id,magnetIds:associated.map(m=>m.id)});return;}
  inspection = null;
  $('inspectorContent').innerHTML = `<h2>${escapeHTML(theme.id)}</h2><p>${theme.labels.length > 1 ? `${theme.labels.length} similar labels combined into one shared theme magnet.` : 'one original label in this theme.'} Original wording is preserved below.</p><div class="theme-members">${theme.labels.map(label => {
    const origins = relationships().filter(relation => PersonalSimilarity.splitLabels(relation.label).includes(label));
    return `<section class="profile-label"><b>${escapeHTML(label)}</b>${themeByLabel.get(label) && themeByLabel.get(label) !== label ? `<span class="small-note">shared theme: ${escapeHTML(themeByLabel.get(label))}</span>` : ''}${origins.map(origin => `<button class="text-button" data-origin="${origin.a},${origin.b}">${escapeHTML(origin.label)} / ${escapeHTML(films[origin.a].title)} ↔ ${escapeHTML(films[origin.b].title)}</button>`).join('')}</section>`;
  }).join('')}</div><p>Plural variants and your explicitly requested groupings are combined. Automatic themes combine close semantic matches. Lowering the magnet count combines the closest themes into broader groups, which can contain different but related ideas. The magnet uses the group’s average embedding; its title is a representative original label. Nearby clusters use both label meaning and shared movies, rather than evenly spaced positions.</p>${theme.labels.length > 1 ? '<button id="separateTheme" class="primary" type="button">keep these labels separate</button>' : ''}<form id="combineTheme" class="combine-theme"><label for="themeMergeTarget">combine with another theme</label><select id="themeMergeTarget"><option value="">choose a theme…</option>${themeGroups.filter(other => other.id !== id).map(other => `<option value="${escapeHTML(other.id)}">${escapeHTML(other.id)}</option>`).join('')}</select><button type="submit">combine themes</button></form>`;
  const ratedMembers = session.magnets.filter(m => theme.labels.includes(PersonalSimilarity.normalizeLabel(m.label)));
  $('inspectorContent').insertAdjacentHTML('afterbegin', ratedMembers.map(m => `<button class="relation" data-edit-magnet="${escapeHTML(m.id)}">edit ${escapeHTML(m.label)} / ${activeCollection.singular} strengths →</button>`).join(''));
  if (theme.labels.length > 1) $('separateTheme').onclick = () => {
    session.magnetCount = null;
    session.themeSeparations ||= [];
    for (let i = 0; i < theme.labels.length; i++) for (let j = i + 1; j < theme.labels.length; j++) session.themeSeparations.push([theme.labels[i], theme.labels[j]]);
    magnetSignature = '';
    mapPositions = null;
    save();
    $('inspector').close();
    render();
  };
  $('combineTheme').onsubmit = event => {
    event.preventDefault();
    const other = themeGroups.find(group => group.id === $('themeMergeTarget').value);
    if (!other) return;
    const members = [...theme.labels, ...other.labels];
    session.magnetCount = null;
    session.themeMerges ||= [];
    session.themeMerges.push(members);
    session.themeSeparations = (session.themeSeparations || []).filter(pair => !pair.every(label => members.includes(label)));
    magnetSignature = '';
    mapPositions = null;
    save();
    $('inspector').close();
    render();
  };
  if (!$('inspector').open) $('inspector').showModal();
}
function profileHTML(index) {
  const profile = personalProfiles[index];
  if (!profile.size) return '<p>no labels yet</p>';
  return [...profile].map(([label, origins]) => `<div class="profile-label"><b>${escapeHTML(label)}</b>${themeByLabel.get(label) && themeByLabel.get(label) !== label ? `<span class="small-note">shared theme: ${escapeHTML(themeByLabel.get(label))}</span>` : ''}${origins.map(origin => origin.magnet ? `<button class="text-button" type="button" data-edit-magnet="${escapeHTML(origin.magnet)}">your rating: ${origin.rating} / 100 · edit</button>` : `<button class="text-button" type="button" data-origin="${origin.a},${origin.b}">from ${escapeHTML(films[origin.a].title)} ↔ ${escapeHTML(films[origin.b].title)}</button>`).join('')}</div>`).join('');
}
function personalMatchHTML(details) {
  if (details.reason === 'missing') return `<p>one or both ${activeCollection.plural} have no personal labels yet. this source is excluded for the pair.</p>`;
  if (details.reason === 'pending') return `<p>${labelError ? 'personal comparison is unavailable. close this panel and retry the model on the map.' : 'comparing label meanings… personal influence is excluded until ready.'}</p>`;
  return `<h3>strongest label matches</h3><ul class="label-matches">${details.matches.slice(0, 5).map(match => `<li><span>${escapeHTML(match.left)} ↔ ${escapeHTML(match.right)}</span><span>${Math.round(match.score * 100)} / 100</span></li>`).join('')}</ul>`;
}
$('inspectorContent').onclick = event => {
  const edit = event.target.closest('[data-edit-magnet]');
  if (edit) { $('inspector').close(); openRatings(edit.dataset.editMagnet); return; }
  const origin = event.target.closest('[data-origin]');
  if (origin) inspect(...origin.dataset.origin.split(',').map(Number));
};
function inspect(a, b) {
  inspection = [a, b];
  const values = evidence(a, b), x = films[a], y = films[b];
  if(isRestaurant) { inspectRestaurants(a,b,values); return; }
  $('inspectorContent').innerHTML = `<div class="inspect-pair">${poster(a)}${poster(b)}</div><h2>${escapeHTML(x.title)} ↔ ${escapeHTML(y.title)}</h2><p>combined affinity: ${Math.round(affinity(a, b) * 100)} / 100. this is a pairwise summary. UMAP proposes a computational layout; your ratings then pull films toward personal theme magnets. UMAP emphasizes neighborhoods, so map distances are not exact similarity scores. Dotted leaders mark artwork moved away from its semantic position to prevent overlap.</p>
    <section class="source-block"><h3>personal label meaning / ${values.personal === null ? 'not available' : Math.round(values.personal * 100)}</h3><p>your group themes and per-film strengths supply each film’s personal magnets. similar labels are combined into shared themes; theme magnets cluster using label meaning and the movies that share them. each film is pulled toward the average position of its own magnets; enabled text, metadata and poster comparisons also influence it.</p>
      <div class="label-profiles"><div><h4>${escapeHTML(x.title)}</h4>${profileHTML(a)}</div><div><h4>${escapeHTML(y.title)}</h4>${profileHTML(b)}</div></div>
      ${personalMatchHTML(values.personalDetails)}
      <p>the summary score averages each label’s closest semantic match in the other film’s labels, then average both directions. labels in the same shared theme count once. the layout uses the label magnets rather than this score as a direct item-to-item pull. you can drag a magnet to express a placement you disagree with; semantic relatedness does not establish opposition.</p>
    </section>
    <section class="source-block"><h3>factual metadata / ${Math.round(values.metadata * 100)}</h3><p>${escapeHTML(itemCreator(x))} / ${x.year}<br>${escapeHTML(itemCreator(y))} / ${y.year}</p><p>${activeCollection.creatorWord} match (1 or 0) and year proximity (1 − year gap / ${activeCollection.yearRange}, minimum 0), weighted equally. ${activeCollection.id === 'english' ? 'years refer to first publication, not the cover edition.' : 'years refer to film release.'} locally stored metadata: <a href="${x.metadataSource}" target="_blank" rel="noreferrer">${escapeHTML(x.title)} ↗</a> / <a href="${y.metadataSource}" target="_blank" rel="noreferrer">${escapeHTML(y.title)} ↗</a>. artwork is not an input to the metadata score.</p></section>
    <section class="source-block"><h3>synopsis meaning / ${Math.round(values.synopsis * 100)}</h3><p><b>${escapeHTML(x.title)}</b><br>${escapeHTML(x.synopsis)}</p><p><b>${escapeHTML(y.title)}</b><br>${escapeHTML(y.synopsis)}</p><p>these exact summaries were embedded with <a href="https://huggingface.co/Xenova/all-MiniLM-L6-v2" target="_blank" rel="noreferrer">MiniLM</a>. score = cosine similarity between normalized text embeddings (negative values clamped to 0). calculated once locally; personal labels use the same model on this computer: through the local server on localhost, or in a browser worker on a static site. no labels are sent to a third-party inference service. artwork is not an input to the synopsis score.</p></section>
    ${['title','visual','clip'].map(key=>`<section class="source-block"><h3>${escapeHTML(sources.find(source=>source[0]===key)[1])} / ${Math.round(values[key]*100)}</h3><p>${escapeHTML(mediaData.sources[key].method)}</p><p>source: ${escapeHTML(mediaData.sources[key].model)}. ${key==='title' ? 'compares the titles shown above.' : `compares the local ${activeCollection.imageWord} images shown above, including any lettering in the artwork.`}</p></section>`).join('')}
    <p>source scores are multiplied by their relative influence, then averaged. personal input is excluded while its embeddings load or if either film has no labels. all weights at zero gives no affinity. dashed lines show each film’s two strongest inferred connections above 40/100; every pair is inspectable in the selector.</p>`;
  if (!$('inspector').open) $('inspector').showModal();
}
$('closeInspector').onclick = () => { inspection = null; $('inspector').close(); };
$('inspector').onclose = () => { inspection = null; };
$('retryLabels').onclick = () => { refreshPersonalProfiles(true); updatePersonalMap(); };
$('map').onclick = event => {
  if (gestureConsumed && event.detail !== 0) return;
  const edge = event.target.closest('[data-pair]');
  if (edge) { inspect(...edge.dataset.pair.split(',').map(Number)); return; }
  const magnet = event.target.closest('[data-magnet]');
  if (magnet) { if (!magnetMoved || event.detail === 0) inspectTheme(magnet.dataset.magnet); return; }
  const node = event.target.closest('[data-film]');
  if (node) {
    const film = Number(node.dataset.film);
    if(itemMoved&&event.detail!==0)return;
    showObjectLabels(film);
    if (event.detail === 0 || matchMedia('(hover: none)').matches) pinnedFilm = pinnedFilm === film ? null : film;
    revealConnections(pinnedFilm ?? film);
  }
};
$('map').onkeydown = event => {
  const endpoint=event.target.closest('[data-axis-end]');
  if(endpoint&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) {
    event.preventDefault();
    const end=endpoint.dataset.axisEnd,source=endpoint.dataset.axisSource,p=mapAxes.find(axis=>axis.source===source)[end],step=event.shiftKey ? .04 : .01;
    moveAxisEndpoint(source,end,{x:p.x+(event.key==='ArrowRight'?step:event.key==='ArrowLeft'?-step:0),y:p.y+(event.key==='ArrowDown'?step:event.key==='ArrowUp'?-step:0)});
    save();$('mapWorld').querySelector(`[data-axis-source="${source}"][data-axis-end="${end}"]`).focus();return;
  }
  if (event.key === 'Escape') { pinnedFilm = null; revealConnections(null); }
  const item=event.target.closest('[data-film]');
  if(item&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) {
    event.preventDefault();
    const film=Number(item.dataset.film),old=session.itemPositions[film]?{...session.itemPositions[film]}:null;
    const p=old||{x:mapPositions[film].x/100,y:mapPositions[film].y/100},step=event.shiftKey ? .04 : .01;
    session.itemPositions[film]={x:p.x+(event.key==='ArrowRight'?step:event.key==='ArrowLeft'?-step:0),y:p.y+(event.key==='ArrowDown'?step:event.key==='ArrowUp'?-step:0)};
    commitItemMove(film,p,session.itemPositions[film],old);
    $('mapWorld').querySelector(`[data-film="${film}"]`).focus();
    return;
  }
  const magnet = event.target.closest('[data-magnet]');
  if (magnet && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
    event.preventDefault();
    const position = getMagnets().get(magnet.dataset.magnet);
    const step = event.shiftKey ? .04 : .01;
    moveMagnet(magnet.dataset.magnet, {
      x: position.x + (event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0),
      y: position.y + (event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0)
    });
    $('mapWorld').querySelectorAll('[data-magnet]').forEach(node => { if (node.dataset.magnet === magnet.dataset.magnet) node.focus(); });
    save();
  }
  const edge = event.target.closest('[data-pair]');
  if (edge && ['Enter', ' '].includes(event.key)) { event.preventDefault(); inspect(...edge.dataset.pair.split(',').map(Number)); }
};
function applyView() {
  $('mapWorld').style.transform = `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`;
  $('zoomReset').textContent = `${Math.round(zoom * 100)}%`;
}
function viewState() { return { zoom, panX: pan.x, panY: pan.y }; }
function setView(view) {
  zoom = view.zoom; pan = { x: view.panX, y: view.panY }; applyView();
}
function viewOrigin() { return { x: $('mapWorld').offsetWidth / 2, y: $('mapWorld').offsetHeight / 2 }; }
function mapPoint(clientX, clientY) {
  const bounds = $('map').getBoundingClientRect();
  return { x: clientX - bounds.left, y: clientY - bounds.top };
}
function changeZoom(factor, clientX, clientY) {
  const anchor = Number.isFinite(clientX) && Number.isFinite(clientY)
    ? mapPoint(clientX, clientY) : { x: $('map').clientWidth / 2, y: $('map').clientHeight / 2 };
  setView(MapNavigation.zoomAt(viewState(), factor, anchor, viewOrigin()));
}
function fitMapView() {
  const width = $('map').clientWidth, height = $('map').clientHeight;
  const worldWidth = $('mapWorld').offsetWidth, worldHeight = $('mapWorld').offsetHeight;
  if (!width || !height || !worldWidth || !worldHeight) return;
  const positions = [...(mapPositions || []), ...(mapAnchors || [])].map(p => ({x:p.x/100*worldWidth,y:p.y/100*worldHeight}));
  mapAxes.forEach(axis=>[axis.low,axis.high].forEach(p=>positions.push({x:p.x*worldWidth,y:p.y*worldHeight})));
  if (session.showMagnets !== false) getMagnets().forEach(p => positions.push({x:p.x*worldWidth,y:p.y*worldHeight}));
  const minX = Math.min(0, ...positions.map(p => p.x-65)), maxX = Math.max(worldWidth, ...positions.map(p => p.x+65));
  const minY = Math.min(0, ...positions.map(p => p.y-90)), maxY = Math.max(worldHeight, ...positions.map(p => p.y+90));
  zoom = Math.max(.05, Math.min(1, (width-30)/(maxX-minX), (height-30)/(maxY-minY)));
  pan = {x:width/2-worldWidth/2-zoom*((minX+maxX)/2-worldWidth/2), y:height/2-worldHeight/2-zoom*((minY+maxY)/2-worldHeight/2)};
  applyView();
}
$('zoomIn').onclick = () => changeZoom(1.15);
$('zoomOut').onclick = () => changeZoom(1 / 1.15);
$('zoomReset').onclick = fitMapView;
$('map').addEventListener('wheel', event => {
  event.preventDefault();
  if (nativeGesture) return;
  // Trackpad pinch is delivered as Ctrl+wheel in Chromium and Firefox.
  if (event.ctrlKey) changeZoom(Math.exp(-event.deltaY * .01), event.clientX, event.clientY);
  else {
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? $('map').clientHeight : 1;
    pan.x -= event.deltaX * unit; pan.y -= event.deltaY * unit;
    applyView();
  }
}, { passive: false });
// Safari trackpads expose pinch through GestureEvents instead of Ctrl+wheel.
$('map').addEventListener('gesturestart', event => {
  event.preventDefault();
  if (mapPointers.size > 1) return;
  nativeGesture = { view: viewState(), anchor: mapPoint(event.clientX, event.clientY) };
}, { passive: false });
$('map').addEventListener('gesturechange', event => {
  event.preventDefault();
  if (!nativeGesture || mapPointers.size > 1) return;
  setView(MapNavigation.zoomAt(nativeGesture.view, event.scale, nativeGesture.anchor, viewOrigin()));
}, { passive: false });
$('map').addEventListener('gestureend', event => { event.preventDefault(); nativeGesture = null; }, { passive: false });
window.addEventListener('gestureend', () => { nativeGesture = null; });
function beginPinch() {
  for (const id of mapPointers.keys()) $('map').setPointerCapture(id);
  clearTimeout(hoverTimer); pinnedFilm = null; revealConnections(null);
  const [a, b] = [...mapPointers.values()];
  pinchStart = {
    distance: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
    midpoint: mapPoint((a.x + b.x) / 2, (a.y + b.y) / 2), view: viewState()
  };
  if (magnetDrag && magnetMoved) save();
  if(itemDrag){itemDrag=null;$('mapWorld').classList.remove('item-dragging');drawMap();}
  if(axisDrag)save();
  axisDrag=null;
  magnetDrag = null; drag = null; nativeGesture = null;
  gestureConsumed = true;
  $('map').classList.remove('panning');
}
$('map').onpointerdown = event => {
  if (event.pointerType === 'touch') {
    if (!mapPointers.size) gestureConsumed = false;
    mapPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (mapPointers.size >= 2) {
      $('map').setPointerCapture(event.pointerId);
      beginPinch(); event.preventDefault(); return;
    }
  } else gestureConsumed = false;
  if (event.button !== 0) return;
  const endpoint=event.target.closest('[data-axis-end]');
  if(endpoint) {
    const end=endpoint.dataset.axisEnd,source=endpoint.dataset.axisSource,axis=mapAxes.find(axis=>axis.source===source),bounds=$('mapWorld').getBoundingClientRect();
    axisDrag={end,source,offsetX:(event.clientX-bounds.left)/bounds.width-axis[end].x,offsetY:(event.clientY-bounds.top)/bounds.height-axis[end].y};
    $('map').setPointerCapture(event.pointerId);event.preventDefault();return;
  }
  const magnet = event.target.closest('[data-magnet]');
  if (magnet) {
    magnetMoved = false;
    magnetStart = { x: event.clientX, y: event.clientY };
    magnetDrag = magnet.dataset.magnet;
    $('map').setPointerCapture(event.pointerId);
    event.preventDefault();
    return;
  }
  const item=event.target.closest('[data-film]');
  if(item) {
    itemMoved=false;
    const rect=item.getBoundingClientRect(),film=Number(item.dataset.film);
    itemDrag={film,startX:event.clientX,startY:event.clientY,offsetX:event.clientX-(rect.left+rect.width/2),offsetY:event.clientY-(rect.top+rect.height/2),before:session.itemPositions[film]?{...session.itemPositions[film]}:null,from:{x:mapPositions[film].x/100,y:mapPositions[film].y/100},position:null};
    $('map').setPointerCapture(event.pointerId);event.preventDefault();return;
  }
  if (event.target.closest('button, [data-pair]')) return;
  drag = { x: event.clientX, y: event.clientY, panX: pan.x, panY: pan.y };
  $('map').setPointerCapture(event.pointerId);
  $('map').classList.add('panning');
  event.preventDefault();
};
$('map').onpointermove = event => {
  if (mapPointers.has(event.pointerId)) mapPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (pinchStart && mapPointers.size >= 2) {
    const [a, b] = [...mapPointers.values()];
    const midpoint = mapPoint((a.x + b.x) / 2, (a.y + b.y) / 2);
    const factor = Math.hypot(b.x - a.x, b.y - a.y) / pinchStart.distance;
    setView(MapNavigation.pinch(pinchStart.view, pinchStart.midpoint, midpoint, factor, viewOrigin()));
    event.preventDefault(); return;
  }
  if(axisDrag) {
    const bounds=$('mapWorld').getBoundingClientRect();
    moveAxisEndpoint(axisDrag.source,axisDrag.end,{x:(event.clientX-bounds.left)/bounds.width-axisDrag.offsetX,y:(event.clientY-bounds.top)/bounds.height-axisDrag.offsetY});
    event.preventDefault();return;
  }
  if (magnetDrag) {
    if (!magnetMoved && Math.hypot(event.clientX - magnetStart.x, event.clientY - magnetStart.y) < 3) return;
    magnetMoved = true;
    const bounds = $('mapWorld').getBoundingClientRect();
    moveMagnet(magnetDrag, { x: (event.clientX - bounds.left) / bounds.width, y: (event.clientY - bounds.top) / bounds.height });
    return;
  }
  if(itemDrag) {
    if(!itemMoved&&Math.hypot(event.clientX-itemDrag.startX,event.clientY-itemDrag.startY)<4)return;
    itemMoved=true;
    const bounds=$('mapWorld').getBoundingClientRect();
    const point=MapCorrections.position({x:(event.clientX-itemDrag.offsetX-bounds.left)/bounds.width,y:(event.clientY-itemDrag.offsetY-bounds.top)/bounds.height});
    if(!point)return;
    itemDrag.position=point;
    const node=$('mapWorld').querySelector(`[data-film="${itemDrag.film}"]`);
    node.getAnimations().forEach(animation=>animation.cancel());
    node.style.left=`${point.x*100}%`;node.style.top=`${point.y*100}%`;
    $('mapWorld').classList.add('item-dragging');
    event.preventDefault();return;
  }
  if (!drag) return;
  pan = { x: drag.panX + event.clientX - drag.x, y: drag.panY + event.clientY - drag.y };
  applyView();
};
function moveMagnet(label, position) {
  session.displayPositions={};
  session.magnetPositions ||= {};
  const members = themeGroups.find(theme => theme.id === label)?.labels || [label];
  const bounded = { x: Math.max(.06, Math.min(.94, position.x)), y: Math.max(.15, Math.min(.88, position.y)) };
  session.magnetPositions = { ...session.magnetPositions, ...Object.fromEntries(members.map(member => [member, bounded])) };
  mapPositions = null;
  drawMap();
}
function endDrag(event) {
  if(axisDrag){save();axisDrag=null;}
  if(itemDrag) {
    const finished=itemDrag;itemDrag=null;
    $('mapWorld').classList.remove('item-dragging');
    if(itemMoved&&finished.position&&event?.type==='pointerup') {
      commitItemMove(finished.film,finished.from,finished.position,finished.before);
    } else if(itemMoved){mapPositions=null;drawMap();}
    else if(event?.type==='pointerup') {
      pinnedFilm=finished.film;
      showObjectLabels(finished.film);
      revealConnections(finished.film);
    }
  }
  const clickedTheme = magnetDrag && !magnetMoved && event?.type === 'pointerup' ? magnetDrag : null;
  if (magnetDrag && magnetMoved) save();
  magnetDrag = null; magnetStart = null; drag = null;
  $('map').classList.remove('panning');
  if (clickedTheme) { magnetMoved = true; inspectTheme(clickedTheme); }
}
function endMapPointer(event) {
  mapPointers.delete(event.pointerId);
  if (pinchStart) {
    if (mapPointers.size >= 2) { beginPinch(); return; }
    pinchStart = null;
    const remaining = [...mapPointers.values()][0];
    drag = remaining ? { x: remaining.x, y: remaining.y, panX: pan.x, panY: pan.y } : null;
    if (!remaining) $('map').classList.remove('panning');
    return;
  }
  endDrag(event);
}
$('map').onpointerup = endMapPointer;
$('map').onpointercancel = endMapPointer;
window.addEventListener('blur', () => {
  mapPointers.clear(); pinchStart = null; nativeGesture = null; endDrag();
});
initGroups();
initUmapControls();
initCorrections();
initCollections();
if (new URLSearchParams(location.search).get('snapshot')) {
  suspendedSession = session;
  session = null;
  viewingSnapshot = true;
  viewingTitle = 'published snapshot';
}
render();

let lastMapSize = '';
new ResizeObserver(entries => {
  const { width, height } = entries[0].contentRect;
  const size = `${width},${height}`;
  if (width && height && size !== lastMapSize && session?.view === 'map') {
    lastMapSize = size;
    mapPositions = null;
    drawMap();
  }
}).observe($('map'));

function renderUmapControls() {
  const config = session.umap;
  $('umapNeighbors').max = films.length - 1;
  $('umapNeighbors').value = config.nNeighbors;
  $('umapNeighborsValue').textContent = config.nNeighbors;
  $('umapMinDist').value = config.minDist;
  $('umapMinDistValue').textContent = config.minDist.toFixed(2);
  const disabled = !sources.some(([key]) => key !== 'personal' && session.weights[key] > 0);
  for (const id of ['umapNeighbors', 'umapMinDist', 'umapReshuffle']) $(id).disabled = disabled;
  $('umapHint').textContent = disabled ? `turn up a text, metadata or ${activeCollection.imageWord} influence to explore the UMAP layout. only your magnets influence labeled ${activeCollection.plural} right now.` : 'these controls change the computational layout; your ratings and magnets still influence placement. gaps aren’t proof of separate groups.';
}
function initUmapControls() {
  let frame = null;
  const update = () => {
    session.displayPositions={};
    mapPositions = null;
    save();
    if (frame !== null) cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => { frame = null; if (session?.view === 'map') { drawMap(true); } });
  };
  $('umapNeighbors').oninput = event => {
    session.umap.nNeighbors = Number(event.target.value);
    $('umapNeighborsValue').textContent = event.target.value;
    update();
  };
  $('umapMinDist').oninput = event => {
    session.umap.minDist = Number(event.target.value);
    $('umapMinDistValue').textContent = session.umap.minDist.toFixed(2);
    update();
  };
  $('umapReshuffle').onclick = () => { session.umap.seed = (session.umap.seed + 1) >>> 0; update(); };
  $('umapReset').onclick = () => { session.umap = UmapLayout.settings({}, films.length); renderUmapControls(); update(); };
}

function initCollections() {
  $('collectionNote').textContent = `${activeCollection.shortName.toLowerCase()} / ${films.length} ${activeCollection.plural}`;
  $('collectionSelect').innerHTML = collectionRegistry.map(c=>`<option value="${c.id}">${escapeHTML(c.name)}</option>`).join('');
  $('collectionSelect').value = activeCollection.id;
  $('collectionCredits').innerHTML = activeCollection.sourceNote;
  if(isRestaurant) document.body.classList.add('restaurant-collection');
  $('collectionPanel').setAttribute('aria-label', `${activeCollection.shortName} collection`);
  $('magnetCountDescription').textContent = `fewer magnets group labels into broader themes and rearrange the ${activeCollection.plural}.`;
  $('artworkNote').textContent = `select items and label what connects them. a rating of zero adds no connection to that magnet. ${activeCollection.imageWord} controls compare the artwork, not the ${activeCollection.singular} itself.`;
  if(isRestaurant) $('artworkNote').textContent='Name what connects these places to you: study breaks, comfort food, date nights, or anything else. Adjust cuisine, price, year and Yelp influences on the map.';
  $('hoverHint').textContent = `hover for connections / click an object for label sliders`;
  $('welcomeCopy').innerHTML = `explore ${activeCollection.name}.<br>select items, add your own labels, and reuse items across connections.`;
  $('welcomeArtwork').innerHTML = films.slice(0,3).map(f=>`<img src="${f.poster}" alt="">`).join('');
  $('map').setAttribute('aria-label', `${activeCollection.singular} relationship map. Pinch to zoom; drag the canvas to move.`);
  $('collectionSelect').onchange = event => {
    if (session) {
      save();
      try { sessionStorage.setItem('art-axes-switch-name', session.name); } catch {}
    }
    const url = new URL(location.href);
    url.searchParams.set('collection', event.target.value);
    location.assign(url.href);
  };
  let name;
  try { name = sessionStorage.getItem('art-axes-switch-name'); sessionStorage.removeItem('art-axes-switch-name'); } catch {}
  if (name) openParticipant(name);
}

function commitItemMove(film,from,to,before) {
  const positions=getMagnets();
  const themes=themeGroups.map(theme=>({...positions.get(theme.id),labels:theme.labels}));
  const updates=MapCorrections.movementRatings(film,from,to,themes,session.magnets,$('mapWorld').clientWidth,$('mapWorld').clientHeight);
  for(const change of updates)MapCorrections.setRating(session.magnets.find(m=>m.id===change.id),film,change.after);
  delete session.itemPositions[film];
  if (session.displayPositions) delete session.displayPositions[film];
  mapPositions=null;magnetSignature='';save();render();
  showPlacementCorrection(film,{before,updates});
}
function showObjectLabels(film) {
  const panel=$('placementCorrection');
  panel.hidden=false;
  panel.innerHTML=`<div class="panel-heading"><strong>${escapeHTML(films[film].title)} · label strengths</strong><button id="closeObjectLabels" class="quiet" type="button" aria-label="Close label sliders">×</button></div>${session.magnets.length?`<p>${viewingSnapshot?'Saved label strengths.':'Adjust how strongly each label applies. Changes save automatically.'}</p>${session.magnets.map((magnet,i)=>`<label class="object-label-rating"><span class="placement-strength"><span>${escapeHTML(magnet.label)}</span><output>${magnet.ratings[film]||0}</output></span><input data-object-label="${i}" aria-label="${escapeHTML(films[film].title)} connection to ${escapeHTML(magnet.label)}" type="range" min="0" max="100" step="1" value="${magnet.ratings[film]||0}" ${viewingSnapshot?'disabled':''}></label>`).join('')}`:'<p>No labels yet. Select & label items to create your first label.</p>'}`;
  $('closeObjectLabels').onclick=()=>{panel.hidden=true;};
  panel.oninput=event=>{
    const input=event.target;
    if(viewingSnapshot||input.dataset.objectLabel===undefined)return;
    const magnet=session.magnets[Number(input.dataset.objectLabel)];
    if(!magnet)return;
    MapCorrections.setRating(magnet,film,Number(input.value));
    input.closest('label').querySelector('output').textContent=magnet.ratings[film];
    delete session.itemPositions[film];
    if(session.displayPositions)delete session.displayPositions[film];
    mapPositions=null;magnetSignature='';
    refreshPersonalProfiles();save();drawMap(true);
  };
}
function showPlacementCorrection(film, options={}) {
  if(!session.itemPositions[film]&&!Object.hasOwn(options,'before'))return;
  const updates=options.updates||[],panel=$('placementCorrection');
  panel.hidden=false;
  panel.innerHTML=`<div class="panel-heading"><strong>${escapeHTML(films[film].title)} · connections updated</strong><button id="keepPlacement" class="quiet" type="button" aria-label="Close placement details">×</button></div>${updates.length?`<p>personal label strengths updated</p>${updates.map(change=>`<p class="placement-label">${escapeHTML(change.label)}: ${change.before} → ${change.after}</p>`).join('')}`:'<p>no personal label strengths changed for this move.</p>'}<p>this object follows its personal magnets as you move them.</p><div class="placement-actions">${Object.hasOwn(options,'before')?'<button id="undoPlacement" type="button">undo move</button>':''}${session.itemPositions[film]?'<button id="releasePlacement" type="button">let map place it</button>':''}</div>`;
  $('keepPlacement').onclick=()=>{panel.hidden=true;correctionDraft=null;};
  if($('releasePlacement'))$('releasePlacement').onclick=()=>{delete session.itemPositions[film];if(session.displayPositions)delete session.displayPositions[film];mapPositions=null;save();render();};
  if($('undoPlacement'))$('undoPlacement').onclick=()=>{
    if(options.before)session.itemPositions[film]=options.before;else delete session.itemPositions[film];
    for(const change of updates){const magnet=session.magnets.find(m=>m.id===change.id);if(magnet)MapCorrections.setRating(magnet,film,change.before);}
    mapPositions=null;magnetSignature='';save();render();
  };
}
function initCorrections() {
  $('clearPlacements').onclick=()=>{session.itemPositions={};session.displayPositions={};$('placementCorrection').hidden=true;correctionDraft=null;mapPositions=null;save();drawMap(true);};
}

function restaurantDetails(item) {
  return `<p>${escapeHTML(item.cuisine.join(' / '))} · ${'$'.repeat(item.price)} (approx.) · ${item.year ? 'opened '+item.year : 'opening year unknown'}</p><p>${escapeHTML(item.synopsis)}</p><p><a href="${item.metadataSource}" target="_blank" rel="noreferrer">restaurant / date source ↗</a> · <a href="${item.logoWebsite}" target="_blank" rel="noreferrer">logo source ↗</a> · <a href="${item.yelpSource}" target="_blank" rel="noreferrer">find on Yelp ↗</a></p>`;
}
function inspectRestaurants(a,b,values) {
  $('inspectorContent').innerHTML=`<div class="inspect-pair">${poster(a)}${poster(b)}</div><h2>${escapeHTML(films[a].title)} ↔ ${escapeHTML(films[b].title)}</h2><p>combined affinity: ${Math.round(affinity(a,b)*100)} / 100. Map distances emphasize neighborhoods, not exact scores.</p>${[a,b].map(i=>`<h3>${escapeHTML(films[i].title)}</h3>${restaurantDetails(films[i])}`).join('')}${sources.map(([key,title,description])=>`<section class="source-block"><h3>${escapeHTML(title)} / ${values[key]==null?'not available':Math.round(values[key]*100)}</h3><p>${escapeHTML(description)}</p>${key==='personal'?personalMatchHTML(values.personalDetails):''}</section>`).join('')}`;
  $('inspector').showModal();
}
function renderRestaurantRatings() {
  let panel=$('restaurantRatings');
  if(!panel) {panel=document.createElement('section');panel.id='restaurantRatings';panel.className='restaurant-ratings';$('collectionCredits').after(panel);}
  panel.innerHTML=`<h3>Yelp star ratings</h3><p>Yelp star averages supplied by the collection owner on December 1, 2026. You can override them below; these are snapshots, not a live feed.</p>${films.map((item,i)=>`<label>${escapeHTML(item.title)}<input aria-label="Yelp stars for ${escapeHTML(item.title)}" data-yelp="${i}" type="number" min="1" max="5" step="0.1" placeholder="unknown" value="${session.yelpRatings[item.title]?.value??item.yelpRating??''}"><a href="${item.yelpSource}" target="_blank" rel="noreferrer">Yelp ↗</a></label>`).join('')}`;
  panel.onchange=event=>{if(event.target.dataset.yelp===undefined)return;const item=films[Number(event.target.dataset.yelp)],value=Number(event.target.value);if(event.target.value==='' )delete session.yelpRatings[item.title];else if(!Number.isFinite(value)||value<1||value>5){event.target.reportValidity();return;}else session.yelpRatings[item.title]={value,entered:new Date().toISOString().slice(0,10)};if(!RestaurantCollection.hasRatings(session.yelpRatings))session.weights.yelp=0;mapPositions=null;save();update();};
}
