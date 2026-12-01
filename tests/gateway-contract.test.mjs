import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePaperQuote, parseB3List, parseCrypto, parseMacroSeries } from '../docs/market-data.js';
import { validateGatewayData } from '../docs/gateway-contract.js';
import { readGatewayEnvelope } from '../docs/gateway-client.js';
import { retryDelayMs, retryUntil } from '../docs/request-policy.js';
const now=Date.UTC(2026,11,1,18);
const q=parsePaperQuote('PETR4',{results:[{symbol:'PETR4',currency:'BRL',regularMarketPrice:32.17,regularMarketTime:new Date(now-1000).toISOString(),historicalDataPrice:[{date:(now-86400000)/1000,open:31,high:33,low:30,close:32.17,volume:100}]}]},now);
const paper={items:[q],errors:[],fetchedAt:now,source:'brapi.dev',sourceURL:'https://brapi.dev/docs/acoes',message:'Cotação'};
test('gateway preserves cents, quote timestamps, daily OHLC and cache metadata',()=>{
 const result=readGatewayEnvelope({version:1,route:'paper-quotes',cache:'hit',data:paper},'paper-quotes',now+60000);
 assert.equal(result.items[0].price,3217);assert.equal(result.items[0].receivedAt,now);
 assert.equal(result.items[0].at,now-1000);assert.equal(result.items[0].ohlc[0].close,32.17);assert.equal(result.transport.cache,'hit');
});
test('malformed prices, duplicate tickers and refreshed receipt times are rejected',()=>{
 for(const changes of [{price:32.17},{price:-1},{symbol:'AAPL'},{receivedAt:now+1},{at:now+300001},{history:[[now,0]]},{logo:'https://evil.example/a'},{ohlc:[{...q.ohlc[0],close:33}]}]){
  assert.equal(validateGatewayData({...paper,items:[{...q,...changes}]},'paper-quotes',now),false);
 }
 assert.equal(validateGatewayData({...paper,items:[q,q]},'paper-quotes',now),false);
 assert.equal(validateGatewayData({...paper,items:[q],errors:[{symbol:'PETR4',message:'failed'}]},'paper-quotes',now),false);
});
test('B3 list never becomes executable quote',()=>{
 const data=parseB3List({stocks:[{stock:'PETR4',name:'Petrobras',close:32.17}],totalCount:1},now);
 assert.equal(validateGatewayData(data,'b3-list',now),true);
 assert.equal(validateGatewayData({...data,items:[{...data.items[0],receivedAt:now}]},'b3-list',now),false);
 assert.equal(validateGatewayData({...data,items:[{...data.items[0],quoteAt:now}]},'b3-list',now),false);
});
test('crypto and SGS retain units and valid references',()=>{
 const coins=parseCrypto([{id:'bitcoin',symbol:'btc',name:'Bitcoin',current_price:30000,last_updated:new Date(now).toISOString()}],now);
 assert.equal(validateGatewayData(coins,'crypto',now),true);
 assert.equal(validateGatewayData({...coins,items:[{...coins.items[0],currency:'BRL'}]},'crypto',now),false);
 const series=parseMacroSeries([{data:'01/12/2026',valor:'12.50'}],{id:'selic',code:432,name:'Meta Selic',unit:'% a.a.'},now);
 const macro={items:[series],errors:[],fetchedAt:now,source:'Banco Central',sourceURL:'https://dadosabertos.bcb.gov.br/',message:'SGS'};
 assert.equal(validateGatewayData(macro,'macro',now),true);
 assert.equal(validateGatewayData({...macro,items:[{...series,unit:'BRL'}]},'macro',now),false);
 assert.equal(validateGatewayData({...macro,items:[{...series,value:13}]},'macro',now),false);
});
test('unknown routes, source links and malformed cache markers fail closed',()=>{
 assert.equal(validateGatewayData(paper,'__proto__',now),false);
 assert.equal(validateGatewayData({...paper,sourceURL:'https://evil.example'},'paper-quotes',now),false);
 assert.throws(()=>readGatewayEnvelope({version:1,route:'paper-quotes',cache:'other',data:paper},'paper-quotes',now));
});
test('Retry-After supports seconds, HTTP dates and a bounded minimum/maximum',()=>{
 assert.equal(retryDelayMs('120',now),120000);
 assert.equal(retryDelayMs(new Date(now+3600000).toUTCString(),now),3600000);
 for(const value of [null,'bad','1','-5','2.5'])assert.equal(retryDelayMs(value,now),60000);
 assert.equal(retryDelayMs('999999999999',now),86400000);
 assert.equal(retryUntil({retryAt:now+300000},now,now),now+300000);
 assert.equal(retryUntil({},now,now),now+60000);
});
