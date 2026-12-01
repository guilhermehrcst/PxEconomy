import { MARKET_API_BASE } from './api-config.js';
export function validateGatewayBase(value){
 if(value==='')return '';
 const url=new URL(value);
 if(url.username||url.password||url.search||url.hash||url.pathname!=='/'||
   !((url.protocol==='https:'&&url.hostname.endsWith('.workers.dev')&&!url.port)||
     (url.protocol==='http:'&&['127.0.0.1','localhost'].includes(url.hostname)&&url.port==='8787')))
   throw new Error('Endereço do backend inválido.');
 return url.origin;
}
export function readGatewayEnvelope(payload,key,now=Date.now()){
 const data=payload?.data;
 if(payload?.version!==1||payload.route!==key||!data||!Array.isArray(data.items)||!Array.isArray(data.errors)||
   !Number.isSafeInteger(data.fetchedAt)||data.fetchedAt<=0||data.fetchedAt>now+300000)
   throw new Error('Resposta inválida do backend.');
 // Never reinterpret receipt time of a cached quote as a new market observation.
 return data;
}
export const usesMarketGateway=MARKET_API_BASE!=='';
export async function fetchMarketGateway(key,fetchJSON){
 const base=validateGatewayBase(MARKET_API_BASE);
 if(!base)throw new Error('Backend ainda não configurado.');
 return readGatewayEnvelope(await fetchJSON(base+'/v1/'+key),key);
}
