# Economic Intelligence Implementation Plan

**Goal:** Compare official annual economic indicators across eight countries and inspect recent Brazilian BCB series without secrets or new infrastructure.

**Architecture:** A bounded, pure validation module, independently sourced rounded reference snapshot, explicit on-demand public JSON requests, local annual JSON import, and accessible static dashboard. No changes to ledger or existing provider adapters.

**Tech stack:** ES modules, HTML, CSS, Node >=20, Chromium.

**Spec:** docs/economy/README.md

- [ ] Test allowlisted URLs, period semantics, missing values, rejection of conflicting duplicates, unknown countries, wrong series, incomplete pagination, non-numeric data and invalid dates; implement parsers.
- [ ] Add attributed reference data and preserve same-year comparison; no extrapolation or gap filling.
- [ ] Test on-demand requests, limits, failed responses and local import; implement controller and chart views.
- [ ] Verify desktop/mobile, accessibility, provenance, no automatic network requests and regression tests. Review exact blobs before Pages release. No Vercel, Alpha Vantage, paid services or new dependencies.

Validation: 16/16 new tests; 102/102 in recovered exact regression subset; Chromium controlled network at four sizes. Full upstream suite, live provider integration and hosted verification remain pending. See docs/economy/README.md.
