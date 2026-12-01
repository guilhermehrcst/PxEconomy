# Quantitative Lab 0.14 Implementation Plan

**Goal:** Educational single-asset backtesting, isolated from all ledgers and live orders.

**Architecture:** Pure engine over ascending validated daily closes; explicit signal/execution separation. Reuse the daily CSV importer and existing historical quote adapter. Static UI at docs/quant/.

**Constraints:** No paid services, Vercel, gateway activation, new dependencies, storage writes, synthetic fallback, parameter optimization, or real orders. The simulated equity curve is a unitless index, not BRL accounting.

- [ ] Write tests for delayed execution, common benchmark baseline, symmetric transition costs, cash periods, valid warmup, no future-dependent signals, invalid data and insufficient history.
- [ ] Implement moving-average crossover, momentum and RSI rules. Signal from close t executes at the next observed close; hold old exposure over the intervening interval. Use a proportional haircut on each switch. No shorts or leverage.
- [ ] Build responsive UI with source labeling, CSV input, explicit demo and optional existing provider loading, editable parameters, equity curves, drawdown, metrics and trades.
- [ ] Run unit tests and available regression suite, Chromium offline interaction checks in four viewports, review source hashes. Publish one validated change to GitHub Pages only. Record limits honestly.
