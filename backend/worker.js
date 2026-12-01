import { createMarketService, GatewayError, knownRoute } from './market-service.js';
import { retryDelayMs } from '../docs/request-policy.js';
import { parseB3List, parsePaperQuote, parseMacroSeries, parseCrypto, PAPER_SYMBOLS } from '../docs/market-data.js';
const DAY=86400000;
const MAX_BYTES=2_000_000;
const ORIGINS=new Set(['https://guilhermehrcst.github.io','http://127.0.0.1:8000','http://localhost:8000']);
const MACRO=[
  {id:'selic',code:432,name:'Meta Selic',unit:'% a.a.',days:90},
  {id:'ipca',code:433,name:'IPCA',unit:'% no mês',days:400},
  {id:'usd',code:1,name:'Dólar comercial — venda',unit:'BRL',days:90}
];
const sources={
 'b3-list':['brapi.dev','https://brapi.dev/docs/acoes/list'],
 'paper-quotes':['brapi.dev','https://brapi.dev/docs/acoes'],
 crypto:['CoinGecko','https://www.coingecko.com/'],
 macro:['Banco Central do Brasil — SGS','https://dadosabertos.bcb.gov.br/']
};
function json(data,status=200,headers={}){
 return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
}
function fail(error){
 const safe=error instanceof GatewayError?error:new GatewayError(503,'gateway_unavailable');
 return json({version:1,error:safe.code},safe.status,safe.status===429||safe.status===503?{'Retry-After':String(safe.retryAfter)}:{});
}
function route(request){
 const url=new URL(request.url);
 if(url.search)return null;
 const match=url.pathname.match(/^\/v1\/([a-z-]+)$/);
 return match&&knownRoute(match[1])?match[1]:null;
}
function brDay(now){
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(x=>[x.type,x.value]));
 return Date.UTC(+p.year,+p.month-1,+p.day);
}
function sgsDate(time){
 const d=new Date(time);
 return [String(d.getUTCDate()).padStart(2,'0'),String(d.getUTCMonth()+1).padStart(2,'0'),d.getUTCFullYear()].join('/');
}
async function upstream(url,headers={}){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),8000);
 try{
   const response=await fetch(url,{headers:{Accept:'application/json',...headers},signal:controller.signal,redirect:'error'});
   if(!response.ok){
     const retry=Math.ceil(retryDelayMs(response.headers.get('Retry-After'))/1000);
     throw new GatewayError(response.status===429?429:503,'provider_unavailable',Math.min(86400,retry));
   }
   const reader=response.body?.getReader();
   if(!reader)throw new GatewayError(503,'invalid_provider_data');
   const decoder=new TextDecoder();let size=0,body='';
   try{
     while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES){await reader.cancel();throw new GatewayError(503,'invalid_provider_data');}body+=decoder.decode(value,{stream:true});}
     body+=decoder.decode();
   }finally{reader.releaseLock();}
   return JSON.parse(body);
 }catch(error){if(error instanceof GatewayError)throw error;throw new GatewayError(503,'provider_unavailable');}
 finally{clearTimeout(timer);}
}
function envelope(key,items,errors,fetchedAt,message){
 const [source,sourceURL]=sources[key];return {items,errors,fetchedAt,source,sourceURL,message};
}
/** Fixed URLs only, no forwarding of client headers, URLs, tokens or query parameters. */
export async function loadMarket(key,env){
 if(key==='b3-list'){
   const headers=env.BRAPI_API_KEY?{Authorization:'Bearer '+env.BRAPI_API_KEY}:{};
   const payload=await upstream('https://brapi.dev/api/quote/list?sortBy=volume&sortOrder=desc&limit=200&page=1&type=stock',headers);
   return parseB3List(payload,Date.now());
 }
 if(key==='paper-quotes'){
   // The existing four sandbox symbols remain anonymous; never spend the authenticated quota here.
   const payload=await upstream('https://brapi.dev/api/quote/'+PAPER_SYMBOLS.join(',')+'?range=3mo&interval=1d');
   const at=Date.now(),items=[],errors=[];
   for(const symbol of PAPER_SYMBOLS){try{items.push(parsePaperQuote(symbol,payload,at));}catch{errors.push({symbol,message:'Cotação inválida ou indisponível.'});}}
   return envelope(key,items,errors,at,'Últimos preços fornecidos pela brapi; histórico diário e horário original de cada ativo.');
 }
 if(key==='crypto'){
   const headers=env.COINGECKO_DEMO_API_KEY?{'x-cg-demo-api-key':env.COINGECKO_DEMO_API_KEY}:{};
   const payload=await upstream('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=6&page=1&sparkline=true&price_change_percentage=24h,7d',headers);
   return parseCrypto(payload,Date.now());
 }
 if(key==='macro'){
   const today=brDay(Date.now());
   const results=await Promise.allSettled(MACRO.map(async config=>{
     const url='https://api.bcb.gov.br/dados/serie/bcdata.sgs.'+config.code+'/dados?formato=json&dataInicial='+sgsDate(today-config.days*DAY)+'&dataFinal='+sgsDate(today);
     return parseMacroSeries(await upstream(url),config,Date.now());
   }));
   const items=[],errors=[];
   results.forEach((r,i)=>r.status==='fulfilled'?items.push(r.value):errors.push({id:MACRO[i].id,message:'Série indisponível.'}));
   return envelope(key,items,errors,Date.now(),'Valores nas datas de referência indicadas; fonte SGS.');
 }
 throw new GatewayError(404,'unknown_route');
}
export class MarketGateway {
 constructor(state,env){this.service=createMarketService({storage:state.storage,load:key=>loadMarket(key,env)});}
 async fetch(request){
   try{
     const key=route(request);if(request.method!=='GET'||!key)throw new GatewayError(404,'unknown_route');
     const result=await this.service.read(key);
     return json({version:1,route:key,...result});
   }catch(error){return fail(error);}
 }
}
export default {
 async fetch(request,env){
   const origin=request.headers.get('Origin');
   if(origin&&!ORIGINS.has(origin))return json({version:1,error:'origin_not_allowed'},403);
   const cors=origin?{'Access-Control-Allow-Origin':origin,'Access-Control-Expose-Headers':'Retry-After','Vary':'Origin'}:{'Vary':'Origin'};
   const reply=response=>{const headers=new Headers(response.headers);for(const [k,v] of Object.entries(cors))headers.set(k,v);return new Response(response.body,{status:response.status,headers});};
   if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{...cors,'Access-Control-Allow-Methods':'GET, OPTIONS','Access-Control-Max-Age':'600','Cache-Control':'no-store'}});
   if(request.method!=='GET')return reply(json({version:1,error:'method_not_allowed'},405,{Allow:'GET, OPTIONS'}));
   const u=new URL(request.url);
   if(u.pathname==='/health'&&!u.search)return reply(json({version:1,status:'ok',service:'PxEconomy Market API'}));
   const key=route(request);if(!key)return reply(json({version:1,error:'unknown_route'},404));
   try{
     const stub=env.MARKET_GATEWAY.get(env.MARKET_GATEWAY.idFromName('global-v1'));
     return reply(await stub.fetch('https://gateway.internal/v1/'+key));
   }catch{return reply(fail(new GatewayError(503,'gateway_unavailable')));}
 }
};
