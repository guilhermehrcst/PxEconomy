import test from 'node:test';
import assert from 'node:assert/strict';
import {rsi,bollinger,macd} from '../docs/technical-indicators.js';
import {prepareFinancialData,financialReadout,periodReturn} from '../docs/chart-data.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
const up=Array.from({length:60},(_,i)=>i+1);
test('Wilder RSI seed, recurrence and warm-up',()=>{
 const a=rsi(up);assert.equal(a[13],null);assert.equal(a[14],100);
 assert.equal(rsi([...up].reverse())[14],0);assert.equal(rsi(Array(20).fill(10))[14],50);
 near(rsi([10,12,11,14,13],3)[3],100*5/6);near(rsi([10,12,11,14,13],3)[4],100*10/15);
});
test('Bollinger trailing population deviation',()=>{
 const a=bollinger([1,2,3,4],3,2);assert.equal(a[1],null);
 near(a[2].middle,2);near(a[2].upper,2+2*Math.sqrt(2/3));near(a[2].lower,2-2*Math.sqrt(2/3));
 near(a[3].middle,3);assert.deepEqual(bollinger(Array(20).fill(10))[19],{middle:10,upper:10,lower:10});
});
test('MACD seeds and signal warm-up',()=>{
 const a=macd(up);assert.equal(a[24],null);near(a[25].line,7);assert.equal(a[25].signal,null);
 assert.equal(a[32].histogram,null);near(a[33].signal,7);near(a[33].histogram,0);
 const f=macd(Array(60).fill(10));near(f[33].line,0);near(f[33].signal,0);near(f[33].histogram,0);
});
test('indicator outputs are causal and use full series',()=>{
 const series=up.map((v,i)=>[Date.UTC(2026,8,1+i),v]);
 const first=prepareFinancialData({series}),extended=prepareFinancialData({series:[...series,[Date.UTC(2026,8,61),1000]]});
 for(let i=0;i<first.rows.length;i++)assert.deepEqual(financialReadout(extended.rows[i]),financialReadout(first.rows[i]));
 assert.equal(first.studies.rsi.length,46);assert.equal(first.studies.signal.length,27);assert.equal(first.studies.upper.length,41);
});
test('period return uses observations in selected window',()=>{
 const d=prepareFinancialData({series:up.map((v,i)=>[Date.UTC(2026,8,1+i),v])});
 near(periodReturn(d.rows,'3mo'),5900);near(periodReturn(d.rows,'1mo'),100);assert.equal(periodReturn([]),null);
});
test('invalid indicator parameters fail closed',()=>{
 assert.throws(()=>rsi([1,0]));assert.throws(()=>bollinger([1,2],0));assert.throws(()=>macd([1,2],26,12));
});
