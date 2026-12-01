/** Research Lab: price-series analytics, not investment advice. */
const DAY=86400000, finite=v=>typeof v==='number'&&Number.isFinite(v), positive=v=>finite(v)&&v>0;
const dayOf=ms=>{if(!Number.isSafeInteger(ms)||ms<=0||ms>8.64e15)return null;const d=new Date(ms);return d.toISOString().slice(0,10);};
const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&dayOf(Date.parse(d+'T00:00:00Z'))===d;
export function normalize(input){const map=new Map();for(const r of Array.isArray(input)?input:[]){if(!r||!validDay(r.day)||!positive(r.close))continue;const candle=[r.open,r.high,r.low].every(positive)&&r.high>=Math.max(r.open,r.close)&&r.low<=Math.min(r.open,r.close);map.set(r.day,{day:r.day,close:r.close,open:candle?r.open:null,high:candle?r.high:null,low:candle?r.low:null,volume:candle&&finite(r.volume)&&r.volume>=0?r.volume:null});}return [...map.values()].sort((a,b)=>a.day.localeCompare(b.day));}
export function windowRows(rows,n){return Number.isInteger(n)&&n>0?rows.slice(-n):rows.slice();}
export function stats(input){const rows=normalize(input), n=rows.length, out={n,return:null,volatility:null,drawdown:null,best:null,worst:null};if(n<2)return out;const close=rows.map(r=>r.close), simple=[],logs=[];let peak=close[0],dd=0;for(let i=1;i<n;i++){const a=close[i]/close[i-1];if(!positive(a))return out;simple.push((a-1)*100);logs.push(Math.log(a));peak=Math.max(peak,close[i]);dd=Math.min(dd,(close[i]/peak-1)*100);}const total=(close.at(-1)/close[0]-1)*100;out.return=finite(total)?total:null;out.drawdown=dd;out.best=Math.max(...simple);out.worst=Math.min(...simple);if(logs.length>=2){const m=logs.reduce((s,x)=>s+x,0)/logs.length;const vol=Math.sqrt(252*logs.reduce((s,x)=>s+(x-m)**2,0)/(logs.length-1))*100;out.volatility=finite(vol)?vol:null;}return out;}
export function compare(a,b){const m=new Map(normalize(b).map(r=>[r.day,r.close]));const aligned=normalize(a).filter(r=>m.has(r.day));if(aligned.length<2)return [];const baseA=aligned[0].close,baseB=m.get(aligned[0].day);const points=aligned.map(r=>({day:r.day,a:r.close/baseA*100,b:m.get(r.day)/baseB*100}));return points.every(r=>positive(r.a)&&positive(r.b))?points:[];}
export function rsi(values,period=14){if(!Number.isInteger(period)||period<1||!Array.isArray(values)||!values.every(positive))throw new TypeError('Invalid RSI input');const out=Array(values.length).fill(null);if(values.length<=period)return out;let gain=0,loss=0;for(let i=1;i<=period;i++){let d=values[i]-values[i-1];gain+=Math.max(0,d)/period;loss+=Math.max(0,-d)/period;}const score=()=>gain===0&&loss===0?50:loss===0?100:gain===0?0:100-100/(1+gain/loss);out[period]=score();for(let i=period+1;i<values.length;i++){let d=values[i]-values[i-1];gain=(gain*(period-1)+Math.max(0,d))/period;loss=(loss*(period-1)+Math.max(0,-d))/period;out[i]=score();}return out;}
export function fixture(symbol){let seed=[...symbol].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,2166136261);const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);const rows=[];let price=28+rand()*19, stamp=Date.UTC(2026,6,1);const round=n=>Math.round(n*100)/100;while(rows.length<84){const d=new Date(stamp);stamp+=DAY;if(d.getUTCDay()===0||d.getUTCDay()===6)continue;const i=rows.length,open=round(price*(1+(rand()-.5)*.018)),close=round(open*(1+(rand()-.43)*.05+Math.sin(i/7)*.009));rows.push({day:d.toISOString().slice(0,10),open,close,high:round(Math.max(open,close)*(1+rand()*.016)),low:round(Math.min(open,close)*(1-rand()*.016)),volume:Math.round(1000000+rand()*6200000)});price=close;}return {symbol,name:'Série de demonstração',synthetic:true,rows:normalize(rows),at:null};}
export function adaptQuotes(payload){const allowed=new Set(['PETR4','VALE3','ITUB4','MGLU3']), result=new Map();for(const q of Array.isArray(payload?.items)?payload.items:[]){if(!q||!allowed.has(q.symbol))continue;const map=new Map();for(const p of Array.isArray(q.history)?q.history:[]){if(!Array.isArray(p)||!Number.isSafeInteger(p[1])||p[1]<=0)continue;const day=dayOf(p[0]);if(day)map.set(day,{day,close:p[1]/100});}for(const p of Array.isArray(q.ohlc)?q.ohlc:[]){if(!p)continue;const day=dayOf(p.time);if(!day||![p.open,p.high,p.low,p.close].every(positive)||p.high<Math.max(p.open,p.close)||p.low>Math.min(p.open,p.close))continue;map.set(day,{day,open:p.open,high:p.high,low:p.low,close:p.close,volume:p.volume});}const rows=normalize([...map.values()]);if(rows.length)result.set(q.symbol,{symbol:q.symbol,name:typeof q.name==='string'?q.name:q.symbol,rows,synthetic:false,at:dayOf(q.at)?q.at:null,receivedAt:dayOf(q.receivedAt)?q.receivedAt:null});}return [...result.values()];}

