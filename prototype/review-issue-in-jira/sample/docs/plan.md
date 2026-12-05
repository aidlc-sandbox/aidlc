---
id: DEP-PLAN
run: DEP
specification: synthetic-inputs/functional-specs/depreciation.md
---

# Plan: Depreciation

The Depreciation bounded context breaks into six epics. The order follows what each epic
needs from the others: profiles and methods come first, because every later epic calculates
with them.

| Order | Epic | Covers | Depends on |
| --- | --- | --- | --- |
| 1 | DEP-E01 Depreciation profiles and methods | sections 4 to 7, DEP-BR-005 to DEP-BR-035 | none |
| 2 | DEP-E02 Fiscal periods and the periodic run | sections 8 and 9, DEP-BR-036 to DEP-BR-057 | DEP-E01 |
| 3 | DEP-E03 Postings to the general ledger | section 10, DEP-BR-058 to DEP-BR-066 | DEP-E02 |
| 4 | DEP-E04 Changes during an asset's life | sections 11 to 14, DEP-BR-067 to DEP-BR-088 | DEP-E01, DEP-E02 |
| 5 | DEP-E05 Disposal and special cases | sections 15 and 16, DEP-BR-089 to DEP-BR-104 | DEP-E02, DEP-E03 |
| 6 | DEP-E06 Inquiries and projections | section 17, DEP-BR-105 to DEP-BR-110 | DEP-E01, DEP-E02 |

Sections 3, 18 to 20 (roles, events, neighbouring contexts, non-functional
requirements) are not an epic of their own: each epic carries the rules of those sections it
needs.
