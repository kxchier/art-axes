// Refresh cover assets and record the source editions from Open Library.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
import sharp from 'sharp';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const run=promisify(execFile);
const download=async url=>(await run('curl',['-fsSL','--max-time','40','--retry','1',url],{encoding:'buffer',maxBuffer:12_000_000})).stdout;
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),context={};
vm.runInNewContext(await fs.readFile(path.join(root,'dist/books.js'),'utf8')+';this.books=englishBooks;',context);
const dir=path.join(root,'dist/books');await fs.mkdir(dir,{recursive:true});
const sources=[];
for(let i=0;i<context.books.length;i++){
 const book=context.books[i];
 const edition=JSON.parse((await download(`https://openlibrary.org/isbn/${book.isbn}.json`)).toString());
 const bytes=await download(`${book.posterSource}?default=false`);
 const metadata=await sharp(bytes).metadata();
 if(metadata.width<60 || metadata.height<90)throw new Error(`${book.title}: missing cover`);
 await sharp(bytes).resize({width:400,height:600,fit:'inside',withoutEnlargement:true}).jpeg({quality:88}).toFile(path.join(dir,`${i}.jpg`));
 sources.push({title:book.title,isbn:book.isbn,edition:edition.key,editionTitle:edition.title,editionPublishDate:edition.publish_date,works:edition.works,coverSource:book.posterSource});
 console.log(`${i+1}/10 ${book.title}: ${edition.title} (${edition.key})`);
}
await fs.writeFile(path.join(dir,'sources.json'),JSON.stringify(sources,null,2)+'\n');
