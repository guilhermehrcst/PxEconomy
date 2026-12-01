# Risk Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver a reproducible educational risk laboratory using validated daily histories and hypothetical allocation weights.

**Architecture:** Pure risk engine, separate static page, reused daily CSV importer and explicit B3 provider request. No ledger access. Bootstrap samples a common-date return vector through its fixed-weight portfolio return.

**Tech Stack:** Node 20+, native ESM, HTML/CSS, SVG, no dependencies.

**Spec:** `docs/risk/README.md`.

## Global Constraints

Zero Vercel; GitHub Pages; no Alpha Vantage activation, new paid resources, ledger changes, fabricated real data, implicit FX or mixed source/basis. Up to eight assets, 5,000 observations per asset; 20 common return intervals minimum; weights in integer basis points, residual cash; 1/5/21/63 observed intervals and 1,000/5,000 simulations.

## Review Focus

- Incompatible units or adjustment bases and duplicates reject the complete calculation.
- Common dates must be used for all assets; no filling missing observations.
- Flat series: undefined correlation, Sharpe and Sortino denominators.
- Finite-sample tail insufficiency must not imply zero risk.
- Random seed and identical return-vector samples reproduce the portfolio distribution.

## Task 1: Pure engine
- [ ] Write tests in `tests/risk.test.mjs` for common dates, invalid series and weights, signed historical VaR/ES, fractional tail averaging, zero denominators, seeded bootstrap, and stress.
- [ ] Run `node --test tests/risk.test.mjs` against a stub; confirm expected failures.
- [ ] Implement `alignAssets`, `portfolioReturns`, `tailRisk`, `riskMetrics`, `correlationMatrix`, `simulate`, `stressReturn` in `docs/risk/engine.mjs`.
- [ ] Run all locally available unit tests and report the full-suite boundary.

## Task 2: UI and release
- [ ] Build `docs/risk/index.html`, `app.mjs`, `styles.css` with provenance, input validation, explicit DEMO/import/provider modes and responsive charts.
- [ ] Verify browser interactions and error cases in `tests/risk-browser.py` at 1440, 820, 390 and 320 px.
- [ ] Verify exact blob hashes, review changes, update version/navigation in one commit only if validated.
