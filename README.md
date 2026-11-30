# PxEconomy

An open-source research laboratory for artificial intelligence, quantitative finance, economics and investment strategies.

## v0.2 — Paper trading prototype

Educational, browser-based research application. No actual money, brokerage integration, customer accounts or real trade execution.

- Initial virtual balance: BRL 100,000.
- Manual quote and daily price history requests for PETR4, VALE3, ITUB4 and MGLU3 through the brapi test API.
- Manual macroeconomic data requests from Banco Central do Brasil SGS (432, 433 and 1).
- Simulated purchases and sales, weighted-average cost basis, realized/unrealized P&L, position limits and local transaction history.
- Educational Gordon-growth FCFE valuation calculator.
- Responsive custom navigation and SVG icons.

Data is fetched directly in the visitor's browser; no API credentials or backend are required. Availability, latency, history and permitted use depend on the providers. Missing or expired quotes are never replaced by invented prices, and orders without usable quotes are blocked. Requests are manual and rate-limited by the interface. Live browser connectivity and provider availability require verification. Market data is not covered by the software license.

The ledger is saved in localStorage on this browser, not synchronized between devices. It is not tamper-resistant; do not trade from multiple tabs simultaneously. Trades use whole shares and the last provided quote, not real executions. Fees, spreads, slippage, taxes, dividends, corporate actions and market hours are not modeled. The simulator accepts quotes received within 15 minutes and dated within seven days; this permits testing with the last closing price on weekends and holidays. It does not guarantee freshness or liquidity.

## Run locally

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Open http://127.0.0.1:8000. Use the manual market and macro refresh buttons. No package installation needed.

## GitHub Pages

https://guilhermehrcst.github.io/PxEconomy/

Settings → Pages → Deploy from a branch → main → /docs.

## Data sources

- https://brapi.dev/docs
- https://dadosabertos.bcb.gov.br/

Review provider terms before expanding coverage or redistributing data. No claim of real-time quotes or investment advice.

## Roadmap

- Verify browser integration, provider responses and data licensing.
- Expand market coverage with a secure backend if necessary.
- Reproducible fundamental analysis and valuation in Python.
- Model trading costs, dividends, corporate actions and benchmarks.
- Research agents and out-of-sample backtesting.

## License

Apache License 2.0. See [LICENSE](LICENSE).
