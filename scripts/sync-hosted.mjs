// Refresh the managed Sites source from the standalone app, without copying drafts.
import {cp,readdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const target=path.join(root,'hosted-community');
for(const entry of await readdir(path.join(root,'dist'),{withFileTypes:true})) {
 if(entry.name==='server'||entry.name==='client'||entry.name==='.openai')continue;
 await cp(path.join(root,'dist',entry.name),path.join(target,'public',entry.name==='index.html'?'app.html':entry.name),{recursive:true});
}
for(const name of ['profile-similarity.cjs','published-schema.cjs','community-cors.mjs'])await cp(path.join(root,'server',name),path.join(target,'lib/community',name));
console.log('Updated hosted-community/public and shared comparison logic. Build and deploy that Sites checkout to publish changes.');
