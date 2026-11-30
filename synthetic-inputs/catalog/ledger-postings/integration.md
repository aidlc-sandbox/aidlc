# Ledger Postings: integration specification

## 1. Overview

| Item | Value |
| --- | --- |
| Service name (`source` in events) | `ledger-postings` |
| REST base path | `/v1` |
| Media type | `application/json` (errors: `application/problem+json`) |
| Command topic (consumed) | `ledger.posting-requests.v1` |
| Result topic (published) | `ledger.posting-results.v1` |
| Other topics consumed | `calendar.period-events.v1` (period status) |

Batches are submitted only through the command topic; there is no REST operation to submit a
batch. The REST operations serve inquiry and validation. Processing is asynchronous: the
outcome of a batch is published on the result topic and can also be read by `batchId`.

Shared conventions apply: `X-Correlation-Id` is propagated; the `correlationId` of a command
is copied into the result event; amounts are decimal strings with exactly the minor units of the currency together with
an ISO 4217 `currency`; dates are ISO 8601.

## 2. Authentication

REST calls require an OIDC bearer token (JWT) from the corporate identity provider, audience
`ledger-postings`, authorised by roles in the `groups` claim.

| Role | Grants |
| --- | --- |
| `ledger-postings-reader` | Get batch status (3.1). |
| `ledger-postings-validator` | Validate an account code (3.2). |

Producing to `ledger.posting-requests.v1` requires the producer to be a **registered source
system**. Registration (by request to the owner team) creates a Kafka principal with write
access to the command topic, records the source system name and the legal entities it may
post to, and grants read access to the result topic. The `sourceSystem` field of every batch
must equal the registered name of the producing principal; otherwise the batch is rejected
with `SOURCE_NOT_AUTHORISED`.

## 3. REST operations

### 3.1 Get batch status

`GET /v1/posting-batches/{batchId}`

| Parameter | In | Description |
| --- | --- | --- |
| `batchId` | path | The caller-supplied batch identifier (UUID). |

Response `200 OK`:

```json
{
  "batchId": "8d2a6c4e-1f3b-4a7e-9d0c-5e6f7a8b9c01",
  "legalEntityId": "LE01",
  "sourceSystem": "fixed-assets",
  "fiscalYear": 2026,
  "periodNumber": 3,
  "status": "ACCEPTED",
  "journalNumber": "JE-LE01-2026-0004711",
  "receivedAt": "2026-03-31T18:02:11Z",
  "processedAt": "2026-03-31T18:02:19Z",
  "lineCount": 2,
  "rejection": null
}
```

| Field | Type | Description |
| --- | --- | --- |
| `batchId` | string | Batch identifier. |
| `legalEntityId` | string | Legal entity of the batch. |
| `sourceSystem` | string | Registered source system that sent it. |
| `fiscalYear`, `periodNumber` | integer | Fiscal period the batch was addressed to. |
| `status` | string | `RECEIVED` (being processed), `ACCEPTED` or `REJECTED`. |
| `journalNumber` | string or null | Set when `ACCEPTED`. |
| `receivedAt`, `processedAt` | instant | `processedAt` is null while `RECEIVED`. |
| `lineCount` | integer | Number of lines in the batch. |
| `rejection` | object or null | When `REJECTED`: `batchReasons` and `lineReasons`, as in the `PostingBatchRejected` event. |

Errors: `404` `batch-not-found` when no batch with that identifier was received (a batch still
in transit on the topic is also not found).

### 3.2 Validate an account code

`POST /v1/account-validations`

Request:

```json
{
  "legalEntityId": "LE01",
  "accountCode": "681200",
  "costCentre": "CC-4100",
  "postingDate": "2026-03-31"
}
```

| Field | Required | Description |
| --- | --- | --- |
| `legalEntityId` | yes | Legal entity. |
| `accountCode` | yes | Account code to check. |
| `costCentre` | no | When given, also checks that the cost centre exists and is allowed on the account. |
| `postingDate` | no | Date at which to check; default today. |

Response `200 OK` (also when the code is not valid):

```json
{
  "legalEntityId": "LE01",
  "accountCode": "681200",
  "valid": true,
  "accountName": "Depreciation expense, machinery",
  "postable": true,
  "costCentreRequired": true,
  "reasons": []
}
```

When `valid` is false, `reasons` lists one or more of `ACCOUNT_UNKNOWN`,
`ACCOUNT_NOT_POSTABLE`, `ACCOUNT_BLOCKED`, `COST_CENTRE_UNKNOWN`,
`COST_CENTRE_NOT_ALLOWED`. The result is advisory: the chart of accounts can change between
validation and booking.

### 3.3 Errors

