/** Educational risk calculations in return units (0.01 = 1%). No I/O or ledger. */
import {compatibleSeries} from '../research/data-engine.mjs';
const finite=Number.isFinite, validReturn=r=>finite(r)&&r>-1;
const mean=a=>a.reduce((s,x)=>s+x/a.length,0);
const fail=msg=>{throw Error(msg);};
function validDate(d){return typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&d>='1990-01-01'&&finite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;}
function validateReturns(r){if(!Array.isArray(r)||r.length<2||r.length>5000||!r.every(validReturn))fail('Retornos inválidos ou insuficientes.');}
function validateWeights(w,n){if(!Array.isArray(w)||w.length!==n||n<1||n>8||!w.every(x=>Number.isInteger(x)&&x>=0&&x<=10000)||w.reduce((s,x)=>s+x,0)>10000)fail('Pesos inválidos: soma máxima de 100%.');}
export function alignAssets(assets){
 if(!Array.isArray(assets)||!assets.length||assets.length>8||new Set(assets.map(a=>a?.symbol)).size!==assets.length)fail('Selecione de um a oito ativos distintos.');
 const first=assets[0];
 if(!first||!['imported','provider','demo'].includes(first.origin??(first.synthetic?'demo':'provider'))||typeof first.synthetic!=='boolean')fail('Origem inválida.');
 if(assets.slice(1).some(a=>!compatibleSeries(first,a)))fail('Moeda, origem ou base de preços incompatível.');
 const maps=assets.map(a=>{
  if(typeof a?.symbol!=='string'||!a.symbol||!Array.isArray(a.rows)||a.rows.length<2||a.rows.length>5000)fail('Histórico inválido.');
  let prev='';const m=new Map();for(const r of a.rows){if(!r||!validDate(r.day)||r.day<=prev||!finite(r.close)||r.close<1e-8||r.close>1e10)fail('Datas ou preços inválidos, duplicados ou fora de ordem.');m.set(r.day,r.close);prev=r.day;}
  return m;
 });
 const days=[...maps[0].keys()].filter(d=>maps.every(m=>m.has(d)));
 if(days.length<2)fail('Não há datas comuns suficientes.');
 const returns=days.slice(1).map((d,i)=>maps.map(m=>m.get(d)/m.get(days[i])-1));
 if(returns.some(r=>!r.every(validReturn)))fail('Variação de preço fora da precisão numérica suportada.');
 return {days,returns};
}
export function portfolioReturns(vectors,weights){
 if(!Array.isArray(vectors)||!vectors.length||vectors.length>5000||!Array.isArray(vectors[0]))fail('Retornos inválidos.');
 const n=vectors[0].length;validateWeights(weights,n);
 const r=vectors.map(v=>{if(!Array.isArray(v)||v.length!==n||!v.every(validReturn))fail('Vetor de retornos inválido.');return v.reduce((s,x,i)=>s+x*(weights[i]/10000),0);});
 if(!r.every(validReturn))fail('Retorno da carteira fora da precisão suportada.');return r;
}
/** Signed losses: nearest-rank VaR, ES integrates exactly the upper (1-c) empirical mass. */
export function tailRisk(returns,confidence){
 validateReturns(returns);if(!finite(confidence)||confidence<=0||confidence>=1)fail('Confiança inválida.');
 const n=returns.length,tailCount=n*(1-confidence);
 if(tailCount<1-1e-10)return {var:null,es:null,tailCount};
 const losses=returns.map(r=>-r).sort((a,b)=>a-b);
 const rank=Math.max(0,Math.min(n-1,Math.ceil(n*confidence-1e-10)-1));
 let remaining=tailCount,es=0;for(let i=n-1;i>=0&&remaining>1e-12;i--){const mass=Math.min(1,remaining);es+=losses[i]*(mass/tailCount);remaining-=mass;}
 return {var:losses[rank],es,tailCount};
}
export function riskMetrics(returns,annualRf=0){
 validateReturns(returns);if(!finite(annualRf)||annualRf<0||annualRf>1)fail('Taxa anual deve estar entre 0 e 100%.');
 const n=returns.length,m=mean(returns),sd=returns.every(x=>x===returns[0])?0:Math.sqrt(returns.reduce((s,x)=>s+(x-m)**2,0)/(n-1));
 const rf=Math.expm1(Math.log1p(annualRf)/252),excess=m-rf;
 const downside=Math.sqrt(mean(returns.map(x=>Math.min(x-rf,0)**2)));
 let wealth=0,peak=0,drawdown=0;for(const r of returns){wealth+=Math.log1p(r);peak=Math.max(peak,wealth);drawdown=Math.min(drawdown,Math.expm1(wealth-peak));}
 const total=Math.expm1(wealth),sharpe=sd>0?excess/sd*Math.sqrt(252):null,sortino=downside>0?excess/downside*Math.sqrt(252):null;
 return {total:finite(total)?total:null,volatility:sd*Math.sqrt(252),drawdown,sharpe:finite(sharpe)?sharpe:null,sortino:finite(sortino)?sortino:null};
}
export function correlationMatrix(vectors){
 if(!Array.isArray(vectors)||vectors.length<2||vectors.length>5000||!Array.isArray(vectors[0]))fail('Matriz de retornos inválida.');
 const n=vectors[0].length;if(n<1||n>8||vectors.some(r=>!Array.isArray(r)||r.length!==n||!r.every(validReturn)))fail('Matriz de retornos inválida.');
 const cols=Array.from({length:n},(_,i)=>vectors.map(v=>v[i]));
 const centered=cols.map(c=>{const m=mean(c);return c.map(v=>v-m);}),norm=centered.map((c,i)=>cols[i].every(x=>x===cols[i][0])?0:Math.sqrt(c.reduce((s,x)=>s+x*x,0)));
 return centered.map((a,i)=>centered.map((b,j)=>norm[i]&&norm[j]?Math.max(-1,Math.min(1,a.reduce((s,x,k)=>s+(x/norm[i])*(b[k]/norm[j]),0))):null));
}
/** Empirical IID bootstrap; same weight vector throughout, no parametric normal assumption. */
export function simulate(returns,{horizon,paths,seed,confidence}={}){
 validateReturns(returns);if(![1,5,21,63].includes(horizon)||![1000,5000].includes(paths)||!Number.isInteger(seed)||seed<0||seed>0xffffffff||![.95,.99].includes(confidence))fail('Configuração de Monte Carlo inválida.');
 let state=seed>>>0;const random=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
 const logReturns=returns.map(Math.log1p),outcomes=[];
 for(let p=0;p<paths;p++){let log=0;for(let t=0;t<horizon;t++)log+=logReturns[Math.floor(random()*logReturns.length)];const value=Math.expm1(log);if(!validReturn(value))fail('Cenário excedeu a precisão numérica suportada.');outcomes.push(value);}
 const sorted=outcomes.slice().sort((a,b)=>a-b),q=p=>sorted[Math.max(0,Math.ceil(p*paths)-1)];
 return {outcomes,median:q(.5),p05:q(.05),p95:q(.95),lossProbability:outcomes.filter(r=>r<0).length/paths,risk:tailRisk(outcomes,confidence)};
}
export function stressReturn(weights,shocks){
 if(!Array.isArray(shocks)||!shocks.every(x=>finite(x)&&x>=-1&&x<=1))fail('Choques devem estar entre -100% e +100%.');validateWeights(weights,shocks.length);
 return shocks.reduce((s,x,i)=>s+x*weights[i]/10000,0);
}
