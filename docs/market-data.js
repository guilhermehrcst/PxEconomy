/**
 * Public market-data adapters. Nothing in this module places orders or stores a
 * portfolio. Provider values are never replaced with generated market prices.
 *
 * Prices: B3 list = BRL; crypto = USD; paper quote + history = integer BRL cents.
 * Paper OHLC uses BRL units, with time in milliseconds. Crypto sparklines contain
 * prices only: CoinGecko does not supply a timestamp for each sparkline sample.
 * fetchedAt records our request completion, never the market's quotation time.
 */
import { SYMBOLS, COMPANIES, priceCents, epoch, validSymbol, usable } from './paper-core.js';
import { usesMarketGateway, fetchMarketGateway } from './gateway-client.js';
import { retryDelayMs, retryUntil } from './request-policy.js';

export const PAPER_SYMBOLS = SYMBOLS;
export const isUsableQuote = usable;

const MINUTE = 60_000;
const DAY = 86_400_000;
const requestCache = new Map();
let brapiQueue = Promise.resolve();

const finite = value => typeof value === 'number' && Number.isFinite(value);
const positive = value => finite(value) && value > 0 ? value : null;
const nonnegative = value => finite(value) && value >= 0 ? value : null;
const numeric = value => finite(value) ? value : null;
const cleanText = (value, length = 160) => typeof value === 'string' ? value.slice(0, length) : '';
const clone = value => typeof structuredClone === 'function' ? structuredClone(value) : JSON.parse(JSON.stringify(value));

function imageURL(value, hosts) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && hosts.includes(url.hostname) ? url.href : null;
  } catch { return null; }
}

/** One request per cache key, including concurrent callers; force respects 60s. */
async function cached(key, ttl, force, loader) {
  const now = Date.now();
  let entry = requestCache.get(key);
  if (entry?.pending) return clone(await entry.pending);
  if (entry?.error && now < entry.retryAt) throw entry.error;
  if (entry && now - entry.startedAt < MINUTE) {
    if (entry.error) throw entry.error;
    return clone(entry.value);
  }
  if (entry?.value && !force && now < entry.expiresAt) return clone(entry.value);
  entry = { startedAt: now, expiresAt: 0, value: null, error: null, pending: null };
  requestCache.set(key, entry);
  entry.pending = Promise.resolve().then(loader).then(value => {
    entry.value = value;
    // Partial provider failures can be retried after a minute, not an hour.
    entry.expiresAt = Date.now() + (value.errors?.length ? MINUTE : ttl);
    return value;
  }).catch(error => {
    entry.error = error;
    entry.retryAt = retryUntil(error, entry.startedAt);
    throw error;
  }).finally(() => { entry.pending = null; });
  return clone(await entry.pending);
}

async function fetchJSON(url, { timeoutMs = 12_000 } = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store'
    });
    if (!response.ok) {
      const error = new Error(response.status === 429
        ? 'Limite de consultas da fonte atingido. Tente novamente mais tarde.'
        : `A fonte respondeu HTTP ${response.status}.`);
      error.status = response.status;
      if (response.status === 429 || response.status === 503) {
        error.retryAt = Date.now() + retryDelayMs(response.headers?.get?.('Retry-After'));
      }
      throw error;
    }
    return await response.json();
  } catch (error) {
    if (error.name === 'AbortError') throw new Error(`A fonte não respondeu em ${timeoutMs / 1000} segundos.`);
    throw error;
  } finally { clearTimeout(timeout); }
}

// The public brapi service reports a concurrency limit of one request.
function brapiJSON(url) {
  const next = brapiQueue.catch(() => {}).then(() => fetchJSON(url));
  brapiQueue = next;
  return next;
}

