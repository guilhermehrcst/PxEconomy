# Market Data Engine 0.10

## Scope

The Research Lab accepts independent, user-authorized daily historical CSV files for exchange-qualified instruments. It remains an experimental, educational, local-only analysis tool. The new import path is not an authenticated market data API and does not establish the authenticity or licensing of the contents. It does not download exchange files, scrape quotes, create credentials, persist imports, publish user data, or supply prices to the paper ledger. The original brapi test symbols and the TradingView panels remain available in their separate roles.

## Data contract

`parseDailyCSV(text, metadata, today)` validates a bounded single-instrument CSV and returns an asset with `symbol`, `currency`, `basis`, `source`, `origin: 'imported'`, `synthetic: false`, `at: null`, `receivedAt: null`, `duplicates` and ascending `rows` (`day`, `open`, `high`, `low`, `close`, `volume`). No future dates, partial candles, conflicting same-day records, unknown column semantics, fabricated volume, or implicit adjustments. Explicit quotation unit includes GBX (British pence) separately from GBP. See [format](csv-format.html) for limits and examples.

`appendImported` enforces eight independent series per session, with unique instrument identifiers. `compatibleSeries` prevents comparing distinct source modes, currencies, or declared price bases. The user is responsible for the equivalence of price-adjustment methodology and the daily periodicity of the imported series. Historical prices are not total-return series by default. Missing dates are not filled. Annualized volatility uses a 252-observation convention; irregular gaps can distort this estimate. Quotes from imports are not eligible for execution.

## Quality gates

- Node 22.16.0: 13 new importer tests and 32 prior Research Lab/coverage tests, 45/45 passed. Red stage: 13 failures with incomplete importer interfaces; green stage: all passed.
- Chromium: four viewports (1440, 820, 390, 320 px), actual form interaction, local file input, currency labeling, metadata as literal text, incompatible benchmark rejection, invalid import preserving prior data, mode switches and theme. Tested using the same implementation and CSS in an offline inline bundle; provider response was a controlled test fixture. No external requests were observed by the harness. Hosted ESM delivery, live provider data, full repository suite and WebKit are not verified by these local runs.
- No new runtime dependencies, backend changes or infrastructure. No Vercel usage.
