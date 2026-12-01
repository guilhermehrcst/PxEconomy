/** Trailing indicators calculated from the supplied normalized closes.
 * Insufficient warm-up returns null; no synthetic observations.
 */
const finite=v=>typeof v==='number'&&Number.isFinite(v);
function validate(values,period){
 if(!Number.isInteger(period)||period<1)throw new RangeError('Período inválido.');
 if(!Array.isArray(values)||!values.every(v=>finite(v)&&v>0))throw new TypeError('Fechamentos inválidos.');
}
function ema(values,period){
 const result=Array(values.length).fill(null);
 if(values.length<period)return result;
 let value=values.slice(0,period).reduce((s,v)=>s+v/period,0);
 if(!finite(value))return result;
 result[period-1]=value;
 const a=2/(period+1);
 for(let i=period;i<values.length;i++){
  value=value*(1-a)+values[i]*a;
  if(!finite(value))break;
  result[i]=value;
 }
 return result;
}
/** Wilder RSI, using initial arithmetic means and subsequent Wilder smoothing.
 * Flat window: 50; gain-only: 100; loss-only: 0.
 */
export function rsi(values,period=14){
 validate(values,period);
 const out=Array(values.length).fill(null);
 if(values.length<=period)return out;
 let gain=0,loss=0;
 for(let i=1;i<=period;i++){
  const d=values[i]-values[i-1];gain+=Math.max(0,d)/period;loss+=Math.max(0,-d)/period;
 }
 const score=()=>gain===0&&loss===0?50:loss===0?100:gain===0?0:100-100/(1+gain/loss);
 out[period]=score();
 for(let i=period+1;i<values.length;i++){
  const d=values[i]-values[i-1];
  gain=gain*(1-1/period)+Math.max(0,d)/period;
  loss=loss*(1-1/period)+Math.max(0,-d)/period;
  const v=score();out[i]=finite(v)?Math.min(100,Math.max(0,v)):null;
 }
 return out;
}
/** SMA +/- k population standard deviations. */
export function bollinger(values,period=20,k=2){
 validate(values,period);
 if(!finite(k)||k<=0)throw new RangeError('Multiplicador inválido.');
 const out=Array(values.length).fill(null);
 for(let i=period-1;i<values.length;i++){
  const w=values.slice(i-period+1,i+1),middle=w.reduce((s,v)=>s+v/period,0);
  const sd=Math.sqrt(w.reduce((s,v)=>s+((v-middle)**2)/period,0));
  const upper=middle+k*sd,lower=middle-k*sd;
  if([middle,upper,lower].every(finite))out[i]={middle,upper,lower};
 }
 return out;
}
/** EMA12 minus EMA26, EMA9 of valid MACD values; all EMAs SMA-seeded. */
export function macd(values,fast=12,slow=26,signal=9){
 validate(values,fast);validate(values,slow);validate(values,signal);
 if(fast>=slow)throw new RangeError('A média rápida deve ser menor que a lenta.');
 const out=Array(values.length).fill(null),a=ema(values,fast),b=ema(values,slow),valid=[];
 for(let i=slow-1;i<values.length;i++){
  if(a[i]===null||b[i]===null||!finite(a[i]-b[i]))break;
  valid.push(a[i]-b[i]);
 }
 const sig=ema(valid,signal);
 for(let i=0;i<valid.length;i++){
  const line=valid[i],s=sig[i],h=s===null?null:line-s;
  out[slow-1+i]={line,signal:s,histogram:finite(h)?h:null};
 }
 return out;
}
export function technicalIndicators(rows){
 const values=rows.map(r=>r.close),rs=rsi(values),bb=bollinger(values),mc=macd(values);
 const studies={rsi:[],upper:[],middle:[],lower:[],macd:[],signal:[],histogram:[]};
 const push=(key,time,value,more={})=>{if(finite(value))studies[key].push({time,value,...more});};
 rows.forEach((r,i)=>{
  const t=r.day,b=bb[i],m=mc[i];
  Object.assign(r,{rsi14:rs[i],bbUpper:b?.upper??null,bbMiddle:b?.middle??null,bbLower:b?.lower??null,macd:m?.line??null,macdSignal:m?.signal??null,macdHistogram:m?.histogram??null});
  push('rsi',t,r.rsi14);push('upper',t,r.bbUpper);push('middle',t,r.bbMiddle);push('lower',t,r.bbLower);
  push('macd',t,r.macd);push('signal',t,r.macdSignal);push('histogram',t,r.macdHistogram,{color:r.macdHistogram>=0?'rgba(8,153,129,0.55)':'rgba(242,54,69,0.55)'});
 });
 return studies;
}
