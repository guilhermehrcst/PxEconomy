import test from "node:test";
import assert from "node:assert/strict";
import {
  INITIAL, STORAGE_KEY, SYMBOLS, MAX_ORDERS, replay, usable,
  epoch, priceCents, calculateValuation,
} from "../docs/paper-core.js";

const NOW = Date.UTC(2026, 10, 30, 18);
const order = (side, qty, price, symbol = "PETR4", extra = {}) => ({
  symbol, side, qty, price, at: NOW, quoteAt: NOW - 1000, ...extra,
});

test("existing v0.2 storage key, symbols and orders remain readable", () => {
  assert.equal(STORAGE_KEY, "pxeconomy.paper.v1");
  assert.deepEqual(SYMBOLS, ["PETR4", "VALE3", "ITUB4", "MGLU3"]);
  const saved = '[{"symbol":"PETR4","side":"buy","qty":10,"price":3123,"at":1700000000000,"quoteAt":1699999900000}]';
  const portfolio = replay(JSON.parse(saved));
  assert.equal(portfolio.cash, 9_968_770);
  assert.deepEqual(portfolio.positions.PETR4, { qty: 10, cost: 31_230 });
  assert.equal(portfolio.realized, 0);
});

test("empty history starts with R$100,000 and no positions", () => {
  const portfolio = replay([]);
  assert.equal(portfolio.cash, INITIAL);
  assert.equal(portfolio.realized, 0);
  assert.deepEqual(Object.keys(portfolio.positions), []);
  assert.equal(Object.getPrototypeOf(portfolio.positions), null);
});

test("weighted cost, partial sale and closure preserve realized money", () => {
  const orders = [order("buy", 10, 3000), order("buy", 10, 4000)];
  const bought = replay(orders);
  assert.deepEqual(bought.positions.PETR4, { qty: 20, cost: 70_000 });
  const partial = replay([...orders, order("sell", 5, 5000)]);
  assert.equal(partial.cash, 9_955_000);
  assert.equal(partial.realized, 7500);
  assert.deepEqual(partial.positions.PETR4, { qty: 15, cost: 52_500 });
  const closed = replay([...orders, order("sell", 5, 5000), order("sell", 15, 3000)]);
  assert.equal(closed.cash, INITIAL);
  assert.equal(closed.realized, 0);
  assert.deepEqual(Object.keys(closed.positions), []);
});

test("fractional average cost allocates residual cents without losing money", () => {
  const bought = [order("buy", 1, 100), order("buy", 2, 101)];
  const first = replay([...bought, order("sell", 1, 110)]);
  assert.deepEqual(first.positions.PETR4, { qty: 2, cost: 201 });
  assert.equal(first.realized, 9);
  const second = replay([...bought, order("sell", 1, 110), order("sell", 1, 110)]);
  assert.deepEqual(second.positions.PETR4, { qty: 1, cost: 100 });
  assert.equal(second.realized, 18);
  const closed = replay([...bought, order("sell", 1, 110), order("sell", 1, 110), order("sell", 1, 110)]);
  assert.equal(closed.realized, 28);
  assert.equal(closed.cash, INITIAL + 28);
  assert.equal(closed.positions.PETR4, undefined);
});

test("symbols have independent positions and records are not mutated", () => {
  const records = Object.freeze([
    Object.freeze(order("buy", 2, 4000)),
    Object.freeze(order("buy", 5, 6000, "VALE3")),
    Object.freeze(order("sell", 1, 4500)),
  ]);
  const portfolio = replay(records);
  assert.deepEqual(portfolio.positions.PETR4, { qty: 1, cost: 4000 });
  assert.deepEqual(portfolio.positions.VALE3, { qty: 5, cost: 30_000 });
  assert.equal(portfolio.realized, 500);
  assert.equal(records[0].qty, 2);
});

