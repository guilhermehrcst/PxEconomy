import test from 'node:test';
import assert from 'node:assert/strict';
import {
  businessDayFromMilliseconds, chartTimeToBusinessDay, prepareFinancialData,
  financialReadout, initialLogicalRange, validLogicalRange
} from '../docs/chart-data.js';

const DAY = 86_400_000;
const start = Date.UTC(2026, 7, 1);
const closeTo = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≠ ${expected}`);

test('business days preserve UTC date, including midnight and late evening', () => {
  assert.equal(businessDayFromMilliseconds(Date.UTC(2026, 10, 30)), '2026-11-30');
  assert.equal(businessDayFromMilliseconds(Date.UTC(2026, 10, 30, 23, 59)), '2026-11-30');
  assert.equal(chartTimeToBusinessDay({ year: 2026, month: 11, day: 30 }), '2026-11-30');
  assert.equal(chartTimeToBusinessDay('2024-02-29'), '2024-02-29');
  assert.equal(chartTimeToBusinessDay('2026-02-29'), null);
  assert.equal(chartTimeToBusinessDay({ year: 2026, month: 13, day: 1 }), null);
  assert.equal(businessDayFromMilliseconds(NaN), null);
  assert.equal(businessDayFromMilliseconds('2026-11-30'), null);
});

test('history is sorted and deduplicated by UTC day using the latest observation', () => {
  const { rows } = prepareFinancialData({ series: [[start + DAY, 12], [start + 3600000, 11], [start, 10], [start + 2 * DAY, 0], [start + 3 * DAY, Infinity]] });
  assert.equal(rows.length, 2);
  assert.equal(rows[0].day, '2026-08-01');
  assert.equal(rows[0].close, 11);
  assert.equal(rows[1].close, 12);
});

test('OHLC integrity is enforced; unavailable candles and volume remain whitespace', () => {
  const { rows, candles, volumes, hasCandles, hasVolume } = prepareFinancialData({
    series: [[start, 10], [start + DAY, 12]],
    ohlc: [{ time: start, open: 10, high: 11, low: 9, close: 12, volume: 100 },
      { time: start + DAY, open: 10, high: 13, low: 9, close: 12, volume: null }]
  });
  assert.equal(rows[0].open, null);
  assert.deepEqual(candles[0], { time: '2026-08-01' });
  assert.deepEqual(volumes[1], { time: '2026-08-02' });
  assert.equal(rows[1].close, 12);
  closeTo(rows[1].change, 20);
  assert.equal(hasCandles, true);
  assert.equal(hasVolume, false);
});

test('a real zero volume is retained while negative and missing volumes are absent', () => {
  const ohlc = [0, -1, null].map((volume, i) => ({ time: start + i * DAY, open: 10, high: 12, low: 9, close: 11, volume }));
  const data = prepareFinancialData({ ohlc });
  assert.equal(data.volumes[0].value, 0);
  assert.equal(data.hasVolume, true);
  assert.equal(data.volumes[1].value, undefined);
  assert.equal(data.volumes[2].value, undefined);
  assert.equal(data.rows[0].volume, 0);
});

test('valid OHLC close is canonical across line, candles, readout and indicators', () => {
  const data = prepareFinancialData({ series: [[start, 99]], ohlc: [{ time: start, open: 10, high: 12, low: 9, close: 11, volume: 200 }] });
  assert.equal(data.prices[0].value, 11);
  assert.equal(data.candles[0].close, 11);
  assert.equal(financialReadout(data.rows[0]).close, 11);
});

test('MM20 and MM50 use full trailing history and never invent warm-up values', () => {
  const series = Array.from({ length: 90 }, (_, i) => [start + i * DAY, i + 1]);
  const data = prepareFinancialData({ series });
  assert.equal(data.rows[18].average20, null);
  closeTo(data.rows[19].average20, 10.5);
  assert.equal(data.rows[48].average50, null);
  closeTo(data.rows[49].average50, 25.5);
  closeTo(data.rows[70].average20, 61.5);
  closeTo(data.rows[70].average50, 46.5);
  assert.equal(data.average20.length, 71);
  assert.equal(data.average50.length, 41);
});

test('future observations do not change historical moving averages', () => {
  const series = Array.from({ length: 60 }, (_, i) => [start + i * DAY, i + 1]);
  const original = prepareFinancialData({ series });
  const extended = prepareFinancialData({ series: [...series, ...Array.from({ length: 30 }, (_, i) => [start + (60 + i) * DAY, 1_000_000])] });
  for (let i = 0; i < 60; i++) {
    assert.equal(extended.rows[i].average20, original.rows[i].average20);
    assert.equal(extended.rows[i].average50, original.rows[i].average50);
  }
});

test('a one-month initial window preserves all history and completed indicator warm-up', () => {
  const data = prepareFinancialData({ series: Array.from({ length: 90 }, (_, i) => [start + i * DAY, i + 1]) });
  const range = initialLogicalRange(data.rows, '1mo');
  assert.equal(range.from, 58.5);
  assert.equal(range.to, 90.5);
  assert.equal(data.rows.length, 90);
  closeTo(data.rows[59].average20, 50.5);
  closeTo(data.rows[59].average50, 35.5);
});

test('readouts expose missing data as null and logical ranges reject nonfinite bounds', () => {
  const { rows } = prepareFinancialData({ series: [[start, 10]] });
  assert.deepEqual(financialReadout(rows[0]), { time: start, open: null, high: null, low: null, close: 10, change: null, volume: null, average20: null, average50: null, rsi14:null,bbUpper:null,bbMiddle:null,bbLower:null,macd:null,macdSignal:null,macdHistogram:null });
  assert.equal(financialReadout(null), null);
  assert.equal(initialLogicalRange([], '1mo'), null);
  assert.equal(validLogicalRange({ from: Infinity, to: 3 }), null);
  assert.equal(validLogicalRange({ from: 4, to: 2 }), null);
  assert.deepEqual(validLogicalRange({ from: -0.5, to: 40.5 }), { from: -0.5, to: 40.5 });
});
