---
id: DEP-E03
title: Postings to the general ledger
covers: [DEP-BR-058..DEP-BR-066]
depends_on: [DEP-E02]
---

# DEP-E03 Postings to the general ledger

## Goal

A released run produces balanced posting batches for the general ledger, one per legal
entity and period, using the account mapping of each asset category.

## In scope

- The category account mapping (section 10.1).
- Lines and batches, and the worked example of section 10.3.
- Handing the batch to the ledger through the catalog microservice `ledger-postings`.

## Out of scope

- The general ledger itself, which belongs to General Accounting.

## Acceptance outline

- Every batch balances, and the example of section 10.3 is reproduced line by line.
- A batch is handed over once, even when the hand-over is retried.