| Status | `type` | When |
| --- | --- | --- |
| 400 | `https://api.internal/problems/ledger-postings/invalid-request` | Malformed body or missing required field. |
| 401 | `https://api.internal/problems/common/unauthenticated` | Missing or invalid token. |
| 403 | `https://api.internal/problems/common/forbidden` | Missing role, or legal entity not allowed for the caller. |
| 404 | `https://api.internal/problems/ledger-postings/batch-not-found` | Unknown `batchId`. |
| 404 | `https://api.internal/problems/ledger-postings/legal-entity-not-found` | Unknown `legalEntityId`. |
| 429 | `https://api.internal/problems/common/rate-limited` | Rate limit exceeded. |

```json
{
  "type": "https://api.internal/problems/ledger-postings/batch-not-found",
  "title": "Posting batch not found",
  "status": 404,
  "detail": "No posting batch with identifier 8d2a6c4e-1f3b-4a7e-9d0c-5e6f7a8b9c02 was received.",
  "instance": "/v1/posting-batches/8d2a6c4e-1f3b-4a7e-9d0c-5e6f7a8b9c02",
  "correlationId": "c7e1d9b2-0a4f-4c3e-8b6d-2f1e0a9c8b77"
}
```

## 4. Commands accepted

Topic `ledger.posting-requests.v1`. Key: `batchId`. Value: the standard envelope with `type`
`PostingBatchRequested`, `version` 1, and `source` set to the producing service.

```json
{
  "eventId": "0e9d8c7b-6a5f-4e3d-2c1b-0a9f8e7d6c5b",
  "type": "PostingBatchRequested",
  "version": 1,
  "correlationId": "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
  "occurredAt": "2026-03-31T18:02:10Z",
  "source": "fixed-assets",
  "payload": {
    "batchId": "8d2a6c4e-1f3b-4a7e-9d0c-5e6f7a8b9c01",
    "legalEntityId": "LE01",
    "fiscalYear": 2026,
    "periodNumber": 3,
    "postingDate": "2026-03-31",
    "sourceSystem": "fixed-assets",
    "lines": [
      {
        "lineNumber": 1,
        "accountCode": "681200",
        "costCentre": "CC-4100",
        "debitCredit": "DEBIT",
        "amount": "1400.00",
        "currency": "EUR",
        "lineText": "March 2026 charge, machinery",
        "externalReference": "RUN-LE01-2026-03"
      },
      {
        "lineNumber": 2,
        "accountCode": "281200",
        "costCentre": "CC-4100",
        "debitCredit": "CREDIT",
        "amount": "1400.00",
        "currency": "EUR",
        "lineText": "March 2026 charge, machinery",
        "externalReference": "RUN-LE01-2026-03"
      }
    ]
  }
}
```

| Field | Description |
| --- | --- |
| `batchId` | UUID chosen by the caller; the idempotency key. |
| `legalEntityId` | Legal entity the batch is booked in. |
| `fiscalYear`, `periodNumber` | Target fiscal period (1 to 12, or 13 where the legal entity has a period 13). |
| `postingDate` | Must fall within the dates of the target period. For period 13 it is the last day of the fiscal year. |
| `sourceSystem` | Registered source system name. |
| `lines[].lineNumber` | 1-based, unique within the batch. |
| `lines[].accountCode` | General ledger account, decided by the caller. |
| `lines[].costCentre` | Required when the account requires it. |
| `lines[].debitCredit` | `DEBIT` or `CREDIT`. |
| `lines[].amount` | Positive decimal string with exactly the minor units of the currency. |
| `lines[].currency` | Must be the functional currency of the legal entity. |
| `lines[].lineText` | Up to 50 characters, shown in ledger inquiries. |
| `lines[].externalReference` | Up to 40 characters; the caller's reference for traceability. |

Validation rules: the batch must balance (sum of debits equals sum of credits); it holds 1 to
5,000 lines; every line is validated against the chart of accounts and cost centres; the
target period must exist and must not be `CLOSED` (periods in status `OPEN` or `CLOSING`
accept batches); the source system must be registered for the legal entity. A business
operation that needs more than 5,000 lines is split by the caller into several batches, each
balanced on its own; there is no atomicity across batches.

## 5. Events published

Topic `ledger.posting-results.v1`. Key: `batchId`. `version` 1. Exactly one result is
published per processed batch (and published again on a duplicate submission, see 6).

`PostingBatchAccepted` envelope:

```json
{
  "eventId": "f1e2d3c4-b5a6-4978-8a6b-5c4d3e2f1a0b",
  "type": "PostingBatchAccepted",
  "version": 1,
  "correlationId": "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
  "occurredAt": "2026-03-31T18:02:19Z",
  "source": "ledger-postings",
  "payload": {
    "batchId": "8d2a6c4e-1f3b-4a7e-9d0c-5e6f7a8b9c01",
    "legalEntityId": "LE01",
    "sourceSystem": "fixed-assets",
    "fiscalYear": 2026,
    "periodNumber": 3,
    "journalNumber": "JE-LE01-2026-0004711",
    "bookedAt": "2026-03-31T18:02:19Z"
  }
}
```

