# pairwise media graphs

Explore connections between films and books through themes, rankings, and an interactive map.

## Run locally

Use **Node 22+**.

```sh
npm install
npm run dev
```

Open [localhost:8083](http://localhost:8083).

## How it works

1. Enter a name and choose a collection from **collection** in the header.
2. Select any items from the full collection and give them a label. Items stay available to reuse across labels. Labels default to **manual only**: unselected items stay at zero. Choose **fill remaining with AI** in a label’s slider editor to enable estimates using label meaning and similarity to your examples. Switch back to manual only to stop future estimates; existing values remain. Open a saved label to inspect all items; AI-filled values are marked and saving the editor confirms every displayed value, including untouched zeros, and prevents AI from refilling those sliders.
3. Explore the map. Your themes become draggable magnets. Click an object to see its strength sliders for every saved label; adjustments save automatically and update the map. Published snapshots show read-only strengths. Click a magnet to adjust its associated items with strength sliders, or add other items to that theme.

The optional **help me** button suggests a selection using precomputed synopsis similarity (cuisine overlap for restaurants). You can change it, try another, or dismiss it; you always supply the label. Selecting items and applying the same label again adds them to that label without removing its other items.

The map has six influences:

- **Personal themes:** your labels and connection strengths.
- **Metadata:** shared author or director, plus publication or release year.
- **Synopsis similarity:** meaning of the plot summaries.
- **Title similarity:** meaning of the titles.
- **Artwork appearance:** colors and composition of covers or posters.
- **Artwork meaning (CLIP):** learned image features in the artwork.

Sliders use relative weights; zero removes an influence. The map blends UMAP views of the computational sources, then pulls items toward your magnets. **Neighborhood size** changes how many nearby items UMAP considers; **packing** changes how tightly they can cluster.

Drag an item (or focus it and use arrow keys) to automatically adjust its personal label strengths, then return it to the live layout. Moving toward a theme strengthens its labels; moving away weakens them. All personal labels can change, including labels not previously associated with that item. Updates depend on the change in distance, scaled by 30% of the map’s shorter dimension, and stay within 0–100. Collection evidence and global influence weights stay unchanged. **Undo move** restores both the prior position and strengths. Dragged items are not pinned: moving magnets continues to move them according to their updated strengths. Editing strengths in a magnet’s sliders releases the item’s manual position.

Hover an item to see connections, or inspect any pair for its scores. Drag empty canvas to pan and pinch or use the buttons to zoom.

## Collections and saved progress

Available collections:

- **Berkeley restaurants:** 13 places with personal labels, cuisine overlap, approximate price tier, opening-year proximity, and a Yelp star-rating influence. Local logo images come from official restaurant websites; asset URLs and any extraction crops are recorded in `dist/restaurants/sources.json`. Unknown years stay unknown; Yelp ratings are snapshots supplied by the collection owner on December 1, 2026, with participant overrides in the collection panel. Source links and date notes appear in restaurant details.
- **Ghibli films:** ten Studio Ghibli films.
- **High school English books:** ten books, including *To Kill a Mockingbird*, *The Great Gatsby*, *1984*, and *Pride and Prejudice*.

Each participant’s progress, rankings, magnets, and settings save separately for each collection in this browser. Labels are processed locally through the development server or a browser worker; no third-party inference service is used. Collection similarity scores are precomputed.

## Development

Run checks with `npm test`.

To refresh similarity data:

```sh
node scripts/build-synopsis.mjs                 # film summaries
node scripts/build-media-scores.mjs            # film titles and posters
node scripts/build-media-scores.mjs --english  # book summaries, titles and covers
```

Score builds may download public model weights. Add `--offline` to the media-score commands to use cached models.

To add a collection, register its items, score bundles, and settings in `dist/collections.js`, then include its data scripts in `dist/index.html`.

## Hosting and sources

For GitHub Pages, publish `main` from the repository root. Keep the root `index.html`, `.nojekyll`, and `dist/` together; no build step is needed.

Film artwork and metadata come from [TMDB](https://www.themoviedb.org/) and the [Studio Ghibli API](https://ghibliapi.vercel.app/). Book covers come from [Open Library](https://openlibrary.org/). Source links and edition details are stored with the collection data. Artwork belongs to its respective rights holders; cover comparisons describe the chosen edition’s artwork.

## Publishing and comparing people

Run `npm run dev` and open **community**. Publish a snapshot under the name you entered when signing in to get a profile link such as `/?collection=berkeley&user=kate`. Visitors can browse public labels and strengths. Publishing is explicit: subsequent local edits do not update the public snapshot until **update published snapshot** is clicked. A snapshot keeps label strengths, influence sliders, magnet positions, and objects you moved. **Unpublish** removes the public copy and keeps the local draft. Community shows a small map for each published person in the collection you choose, with a similarity percentage, and opens that map on its own page.

These are lightweight username profiles, not password-authenticated accounts. A private edit token is saved in the publishing browser; the public username link is read-only. Clearing browser storage loses editing access to existing publications. The profile name is the signed-in participant name, including spaces and capitalization. Other people may use the same display name; names are not verified identities.

**Community comparisons** separate shared perspectives from agreement: for example, “2 shared perspectives · 78% agreement.” Exact, explicitly equivalent, or semantically similar labels (MiniLM cosine ≥ 0.55) match one-to-one by meaning, independently of ratings. Short not-yet-visited variants such as “never tried,” “havent gone,” “haven’t been,” and “never been” share one meaning even without embeddings, and group together on the collective map. “Overrated,” “overhyped,” “prolly overrated,” and “not good / overhyped” also share a meaning, as do “fancy” and “fancy expensive bougie”. Original wording stays visible; qualified phrases such as “haven’t been in years” remain distinct. Agreement is averaged equally across matched perspectives; within each, it is `100 × (1 − sum absolute rating differences / sum maximum ratings)` on common human-rated objects. Joint zeros and AI estimates are excluded. Extra unmatched labels do not reduce agreement. No match shows “no shared perspectives yet,” while genuinely conflicting ratings can still yield 0%. Expand “shared perspectives” to inspect the matched wording and each score. Comparison runs in the browser using public and draft label vectors; the Node and hosted backend use the same algorithm. This is an exploratory measure of agreement within selected lenses, not compatibility.

Public snapshots are stored atomically in `DATA_DIR/publications.json` (default `.data/`, excluded from Git). The API supports listing and reading snapshots, publishing, token-protected updates/deletion, and comparisons. Keep regular backups of the data directory. This file store supports a single Node instance; use a shared database before running multiple instances.

### Always-on hosting

Static GitHub Pages and the existing static Netlify configuration cannot run the community backend. Deploy the Node app on an always-on service with a **persistent disk**, rather than a free service that sleeps or pauses. No Supabase project is required.

A container deployment is included:

```sh
docker build -t art-axes .
docker volume create art-axes-data
docker run -p 8083:8083 -v art-axes-data:/data art-axes
```

For a non-container host, use Node 22+, run `npm ci`, start `node scripts/serve.js`, and set `HOST=0.0.0.0`, `PORT` to the host’s assigned port, and `DATA_DIR` to its persistent volume path. Serve the frontend and API on the same domain. Keep `dist/models` with the app for local semantic comparisons. An always-on hosting account and persistent volume still need to be selected/configured; adding the code does not deploy a public service.

### Live deployment

The public app stays at [Art Axes on GitHub Pages](https://kxchier.github.io/art-axes/?collection=berkeley). Community calls the hosted Worker API at `https://art-axes-community.katechier.chatgpt.site/api/publications`, backed by managed Cloudflare D1 storage. The API explicitly allows the GitHub Pages origin, including preflights for publishing and edits. Visitors remain on GitHub Pages and do not need Node or a local server. The backend hosts only Community API routes; page URLs (including `/app`) redirect to GitHub Pages. No duplicate app assets are deployed there.

The managed Sites source checkout is `hosted-community/`; its `.openai/hosting.json` records the deployment identity and database binding. Refresh its shared backend logic with `node scripts/sync-hosted.mjs`, then build and publish that checkout using the Sites workflow. Keep the hosted API adapter in `hosted-community/app/api/publications/[[...segments]]/route.ts` in sync when changing server behavior. Hosted comparisons use label embeddings computed in each publisher’s browser; the Worker does not load the Node inference runtime. Existing GitHub Pages drafts remain in the same browser storage and stay available. An empty session for the same name and collection restores labels and strengths from the published snapshot, including a collection published on localhost. Later edits stay on that browser until they are published again. The private edit token stays in the browser that published.

### Local preview with live Community

`npm run dev` uses the same live Community service as GitHub Pages. The local Node server forwards only Community API requests; draft maps and label inference still stay local. Publishing from localhost is public, and shared profile links point to GitHub Pages. Local live-publication edit tokens use a separate browser key so old isolated-local snapshots are not mistaken for live publications.

For an isolated offline Community database instead, use `COMMUNITY_MODE=local npm run dev`. Its publications are not shared with the live site.

### Experimental collective restaurant map

Open **collective map** in the header, or `/?collection=berkeley&view=collective`, to explore everyone's labels in a dedicated full-page workspace. The map opens at a readable zoom; use “overview” to fit every theme or “readable view” to restore the close view. Comparison details float over the canvas only after selection. “Back to my map” and browser back/forward preserve the personal session; on small screens, the comparison panel opens only after selecting a label or restaurant. Labels use a deterministic spatial stress layout based on a 70/30 blend of group embedding cosine similarity and human mean-rating profile cosine similarity (on at least three common restaurants, with a semantic fallback for missing or all-zero profiles), with collision removal for readable cards. Restaurants float between their three strongest theme groups, weighted by squared mean human rating. Connection lines appear only on selection.

The collective map always combines everyone's latest published map in a broad-theme overview, showing up to 16 themes ranked by contributor count and label count. New labels automatically group using the same semantic threshold as community comparisons (cosine ≥ 0.55), with every cross-label pair required to pass to prevent loose chains. Explicit equivalents and punctuation variants are grouped first. Published and cached label vectors are reused, and the map regroups when new embeddings arrive. A similarity floor prevents forced merges without semantic evidence. Original wording and ratings remain accessible within each displayed theme. Theme names are representative participant labels, not generated category names.

The view uses the latest snapshot per username and excludes AI-filled ratings. Within a theme, each person's original ratings are averaged first, giving each person equal influence. People without a label do not contribute zeros; published zeros still count because older publications cannot distinguish unassigned values. Select a theme for **one label, many opinions**, or a restaurant for **one object, many perspectives**. Dot plots show individual contributions. Toggle restaurants for a labels-only view and pan/zoom or fit the overview. This experimental view never writes to a personal session or publication.
