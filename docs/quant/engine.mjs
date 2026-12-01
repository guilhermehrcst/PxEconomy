import {stats,rsi} from '../research/analytics.mjs';

// Index arithmetic only: no cash ledger, share rounding, execution or storage.
export function backtest(rows, options={}) {
  const {strategy='sma',period=14,fast=10,slow=20,feeBps=10}=options;
  const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
  const validPrice=v=>Number.isFinite(v)&&v>=1e-8&&v<=1e10;
  if(!['sma','momentum','rsi'].includes(strategy)||!integer(period,1,250)||!integer(fast,2,249)||!integer(slow,3,250)||!integer(feeBps,0,500)||(strategy==='sma'&&fast>=slow))throw Error('Parâmetros inválidos.');
  if(!Array.isArray(rows)||rows.length<2||rows.length>5000)throw Error('Histórico de 2 a 5.000 observações obrigatório.');
  for(let i=0;i<rows.length;i++){
    const r=rows[i],d=r?.day;
    if(typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d+'T00:00:00Z'))||new Date(d+'T00:00:00Z').toISOString().slice(0,10)!==d||d<'1990-01-01'||!validPrice(r.close)||(i&&d<=rows[i-1].day))throw Error('Datas ou fechamentos inválidos.');
  }
  const first=strategy==='sma'?slow-1:period;
  if(first>=rows.length-1)throw Error('Histórico insuficiente para aquecimento e execução.');
  const prices=rows.map(r=>r.close), oscillators=strategy==='rsi'?rsi(prices,period):null;
  const average=(i,n)=>prices.slice(i-n+1,i+1).reduce((s,x)=>s+x/n,0);
  const signal=(i,held)=>strategy==='sma'?average(i,fast)>average(i,slow)*(1+1e-12):strategy==='momentum'?prices[i]>prices[i-period]:oscillators[i]<=30?true:oscillators[i]>=70?false:held;
  const curve=[{day:rows[first].day,equity:100,benchmark:100,held:false}],trades=[];
  let equity=100,benchmark=100,held=false,cost=0,intervals=0;
  const fee=feeBps/10000;
  for(let i=first+1;i<rows.length;i++){
    const next=signal(i-1,held),ratio=prices[i]/prices[i-1];
    if(held){equity*=ratio;intervals++;}
    benchmark*=i===first+1?1-fee:ratio;
    if(next!==held){
      const charge=equity*fee;cost+=charge;equity-=charge;
      trades.push({day:rows[i].day,signalDay:rows[i-1].day,side:next?'buy':'sell',price:prices[i],cost:charge});held=next;
    }
    if(![equity,benchmark].every(v=>Number.isFinite(v)&&v>0)||!Number.isFinite(cost))throw Error('Resultado fora dos limites numéricos.');
    curve.push({day:rows[i].day,equity,benchmark,held});
  }
  const metrics=stats(curve.map(r=>({day:r.day,close:r.equity}))), baseline=stats(curve.map(r=>({day:r.day,close:r.benchmark})));
  if(!Number.isFinite(metrics.return)||!Number.isFinite(baseline.return))throw Error('Retorno fora dos limites numéricos.');
  return {curve,trades,metrics,benchmark:baseline,cost,excess:metrics.return-baseline.return,exposure:intervals/(curve.length-1)*100};
}
