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
2. Name what a suggested group has in common, or skip it. Then rank that group’s items from least to most connected to your theme.
3. Explore the map. Your themes become draggable magnets. Click a magnet to adjust its associated items with strength sliders, or add other items to that theme.

Suggested groups come from plot-summary similarity. Choose broader or smaller groups. Your labels and rankings supply the personal interpretation.

The map has six influences:

- **Personal themes:** your labels and connection strengths.
- **Metadata:** shared author or director, plus publication or release year.
- **Synopsis similarity:** meaning of the plot summaries.
- **Title similarity:** meaning of the titles.
- **Artwork appearance:** colors and composition of covers or posters.
- **Artwork meaning (CLIP):** learned image features in the artwork.

Sliders use relative weights; zero removes an influence. The map blends UMAP views of the computational sources, then pulls items toward your magnets. **Neighborhood size** changes how many nearby items UMAP considers; **packing** changes how tightly they can cluster.

Drag an item (or focus it and use arrow keys) to save a manual placement. Dropping near a magnet suggests a personal-strength update; apply it or keep just the position. This never changes the factual similarities or global influence weights. Use **undo move**, **let map place it**, or **clear manual placements** to return to automatic placement. Editing an item’s strength in a magnet’s sliders also releases that item’s manual position.

Hover an item to see connections, or inspect any pair for its scores. Drag empty canvas to pan and pinch or use the buttons to zoom.

## Collections and saved progress

Available collections:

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
