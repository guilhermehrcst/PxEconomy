const MAX_BYTES=2_000_000;
/** Explicit browser GET, fixed public hosts, bounded body, timeout. No JSONP. */
export async function getPublicJSON(url,fetcher=globalThis.fetch){
 const u=new URL(url);
 if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||!['api.worldbank.org','api.bcb.gov.br'].includes(u.hostname))throw Error('Fonte não permitida.');
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),12000);
 try{
  const response=await fetcher(u.href,{method:'GET',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:abort.signal});
  if(!response.ok)throw Error(`Fonte respondeu HTTP ${response.status}.`);
  const declared=response.headers.get('content-length');
  if(declared!==null&&Number(declared)>MAX_BYTES)throw Error('Resposta excede 2 MB.');
  const reader=response.body?.getReader();if(!reader)throw Error('Resposta sem corpo.');
  const decoder=new TextDecoder('utf-8',{fatal:true});let text='',size=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES){await reader.cancel();throw Error('Resposta excede 2 MB.');}text+=decoder.decode(value,{stream:true});}text+=decoder.decode();}finally{reader.releaseLock();}
  return JSON.parse(text);
 }finally{clearTimeout(timer);}
}
