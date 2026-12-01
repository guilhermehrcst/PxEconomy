/** Daily market-data preparation shared by the chart and its mathematical tests. */
import { technicalIndicators } from './technical-indicators.js';
const DAY = 86_400_000;
const finite = value => typeof value === 'number' && Number.isFinite(value);
const positive = value => finite(value) && value > 0;

/** Epoch milliseconds become the provider's UTC business day, without BRT shifts. */
export function businessDayFromMilliseconds(value) {
  if (!Number.isSafeInteger(value) || Math.abs(value) > 8.64e15) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  const day = date.toISOString().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
}

/** Lightweight Charts returns BusinessDay objects even when fed ISO strings. */
export function chartTimeToBusinessDay(value) {
  if (typeof value === 'number') return businessDayFromMilliseconds(Math.round(value * 1000));
  if (typeof value === 'string') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const stamp = Date.parse(`${value}T00:00:00.000Z`);
    return businessDayFromMilliseconds(stamp) === value ? value : null;
  }
  if (!value || ![value.year, value.month, value.day].every(Number.isInteger)) return null;
  const day = `${String(value.year).padStart(4, '0')}-${String(value.month).padStart(2, '0')}-${String(value.day).padStart(2, '0')}`;
  return chartTimeToBusinessDay(day);
}

/** A trailing arithmetic mean: each value uses this observation and prior ones. */
export function simpleMovingAverage(rows, period) {
  if (!Number.isInteger(period) || period < 1) throw new RangeError('O período da média deve ser um inteiro positivo.');
  const result = [];
  for (let index = period - 1; index < rows.length; index++) {
    // Summing divided terms avoids overflow from adding several large prices.
    // The input is at most a few months here; complete windows avoid rolling
    // subtraction errors when the scale of successive prices changes sharply.
    let value = 0;
    for (let offset = index - period + 1; offset <= index; offset++) value += rows[offset].close / period;
    if (finite(value) && value > 0) result.push({ time: rows[index].day, value });
  }
  return result;
}

/**
 * Sort, validate and deduplicate daily prices without generating observations.
 * A validated OHLC close takes precedence for its day so all chart modes and
 * indicators describe the same underlying close. A close-only day stays valid
 * for area/line, while its OHLC and volume remain explicitly unavailable.
 */
export function prepareFinancialData({ series = [], ohlc = [] } = {}) {
  const closes = new Map();
  for (const item of Array.isArray(series) ? series : []) {
    if (!Array.isArray(item) || !positive(item[1])) continue;
    const day = businessDayFromMilliseconds(item[0]);
    if (!day) continue;
    const previous = closes.get(day);
    if (!previous || item[0] >= previous.sourceTime) closes.set(day, { sourceTime: item[0], close: item[1] });
  }
  const candles = new Map();
  for (const item of Array.isArray(ohlc) ? ohlc : []) {
    if (!item || typeof item !== 'object') continue;
    const day = businessDayFromMilliseconds(item.time);
    const { open, high, low, close } = item;
    if (!day || ![open, high, low, close].every(positive)) continue;
    if (high < Math.max(open, close) || low > Math.min(open, close) || low > high) continue;
    const previous = candles.get(day);
    if (!previous || item.time >= previous.sourceTime) candles.set(day, {
      sourceTime: item.time, open, high, low, close,
      volume: finite(item.volume) && item.volume >= 0 ? item.volume : null
    });
  }
  const days = [...new Set([...closes.keys(), ...candles.keys()])].sort();
  const rows = days.map(day => {
    const candle = candles.get(day);
    return {
      day, time: Date.parse(`${day}T00:00:00.000Z`),
      open: candle?.open ?? null, high: candle?.high ?? null, low: candle?.low ?? null,
      close: candle?.close ?? closes.get(day).close,
      volume: candle?.volume ?? null,
      change: candle ? (candle.close / candle.open - 1) * 100 : null,
      average20: null, average50: null
    };
  });
  const byDay = new Map(rows.map(row => [row.day, row]));
  const average20 = simpleMovingAverage(rows, 20);
  const average50 = simpleMovingAverage(rows, 50);
  for (const item of average20) byDay.get(item.time).average20 = item.value;
  for (const item of average50) byDay.get(item.time).average50 = item.value;
  const studies = technicalIndicators(rows);
  return {
    rows, byDay, average20, average50, studies,
    prices: rows.map(row => ({ time: row.day, value: row.close })),
    candles: rows.map(row => row.open === null ? { time: row.day } : {
      time: row.day, open: row.open, high: row.high, low: row.low, close: row.close
    }),
    volumes: rows.map(row => row.volume === null ? { time: row.day } : {
      time: row.day, value: row.volume,
      color: row.close >= row.open ? 'rgba(8,153,129,0.45)' : 'rgba(242,54,69,0.45)'
    }),
    hasCandles: rows.some(row => row.open !== null),
    hasVolume: rows.some(row => row.volume !== null)
  };
}

/** Data-only readout; absent OHLC, volume and warm-up values remain null. */
export function financialReadout(row) {
  if (!row) return null;
  const { time, open, high, low, close, change, volume, average20, average50 } = row;
  const {rsi14,bbUpper,bbMiddle,bbLower,macd,macdSignal,macdHistogram}=row;
  return {time,open,high,low,close,change,volume,average20,average50,rsi14,bbUpper,bbMiddle,bbLower,macd,macdSignal,macdHistogram};
}

export function validLogicalRange(value) {
  return value && finite(value.from) && finite(value.to) && value.from < value.to
    ? { from: value.from, to: value.to } : null;
}

/** The period sets an initial window only; all normalized history stays loaded. */
export function initialLogicalRange(rows, period = '3mo') {
  if (!rows.length) return null;
  const cutoff = rows.at(-1).time - (period === '1mo' ? 30 : 90) * DAY;
  const first = rows.findIndex(row => row.time >= cutoff);
  return { from: Math.max(0, first) - 0.5, to: rows.length - 1 + 1.5 };
}

/** Return in the selected initial window, rather than the daily quote change. */
export function periodReturn(rows,period='3mo'){
 if(rows.length<2)return null;
 const last=rows.at(-1),first=rows.find(r=>r.time>=last.time-(period==='1mo'?30:90)*DAY);
 if(!first||first===last||!positive(first.close))return null;
 const value=(last.close/first.close-1)*100;
 return finite(value)?value:null;
}