`PostingBatchRejected` payload:

```json
{
  "batchId": "8d2a6c4e-1f3b-4a7e-9d0c-5e6f7a8b9c03",
  "legalEntityId": "LE01",
  "sourceSystem": "fixed-assets",
  "fiscalYear": 2026,
  "periodNumber": 2,
  "batchReasons": ["PERIOD_CLOSED"],
  "lineReasons": [
    { "lineNumber": 2, "reasons": ["ACCOUNT_NOT_POSTABLE"] }
  ]
}
```

| Reason code | Level | Meaning |
| --- | --- | --- |
| `PERIOD_CLOSED` | batch | Target period is `CLOSED` in the fiscal calendar. |
| `PERIOD_UNKNOWN` | batch | No such period for the legal entity. |
| `POSTING_DATE_OUTSIDE_PERIOD` | batch | Posting date not within the period. |
| `BATCH_UNBALANCED` | batch | Debits and credits differ. |
| `BATCH_TOO_LARGE` | batch | More than 5,000 lines. |
| `SOURCE_NOT_AUTHORISED` | batch | Source system not registered for the legal entity. |
| `BATCH_ID_REUSED` | batch | The `batchId` was already used for a batch with different content. |
| `ACCOUNT_UNKNOWN`, `ACCOUNT_NOT_POSTABLE`, `ACCOUNT_BLOCKED` | line | Account problem. |
| `COST_CENTRE_UNKNOWN`, `COST_CENTRE_REQUIRED`, `COST_CENTRE_NOT_ALLOWED` | line | Cost centre problem. |
| `CURRENCY_NOT_FUNCTIONAL` | line | Line currency differs from the functional currency. |
| `AMOUNT_INVALID` | line | Amount not positive, or not in the minor units of the currency. |

All failing lines are reported, not only the first.

## 6. Events consumed

`calendar.period-events.v1` (`FiscalPeriodStatusChanged`), to keep the period status used for
period control current. A batch received after a period has moved to `CLOSED` is rejected even
if it was produced while the period was open.

## 7. Idempotency

- The `batchId` is the idempotency key, kept for ten years.
- Same `batchId`, same content: not booked again; the original `PostingBatchAccepted` or
  `PostingBatchRejected` is published again with a new `eventId` and the original
  `journalNumber` or reasons.
- Same `batchId`, different content: rejected with `BATCH_ID_REUSED`; the original outcome is
  unchanged.
- A `batchId` is final once processed. A rejected batch is not reprocessed; after correcting
  the cause, the caller sends a new batch with a new `batchId`.
- Consumers of the result topic deduplicate on `eventId` and should treat a second result for
  the same `batchId` as a repeat of the first.

## 8. Ordering

Commands and results are keyed by `batchId`. Batches are processed independently; no order
is guaranteed between batches, including batches of the same source system and period. A
caller that needs one batch booked before another waits for the first result before sending
the second.

## 9. Non-functional

| Item | Value |
| --- | --- |
| Availability | 99.9 % monthly; 99.95 % in the last three and first five working days of the month. |
| Processing latency | p95 30 s from command to result for batches up to 1,000 lines; p95 120 s for 5,000 lines. |
| Throughput | 600 batches per minute in total; 60 per minute per source system. Excess is queued, not rejected. |
| REST latency (p95) | Batch status 50 ms; account validation 100 ms. |
| Rate limit (REST) | 100 requests per second per client. |
| Payload limits | 5,000 lines per batch; message at most 2 MB. |
| Retention | Command and result topics 14 days; batches and outcomes in the service 10 years. |

## 10. Testing with mocks

Ledger Postings does not run in consumers' test environments. Stub it as follows.

- **Commands.** Assert on what your service produces to `ledger.posting-requests.v1` on the
  test broker: envelope fields, key = `batchId`, balanced lines, line count within limits,
  period and posting date consistent.
- **Results.** A test responder consumes your command and produces a result to
  `ledger.posting-results.v1` with `source` = `ledger-postings` and the command's
  `correlationId`. Script at least: an acceptance with a journal number; a rejection with
  `PERIOD_CLOSED`; a rejection with line reasons; a duplicate result for the same `batchId`;
  and no result at all (to test your timeout and status inquiry path).
- **REST.** Canned responses for `GET /v1/posting-batches/{batchId}` in each status, a `404`
  problem response, and account validations returning `valid` true and false.
