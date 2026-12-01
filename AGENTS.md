# PxEconomy — Agent instructions

Operational engineering baseline: PEP v1.0 (2026-12-01). Apply these instructions in addition to repository contracts and documented decisions. Re-read the current branch, README, package scripts and affected code before making changes; commands below describe the inspected baseline, not a permanent guarantee.

## Scope and invariants

- PxEconomy is an open-source educational investment laboratory. It does not connect brokerage accounts, accept deposits or execute real trades.
- Preserve the current application unless a change is requested. Isolate experimental charts and UI prototypes from production and from the portfolio ledger.
- Never substitute invented market prices for unavailable real data. Clearly label synthetic test fixtures. Preserve data provenance, timestamp semantics, missing-data behavior and quote freshness restrictions.
- Keep monetary accounting in integer cents, preserve ledger consistency, quantity and balance restrictions, and compatibility with `pxeconomy.paper.v1`. Changes to data formats require explicit compatibility tests.
- Preserve the Apache-2.0 project license and third-party notices, attribution and license obligations. Pin dependencies and justify their introduction. Do not introduce runtime CDN dependencies merely to accelerate experiments.

## Engineering workflow

1. Confirm the objective, current revision, constraints, acceptance criteria and relevant risks. Read existing code and official version-matched documentation before changing interfaces.
2. Use the simplest correct design. Reproduce defects first; add regression tests when behavior changes. Prefer small, coherent, reviewable diffs.
3. Use Superpowers for planning, TDD and systematic debugging as appropriate; Context7 for version-specific documentation; Firecrawl only when additional external research is justified. Figma/Product Design may support meaningful UI changes. Use local tooling before external execution services.
4. Run the tests applicable to the change and inspect the diff. For chart/UI changes, verify rendering and interactions at desktop and mobile sizes in an actual browser when available. Do not describe simulated or static checks as browser tests.
5. Report remaining failures, inaccessible tools, unverified behaviors, risks and actual Git state. Distinguish implemented, tested, integrated, deployed and verified.

## Local checks

- Runtime for repository tests: Node.js >= 20; run `npm test` from the root.
- Serve the static application with `python -m http.server 8000 --bind 127.0.0.1 --directory docs` and inspect it through HTTP.
- Test quote failures, stale data, accounting invariants and chart normalization whenever affected. Do not update snapshots or weaken assertions just to pass tests.

## Infrastructure and release constraints

- **Zero Vercel consumption.** Do not use Vercel builds, deployments, previews, sandbox, project provisioning or other execution resources for PxEconomy. Avoid Git operations that could trigger Vercel automation; verify automation before pushing.
- GitHub Pages (`main:/docs`) is the established publication target. Preserve base paths and static hosting compatibility. Do not publish unvalidated experiments or make a standalone documentation push that needlessly triggers a deployment.
- The optional data gateway must remain inactive until its current plan, configuration, security and test evidence are verified and activation is authorized. No new paid services, upgrades, billable infrastructure or avoidable quota consumption without approval.
- Never expose secrets in frontend code, committed files or logs. Do not bypass branch protections or mandatory release gates.

## Definition of done

Requirements and invariants satisfied; appropriate tests executed with recorded outcomes; meaningful visual validation where applicable; reviewed diff; licensing, privacy, security, compatibility and cost assessed; docs updated as needed. A merge is not proof of deployment, and a deployment is not proof of correct runtime behavior.
