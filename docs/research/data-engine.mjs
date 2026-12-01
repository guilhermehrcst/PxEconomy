/** Local daily price history: no network, storage or fabricated observations. */
export const MAX_FILE_BYTES = 2_000_000;
export const MAX_ROWS = 5_000;
export const MAX_ASSETS = 8;
const CURRENCIES = new Set(['BRL','USD','EUR','GBP','GBX','JPY','CHF','CAD','AUD','HKD','CNY','INR','KRW','SGD','TWD','MXN','SEK','NOK','DKK','NZD','ZAR']);
const HEADERS = new Set(['date','open','high','low','close','volume']);
const symbolPattern = /^[A-Z0-9]{2,16}:[A-Z0-9][A-Z0-9.\-]{0,19}$/;
const validPrice = v => Number.isFinite(v) && v >= 1e-8 && v <= 1e10;
const validDay = day => /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day+'T00:00:00Z')) && new Date(day+'T00:00:00Z').toISOString().slice(0,10) === day;
const fail = message => {throw new Error(message);};

function cells(line, sep, lineNumber) {
  // Numeric CSV fields, optionally quoted. No multiline fields or loose quoting.
  return line.split(sep).map(value => {
    const t=value.trim();
    if (!t.includes('"')) return t;
    if (/^"[^"\r\n]*"$/.test(t)) return t.slice(1,-1).trim();
    fail(`Aspas inválidas na linha ${lineNumber}.`);
  });
}
function number(value, sep, field, lineNumber, optional=false) {
  if (optional && value==='') return null;
  const s=sep===';'?value.replace(',','.'):value;
  if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(s)) fail(`Número inválido (${field}) na linha ${lineNumber}.`);
  const n=Number(s);
  if (field==='volume' ? !Number.isSafeInteger(n) || n<0 : !validPrice(n)) fail(`Valor fora dos limites (${field}) na linha ${lineNumber}.`);
  return n;
}

/** One asset, daily closes (native quotation unit) and optionally full OHLCV. */
export function parseDailyCSV(text, metadata, today=new Date().toISOString().slice(0,10)) {
  if (typeof text!=='string') fail('Arquivo de texto CSV obrigatório.');
  if (text.length>MAX_FILE_BYTES || new TextEncoder().encode(text).length>MAX_FILE_BYTES) fail('O arquivo deve ter no máximo 2 MB.');
  const symbol=typeof metadata?.symbol==='string'?metadata.symbol.trim().toUpperCase():'';
  const currency=metadata?.currency, basis=metadata?.basis;
  const source=typeof metadata?.source==='string'?metadata.source.trim():'';
  if (!symbolPattern.test(symbol)) fail('Informe bolsa:ticker, por exemplo NASDAQ:AAPL.');
  if (!CURRENCIES.has(currency)) fail('Unidade monetária não suportada.');
  if (!['raw','adjusted'].includes(basis)) fail('Declare a base dos preços: brutos ou ajustados.');
  if (source.length<2 || source.length>120 || /[\u0000-\u001f\u007f]/.test(source)) fail('Informe a fonte do arquivo (2 a 120 caracteres).');
  if (!validDay(today)) fail('Data de referência inválida.');
  const lines=text.replace(/^\uFEFF/,'').split(/\r\n|\n|\r/);
  while (lines.length && !lines.at(-1).trim()) lines.pop();
  if (lines.length<3) fail('São necessárias pelo menos duas observações diárias.');
  if (lines.length>MAX_ROWS+1) fail('Limite de 5.000 linhas de observações por arquivo.');
  const sep=lines[0].includes(';')?';':',';
  const headers=cells(lines[0],sep,1).map(s=>s.toLowerCase());
  const set=new Set(headers);
  if (set.size!==headers.length || headers.some(h=>!HEADERS.has(h)) || !set.has('date') || !set.has('close')) fail('Cabeçalho inválido: use Date,Close e opcionalmente Open,High,Low,Volume.');
  const hasOHLC=['open','high','low'].every(h=>set.has(h));
  if (!hasOHLC && ['open','high','low','volume'].some(h=>set.has(h))) fail('Open,High,Low devem estar juntos; Volume exige OHLC.');
  const map=new Map();let duplicates=0;
  for (let i=1;i<lines.length;i++) {
    const lineNumber=i+1, values=cells(lines[i],sep,lineNumber);
    if (values.length!==headers.length) fail(`Colunas inválidas na linha ${lineNumber}.`);
    const record=Object.fromEntries(headers.map((h,j)=>[h,values[j]]));
    const day=record.date;
    if (!validDay(day)||day<'1990-01-01'||day>today) fail(`Data inválida na linha ${lineNumber} (1990 até hoje, formato AAAA-MM-DD).`);
    const row={day,open:null,high:null,low:null,close:number(record.close,sep,'close',lineNumber),volume:null};
    if (hasOHLC) {
      const blank=['open','high','low'].every(h=>record[h]==='');
      if (!blank) {
        for (const k of ['open','high','low']) row[k]=number(record[k],sep,k,lineNumber);
        if (row.high<Math.max(row.open,row.close)||row.low>Math.min(row.open,row.close)) fail(`OHLC inconsistente na linha ${lineNumber}.`);
        if(set.has('volume'))row.volume=number(record.volume,sep,'volume',lineNumber,true);
      } else if(set.has('volume')&&record.volume!=='') fail(`Volume sem OHLC na linha ${lineNumber}.`);
    }
    if(map.has(day)){
      if (JSON.stringify(map.get(day))!==JSON.stringify(row)) fail(`Data duplicada com valores conflitantes: ${day}.`);
      duplicates++;
    } else map.set(day,row);
  }
  if (map.size<2) fail('São necessárias pelo menos duas datas distintas.');
  return {symbol,name:symbol,origin:'imported',synthetic:false,currency,basis,source,at:null,receivedAt:null,duplicates,rows:[...map.values()].sort((a,b)=>a.day.localeCompare(b.day))};
}

/** Retain only a local session of separately imported histories. */
export function appendImported(assets, asset) {
  if (!Array.isArray(assets) || assets.some(a=>a?.origin!=='imported') || asset?.origin!=='imported') fail('Sessão de importação inválida.');
  if (assets.some(a=>a.symbol===asset.symbol)) fail('Este ativo já está na sessão. Limpe as importações antes de substituí-lo.');
  if (assets.length>=MAX_ASSETS) fail('Limite de 8 ativos por sessão.');
  return [...assets,asset];
}

/** No FX conversion or combination of differently adjusted/imported/demo series. */
export function compatibleSeries(a,b) {
  if (!a||!b||a.symbol===b.symbol||a.synthetic!==b.synthetic) return false;
  const origin=x=>x.origin??(x.synthetic?'demo':'provider');
  const kind=origin(a);
  if (kind!==origin(b))return false;
  if (kind==='imported')return CURRENCIES.has(a.currency)&&a.currency===b.currency&&['raw','adjusted'].includes(a.basis)&&a.basis===b.basis;
  return (kind==='demo'||kind==='provider')&&(a.currency??'BRL')===(b.currency??'BRL');
}
