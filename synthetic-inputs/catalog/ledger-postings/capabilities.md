# Ledger Postings: capabilities

## 1. Purpose

Ledger Postings is the single entry point through which subledgers and operational systems
book journal entries in the general ledger. A source system sends a posting batch; Ledger
Postings validates it against the chart of accounts, the cost centres and the fiscal calendar,
books it as one journal and reports the outcome back. It gives every source system the same
guarantees: a batch is booked completely or not at all, a batch is booked at most once, and
nothing is booked into a closed period.

## 2. Owned data

| Data | Description |
| --- | --- |
| Posting batch | The batch as received: `batchId`, legal entity, fiscal period, posting date, source system, lines, received time and processing status. Kept for ten years. |
| Batch outcome | Accepted with the journal number, or rejected with reason codes per line. |
| Journal | The booked journal entry in the general ledger, identified by `journalNumber`. |
| Chart of accounts (read model) | The postable accounts and cost centres per legal entity, replicated from the general ledger master; used for validation. |
| Registered source systems | The systems allowed to post, each with the legal entities it may post to. |

## 3. Capabilities

- **CAP-1 Book a posting batch.** Accept a `PostingBatchRequested` command, validate every
  line, and book the batch as one balanced journal in the requested fiscal period.
- **CAP-2 All-or-nothing booking.** A batch is accepted or rejected as a whole. If any line
  fails validation, nothing is booked and the rejection lists the reason codes of every
  failing line.
- **CAP-3 Exactly-once booking by batch identifier.** The caller supplies the `batchId`. A
  batch whose `batchId` has already been processed is not booked again; the original outcome
  is published again instead.
- **CAP-4 Period control.** Batches into a period that is `CLOSED` in the fiscal calendar
  are rejected. Ledger Postings follows period status changes as they happen.
- **CAP-5 Outcome notification.** Publish `PostingBatchAccepted` or
  `PostingBatchRejected` on the result topic for every batch.
- **CAP-6 Batch status inquiry.** Return the status and outcome of a batch by `batchId`,
  for reconciliation and for callers that missed the result event.
- **CAP-7 Account code validation.** Check, ahead of time, whether an account code (and
  optionally a cost centre) is postable for a legal entity on a date, so that callers can
  validate their own configuration of account codes.
- **CAP-8 Traceability.** Each journal line keeps the source system, `batchId`, line text and
  the caller's external reference, so that a ledger balance can be traced back to the
  originating document.

## 4. When to use

- Your service produces accounting effects (accruals, depreciation, revenue recognition,
  fees, allocations) and must book them in the general ledger.
- You need a guarantee that a retried or duplicated request does not double-book.
- You need to know, before configuring your own account mapping, whether an account code is
  valid and postable.

## 5. When not to use

- **Not for deciding account codes.** Ledger Postings books what it is told. It holds no
  rules mapping business events to accounts; the caller decides the account code, cost centre
  and debit or credit side of every line. Keep account determination in the service that owns
  the business event.
- **Not for balances or reporting.** It does not serve trial balances, account balances or
  financial statements. Use the general ledger reporting services.
- **Not for real-time single-line postings at high frequency.** It is designed for batches
  of up to 5,000 lines, processed asynchronously. Card or payment systems that need
  synchronous booking per transaction use the core banking ledger, not this service.
- **Not for corrections by deletion.** A booked journal is never changed or deleted. Correct
  it by sending a new batch with reversing lines.
- **Not for opening or closing periods.** Period status is owned by the fiscal calendar.

## 6. Owner team

General Ledger Integration team, Finance Platforms.

## 7. Status

Production. API version `v1` (service release 5.1). Command topic
`ledger.posting-requests.v1` and result topic `ledger.posting-results.v1`, payload schema
version 1.