/** Public B3 screener; these records deliberately have no quoteAt timestamp. */
export function parseB3List(payload, fetchedAt = Date.now()) {
  if (!Array.isArray(payload?.stocks)) throw new Error('Lista de ativos inválida.');
  const unique = new Map();
  for (const item of payload.stocks) {
    if (!item || typeof item.stock !== 'string' || !/^[A-Z0-9]{4,12}$/.test(item.stock)) continue;
    unique.set(item.stock, {
      symbol: item.stock,
      name: cleanText(item.name) || item.stock,
      price: positive(item.close),
      change: numeric(item.change),
      volume: nonnegative(item.volume),
      marketCap: nonnegative(item.market_cap),
      sector: cleanText(item.sector, 80),
      subsector: cleanText(item.subsector, 100),
      type: cleanText(item.type, 20),
      logo: imageURL(item.logo, ['icons.brapi.dev']),
      quoteAt: null
    });
  }
  if (payload.stocks.length && !unique.size) throw new Error('Nenhum ativo válido na resposta.');
  return {
    items: [...unique.values()],
    totalCount: Number.isSafeInteger(payload.totalCount) ? payload.totalCount : unique.size,
    hasNextPage: payload.hasNextPage === true,
    fetchedAt,
    source: 'brapi.dev',
    sourceURL: 'https://brapi.dev/docs/acoes/list',
    message: 'Fechamentos e indicadores da brapi. A lista não informa o horário de cada cotação.',
    errors: []
  };
}

/**
 * {items:[{symbol,name,price,change,volume,marketCap,sector,logo,quoteAt:null}],
 *  totalCount,hasNextPage,fetchedAt,source,sourceURL,message,errors}
 * limit 1..2000, default 200. Cache 5 minutes; explicit force is limited to 60s.
 */
export function fetchB3List({ limit = 200, force = false } = {}) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 2000) throw new Error('Limite de ativos inválido.');
  return cached(`b3-list:${limit}`, 5 * MINUTE, force, async () => {
    if (usesMarketGateway) {
      if (limit !== 200) throw new Error('O backend inicial oferece uma lista fixa de 200 ativos.');
      return fetchMarketGateway('b3-list', fetchJSON);
    }
    const payload = await brapiJSON(`https://brapi.dev/api/quote/list?sortBy=volume&sortOrder=desc&limit=${limit}&page=1&type=stock`);
    return parseB3List(payload, Date.now());
  });
}

/** Single validated quote, including daily history and available OHLC values. */
export function parsePaperQuote(symbol, payload, receivedAt = Date.now()) {
  if (!validSymbol(symbol)) throw new Error('Ativo fora do simulador.');
  const raw = payload?.results?.find(item => item?.symbol === symbol);
  const price = priceCents(raw?.regularMarketPrice);
  const at = epoch(raw?.regularMarketTime);
  if (!raw || raw.currency !== 'BRL' || price === null ||
      !Number.isSafeInteger(at) || at <= 0 || at > receivedAt + 300_000 ||
      !Number.isSafeInteger(receivedAt) || receivedAt <= 0) {
    throw new Error(`Cotação inválida ou sem horário para ${symbol}.`);
  }
  const history = new Map();
  const candles = new Map();
  if (Array.isArray(raw.historicalDataPrice)) {
    for (const point of raw.historicalDataPrice) {
      const time = epoch(point?.date);
      const close = priceCents(point?.close);
      if (!Number.isSafeInteger(time) || time <= 0 || time > receivedAt + 300_000 || close === null) continue;
      history.set(time, close);
      // A later partial record must not leave a candle with an older close.
      candles.delete(time);
      const values = [point.open, point.high, point.low, point.close];
      if (values.every(value => positive(value) !== null) &&
          point.high >= Math.max(point.open, point.close) &&
          point.low <= Math.min(point.open, point.close)) {
        candles.set(time, {
          time, open: point.open, high: point.high, low: point.low,
          close: point.close, volume: nonnegative(point.volume)
        });
      }
    }
  }
  return {
    symbol, name: COMPANIES[symbol], price, at, receivedAt,
    change: numeric(raw.regularMarketChangePercent),
    pe: numeric(raw.priceEarnings),
    volume: nonnegative(raw.regularMarketVolume),
    marketCap: nonnegative(raw.marketCap),
    dayHigh: positive(raw.regularMarketDayHigh),
    dayLow: positive(raw.regularMarketDayLow),
    open: positive(raw.regularMarketOpen),
    previousClose: positive(raw.regularMarketPreviousClose),
    yearHigh: positive(raw.fiftyTwoWeekHigh),
    yearLow: positive(raw.fiftyTwoWeekLow),
    logo: imageURL(raw.logourl, ['icons.brapi.dev']),
    history: [...history].sort((a, b) => a[0] - b[0]).slice(-150),
    ohlc: [...candles.values()].sort((a, b) => a.time - b.time).slice(-150)
  };
}

