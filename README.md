# PxEconomy

An open-source research laboratory for artificial intelligence, quantitative finance, economics and investment strategies.

## Status — v0.1 prototype

PxEconomy is an educational experiment, not an investment adviser or trading service. The initial browser-based dashboard uses entirely synthetic market data and fictional assets.

### Available

- Responsive financial research dashboard.
- Synthetic index chart with selectable periods.
- Searchable fictional stock screener.
- Interactive Gordon growth valuation using free cash flow to equity per share, with input validation.
- Research desk and AI Arena concept sections (no live AI agents).

### Run locally

Clone this repository, then run:

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Open http://127.0.0.1:8000 in a browser. No package installation, API credentials, external JavaScript libraries or database required.

### GitHub Pages

In Settings → Pages, select Deploy from a branch, choose main and /docs, and save. The public URL will appear in the Pages settings after deployment succeeds. No custom Actions workflow is required.

### Roadmap

1. Verify real data sources, redistribution terms and provenance.
2. Implement reproducible fundamental analysis and valuation in Python.
3. Add a virtual portfolio and transaction cost model.
4. Develop a value-investing research agent and quantitative experiments.
5. Compare strategies using out-of-sample backtests and appropriate benchmarks.

No real trades, brokerage integration, market predictions or live AI analysis are implemented. Synthetic results do not indicate investment performance. The simplified valuation model assumes constant perpetual growth and is for educational use only.

## License

Apache License 2.0. See [LICENSE](LICENSE).
