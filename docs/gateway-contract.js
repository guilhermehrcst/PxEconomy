/**
 * Validate already-normalized gateway data before it reaches the UI or ledger.
 * This deliberately does not manufacture, refresh or interpolate timestamps.
 */
import { validSymbol, priceCents } from './paper-core.js';

const LIMITS = Object.freeze({'b3-list':200,'paper-quotes':4,crypto:6,macro:3});
const SOURCES = Object.freeze({
  'b3-list':'https://brapi.dev/docs/acoes/list',
  'paper-quotes':'https://brapi.dev/docs/acoes',
  crypto:'https://www.coingecko.com/',
  macro:'https://dadosabertos.bcb.gov.br/'
});
const SERIES = Object.freeze({selic:[432,'% a.a.'],ipca:[433,'% no mês'],usd:[1,'BRL']});
const finite = v => typeof v==='number' && Number.isFinite(v);
const positive = v => finite(v) && v>0;
const numberOrNull = v => v===null || finite(v);
const nonnegativeOrNull = v => v===null || (finite(v) && v>=0);
const positiveOrNull = v => v===null || positive(v);
const stamp = (v, ceiling) => Number.isSafeInteger(v) && v>0 && v<=ceiling;
const cents = v => Number.isSafeInteger(v) && v>0 && v<=100_000_000;
const text = (v,n=200) => typeof v==='string' && v.length<=n;
const symbol = v => typeof v==='string' && /^[A-Z0-9]{4,12}$/.test(v);
const cryptoId = v => typeof v==='string' && /^[a-z0-9-]{1,100}$/.test(v);
const ticker = v => typeof v==='string' && /^[A-Z0-9$._-]{1,20}$/.test(v);
function logo(v, hosts) {
  if(v===null)return true;
  if(!text(v,2048))return false;
  try{const u=new URL(v);return u.protocol==='https:' && !u.username && !u.password &&
    !u.port && hosts.includes(u.hostname);}catch{return false;}
}
function history(v,limit,ceiling,validate){
  if(!Array.isArray(v)||v.length>limit)return false;
  let prev=0;
  for(const p of v){if(!Array.isArray(p)||p.length!==2||!stamp(p[0],ceiling)||
    p[0]<=prev||!validate(p[1]))return false;prev=p[0];}
  return true;
}
function paper(i,at){
  if(!validSymbol(i.symbol)||!text(i.name)||!cents(i.price)||
    !stamp(i.receivedAt,at)||!stamp(i.at,i.receivedAt+300_000)||
    !history(i.history,150,i.receivedAt+300_000,cents)||
    !Array.isArray(i.ohlc)||i.ohlc.length>150||
    ![i.change,i.pe].every(numberOrNull)||
    ![i.volume,i.marketCap].every(nonnegativeOrNull)||
    ![i.dayHigh,i.dayLow,i.open,i.previousClose,i.yearHigh,i.yearLow].every(positiveOrNull)||
    !logo(i.logo,['icons.brapi.dev']))return false;
  const closes=new Map(i.history);let prev=0;
  for(const p of i.ohlc){
    if(!p||!stamp(p.time,i.receivedAt+300_000)||p.time<=prev||
      ![p.open,p.high,p.low,p.close].every(positive)||
      p.high<Math.max(p.open,p.close)||p.low>Math.min(p.open,p.close)||
      !nonnegativeOrNull(p.volume)||priceCents(p.close)!==closes.get(p.time))return false;
    prev=p.time;
  }
  return true;
}
function b3(i){
  return symbol(i.symbol)&&text(i.name)&&positiveOrNull(i.price)&&numberOrNull(i.change)&&
    [i.volume,i.marketCap].every(nonnegativeOrNull)&&text(i.sector,80)&&text(i.subsector,100)&&
    text(i.type,20)&&i.quoteAt===null&&!Object.hasOwn(i,'receivedAt')&&!Object.hasOwn(i,'at')&&
    logo(i.logo,['icons.brapi.dev']);
}
function crypto(i,at){
  return cryptoId(i.id)&&ticker(i.symbol)&&text(i.name)&&i.currency==='USD'&&positive(i.price)&&
    stamp(i.at,at+300_000)&&text(i.lastUpdated,80)&&[i.change,i.change7d].every(numberOrNull)&&
    [i.marketCap,i.volume].every(nonnegativeOrNull)&&(i.rank===null||Number.isSafeInteger(i.rank))&&
    [i.high24h,i.low24h].every(positiveOrNull)&&logo(i.logo,['coin-images.coingecko.com','assets.coingecko.com'])&&
    Array.isArray(i.sparkline)&&i.sparkline.length<=400&&i.sparkline.every(positive);
}
function macro(i,at){
  const series=Object.hasOwn(SERIES,i.id)?SERIES[i.id]:null;
  if(!series||i.code!==series[0]||i.unit!==series[1]||!text(i.name)||!finite(i.value)||
    !history(i.history,90,at+86_400_000,finite)||!i.history.length)return false;
  const [lastTime,lastValue]=i.history.at(-1);
  const d=new Date(lastTime),date=[String(d.getUTCDate()).padStart(2,'0'),String(d.getUTCMonth()+1).padStart(2,'0'),d.getUTCFullYear()].join('/');
  return i.at===lastTime&&i.value===lastValue&&i.date===date;
}
export function validateGatewayData(data,key,now=Date.now()){
  if(!Object.hasOwn(LIMITS,key)||!data||!Array.isArray(data.items)||!data.items.length||
    data.items.length>LIMITS[key]||!Array.isArray(data.errors)||data.errors.length>LIMITS[key]||
    !stamp(data.fetchedAt,now+300_000)||!text(data.source,100)||data.sourceURL!==SOURCES[key]||
    !text(data.message,1000))return false;
  if(key==='b3-list'&&(!Number.isSafeInteger(data.totalCount)||data.totalCount<data.items.length||
    typeof data.hasNextPage!=='boolean'))return false;
  const ids=new Set();
  const validator=key==='paper-quotes'?paper:key==='b3-list'?b3:key==='crypto'?crypto:macro;
  for(const item of data.items){
    if(!item||typeof item!=='object'||Array.isArray(item)||!validator(item,data.fetchedAt))return false;
    const id=key==='crypto'||key==='macro'?item.id:item.symbol;
    if(ids.has(id))return false;ids.add(id);
  }
  for(const error of data.errors){
    if(!error||!text(error.message,500))return false;
    const id=key==='macro'?error.id:error.symbol;
    if(key==='paper-quotes'&&!validSymbol(id))return false;
    if(key==='macro'&&!Object.hasOwn(SERIES,id))return false;
    if(key==='paper-quotes'||key==='macro'){if(ids.has(id))return false;ids.add(id);}
  }
  return true;
}