/**
 * {items:[{symbol,price:cents,at,receivedAt,change,pe,history:[[ms,cents]],ohlc}],
 *  fetchedAt,source,sourceURL,message,errors:[{symbol,message}]}
 * Requests the four public test symbols together. Cache/minimum interval 60s.
 * isUsableQuote()/paper-core.usable() must still gate every simulated order.
 */
export function fetchPaperQuotes({ force = false } = {}) {
  return cached('paper-quotes', MINUTE, force, async () => {
    if (usesMarketGateway) return fetchMarketGateway('paper-quotes', fetchJSON);
    const payload = await brapiJSON(`https://brapi.dev/api/quote/${SYMBOLS.join(',')}?range=3mo&interval=1d`);
    const fetchedAt = Date.now();
    const items = [];
    const errors = [];
    for (const symbol of SYMBOLS) {
      try { items.push(parsePaperQuote(symbol, payload, fetchedAt)); }
      catch (error) { errors.push({ symbol, message: error.message }); }
    }
    return {
      items, fetchedAt, source: 'brapi.dev', sourceURL: 'https://brapi.dev/docs/acoes',
      message: 'Últimos preços fornecidos pela brapi; consulte o horário de cada ativo. Histórico diário.',
      errors
    };
  });
}

function parseSGSDate(value) {
  const match = typeof value === 'string' && value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  const [day, month, year] = match.slice(1).map(Number);
  const timestamp = Date.UTC(year, month - 1, day);
  const date = new Date(timestamp);
  return date.getUTCFullYear() === year && date.getUTCMonth() + 1 === month &&
    date.getUTCDate() === day ? timestamp : null;
}

function brazilToday(now = Date.now()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(now);
  const value = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return Date.UTC(Number(value.year), Number(value.month) - 1, Number(value.day));
}

function sgsDate(timestamp) {
  const date = new Date(timestamp);
  return `${String(date.getUTCDate()).padStart(2, '0')}/${String(date.getUTCMonth() + 1).padStart(2, '0')}/${date.getUTCFullYear()}`;
}

const MACRO_SERIES = Object.freeze([
  { id: 'selic', code: 432, name: 'Meta Selic', unit: '% a.a.', days: 90 },
  { id: 'ipca', code: 433, name: 'IPCA', unit: '% no mês', days: 400 },
  { id: 'usd', code: 1, name: 'Dólar comercial — venda', unit: 'BRL', days: 90 }
]);

export function parseMacroSeries(payload, config, now = Date.now()) {
  if (!Array.isArray(payload)) throw new Error('Série do Banco Central inválida.');
  const today = brazilToday(now);
  const points = new Map();
  for (const item of payload) {
    const time = parseSGSDate(item?.data);
    if (time === null || time > today || typeof item.valor !== 'string' ||
        !/^[-+]?\d+(?:\.\d+)?$/.test(item.valor)) continue;
    const value = Number(item.valor);
    if (!Number.isFinite(value)) continue;
    points.set(time, value);
  }
  const history = [...points].sort((a, b) => a[0] - b[0]).slice(-90);
  if (!history.length) throw new Error('Sem observações válidas na série do Banco Central.');
  const [at, value] = history[history.length - 1];
  return { id: config.id, code: config.code, name: config.name, unit: config.unit,
    value, at, date: sgsDate(at), history };
}

