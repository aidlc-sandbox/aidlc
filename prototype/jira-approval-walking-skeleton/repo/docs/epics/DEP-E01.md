---
id: DEP-E01
title: Depreciation profiles and methods
covers: [DEP-BR-005..DEP-BR-035, DEP-BR-001]
depends_on: []
---

# DEP-E01 Depreciation profiles and methods

## Goal

An accountant can give an asset a depreciation profile, choose its method and see the
amounts the profile plans for every fiscal period until the planned end period.

## In scope

- The profile, its amounts and its states (sections 4.1 to 4.3).
- Straight-line and declining balance with switch to straight-line, segments, rounding and
  allocation to periods (section 5).
- Start of depreciation and the first-year convention (section 6).
- Category parameters of legal entity LE01, residual value and depreciable base (section 7).

## Out of scope

- Calculating and posting a period: DEP-E02 and DEP-E03.
- Changing a profile after entry into service: DEP-E04.

## Acceptance outline

- Every worked example of section 5.7 (EX-01 to EX-09) is reproduced to the cent.
- The departure from the legacy rounding (section 5.6) is applied, not the legacy rule.
- A profile cannot leave `PENDING` without a category that has parameters for its legal entity.
