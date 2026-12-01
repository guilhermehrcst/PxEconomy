/** Daily chart geometry. Indices refer to observed sessions, not calendar days. */
export function chartWindow(length,count=0,offset=0){
 const n=Math.max(0,Math.trunc(length)||0), size=count>0?Math.min(n,Math.max(1,Math.trunc(count))):n;
 const off=Math.max(0,Math.min(n-size,Math.trunc(offset)||0));
 return {start:n-off-size,end:n-off,count:size,offset:off};
}
export function zoomWindow(length,count,offset,factor){
 const w=chartWindow(length,count,offset);
 if(!Number.isFinite(factor)||factor<=0)return w;
 const next=Math.min(length,Math.max(Math.min(10,length),Math.round(w.count*factor)));
 return chartWindow(length,next,w.offset);
}
export function createDrawing(kind,rows,first,second){
 const anchor=i=>Number.isInteger(i)&&rows[i]&&typeof rows[i].day==='string'&&Number.isFinite(rows[i].close)&&rows[i].close>0?{day:rows[i].day,price:rows[i].close}:null;
 const a=anchor(first);if(!a)return null;
 if(kind==='level')return {kind,a,b:null};
 if(!['trend','fib'].includes(kind))return null;
 const b=anchor(second);return b&&a.day!==b.day?{kind,a,b}:null;
}
export function projectDrawing(d,rows,start,end){
 if(!d||end<=start)return [];
 const a=rows.findIndex(r=>r.day===d.a?.day);if(a<0)return [];
 if(d.kind==='level')return [{x1:-.5,y1:d.a.price,x2:end-start-.5,y2:d.a.price,label:'Nível'}];
 const b=rows.findIndex(r=>r.day===d.b?.day);if(b<0||a===b)return [];
 if(d.kind==='trend')return [{x1:a-start,y1:d.a.price,x2:b-start,y2:d.b.price,label:''}];
 if(d.kind!=='fib')return [];
 return [0,.236,.382,.5,.618,.786,1].map(r=>{const v=d.b.price+(d.a.price-d.b.price)*r;return {x1:Math.min(a,b)-start,y1:v,x2:Math.max(a,b)-start,y2:v,label:`${Number((r*100).toFixed(1))}%`};});
}
