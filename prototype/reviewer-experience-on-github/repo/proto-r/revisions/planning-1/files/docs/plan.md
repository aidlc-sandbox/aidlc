---
id: DEP
kind: plan
run: DEP
bounded-context: Depreciation
specification: functional-specs/depreciation.md
epics: [DEP-E01, DEP-E02, DEP-E03, DEP-E04, DEP-E05]
---

# DEP Plan: Depreciation

The plan takes the Depreciation bounded context in five epics. Each epic ends with something an
accountant or a supervisor can use; the order follows what each epic needs from the earlier ones.

## Epics

| Order | Epic | Delivers | Needs | User interface |
| --- | --- | --- | --- | --- |
| 1 | [DEP-E01 Depreciation profile and methods](epics/DEP-E01.md) | Profiles created from Asset Register notices, with their schedule | none | yes |
| 2 | [DEP-E02 Category parameters and fiscal periods](epics/DEP-E02.md) | Versioned parameters and account mapping, approved by a supervisor | DEP-E01 | yes |
| 3 | [DEP-E03 Periodic depreciation run](epics/DEP-E03.md) | A run prepared, checked and released with four eyes | DEP-E01, DEP-E02 | yes |
| 4 | [DEP-E04 Postings to the general ledger](epics/DEP-E04.md) | Posting batches of a released run, and their reconciliation | DEP-E03 | no |
| 5 | [DEP-E05 Changes during an asset's life](epics/DEP-E05.md) | Changes in estimate, cost adjustments, transfers, suspension, disposal | DEP-E03 | yes |

## Coverage

123 rules of the specification. 121 are covered by exactly one epic, 2 by two epics, none by
none.

| Rules | Epic |
| --- | --- |
| DEP-BR-001 to DEP-BR-004 | every epic (roles, access by legal entity, four eyes, auditor) |
| DEP-BR-005 to DEP-BR-030 | DEP-E01 |
| DEP-BR-031 to DEP-BR-045 | DEP-E02 |
| DEP-BR-046 to DEP-BR-056 | DEP-E03 |
| DEP-BR-057 to DEP-BR-068 | DEP-E04 |
| DEP-BR-069 to DEP-BR-123 | DEP-E05, except DEP-BR-101 and DEP-BR-102 |
| DEP-BR-101, DEP-BR-102 | DEP-E01 and DEP-E05 (low-value assets, see Assumption A1) |

## Not planned

Section 1.3 of the specification: impairment, revaluation, tax depreciation, leases. Projections
(section 17) are part of DEP-E05 only as the simulation of a change in estimate. Stored
projections are not planned: Controlling needs them at year end, but not before DEP-E05 is live,
so they wait for a later plan (decided by the Product Manager on review).
