import { replay, usable, INITIAL, SYMBOLS, COMPANIES, isInt, validSymbol } from '../paper-core.js';

// Broad, descriptive groupings of the four supported businesses; not a B3 taxonomy.
const SECTORS=Object.freeze({PETR4:'Petróleo e gás',VALE3:'Mineração',ITUB4:'Serviços financeiros',MGLU3:'Varejo'});
export const ALLOCATION_KEYS=Object.freeze([...SYMBOLS,'CASH']);

function marks(quotes,now){
  if(!Array.isArray(quotes))throw new Error('Cotações inválidas.');
  const seen=new Set(),out=new Map();
  for(const q of quotes){
    if(!validSymbol(q?.symbol))continue;
    if(seen.has(q.symbol)){out.delete(q.symbol);continue;}
    seen.add(q.symbol);
    if(usable(q,now))out.set(q.symbol,q);
  }
  return out;
}
const percent=(value,total)=>total>0?value/total*100:null;
const sum=(rows,key)=>rows.reduce((n,r)=>n+r[key],0);

/** Replay the original ledger; all monetary fields use integer BRL cents. */
export function snapshot(orders,quotes=[],now=Date.now()){
  const {cash,positions,realized}=replay(orders),map=marks(quotes,now);
  const rows=SYMBOLS.filter(s=>positions[s]).map(symbol=>{
    const {qty,cost}=positions[symbol],q=map.get(symbol),value=q?qty*q.price:null;
    return {symbol,name:COMPANIES[symbol],sector:SECTORS[symbol],qty,cost,price:q?.price??null,quoteAt:q?.at??null,receivedAt:q?.receivedAt??null,value,unrealized:value===null?null:value-cost,weight:null};
  });
  const complete=rows.every(r=>r.value!==null),cost=sum(rows,'cost');
  const invested=complete?sum(rows,'value'):null,total=complete?cash+invested:null;
  const unrealized=complete?invested-cost:null,profit=complete?total-INITIAL:null;
  if(complete&&(!Number.isSafeInteger(total)||total<0||!Number.isSafeInteger(unrealized)||profit!==realized+unrealized))throw new Error('Valor patrimonial inválido.');
  const sectorMap=new Map();
  if(complete)for(const r of rows){r.weight=percent(r.value,total);sectorMap.set(r.sector,(sectorMap.get(r.sector)??0)+r.value);}
  const sectors=[...sectorMap].map(([name,value])=>({name,value,weight:percent(value,total),investedWeight:percent(value,invested)}));
  const hasInvested=complete&&invested>0;
  const hhi=hasInvested?rows.reduce((s,r)=>s+(r.value/invested)**2,0):null;
  return {cash,positions:rows,realized,cost,complete,invested,total,unrealized,profit,returnPct:complete?percent(profit,INITIAL):null,cashWeight:complete?percent(cash,total):null,hhi,effectivePositions:hhi===null?null:1/hhi,largestInvestedWeight:hasInvested?Math.max(...rows.map(r=>percent(r.value,invested))):null,sectors,orderCount:orders.length};
}

/** Percentage string -> integer basis points, no floating point parsing. */
export function parseTarget(raw){
  if(typeof raw!=='string'||!/^\d{1,3}(?:[.,]\d{1,2})?$/.test(raw.trim()))return null;
  const [whole,decimal='']=raw.trim().split(/[.,]/),bps=Number(whole)*100+Number(decimal.padEnd(2,'0'));
  return isInt(bps,0,10000)?bps:null;
}

/** Hypothetical monetary allocations, not executable share orders. */
export function targets(s,bps){
  if(!s?.complete||!isInt(s.total,1,Number.MAX_SAFE_INTEGER))throw new Error('Patrimônio não disponível.');
  if(!bps||typeof bps!=='object'||Object.keys(bps).length!==ALLOCATION_KEYS.length||!ALLOCATION_KEYS.every(k=>Object.hasOwn(bps,k)&&isInt(bps[k],0,10000))||ALLOCATION_KEYS.reduce((n,k)=>n+bps[k],0)!==10000)throw new Error('As metas devem somar exatamente 100%.');
  let assigned=0;
  const rows=SYMBOLS.map(symbol=>{
    const current=s.positions.find(r=>r.symbol===symbol)?.value??0;
    const target=Number(BigInt(s.total)*BigInt(bps[symbol])/10000n);assigned+=target;
    return {symbol,current,target,delta:target-current,bps:bps[symbol]};
  });
  const target=s.total-assigned;
  rows.push({symbol:'CASH',current:s.cash,target,delta:target-s.cash,bps:bps.CASH});
  return rows;
}

function daily(q,now){
  if(!Array.isArray(q?.history)||q.history.length>150)return null;
  const result=new Map();
  for(const p of q.history){
    if(!Array.isArray(p)||p.length!==2||!isInt(p[0],1,Math.min(now,8640000000000000))||!isInt(p[1],1,100000000))return null;
    const d=new Date(p[0]).toISOString().slice(0,10);
    if(result.has(d)&&result.get(d)!==p[1])return null;
    result.set(d,p[1]);
  }
  return result;
}

/** A fixed basket of CURRENT shares and cash, valued on common UTC dates.
 * Not a replay of historical portfolio returns, no cash yield or corporate actions.
 */
export function fixedBasket(s,quotes,benchmark,now=Date.now()){
  if(!s?.complete||!validSymbol(benchmark))return [];
  const q=marks(quotes,now),symbols=[...new Set([...s.positions.map(p=>p.symbol),benchmark])];
  const histories=new Map(symbols.map(symbol=>[symbol,daily(q.get(symbol),now)]));
  if([...histories.values()].some(v=>!v))return [];
  const reference=histories.get(benchmark),days=[...reference.keys()].filter(d=>symbols.every(symbol=>histories.get(symbol).has(d))).sort();
  if(days.length<2)return [];
  const value=d=>s.cash+s.positions.reduce((n,p)=>n+p.qty*histories.get(p.symbol).get(d),0);
  const initial=value(days[0]),refInitial=reference.get(days[0]);
  if(!isInt(initial,1,Number.MAX_SAFE_INTEGER))return [];
  const rows=days.map(day=>({day,basket:value(day)/initial*100,benchmark:reference.get(day)/refInitial*100}));
  return rows.every(r=>Number.isFinite(r.basket)&&Number.isFinite(r.benchmark))?rows:[];
}
