import test from 'node:test';
import assert from 'node:assert/strict';
import * as coverage from '../docs/stock-coverage.mjs';

const settings=()=>coverage.stockWidgetConfig().settings;
test('direct B3 list requests up to 1000 while existing gateway stays within its 200-item contract',()=>{
  assert.equal(coverage.b3ListLimit(false),1000);
  assert.equal(coverage.b3ListLimit(true),200);
});
test('equity overview includes 60 distinct exchange-qualified tickers across five tabs',()=>{
  const tabs=settings().tabs;
  assert.deepEqual(tabs.map(t=>t.symbols.length),[16,12,12,10,10]);
  const symbols=tabs.flatMap(t=>t.symbols);
  assert.equal(new Set(symbols.map(x=>x.s)).size,60);
  assert.ok(symbols.every(x=>/^[A-Z0-9]+:[A-Z0-9.]+$/.test(x.s)&&typeof x.d==='string'&&x.d.length>0));
});
test('the initial tab contains Brazilian shares, including WEG and Banco do Brasil',()=>{
  const items=settings().tabs[0].symbols;
  assert.ok(items.every(x=>x.s.startsWith('BMFBOVESPA:')));
  for(const s of ['BMFBOVESPA:WEGE3','BMFBOVESPA:BBAS3','BMFBOVESPA:PETR4'])assert.ok(items.some(x=>x.s===s));
});
test('international tabs include US, European, Chinese and Australian listings',()=>{
  const symbols=settings().tabs.slice(1).flatMap(t=>t.symbols.map(x=>x.s));
  for(const s of ['NASDAQ:AAPL','NASDAQ:NVDA','NYSE:JPM','XETR:SAP','SIX:NESN','SZSE:002594','SSE:600519','ASX:BHP'])assert.ok(symbols.includes(s));
  assert.equal(symbols.filter(s=>s.startsWith('BMFBOVESPA:')).length,0);
});
test('widget sends symbol metadata, not manufactured quotes or credentials',()=>{
  const config=coverage.stockWidgetConfig();
  assert.equal(config.script,'https://s3.tradingview.com/external-embedding/embed-widget-market-overview.js');
  assert.equal(config.settings.showChart,true);
  assert.equal(config.settings.locale,'br');
  assert.ok(config.settings.tabs.flatMap(t=>t.symbols).every(s=>Object.keys(s).sort().join(',')==='d,s'));
  assert.equal(config.sourceURL,'https://www.tradingview.com/markets/');
});
test('each config is independent so a widget cannot mutate subsequent configuration',()=>{
  const first=coverage.stockWidgetConfig();first.settings.tabs[0].symbols[0].s='INVALID';
  assert.equal(settings().tabs[0].symbols[0].s,'BMFBOVESPA:PETR4');
});