/**
 * {items:[{id:'selic'|'ipca'|'usd',code,name,unit,value,date,at,history:[[ms,value]]}],
 *  fetchedAt,source,sourceURL,message,errors:[{id,message}]}
 * Explicit date ranges avoid the SGS daily /ultimos restriction. Cache 1 hour.
 */
export function fetchMacroSeries({ force = false } = {}) {
  return cached('macro-series', 60 * MINUTE, force, async () => {
    if (usesMarketGateway) return fetchMarketGateway('macro', fetchJSON);
    const today = brazilToday();
    const results = await Promise.allSettled(MACRO_SERIES.map(async config => {
      const url = `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${config.code}/dados?formato=json&dataInicial=${sgsDate(today - config.days * DAY)}&dataFinal=${sgsDate(today)}`;
      return parseMacroSeries(await fetchJSON(url), config);
    }));
    const items = [];
    const errors = [];
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') items.push(result.value);
      else errors.push({ id: MACRO_SERIES[index].id, message: result.reason?.message || 'Fonte indisponível.' });
    });
    return {
      items, fetchedAt: Date.now(), source: 'Banco Central do Brasil — SGS',
      sourceURL: 'https://dadosabertos.bcb.gov.br/',
      message: 'Valores nas datas de referência indicadas. IPCA é mensal; Selic é meta anual; dólar é cotação de venda.',
      errors
    };
  });
}

export function parseCrypto(payload, fetchedAt = Date.now()) {
  if (!Array.isArray(payload)) throw new Error('Resposta de criptomoedas inválida.');
  const items = [];
  for (const item of payload) {
    if (!item || typeof item.id !== 'string' || !/^[a-z0-9-]+$/.test(item.id) ||
        typeof item.symbol !== 'string' || !/^[a-z0-9$._-]{1,20}$/i.test(item.symbol)) continue;
    const price = positive(item.current_price);
    const at = epoch(item.last_updated);
    if (price === null || !Number.isSafeInteger(at) || at <= 0 || at > fetchedAt + 300_000) continue;
    items.push({
      id: item.id, symbol: item.symbol.toUpperCase(), name: cleanText(item.name) || item.symbol,
      currency: 'USD', price, change: numeric(item.price_change_percentage_24h),
      change7d: numeric(item.price_change_percentage_7d_in_currency),
      marketCap: nonnegative(item.market_cap), volume: nonnegative(item.total_volume),
      rank: Number.isSafeInteger(item.market_cap_rank) ? item.market_cap_rank : null,
      high24h: positive(item.high_24h), low24h: positive(item.low_24h),
      at, lastUpdated: item.last_updated,
      logo: imageURL(item.image, ['coin-images.coingecko.com', 'assets.coingecko.com']),
      sparkline: Array.isArray(item.sparkline_in_7d?.price)
        ? item.sparkline_in_7d.price.filter(value => positive(value) !== null) : []
    });
  }
  if (payload.length && !items.length) throw new Error('Nenhuma cotação de cripto válida.');
  return {
    items, fetchedAt, source: 'CoinGecko', sourceURL: 'https://www.coingecko.com/',
    message: 'Preços em USD. Variação em 24 horas; minigráficos com as amostras dos últimos 7 dias.',
    errors: []
  };
}

/** Six largest coins returned by the public endpoint, including stablecoins. */
export function fetchCrypto({ force = false } = {}) {
  return cached('crypto-markets', 5 * MINUTE, force, async () => {
    if (usesMarketGateway) return fetchMarketGateway('crypto', fetchJSON);
    const url = 'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=6&page=1&sparkline=true&price_change_percentage=24h,7d';
    return parseCrypto(await fetchJSON(url), Date.now());
  });
}
