import test from 'node:test';
import assert from 'node:assert/strict';
import { createMarketService, GatewayError, RULES } from '../backend/market-service.js';
import { validateGatewayBase, readGatewayEnvelope } from '../docs/gateway-client.js';
import { parsePaperQuote } from '../docs/market-data.js';
const start=Date.UTC(2026,11,1,0,0,0);
function fixture(){
 const values=new Map();let time=start,calls=0,active=0,peak=0,fail=false,partial=false;
 const storage={async get(k){return values.get(k)},async put(k,v){values.set(k,v)}};
 const load=async key=>{calls++;active++;peak=Math.max(peak,active);await Promise.resolve();active--;if(fail)throw Error('secret upstream detail');return {items:[{symbol:'PETR4',receivedAt:time}],errors:partial?[{symbol:'VALE3'}]:[],fetchedAt:time,source:key};};
 const make=()=>createMarketService({storage,load,now:()=>time});
 return {make,advance:ms=>time+=ms,calls:()=>calls,peak:()=>peak,fail:()=>fail=true,partial:()=>partial=true,values};
}
test('concurrent clients use a single provider call; storage survives instance restart',async()=>{
 const f=fixture(),s=f.make();
 const results=await Promise.all(Array.from({length:10},()=>s.read('paper-quotes')));
 assert.equal(f.calls(),1);assert.equal(results[0].data.fetchedAt,start);
 f.advance(60000);const hit=await f.make().read('paper-quotes');
 assert.equal(hit.cache,'hit');assert.equal(hit.data.fetchedAt,start);assert.equal(hit.data.items[0].receivedAt,start);assert.equal(f.calls(),1);
});
test('expired cache refreshes and does not replace dates on cache hits',async()=>{
 const f=fixture(),s=f.make();await s.read('paper-quotes');f.advance(RULES['paper-quotes'].ttl+1);
 const fresh=await s.read('paper-quotes');assert.equal(fresh.cache,'miss');assert.equal(f.calls(),2);assert.equal(fresh.data.fetchedAt,start+RULES['paper-quotes'].ttl+1);
});
test('brapi routes are serialized',async()=>{
 const f=fixture(),s=f.make();await Promise.all([s.read('paper-quotes'),s.read('b3-list')]);assert.equal(f.calls(),2);assert.equal(f.peak(),1);
});
test('invalid routes cannot create cache keys or trigger provider access',async()=>{
 const f=fixture();await assert.rejects(f.make().read('https://example.org'),e=>e.status===404);
 assert.equal(f.calls(),0);assert.equal(f.values.size,0);
});
test('errors are sanitized and negatively cached',async()=>{
 const f=fixture(),s=f.make();f.fail();await assert.rejects(s.read('crypto'),e=>e instanceof GatewayError&&e.code==='provider_unavailable'&&!e.message.includes('secret'));
 await assert.rejects(s.read('crypto'),e=>e.status===503);assert.equal(f.calls(),1);
});
test('partial results have shorter cache and preserve errors',async()=>{
 const f=fixture(),s=f.make();f.partial();assert.equal((await s.read('macro')).data.errors.length,1);
 f.advance(60001);await s.read('macro');assert.equal(f.calls(),2);
});
test('daily budget persists across restart and resets at UTC midnight',async()=>{
 const f=fixture();
 f.values.set('budget:b3-list',{day:'2026-12-01',count:RULES['b3-list'].limit});
 await assert.rejects(f.make().read('b3-list'),e=>e.status===429&&e.code==='daily_budget');assert.equal(f.calls(),0);
 f.advance(86400000);await f.make().read('b3-list');assert.equal(f.calls(),1);
});
test('client accepts only explicit worker origin or local development',()=>{
 assert.equal(validateGatewayBase(''),'');assert.equal(validateGatewayBase('https://pxeconomy-market-api.example.workers.dev'),'https://pxeconomy-market-api.example.workers.dev');
 assert.equal(validateGatewayBase('http://127.0.0.1:8787'),'http://127.0.0.1:8787');
 for(const v of ['https://evil.example','https://example.workers.dev/path','https://a:b@example.workers.dev','https://example.workers.dev/?token=bad','http://example.workers.dev'])assert.throws(()=>validateGatewayBase(v));
});
test('gateway contract preserves original data and rejects mismatched or future envelopes',()=>{
 const q=parsePaperQuote('PETR4',{results:[{symbol:'PETR4',currency:'BRL',regularMarketPrice:32.17,regularMarketTime:new Date(start-1000).toISOString()}]},start);
 const data={items:[q],errors:[],fetchedAt:start,source:'brapi.dev',sourceURL:'https://brapi.dev/docs/acoes',message:'Cotação'};
 const packet={version:1,route:'paper-quotes',cache:'hit',data};
 assert.deepEqual(readGatewayEnvelope(packet,'paper-quotes',start+60000),{...data,transport:{mode:'gateway',cache:'hit'}});
 assert.throws(()=>readGatewayEnvelope({...packet,route:'crypto'},'paper-quotes',start));
 assert.throws(()=>readGatewayEnvelope({...packet,data:{...data,fetchedAt:start+300001}},'paper-quotes',start));
});
