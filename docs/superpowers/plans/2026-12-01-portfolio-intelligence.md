# Portfolio Intelligence Implementation Plan

**Goal:** Read-only portfolio analytics, concentration, historical fixed-basket comparison and monetary rebalance scenarios.

**Architecture:** Preserve paper-core replay and usable quote checks. A separate static page reads the existing local ledger and requests quotes only on user action. Pure functions use integer BRL cents; compare the current fixed basket on common historical dates, not reconstructed account performance.

**Constraints:** zero Vercel; no new dependencies, credentials, external APIs, ledger writes or real orders. Missing or stale prices invalidate aggregate marks; no cost-basis fallback. No implied return including dividends. Rebalance is a hypothetical amount allocation, not share quantities or orders.

- [x] Review current ledger contract, pricing and GitHub Pages.
- [ ] Test replay-backed snapshots, stale and missing prices, concentration, exact-cent allocation, incompatible targets and aligned histories.
- [ ] Implement pure engine and static page. Keep portfolio writes exclusively in existing application.
- [ ] Run tests and browser checks at desktop and mobile. Verify bytes against candidate Git tree before publishing one commit.
