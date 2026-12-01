# Advanced Charting Implementation Plan

**Goal:** Improve Research Lab with bounded historical navigation, close-anchored technical drawings and focus mode.

**Architecture:** Keep the existing Canvas and validated asset series; isolate window and drawing geometry as pure functions in `docs/research/chart-tools.mjs`. Keep annotations in memory by asset identity, never in the portfolio or a provider request.

**Tech stack:** Static HTML/CSS, ESM, Node >=20, Chromium for local QA. No new packages or paid infrastructure. GitHub Pages only; no Vercel.

## Tasks

- Write `tests/chart-tools.test.mjs`: bound windows, zoom without changing end date where possible, missing/duplicate dates, trend projection, horizontal levels and Fibonacci direction. Run failing tests against incomplete functions; implement and rerun.
- Update `terminal.mjs`: calculate visible interval and indicator offsets; add navigation, snap tools, undo/clear, per-asset drawing state and clipping, disable tools outside price modes. Update `index.html` and `terminal.css` for keyboard and responsive controls, visible-interval labels and expanded chart.
- Run available unit tests; exercise actual Chromium interactions at 1440, 820, 390, 320 px. Inspect screenshot, document limits. Preserve import functionality and compare/drawdown. Verify hashes of tested files before integration. Publish one grouped commit only if safe.
