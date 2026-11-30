/* Add collections here with their own items, computed matrices and storage namespace. */
(function(root) {
  function chooseId(requested, saved, ids) {
    return ids.includes(requested) ? requested : ids.includes(saved) ? saved : ids[0];
  }
  function storageKey(id) { return id === 'ghibli' ? 'art-axes-film-sessions-v3' : `art-axes-${id}-sessions-v1`; }
  const api={chooseId,storageKey};
  if(typeof module !== 'undefined' && module.exports) module.exports=api; else root.CollectionCatalog=api;
})(globalThis);

// This bootstrap is browser-only; the small catalog helpers above also run in tests.
if (typeof window !== 'undefined') {
  globalThis.collectionRegistry = [
    {id:'ghibli',name:'Ghibli films',shortName:'Ghibli',singular:'film',plural:'films',imageWord:'poster',creatorWord:'director',yearRange:30,items:films,synopsis:synopsisData,media:mediaData,sourceNote:'posters via <a href="https://www.themoviedb.org/" target="_blank" rel="noreferrer">TMDB</a> / <a href="https://ghibliapi.vercel.app/" target="_blank" rel="noreferrer">Studio Ghibli API</a>.'},
    {id:'english',name:'High school English books',shortName:'English books',singular:'book',plural:'books',imageWord:'cover',creatorWord:'author',yearRange:100,items:englishBooks,synopsis:bookSynopsisData,media:bookMediaData,sourceNote:'cover editions via <a href="https://openlibrary.org/" target="_blank" rel="noreferrer">Open Library</a>. years refer to first publication; covers may be later editions.'}
  ];
  let saved;
  try { saved=localStorage.getItem('art-axes-active-collection'); } catch {}
  const id=CollectionCatalog.chooseId(new URLSearchParams(location.search).get('collection'),saved,collectionRegistry.map(c=>c.id));
  globalThis.activeCollection=collectionRegistry.find(c=>c.id===id);
  try { localStorage.setItem('art-axes-active-collection',id); } catch {}
  films=activeCollection.items; synopsisData=activeCollection.synopsis; mediaData=activeCollection.media;
}
