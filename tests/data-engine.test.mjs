import test from 'node:test';
import assert from 'node:assert/strict';
import * as engine from '../docs/research/data-engine.mjs';
const meta={symbol:'NASDAQ:AAPL',currency:'USD',basis:'raw',source:'Authorized history file'};
const now='2026-12-01';
const parse=(csv,options=meta)=>engine.parseDailyCSV(csv,options,now);
const simple='Date,Close\n2026-01-05,100\n2026-01-06,110';
test('normalizes daily CSV with real OHLCV and sorted dates',()=>{
 const a=parse('\ufeffDate,Open,High,Low,Close,Volume\r\n2026-01-06,100,112,99,110,123\r\n2026-01-05,95,102,94,100,0\r\n');
 assert.deepEqual(a.rows,[{day:'2026-01-05',open:95,high:102,low:94,close:100,volume:0},{day:'2026-01-06',open:100,high:112,low:99,close:110,volume:123}]);
 assert.equal(a.symbol,'NASDAQ:AAPL');assert.equal(a.currency,'USD');assert.equal(a.origin,'imported');assert.equal(a.synthetic,false);assert.equal(a.at,null);assert.equal(a.basis,'raw');assert.equal(a.source,meta.source);
});
test('close-only rows stay close-only and missing volume remains null',()=>{
 const a=parse(simple);assert.deepEqual(a.rows[0],{day:'2026-01-05',open:null,high:null,low:null,close:100,volume:null});
});
test('semicolon-delimited quoted decimal comma accepts European data',()=>{
 const a=parse('Date;Open;High;Low;Close;Volume\n"2026-01-05";"10,20";11,0;10,1;10,50;20\n2026-01-06;10,5;12;10;11,25;30',{...meta,symbol:'XETR:SAP',currency:'EUR'});assert.equal(a.rows[0].open,10.2);assert.equal(a.rows[1].close,11.25);assert.equal(a.currency,'EUR');
});
test('identical duplicate days are counted; conflicting duplicates reject whole import',()=>{
 assert.equal(parse(simple+'\n2026-01-05,100').duplicates,1);assert.throws(()=>parse(simple+'\n2026-01-05,101'),/duplicad/i);
});
test('invalid calendar date, future date, negative, zero, NaN and huge prices reject',()=>{
 for(const row of ['2026-02-30,100','2027-01-01,100','2026-01-07,-1','2026-01-07,0','2026-01-07,NaN','2026-01-07,1e99','2026-01-07,10000000001','2026-01-07,1,000'])assert.throws(()=>parse(simple+'\n'+row));
});
test('rejects inconsistent candles, partial OHLC and volume without OHLC',()=>{
 for(const csv of ['date,open,high,low,close\n2026-01-05,10,9,8,10','date,open,close\n2026-01-05,9,10','date,close,volume\n2026-01-05,100,10','date,open,high,low,close,volume\n2026-01-05,10,11,9,10,-1'])assert.throws(()=>parse(csv));
});
test('unknown or repeated headers, malformed quoting and missing close reject',()=>{
 for(const csv of ['date,open\n2026-01-05,10','date,close,close\n2026-01-05,10,11','date,close,adjusted_close\n2026-01-05,10,11','date,close\n"2026-01-05,10'])assert.throws(()=>parse(csv));
});
test('metadata and provenance must be explicit and valid',()=>{
 for(const m of [{...meta,symbol:'AAPL'},{...meta,symbol:'<script>:AAPL'},{...meta,currency:'BTC'},{...meta,basis:'unknown'},{...meta,source:''},{...meta,source:'x\u0000y'}])assert.throws(()=>parse(simple,m));
});
test('insufficient observations and oversized series fail closed',()=>{
 assert.throws(()=>parse('date,close\n2026-01-05,100'),/duas/i);
 const data=['date,close',...Array.from({length:5001},(_,i)=>new Date(Date.UTC(2000,0,1+i)).toISOString().slice(0,10)+',100')].join('\n');assert.throws(()=>parse(data),/5.000|5000/i);
 assert.throws(()=>parse(' '.repeat(2000001)),/2 MB/i);
});
test('local session rejects duplicate asset or excessive assets without mutation',()=>{
 const a=parse(simple);const arr=engine.appendImported([],a);assert.deepEqual(arr,[a]);assert.throws(()=>engine.appendImported(arr,a),/já/i);assert.equal(arr.length,1);
 const full=Array.from({length:8},(_,i)=>({...a,symbol:'NASDAQ:X'+i}));assert.throws(()=>engine.appendImported(full,a),/8/);assert.equal(full.length,8);
});
test('comparison requires identical currency and basis and same origin, different asset',()=>{
 const a=parse(simple),b=parse(simple,{...meta,symbol:'NASDAQ:MSFT'});assert.equal(engine.compatibleSeries(a,b),true);
 for(const other of [a,{...b,currency:'BRL'},{...b,basis:'adjusted'},{...b,origin:'provider'},{...b,synthetic:true},null])assert.equal(engine.compatibleSeries(a,other),false);
});
test('existing demo/provider series compare in their own BRL mode only',()=>{
 assert.equal(engine.compatibleSeries({symbol:'DEMO A',synthetic:true},{symbol:'DEMO B',synthetic:true}),true);
 assert.equal(engine.compatibleSeries({symbol:'PETR4',synthetic:false},{symbol:'VALE3',synthetic:false}),true);
 assert.equal(engine.compatibleSeries({symbol:'DEMO A',synthetic:true},{symbol:'PETR4',synthetic:false}),false);
});
test('metadata unit of quotation is not silently converted',()=>{
 const a=parse(simple,{...meta,symbol:'LSE:AZN',currency:'GBX'});assert.equal(a.rows[0].close,100);assert.equal(a.currency,'GBX');
});
