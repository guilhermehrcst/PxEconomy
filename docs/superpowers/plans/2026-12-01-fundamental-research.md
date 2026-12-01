# Fundamental Research 0.12 Implementation Plan

> Execution: native, isolated new static module; publish in one commit only after validation.

Goal: annual statement analysis with traceable public numeric facts, bounded local imports and manual valuation scenarios. No new infrastructure, no Alpha Vantage or Vercel, no change to ledger or charts.

- [x] Confirm baseline main at e55e7ba2e3d6bf1c3ed415e4a772df73cb542314, Pages success and absence of Vercel/workflow files.
- [x] Verify official filings, period dates and currency; use Apple FY2026, Microsoft FY2026, Petrobras FY2025. Preserve missing comparative balance data.
- [x] Add red tests for normalized annual rows, invalid periods, numeric bounds, balance consistency, ratios, prior-year continuity and valuation. Implement and run green.
- [x] Add standalone page, historical charts, financial statements, source links, scenario, bounded local JSON and responsive layout.
- [x] Exercise browser interactions, imported negative values, missing data, safe text, validation and 320px layout; inspect screenshots.
- [x] Run available regressions and report full-suite limitations; compare tested source hashes before publishing.
- [ ] Link the page from the main menu, update version and docs, verify GitHub ref and Pages status. Do not activate the gateway.

Verification: 14 new tests + 57 earlier Research Lab/coverage tests passed, Chromium offline 1440/820/390/320px passed. Full repository suite and hosted ESM delivery not verified.
