import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseB3List, parsePaperQuote, parseMacroSeries, parseCrypto, isUsableQuote
} from '../docs/market-data.js';

const NOW = Date.UTC(2026, 10, 30, 18);
const DAY = 86_400_000;
// Minimal synthetic fixtures exercise validation; they are not shipped market data.
const rawQuote = (symbol = 'PETR4', at = NOW - 1000) => ({
  symbol, currency: 'BRL', regularMarketPrice: 32.17,
  regularMarketTime: new Date(at).toISOString(), regularMarketChangePercent: -1.25,
  priceEarnings: 6.7, regularMarketVolume: 1200, logourl: 'https://icons.brapi.dev/icons/PETR4.svg',
  historicalDataPrice: [
    { date: (NOW - 2 * DAY) / 1000, open: 31, high: 33, low: 30, close: 32, volume: 100 },
    { date: (NOW - DAY) / 1000, open: 32, high: 34, low: 31, close: 32.17, volume: 200 }
  ]
});
const listFixture = () => ({ stocks: [{
  stock: 'PETR4', name: 'Petrobras', close: 32.17, change: -1.25, volume: 1200,
  market_cap: 100_000, sector: 'Energy Minerals', type: 'stock',
  logo: 'https://icons.brapi.dev/icons/PETR4.svg'
}], totalCount: 200, hasNextPage: true });

test('paper data preserves price units, source timestamp and OHLC', () => {
  const quote = parsePaperQuote('PETR4', { results: [rawQuote()] }, NOW);
  assert.equal(quote.price, 3217);
  assert.equal(quote.at, NOW - 1000);
  assert.equal(quote.receivedAt, NOW);
  assert.equal(quote.history[1][1], 3217);
  assert.equal(quote.ohlc[1].close, 32.17);
  assert.equal(quote.ohlc[1].time, NOW - DAY);
  assert.equal(isUsableQuote(quote, NOW), true);
});

test('foreign currencies, missing/future times and non-paper symbols are rejected', () => {
  const parse = fields => parsePaperQuote('PETR4', { results: [{ ...rawQuote(), ...fields }] }, NOW);
  assert.throws(() => parse({ currency: 'USD' }));
  assert.throws(() => parse({ regularMarketTime: null }));
  assert.throws(() => parse({ regularMarketTime: new Date(NOW + 300_001).toISOString() }));
  assert.throws(() => parse({ regularMarketPrice: '32.17' }));
  assert.throws(() => parse({ regularMarketPrice: Infinity }));
  assert.throws(() => parsePaperQuote('AAPL', { results: [rawQuote('AAPL')] }, NOW));
  assert.throws(() => parsePaperQuote('PETR4', { results: [rawQuote('VALE3')] }, NOW));
});

test('an old source quote can be displayed but cannot authorize a simulated order', () => {
  const quote = parsePaperQuote('PETR4', { results: [rawQuote('PETR4', NOW - 8 * DAY)] }, NOW);
  assert.equal(quote.price, 3217);
  assert.equal(isUsableQuote(quote, NOW), false);
  const fresh = parsePaperQuote('PETR4', { results: [rawQuote()] }, NOW);
  assert.equal(isUsableQuote(fresh, NOW + 15 * 60_000 + 1), false);
});

test('history is chronological, deduplicated and never fills invalid observations', () => {
  const raw = rawQuote();
  raw.historicalDataPrice.reverse();
  raw.historicalDataPrice.push(
    { date: (NOW - DAY) / 1000, close: 32.2 },
    { date: (NOW + DAY) / 1000, close: 35 },
    { date: 'invalid', close: 35 },
    { date: (NOW - 3 * DAY) / 1000, close: -2 }
  );
  const quote = parsePaperQuote('PETR4', { results: [raw] }, NOW);
  assert.deepEqual(quote.history, [[NOW - 2 * DAY, 3200], [NOW - DAY, 3220]]);
  assert.equal(quote.history.length, 2);
  assert.equal(quote.ohlc.length, 1, 'a partial replacement cannot leave an inconsistent older candle');
});

test('the broad B3 list never masquerades as a timestamped trading quote', () => {
  const result = parseB3List(listFixture(), NOW);
  assert.equal(result.items[0].price, 32.17);
  assert.equal(result.fetchedAt, NOW);
  assert.equal(result.items[0].quoteAt, null);
  assert.equal(result.items[0].at, undefined);
  assert.equal(result.items[0].receivedAt, undefined);
  assert.equal(isUsableQuote(result.items[0], NOW), false);
  assert.equal(result.totalCount, 200);
  assert.equal(result.hasNextPage, true);
});

