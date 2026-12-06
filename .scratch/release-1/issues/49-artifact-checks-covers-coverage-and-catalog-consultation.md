# 49: Artifact checks: `covers` coverage and Catalog consultation

**What to build:** two artifact scripts that later become required checks and are called by the Skills' self-checks. The coverage check: every rule of the specification is in some epic's `covers` or excluded in the Plan with a reason; and, for one epic, every rule of the epic's `covers` is in one of its stories' `covers`. The Catalog consultation check: exactly one architecture decision has `consultation`; its rows equal the Catalog entries at the pinned tag; `reused` rows cite a capability, `rejected` rows cite a reason, `not-relevant` needs no citation; the set of `reused` equals the union of the decisions' `reuses`. See the spec, sections "Specification ingestion and Reference material" and "Artifacts, identifiers and formats"; "Testing Decisions" module 7.

**Blocked by:** 46

**Status:** ready-for-agent

- [ ] Coverage check reads the Specification index and Artifact front matter; reports every uncovered rule by identifier; tested for Plan level and epic-to-stories level
- [ ] Consultation check tested for each rule above, including zero and two decisions carrying `consultation`
- [ ] Both are pure cores with thin executors runnable in a delivery repository's CI