/** Closing-price drawdown relative to the observed peak within the selected window. */
export function drawdownSeries(input){
 const rows=normalize(input);if(rows.length<2)return [];
 let peak=rows[0].close;
 return rows.map(r=>{peak=Math.max(peak,r.close);return {day:r.day,value:(r.close/peak-1)*100};});
}
/** Relative performance and Pearson correlation/beta of simple returns between shared dates. */
export function pairedMetrics(points){
 const out={n:0,pairedReturns:0,returnA:null,returnB:null,excess:null,correlation:null,beta:null};
 if(!Array.isArray(points)||points.length<2||!points.every((p,i)=>p&&validDay(p.day)&&positive(p.a)&&positive(p.b)&&(!i||p.day>points[i-1].day)))return out;
 const x=[],y=[];for(let i=1;i<points.length;i++){
  const a=points[i].a/points[i-1].a-1,b=points[i].b/points[i-1].b-1;
  if(!finite(a)||!finite(b))return out;x.push(a);y.push(b);
 }
 const first=points[0],last=points.at(-1),ra=(last.a/first.a-1)*100,rb=(last.b/first.b-1)*100;
 if(![ra,rb,ra-rb].every(finite))return out;
 Object.assign(out,{n:points.length,pairedReturns:x.length,returnA:ra,returnB:rb,excess:ra-rb});
 // At least three paired intervals; a flat series has undefined correlation.
 if(x.length<3)return out;
 const mx=x.reduce((s,v)=>s+v/x.length,0),my=y.reduce((s,v)=>s+v/y.length,0);
 let xx=0,yy=0,xy=0;for(let i=0;i<x.length;i++){const a=x[i]-mx,b=y[i]-my;xx+=a*a;yy+=b*b;xy+=a*b;}
 if(![xx,yy,xy].every(finite)||yy<=0||y.every(v=>v===y[0]))return out;
 const beta=xy/yy;if(finite(beta))out.beta=beta;
 if(xx>0&&!x.every(v=>v===x[0])){const corr=(xy/Math.sqrt(xx))/Math.sqrt(yy);if(finite(corr))out.correlation=Math.max(-1,Math.min(1,corr));}
 return out;
}
