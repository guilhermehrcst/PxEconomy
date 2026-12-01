/** Bounded, read-only public macroeconomic data adapters. */
export const COUNTRIES=Object.freeze({BRA:'Brasil',USA:'Estados Unidos',CHN:'China',DEU:'Alemanha',JPN:'Japão',IND:'Índia',GBR:'Reino Unido',MEX:'México'});
export const INDICATORS=Object.freeze({
 'NY.GDP.MKTP.KD.ZG':{name:'Crescimento real do PIB',unit:'% a.a.',source:'Estatísticas nacionais, OCDE e Banco Mundial',description:'Variação anual do PIB real.'},
 'NY.GDP.MKTP.CD':{name:'PIB nominal',unit:'USD',source:'Estatísticas nacionais, OCDE e Banco Mundial',description:'PIB a preços correntes, em dólares dos EUA. Não mede crescimento real.'},
 'NY.GDP.PCAP.CD':{name:'PIB per capita',unit:'USD/habitante',source:'Estatísticas nacionais, OCDE e Banco Mundial',description:'PIB nominal dividido pela população. Não é renda individual.'},
 'FP.CPI.TOTL.ZG':{name:'Inflação ao consumidor',unit:'% a.a.',source:'FMI — International Financial Statistics',description:'Variação anual do índice de preços ao consumidor; não é IPCA mensal.'},
 'SL.UEM.TOTL.ZS':{name:'Desemprego',unit:'% da força de trabalho',source:'OIT — ILOSTAT, estimativas modeladas',description:'Estimativa modelada da OIT; pode divergir das pesquisas nacionais.'},
 'GC.DOD.TOTL.GD.ZS':{name:'Dívida do governo central',unit:'% do PIB',source:'FMI — Government Finance Statistics',description:'Dívida do governo central, não necessariamente do governo geral; cobertura variável.'}
});
export const BCB=Object.freeze({
 selic:{code:432,name:'Meta Selic',unit:'% a.a.',frequency:'Diária',source:'https://dadosabertos.bcb.gov.br/dataset/432-taxa-de-juros---meta-selic-definida-pelo-copom'},
 ipca:{code:433,name:'IPCA mensal',unit:'% no mês',frequency:'Mensal',source:'https://www3.bcb.gov.br/sgspub/consultarmetadados/consultarMetadadosSeries.do?method=consultarMetadadosSeriesInternet&hdOidSerieSelecionada=433'},
 usd:{code:1,name:'Dólar — PTAX venda',unit:'BRL/USD',frequency:'Diária',source:'https://dadosabertos.bcb.gov.br/dataset/1-taxa-de-cambio---livre---dolar-americano-venda---diario'}
});
const own=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k);
const validYear=y=>Number.isInteger(y)&&y>=2000&&y<=2100;
const validDay=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const assert=(condition,message)=>{if(!condition)throw Error(message);};
export function annualURL(code,endYear=new Date().getUTCFullYear()-1){
 assert(own(INDICATORS,code)&&validYear(endYear),'Indicador ou período inválido.');
 return `https://api.worldbank.org/v2/country/${Object.keys(COUNTRIES).join(';')}/indicator/${code}?format=json&source=2&date=2000:${endYear}&per_page=1000`;
}
function validValue(code,v){
 if(v===null)return true;
 if(!finite(v)||Math.abs(v)>1e17)return false;
 if(code==='SL.UEM.TOTL.ZS')return v>=0&&v<=100;
 if(['NY.GDP.MKTP.CD','NY.GDP.PCAP.CD','GC.DOD.TOTL.GD.ZS'].includes(code))return v>=0;
 return v>=-100;
}
export function parseAnnual(payload,code,endYear=new Date().getUTCFullYear()-1){
 assert(own(INDICATORS,code)&&validYear(endYear),'Indicador ou período inválido.');
 assert(Array.isArray(payload)&&payload.length===2&&Array.isArray(payload[1]),'Resposta WDI inválida.');
 const [meta,rows]=payload,limit=Object.keys(COUNTRIES).length*(endYear-1999);
 const integerMeta=v=>typeof v==='number'&&Number.isSafeInteger(v)?v:typeof v==='string'&&/^\d+$/.test(v)?Number(v):NaN;
 assert(meta&&integerMeta(meta.page)===1&&integerMeta(meta.pages)===1&&integerMeta(meta.total)===rows.length&&rows.length<=limit,'Resposta incompleta ou acima do limite.');
 const records=new Map();
 for(const r of rows){
  assert(r&&own(COUNTRIES,r.countryiso3code)&&r.indicator?.id===code&&typeof r.date==='string'&&/^\d{4}$/.test(r.date)&&Number(r.date)>=2000&&Number(r.date)<=endYear&&validValue(code,r.value),'Observação WDI inválida ou incompatível.');
  const year=Number(r.date),country=r.countryiso3code,k=country+':'+year;
  const obsStatus=typeof r.obs_status==='string'&&/^[A-Za-z0-9 -]{0,16}$/.test(r.obs_status)?r.obs_status:'';
  const item={country,year,value:r.value,obsStatus};
  if(records.has(k))assert(records.get(k).value===item.value&&records.get(k).obsStatus===item.obsStatus,'Observações conflitantes.');
  else records.set(k,item);
 }
 return {code,records:[...records.values()].sort((a,b)=>a.year-b.year||a.country.localeCompare(b.country)),startYear:2000,endYear,updated:validDay(meta.lastupdated)?meta.lastupdated:null};
}
export function compareYear(dataset,year){
 assert(validYear(year),'Ano inválido.');
 const lookup=new Map(dataset.records.filter(r=>r.year===year).map(r=>[r.country,r]));
 return Object.keys(COUNTRIES).map(country=>({country,year,value:lookup.get(country)?.value??null,obsStatus:lookup.get(country)?.obsStatus??''}));
}
export function history(dataset,country){
 assert(own(COUNTRIES,country),'País inválido.');
 const lookup=new Map(dataset.records.filter(r=>r.country===country).map(r=>[r.year,r.value]));
 return Array.from({length:dataset.endYear-dataset.startYear+1},(_,i)=>({year:dataset.startYear+i,value:lookup.get(dataset.startYear+i)??null}));
}
function bcbStart(today){const d=new Date(today+'T00:00:00Z');d.setUTCFullYear(d.getUTCFullYear()-2);return d.toISOString().slice(0,10);}
const brDate=s=>s.slice(8,10)+'/'+s.slice(5,7)+'/'+s.slice(0,4);
export function bcbURL(id,today){
 assert(own(BCB,id)&&validDay(today)&&today>='2000-01-01','Série ou data inválida.');
 return `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${BCB[id].code}/dados?formato=json&dataInicial=${brDate(bcbStart(today))}&dataFinal=${brDate(today)}`;
}
export function parseBCB(payload,id,today){
 assert(own(BCB,id)&&validDay(today)&&Array.isArray(payload)&&payload.length<=740,'Resposta SGS inválida.');
 const points=new Map(),start=bcbStart(today);
 for(const r of payload){
  const m=typeof r?.data==='string'&&/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(r.data);
  const day=m?`${m[3]}-${m[2]}-${m[1]}`:'';
  assert(validDay(day)&&day>=start&&day<=today&&typeof r.valor==='string'&&/^[+-]?\d+(?:\.\d+)?$/.test(r.valor),'Observação SGS inválida.');
  const value=Number(r.valor);
  assert(finite(value)&&Math.abs(value)<=1e6&&(id==='usd'?value>0:id==='selic'?value>=0:value>=-100),'Valor SGS inválido.');
  if(points.has(day))assert(points.get(day)===value,'Observações SGS conflitantes.');
  else points.set(day,value);
 }
 return [...points].sort((a,b)=>a[0].localeCompare(b[0])).map(([day,value])=>({day,value}));
}
