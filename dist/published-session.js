/* Turn a public collection snapshot into local label magnets. */
(function (root) {
  function magnetsFromPublication(publication, titles) {
    if (!publication || !Array.isArray(publication.labels) || !Array.isArray(titles) || titles.length < 2) return [];
    const indexByTitle = new Map(titles.map((title, i) => [title, i]));
    return publication.labels.slice(0, 100).flatMap((entry, n) => {
      if (!entry || typeof entry.label !== 'string' || !entry.label.trim() || !Array.isArray(entry.ratings)) return [];
      const ratings = titles.map(() => 0);
      const inferred = [];
      (Array.isArray(publication.items) ? publication.items : []).forEach((title, i) => {
        const target = indexByTitle.get(title);
        if (target == null) return;
        const value = entry.ratings[i];
        if (!Number.isFinite(value)) return;
        ratings[target] = Math.max(0, Math.min(100, Math.round(value)));
        if (Array.isArray(entry.inferred) && entry.inferred.includes(i)) inferred.push(target);
      });
      const manualRatings = ratings.flatMap((value, i) => value > 0 && !inferred.includes(i) ? [i] : []);
      const groupMembers = ratings.flatMap((value, i) => value > 0 ? [i] : []);
      const idBase = typeof publication.id === 'string' ? publication.id.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 40) : 'snapshot';
      return [{
        id: `published-${idBase}-${n}`,
        label: entry.label.trim().slice(0, 100),
        aiAssist: false,
        inferred,
        manualRatings,
        ratings,
        groupMembers,
        rankOrder: []
      }];
    });
  }

  function vectorsFromPublication(publication) {
    const vectors = [];
    if (!publication?.labelVectors || typeof publication.labelVectors !== 'object') return vectors;
    for (const [label, vector] of Object.entries(publication.labelVectors)) {
      if (typeof label === 'string' && label.length && label.length <= 100 && Array.isArray(vector) && vector.length === 384 && vector.every(Number.isFinite)) vectors.push([label, vector.slice()]);
    }
    return vectors;
  }

  function point(value) {
    if (!Number.isFinite(value?.x) || !Number.isFinite(value?.y)) return null;
    return {
      x: Math.max(-20, Math.min(20, Math.round(value.x * 1000) / 1000)),
      y: Math.max(-20, Math.min(20, Math.round(value.y * 1000) / 1000))
    };
  }

  function applyLayout(session, layout, titles) {
    if (!session || !layout || typeof layout !== 'object') return session;
    if (layout.weights && typeof layout.weights === 'object' && session.weights) {
      for (const [key, value] of Object.entries(layout.weights)) {
        if (!Object.hasOwn(session.weights, key) || !Number.isFinite(value)) continue;
        session.weights[key] = Math.max(0, Math.min(100, Math.round(value)));
      }
    }
    session.magnetPositions = {};
    for (const [label, pos] of Object.entries(layout.magnetPositions || {})) {
      const next = point(pos);
      if (next && typeof label === 'string') session.magnetPositions[label] = next;
    }
    session.itemPositions = {};
    session.axisPositions = {};
    for (const key of ['price','year','yelp']) {
      const low=point(layout.axisPositions?.[key]?.low),high=point(layout.axisPositions?.[key]?.high);
      if(low&&high)session.axisPositions[key]={low,high};
    }
    session.displayPositions = {};
    const placed = layout.placeWithoutBadge ? session.displayPositions : session.itemPositions;
    titles.forEach((title, index) => {
      const display = point(layout.displayPositions?.[title]);
      if (display) session.displayPositions[index] = display;
      const next = point(layout.itemPositions?.[title]);
      if (next) placed[index] = next;
    });
    if (Number.isInteger(layout.magnetCount) && layout.magnetCount > 0) session.magnetCount = layout.magnetCount;
    session.showMagnets = layout.showMagnets !== false;
    if (layout.umap && typeof layout.umap === 'object') session.umap = { ...(session.umap || {}), ...layout.umap };
    if (Array.isArray(layout.themeSeparations)) session.themeSeparations = layout.themeSeparations;
    if (Array.isArray(layout.themeMerges)) session.themeMerges = layout.themeMerges;
    if (layout.yelpRatings && session.yelpRatings) {
      for (const [title, rating] of Object.entries(layout.yelpRatings)) {
        const value = Number(rating?.value);
        if (titles.includes(title) && Number.isFinite(value)) session.yelpRatings[title] = { value, entered: String(rating.entered || '') };
      }
    }
    return session;
  }

  const kateBerkeleyLayout = {
    weights: { personal: 60, cuisine: 0, price: 0, year: 0, yelp: 20 },
    magnetPositions: {
      'not good / overhyped': { x: 0.177, y: 0.358 },
      'soupy noodles': { x: 0.767, y: 0.393 },
      'never tried': { x: 0.135, y: 0.654 },
      'eli likes :3': { x: 0.812, y: 0.755 },
      'pizza / american': { x: 0.366, y: 0.836 },
      'breakfast / brunch': { x: 0.579, y: 0.852 }
    },
    magnetCount: 6,
    umap: { nNeighbors: 4, minDist: 0.2, seed: 42 },
    showMagnets: true
  };
  kateBerkeleyLayout.preview = {
    items: [
      { title: 'Top Dog', x: 0.249, y: 0.482 },
      { title: 'Zhangliang Malatang', x: 0.61, y: 0.5 },
      { title: 'Imm Thai Street Food', x: 0.698, y: 0.493 },
      { title: 'Noodle Dynasty', x: 0.771, y: 0.497 },
      { title: 'Comal', x: 0.239, y: 0.681 },
      { title: 'Chez Panisse', x: 0.322, y: 0.623 },
      { title: 'Cheese Board Pizza', x: 0.448, y: 0.648 },
      { title: 'Ippudo', x: 0.637, y: 0.671 },
      { title: 'Mezzo', x: 0.723, y: 0.673 },
      { title: 'Freshroll', x: 0.81, y: 0.66 },
      { title: 'Jupiter', x: 0.32, y: 0.775 },
      { title: 'Berkeley Social Club', x: 0.612, y: 0.799 },
      { title: 'La Note', x: 0.633, y: 0.823 }
    ],
    magnets: Object.entries(kateBerkeleyLayout.magnetPositions).map(([label, position]) => ({ label, ...position }))
  };

  function arrangementFor(publication) {
    const name = String(publication?.username || publication?.owner || '').toLocaleLowerCase();
    if (publication?.collection === 'berkeley' && name === 'kate') return kateBerkeleyLayout;
    return null;
  }

  function previewForPublication(publication, livePreview) {
    if (livePreview?.items?.length) return livePreview;
    if (publication?.layout?.preview?.items?.length) return publication.layout.preview;
    const known = arrangementFor(publication);
    if (known?.preview?.items?.length) return known.preview;
    const labels = Array.isArray(publication?.labels) ? publication.labels : [];
    const items = Array.isArray(publication?.items) ? publication.items : [];
    if (!labels.length || !items.length) return { items: [], magnets: [] };
    const magnets = labels.map((label, i) => {
      const angle = -Math.PI / 2 + (i / labels.length) * Math.PI * 2;
      return { label: label.label, x: 0.5 + Math.cos(angle) * 0.34, y: 0.5 + Math.sin(angle) * 0.32 };
    });
    return {
      magnets,
      items: items.map((title, index) => {
        let x = 0, y = 0, weight = 0;
        labels.forEach((label, i) => {
          const strength = Number(label.ratings?.[index]) || 0;
          if (strength <= 0) return;
          x += magnets[i].x * strength; y += magnets[i].y * strength; weight += strength;
        });
        return { title, x: weight ? x / weight : 0.5, y: weight ? y / weight : 0.5 };
      })
    };
  }

  const api = { magnetsFromPublication, vectorsFromPublication, applyLayout, arrangementFor, previewForPublication };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PublishedSession = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
