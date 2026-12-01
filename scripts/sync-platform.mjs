import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {pages,syncPage} from './platform-shell.mjs';
const args=process.argv.slice(2);
if(args.some(x=>x!=='--check'))throw Error('Usage: node scripts/sync-platform.mjs [--check]');
const check=args.includes('--check');let changed=0;
for(const [page] of pages){
 const path=fileURLToPath(new URL(`../docs/${page?page+'/':''}index.html`,import.meta.url));
 const previous=readFileSync(path,'utf8');const next=syncPage(previous,page);
 if(previous!==next){changed++;if(check)console.error('Stale shell: '+path);else writeFileSync(path,next);}
}
if(check&&changed)process.exitCode=1;
else console.log(check?'Platform shell is synchronized.':`${changed} page(s) updated.`);
