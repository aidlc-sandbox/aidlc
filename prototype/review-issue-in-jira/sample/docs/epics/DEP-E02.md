---
id: DEP-E02
title: Fiscal periods and the periodic run
covers: [DEP-BR-036..DEP-BR-057]
depends_on: [DEP-E01]
---

# DEP-E02 Fiscal periods and the periodic run

## Goal

Once per fiscal period and legal entity, an accountant prepares a run, reviews its report,
resolves exceptions, recalculates if needed and submits it, and a supervisor releases it.

## In scope

- Fiscal periods and the replacement of the legacy period table (section 8).
- The run, its states and its version number (DEP-BR-042 to DEP-BR-044).
- Preparation and calculation, catch-up of earlier periods (section 9.3).
- The run report (section 9.4).
- Review, release with four eyes, and recalculation without restore (section 9.5).

## Out of scope

- The ledger postings a released run produces: DEP-E03.

## Acceptance outline

- At most one run per legal entity and period that is not discarded.
- A supervisor cannot release a run they submitted.
- A recalculation raises the version and keeps the earlier report readable.