test("overspending, short selling and overdrawn positions are rejected", () => {
  assert.throws(() => replay([order("buy", 100_001, 100)]), /Saldo/);
  assert.throws(() => replay([order("sell", 1, 100)]), /Quantidade/);
  assert.throws(() => replay([order("buy", 3, 100), order("sell", 4, 100)]), /Quantidade/);
  assert.throws(() => replay([order("buy", 1_000_000, 1), order("buy", 1, 1)]), /limite/);
});

test("malformed or unbounded ledger records cannot be replayed", () => {
  assert.throws(() => replay({}), /Histórico/);
  assert.throws(() => replay(Array(MAX_ORDERS + 1).fill(order("buy", 1, 1))), /Histórico/);
  const invalid = [
    null, {}, order("buy", 0, 100), order("buy", 0.5, 100),
    order("buy", "1", 100), order("buy", 1, "100"), order("buy", 1, NaN),
    order("buy", 1, Infinity), order("buy", 1, -100), order("BUY", 1, 100),
    order("buy", 1, 100, "AAPL"), order("buy", 1, 100, "__proto__"),
    order("buy", 1, 100, "PETR4", { at: 0 }),
    order("buy", 1, 100, "PETR4", { quoteAt: NOW + 300_001 }),
  ];
  for (const record of invalid) assert.throws(() => replay([record]), /Operação inválida/);
});

test("fresh quotes and recent weekend closes can be simulated, stale quotes cannot", () => {
  const fresh = { symbol: "PETR4", price: 3000, at: NOW, receivedAt: NOW };
  assert.equal(usable(fresh, NOW), true);
  assert.equal(usable({ ...fresh, at: NOW - 3 * 86_400_000 }, NOW), true);
  assert.equal(usable({ ...fresh, at: NOW - 7 * 86_400_000 }, NOW), true);
  assert.equal(usable({ ...fresh, at: NOW - 7 * 86_400_000 - 1 }, NOW), false);
  assert.equal(usable({ ...fresh, receivedAt: NOW - 900_000 }, NOW), true);
  assert.equal(usable({ ...fresh, receivedAt: NOW - 900_001 }, NOW), false);
  assert.equal(usable({ ...fresh, at: NOW + 300_001 }, NOW), false);
  assert.equal(usable({ ...fresh, receivedAt: NOW + 300_001 }, NOW), false);
});

test("quote validation rejects malformed values without numeric coercion", () => {
  const fresh = { symbol: "PETR4", price: 3000, at: NOW, receivedAt: NOW };
  assert.equal(usable(null, NOW), false);
  assert.equal(usable({ ...fresh, price: 0 }, NOW), false);
  assert.equal(usable({ ...fresh, price: "3000" }, NOW), false);
  assert.equal(usable({ ...fresh, symbol: "AAPL" }, NOW), false);
  assert.equal(usable({ ...fresh, at: String(NOW) }, NOW), false);
  assert.equal(usable({ ...fresh, receivedAt: NaN }, NOW), false);
});

test("source number conversion supports provider timestamp formats", () => {
  assert.equal(epoch(NOW), NOW);
  assert.equal(epoch(NOW / 1000), NOW);
  assert.equal(epoch("2026-11-30T18:00:00Z"), NOW);
  assert.ok(Number.isNaN(epoch(null)));
  assert.ok(Number.isNaN(epoch("")));
  assert.equal(priceCents(32.57), 3257);
  for (const price of ["32.57", null, NaN, Infinity, 0, -1, 0.001, 1_000_001]) {
    assert.equal(priceCents(price), null);
  }
});

test("FCFE model matches the documented example and rejects undefined perpetuities", () => {
  const estimate = calculateValuation({ fcfe: 3, price: 30, growth: 3, discount: 12 });
  assert.ok(Math.abs(estimate.value - 34.333333333333336) < 1e-10);
  assert.ok(Math.abs(estimate.margin - 12.621359223300976) < 1e-10);
  for (const patch of [
    { discount: 3 }, { discount: 2 }, { growth: -100 }, { fcfe: 0 },
    { price: 0 }, { fcfe: Infinity }, { price: "30" },
  ]) {
    assert.throws(() => calculateValuation({ fcfe: 3, price: 30, growth: 3, discount: 12, ...patch }));
  }
});
