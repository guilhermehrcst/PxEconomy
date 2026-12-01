# Market Data Engine 0.10 Implementation Plan

**Goal:** Analyze user-authorized daily equity histories in the existing Research Lab, without an external paid service.
**Architecture:** Local daily-series normalization, validation and provenance. Explicit, isolated import mode; comparison only across series sharing currency and price basis. Keep brapi sandbox and demo mode unchanged, with visible distinctions.
**Tech Stack:** Browser ES modules, native Canvas, File.text, Node test runner. No additional runtime dependencies.
**Spec:** Approved v0.10 roadmap in project discussion; scope refined to authorized local historical data because additional authenticated providers require keys or paid infrastructure. No automated download or redistribution of exchange data.

## Global constraints

- Zero Vercel; no provisioning, new paid services or changes to gateway, ledger, credentials or trading permissions.
- No fabricated observations, no silent replacement, no interpolation, no invented currency conversions. Files stay in the browser session and are not transmitted or persisted.
- CSV date and close required; optional complete OHLC, optional volume with OHLC. Strict ISO dates, decimal point (comma delimiter) or decimal comma/point (semicolon delimiter), positive finite prices within practical bounds, no conflicting duplicates, at most 5,000 observations and 2 MB per file. At most 8 series in memory. Explicit currency/unit, exchange-qualified ticker, source and price basis.
- No cross-currency or mixed adjustment-basis comparison. No guarantee that user-provided content is authentic. Imported source explicitly declared, not verified.

## Tasks

1. Add regression tests for strict CSV validation, metadata, conflicting duplicates, future dates, missing data, bounds, session limits, and compatibility. Run and observe failures. Implement `parseDailyCSV`, `appendImported`, `compatibleSeries` in `docs/research/data-engine.mjs`; rerun tests.
2. Add import form and status in `docs/research/index.html`; wire it in `terminal.mjs` with explicit local session isolation, dynamic currency, source/basis, stale async result guard, compatible benchmarks, and default 44 observations for long series. Update CSS for keyboard and mobile. Verify success and failure in Chromium, including 320px. Keep files and provider separate.
3. Run available prior tests, compare changed blob hashes against tested artifacts. Review root README and module docs; publish a single commit to the existing GitHub Pages source only if validations permit. State remaining coverage gaps accurately.
