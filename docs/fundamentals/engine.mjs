// Annual consolidated statements in millions of the declared reporting currency.
export const FIELDS=['revenue','gross','operating','net','ownersNet','cfo','capex','assets','liabilities','equity','ownersEquity','currentAssets','currentLiabilities'];
const nonnegative=new Set(['revenue','capex','assets','liabilities','currentAssets','currentLiabilities']);
const currencies=new Set(['BRL','USD','EUR','GBP','JPY','CHF','CAD','AUD','CNY','HKD','KRW','INR','MXN','SEK','NOK','DKK','SGD','NZD','ZAR','ARS','CLP']);
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const has=Number.isFinite;
const pos=v=>has(v)&&v>0;
const text=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[\x00-\x1f\x7f]/.test(v);
export function validateCompany(input,today=new Date().toISOString().slice(0,10)){
 if(!input||!text(input.symbol,32)||!/^([A-Z0-9]{2,16}):[A-Z0-9.-]{1,15}$/.test(input.symbol)||!text(input.name,100)||!currencies.has(input.currency)||!['IFRS','US GAAP'].includes(input.standard)||!text(input.source,200))throw Error('Identificação, moeda, norma ou fonte inválida.');
 if(!Array.isArray(input.rows)||input.rows.length<1||input.rows.length>10)throw Error('Informe de 1 a 10 exercícios anuais.');
 const years=new Set();const rows=input.rows.map(raw=>{
  if(!raw||!validDate(raw.end)||raw.end<'1900-01-01'||raw.end>today||years.has(raw.end.slice(0,4)))throw Error('Data fiscal inválida ou exercício duplicado.');
  years.add(raw.end.slice(0,4));const r={end:raw.end};
  for(const k of FIELDS){const v=raw[k];if(v==null){r[k]=null;continue;}if(!has(v)||Math.abs(v)>1e12||(nonnegative.has(k)&&v<0))throw Error('Valor inválido em '+k+'.');r[k]=v;}
  if(r.revenue===null)throw Error('A receita anual é obrigatória.');
  if([r.assets,r.liabilities,r.equity].every(has)&&Math.abs(r.assets-r.liabilities-r.equity)>2)throw Error('Ativo não concilia com passivo e patrimônio (tolerância de 2 milhões).');
  if((has(r.assets)&&has(r.currentAssets)&&r.currentAssets>r.assets)||(has(r.liabilities)&&has(r.currentLiabilities)&&r.currentLiabilities>r.liabilities))throw Error('Totais circulantes inconsistentes.');
  return r;
 }).sort((a,b)=>a.end.localeCompare(b.end));
 return {symbol:input.symbol,name:input.name.trim(),currency:input.currency,standard:input.standard,source:input.source.trim(),origin:'local',rows};
}
const ratio=(a,b,scale=1)=>has(a)&&pos(b)&&has(a/b*scale)?a/b*scale:null;
const mean=(a,b)=>pos(a)&&pos(b)?a/2+b/2:null;
export function metrics(r,prior=null){
 const days=prior&&validDate(r.end)&&validDate(prior.end)?(Date.parse(r.end)-Date.parse(prior.end))/86400000:0;
 const adjacent=days>=350&&days<=380;
 const fcf=has(r.cfo)&&has(r.capex)&&r.capex>=0?r.cfo-r.capex:null;
 const growth=adjacent?ratio(r.revenue,prior.revenue):null;
 return {grossMargin:ratio(r.gross,r.revenue,100),operatingMargin:ratio(r.operating,r.revenue,100),netMargin:ratio(r.net,r.revenue,100),fcf,fcfMargin:ratio(fcf,r.revenue,100),revenueGrowth:growth===null?null:(growth-1)*100,roe:adjacent?ratio(r.ownersNet,mean(r.ownersEquity,prior.ownersEquity),100):null,roa:adjacent?ratio(r.net,mean(r.assets,prior.assets),100):null,currentRatio:ratio(r.currentAssets,r.currentLiabilities),liabilitiesRatio:ratio(r.liabilities,r.assets,100)};
}
export function valuation(r,marketCap){
 const cap=pos(marketCap)&&marketCap<=1e12?marketCap:null;
 return {pe:ratio(cap,r.ownersNet),pb:ratio(cap,r.ownersEquity),ps:ratio(cap,r.revenue)};
}
