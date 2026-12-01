import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const pages=['','research','fundamentals','portfolio','quant','risk','economy'];
const origin='https://example.test/PxEconomy/';
const pageURL=p=>new URL(p ? `${p}/` : './',origin).href;
const html=p=>readFileSync(`docs/${p ? `${p}/` : ''}index.html`,'utf8');
for(const page of pages){
 test(`${page||'market'} provides every workspace route with a single active destination`,()=>{
  const block=html(page).match(/<nav\b[^>]*class="px-module-nav"[^>]*>([\s\S]*?)<\/nav>/);
  assert.ok(block,'Shared workspace navigation missing');
  const links=[...block[1].matchAll(/<a\s+href="([^"]+)"([^>]*)>/g)];
  assert.equal(links.length,7);
  assert.deepEqual(links.map(m=>new URL(m[1],pageURL(page)).href),pages.map(pageURL));
  assert.deepEqual(links.filter(m=>m[2].includes('aria-current="page"')).map(m=>new URL(m[1],pageURL(page)).href),[pageURL(page)]);
 });
}
test('the static generator reports synchronized markup without writing files',()=>{
 const before=pages.map(html);
 execFileSync(process.execPath,['scripts/sync-platform.mjs','--check'],{stdio:'pipe'});
 assert.deepEqual(pages.map(html),before);
});