test('missing values stay null and remote image URLs are restricted to provider hosts', () => {
  const data = listFixture();
  Object.assign(data.stocks[0], { close: 0, change: null, volume: -1, logo: 'javascript:alert(1)' });
  const item = parseB3List(data, NOW).items[0];
  assert.equal(item.price, null);
  assert.equal(item.change, null);
  assert.equal(item.volume, null);
  assert.equal(item.logo, null);
  assert.throws(() => parseB3List({ stocks: [{ stock: '<script>' }] }, NOW));
});

test('macro dates are real calendar dates and never include a future observation', () => {
  const config = { id: 'selic', code: 432, name: 'Meta Selic', unit: '% a.a.' };
  const result = parseMacroSeries([
    { data: '29/11/2026', valor: '12.50' },
    { data: '31/02/2026', valor: '99.00' },
    { data: '30/11/2026', valor: '12.25' },
    { data: '09/12/2026', valor: '11.00' }
  ], config, NOW);
  assert.equal(result.date, '30/11/2026');
  assert.equal(result.value, 12.25);
  assert.equal(result.history.length, 2);
  assert.throws(() => parseMacroSeries([{ data: '31/02/2026', valor: '1.0' }], config, NOW));
  assert.throws(() => parseMacroSeries([{ data: '09/12/2026', valor: '1.0' }], config, NOW));
  assert.throws(() => parseMacroSeries([{ data: '30/11/2026', valor: 'NaN' }], config, NOW));
});

test('crypto preserves USD, 24h versus 7d returns, and untimestamped sparkline samples', () => {
  const result = parseCrypto([{
    id: 'bitcoin', symbol: 'btc', name: 'Bitcoin', current_price: 60_000,
    price_change_percentage_24h: -2, price_change_percentage_7d_in_currency: 3,
    last_updated: new Date(NOW - 1000).toISOString(), market_cap: 1_000_000,
    image: 'https://coin-images.coingecko.com/coins/images/1/large/bitcoin.png',
    sparkline_in_7d: { price: [58_000, 59_000, 60_000] }
  }], NOW);
  const coin = result.items[0];
  assert.equal(coin.currency, 'USD');
  assert.equal(coin.change, -2);
  assert.equal(coin.change7d, 3);
  assert.deepEqual(coin.sparkline, [58_000, 59_000, 60_000]);
  assert.equal(coin.history, undefined);
  assert.equal(coin.at, NOW - 1000);
});

test('duplicate requests share work, brapi requests are serialized, and cache copies are isolated', async () => {
  const api = await import('../docs/market-data.js?cache-test');
  const originalFetch = globalThis.fetch;
  let calls = 0, active = 0, peak = 0;
  globalThis.fetch = async (url, options) => {
    calls++; active++; peak = Math.max(peak, active);
    assert.equal(options.credentials, 'omit');
    assert.equal(options.referrerPolicy, 'no-referrer');
    assert.equal(options.cache, 'no-store');
    assert.ok(options.signal instanceof AbortSignal);
    await new Promise(resolve => setImmediate(resolve));
    active--;
    const payload = url.includes('/quote/list') ? listFixture() : {
      results: ['PETR4', 'VALE3', 'ITUB4', 'MGLU3'].map(symbol => rawQuote(symbol, Date.now() - 1000))
    };
    return { ok: true, json: async () => payload };
  };
  try {
    const [first, second, quotes] = await Promise.all([
      api.fetchB3List(), api.fetchB3List(), api.fetchPaperQuotes()
    ]);
    assert.equal(calls, 2);
    assert.equal(peak, 1);
    assert.equal(quotes.items.length, 4);
    first.items[0].symbol = 'EDITED';
    assert.equal(second.items[0].symbol, 'PETR4');
    assert.equal((await api.fetchB3List({ force: true })).items[0].symbol, 'PETR4');
    assert.equal(calls, 2, 'force cannot bypass the 60-second interval');
  } finally { globalThis.fetch = originalFetch; }
});

test('provider failure is explicit and repeated failures are throttled without generated data', async () => {
  const api = await import('../docs/market-data.js?failure-test');
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; return { ok: false, status: 429 }; };
  try {
    await assert.rejects(api.fetchCrypto(), /Limite de consultas/);
    await assert.rejects(api.fetchCrypto({ force: true }), /Limite de consultas/);
    assert.equal(calls, 1);
  } finally { globalThis.fetch = originalFetch; }
});
