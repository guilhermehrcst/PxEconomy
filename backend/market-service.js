/** Shared, fixed-route cache and persistent UTC daily budgets. No provider keys here. */
export const RULES=Object.freeze({
  'b3-list':{ttl:2*60*60_000,limit:12},
  'paper-quotes':{ttl:5*60_000,limit:300},
  'crypto':{ttl:15*60_000,limit:100},
  'macro':{ttl:60*60_000,limit:24}
});
export class GatewayError extends Error {
  constructor(status,code,retryAfter=60){super(code);this.status=status;this.code=code;this.retryAfter=retryAfter;}
}
export function knownRoute(key){return typeof key==='string'&&Object.hasOwn(RULES,key);}
export function createMarketService({storage,load,now=Date.now}){
  const pending=new Map();
  let brapiQueue=Promise.resolve();
  async function run(key){
    const rule=RULES[key],time=now();
    const entry=await storage.get('cache:'+key);
    if(entry&&entry.expiresAt>time){
      if(entry.error)throw new GatewayError(entry.error.status,entry.error.code,Math.max(1,Math.ceil((entry.expiresAt-time)/1000)));
      return {data:entry.data,cache:'hit'};
    }
    const day=new Date(time).toISOString().slice(0,10);
    const remaining=Math.max(1,Math.ceil((Date.parse(day+'T00:00:00Z')+86400000-time)/1000));
    // Only one in-flight load per fixed route; reservation is durable before outbound I/O.
    const budget=await storage.get('budget:'+key);
    const count=budget?.day===day?budget.count:0;
    if(count>=rule.limit)throw new GatewayError(429,'daily_budget',remaining);
    await storage.put('budget:'+key,{day,count:count+1});
    try{
      const data=await load(key);
      if(!data||!Array.isArray(data.items)||!data.items.length||!Array.isArray(data.errors)||
        !Number.isSafeInteger(data.fetchedAt)||data.fetchedAt<=0||data.fetchedAt>now()+300000)
        throw new GatewayError(503,'invalid_provider_data');
      const expiresAt=now()+(data.errors.length?Math.min(rule.ttl,60_000):rule.ttl);
      await storage.put('cache:'+key,{data,expiresAt});
      return {data,cache:'miss'};
    }catch(error){
      const safe=error instanceof GatewayError?error:new GatewayError(503,'provider_unavailable');
      const delay=Math.max(60,Math.min(86400,safe.retryAfter||60));
      await storage.put('cache:'+key,{error:{status:safe.status,code:safe.code},expiresAt:now()+delay*1000});
      throw new GatewayError(safe.status,safe.code,delay);
    }
  }
  return {
    async read(key){
      if(!knownRoute(key))throw new GatewayError(404,'unknown_route');
      if(pending.has(key))return pending.get(key);
      const task=(key==='b3-list'||key==='paper-quotes')
        ?brapiQueue.catch(()=>{}).then(()=>run(key)):Promise.resolve().then(()=>run(key));
      if(key==='b3-list'||key==='paper-quotes')brapiQueue=task.catch(()=>{});
      pending.set(key,task);
      try{return await task;}finally{pending.delete(key);}
    }
  };
}
