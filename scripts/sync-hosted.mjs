// Refresh shared backend modules only. The frontend stays on GitHub Pages.
import {cp} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const target=path.join(root,'hosted-community');
for(const name of ['published-schema.cjs','community-cors.mjs','backend-pages.mjs'])await cp(path.join(root,'server',name),path.join(target,'lib/community',name));
await cp(path.join(root,'dist/profile-similarity.js'),path.join(target,'lib/community/profile-similarity.cjs'));
console.log('Updated shared backend modules. The backend does not host a frontend copy.');
