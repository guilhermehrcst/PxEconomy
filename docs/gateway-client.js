import { MARKET_API_BASE } from './api-config.js';
import { validateGatewayData } from './gateway-contract.js';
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
 if(payload?.version!==1||payload.route!==key||!['hit','miss'].includes(payload.cache)||
   !validateGatewayData(data,key,now))
   throw new Error('Resposta inválida do backend.');
 // Preserve original quote and receipt times; metadata describes the transport.
 return {...data,transport:{mode:'gateway',cache:payload.cache}};
}
export const usesMarketGateway=MARKET_API_BASE!=='';
export async function fetchMarketGateway(key,fetchJSON){
 const base=validateGatewayBase(MARKET_API_BASE);
 if(!base)throw new Error('Backend ainda não configurado.');
 return readGatewayEnvelope(await fetchJSON(base+'/v1/'+key, { timeoutMs: 25_000 }),key);
}
