---
id: DEP-E01
kind: epic
title: Depreciation profile and methods
covers: [DEP-BR-005..DEP-BR-030, DEP-BR-101, DEP-BR-102]
needs: []
user-interface: true
---

# DEP-E01 Depreciation profile and methods

## Goal

When the Asset Register notifies a new asset, Depreciation creates its profile, chooses the
method from the category and computes the schedule up to the planned end period. The accountant
sees the profile, its schedule and its history, and resolves profiles left pending.

## Scope

- Profile creation from the "asset registered" notice, and the states of section 4.3.
- Straight-line and declining balance with switch to straight-line (sections 5.3 and 5.4).
- Rounding and allocation to periods (5.5), with the departure from legacy rounding (5.6).
- Entry into service and the first-year convention (section 6).
- Screens: profile list, profile detail, schedule view.

## Acceptance examples

The worked examples EX-01 to EX-06 of section 5.7 give the schedule to the cent.

## Low-value assets

Low-value assets (section 16.1) are depreciated in full in their first period. They are part of
this epic because they change only the first-year convention.

> **Assumption A1.** Low-value assets belong to DEP-E01. Section 16.1 also lets them be
> collected and posted as one line, which DEP-E04 owns, so DEP-BR-101 and DEP-BR-102 are
> covered by both epics.

## Out of this epic

Category parameters are read, never changed here (DEP-E02).
