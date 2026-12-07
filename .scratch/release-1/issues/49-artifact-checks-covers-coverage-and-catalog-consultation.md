# 49: Artifact checks: `covers` coverage and Catalog consultation

**What to build:** two artifact scripts that later become required checks and are called by the Skills' self-checks. The coverage check: every rule of the specification is in some epic's `covers` or excluded in the Plan with a reason; and, for one epic, every rule of the epic's `covers` is in one of its stories' `covers`. The Catalog consultation check: exactly one architecture decision has `consultation`; its rows equal the Catalog entries at the pinned tag; `reused` rows cite a capability, `rejected` rows cite a reason, `not-relevant` needs no citation; the set of `reused` equals the union of the decisions' `reuses`. See the spec, sections "Specification ingestion and Reference material" and "Artifacts, identifiers and formats"; "Testing Decisions" module 7.

**Blocked by:** 46

**Status:** resolved

- [x] Coverage check reads the Specification index and Artifact front matter; reports every uncovered rule by identifier; tested for Plan level and epic-to-stories level
- [x] Consultation check tested for each rule above, including zero and two decisions carrying `consultation`
- [x] Both are pure cores with thin executors runnable in a delivery repository's CI

## Comments

**2026-12-07, built in PR #19, merged as 76d782a.** Verified live:

- The workflow `test` ran green on the pull request and on the push of the merge to `main`:
  212 unit tests, 27 of them new, and every static check `ok`.
- The executors run on a hand-built Delivery tree holding the golden index of the real
  specification (123 rules) and, for the consultation, a clone of `aidlc-sandbox/reference` at
  `v0.1.0`:
  - `coverage.ts plan` with two epics covering 120 rules and two exclusions exited 1 naming
    `DEP-BR-123`; with the third exclusion it exited 0. A rule excluded twice was refused.
  - `coverage.ts epic DEP-E01` exited 1 naming `DEP-BR-059` and `DEP-BR-060`; with a third
    story covering them it exited 0.
  - `catalog-consultation.ts <reference>` with the outcome ticket 10 expects (Asset Register,
    Fiscal Calendar and Ledger Postings `reused`, Lease Amortisation `rejected` citing its first
    "When not to use" bullet, the other two `not-relevant`) exited 0. Two decisions with
    `consultation`, none, a `CAP-9` that Ledger Postings does not define and a missing row each
    exited 1 with the problem named.
- Every Catalog entry at `v0.1.0` defines its capabilities as list items starting with a bold
  `CAP-n` (6 to 8 each); `capabilitiesOf` reads them that way.

Decisions made while building:

- Cores `product/scripts/core/coverage.ts` (`rulesOfIndex`, `checkPlanCoverage`,
  `checkEpicCoverage`) and `product/scripts/core/catalog-consultation.ts`
  (`checkCatalogConsultation`, `capabilitiesOf`). Executors `coverage.ts plan [root]` and
  `coverage.ts epic <epic-id> [root]`, `catalog-consultation.ts <reference checkout> [root]`;
  `product/scripts/artifacts.ts` reads front matter for both.
- The Plan's exclusions are a front matter list `excludes` of `rule` and `reason`; the spec's
  format section is amended. An exclusion of an unknown rule, a duplicate and a rule both
  excluded and covered are errors. An epic has no `excludes`.
- Only rules are obligations: examples, user functions and sections in `covers` count for
  nothing. Stories belong to an epic by their `epic` field.
- A `reused` row must cite only `CAP-n` identifiers its `capabilities.md` defines; `cites` may
  be one string or a list. `reuses` may name Devkit entries; an identifier in neither index is
  an error.
- Product documentation: the page `docs/how-it-works/artifact-checks.md`.
- Left to tickets 50, 54 and 59: wiring the executors into `delivery-checks.yml` as required
  checks. Unlike the index check they import `yaml`, so the job must install the Product's
  dependencies (`npm ci` on `package.json` and `package-lock.json`), not only sparse-check out
  `product/scripts`. The consultation job also needs the Reference repository at the pinned
  tag, with `catalog/` and `devkit/index.yaml`.
