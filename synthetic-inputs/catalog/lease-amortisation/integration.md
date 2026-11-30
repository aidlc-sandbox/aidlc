# Lease Amortisation: integration specification

## 1. Overview

| Item | Value |
| --- | --- |
| Service name (`source` in events) | `lease-amortisation` |
| REST base path | `/v1` |
| Media type | `application/json` (errors: `application/problem+json`) |
| Topic published | `leases.schedule-events.v1` |
| Topic consumed | `leases.contract-events.v1` (from lease contract management) |
| Commands accepted | none |

Schedules are created and recalculated only from lease contract events; REST operations are
read-only. Lease identifiers have the format `LS-` followed by 8 digits. Fiscal periods are
identified by `fiscalYear` and `periodNumber` as in the fiscal calendar. Amounts are decimal
strings rounded to the minor units of `currency`. Shared conventions apply, including
`X-Correlation-Id` propagation.

## 2. Authentication

OIDC bearer token (JWT) from the corporate identity provider, audience `lease-amortisation`,
authorised by roles in the `groups` claim.

| Role | Grants |
| --- | --- |
| `lease-amortisation-reader` | Schedule versions (3.1, 3.2). |
| `lease-amortisation-charges-reader` | Period charges (3.3); granted to the lease accounting service. |
| `lease-amortisation-projections-reader` | Projections (3.4); granted to planning and reporting clients. |

## 3. REST operations

### 3.1 List schedule versions of a lease

`GET /v1/leases/{leaseId}/schedule-versions`

```json
{
  "leaseId": "LS-00004521",
  "legalEntityId": "LE01",
  "items": [
    { "versionNumber": 1, "effectiveDate": "2025-07-01", "cause": "COMMENCEMENT", "current": false },
    { "versionNumber": 2, "effectiveDate": "2026-04-01", "cause": "TERM_EXTENDED", "current": true }
  ]
}
```

### 3.2 Get a schedule version

`GET /v1/leases/{leaseId}/schedule-versions/{versionNumber}` (use `current` as
`versionNumber` for the current version).

```json
{
  "leaseId": "LS-00004521",
  "legalEntityId": "LE01",
  "versionNumber": 2,
  "effectiveDate": "2026-04-01",
  "cause": "TERM_EXTENDED",
  "currency": "EUR",
  "rightOfUse": [
    {
      "fiscalYear": 2026,
      "periodNumber": 4,
      "openingAmount": "51450.00",
      "charge": "1225.00",
      "closingAmount": "50225.00"
    }
  ],
  "liability": [
    {
      "fiscalYear": 2026,
      "periodNumber": 4,
      "openingAmount": "52310.40",
      "interest": "174.37",
      "payment": "1300.00",
      "principal": "1125.63",
      "closingAmount": "51184.77"
    }
  ]
}
```

| Field | Description |
| --- | --- |
| `cause` | `COMMENCEMENT`, `TERM_EXTENDED`, `TERM_SHORTENED`, `PAYMENTS_CHANGED`, `RATE_REVISED`, `TERMINATED`. |
| `rightOfUse[]` | One line per period from the effective date to the end of the term (only the first line shown). The `charge` of the last line absorbs the rounding difference. |
| `liability[]` | One line per period; `principal` = `payment` − `interest`. |

Errors: `404` `lease-not-found`, `404` `version-not-found`.

### 3.3 Get period charges

`GET /v1/period-charges?legalEntityId=LE01&fiscalYear=2026&periodNumber=4&page=0&size=500`

```json
{
  "legalEntityId": "LE01",
  "fiscalYear": 2026,
  "periodNumber": 4,
  "currency": "EUR",
  "items": [
    {
      "leaseId": "LS-00004521",
      "versionNumber": 2,
      "costCentre": "CC-2200",
      "rightOfUseCharge": "1225.00",
      "interest": "174.37",
      "principal": "1125.63"
    }
  ],
  "page": 0,
  "size": 500,
  "totalItems": 1
}
```

Errors: `400` `invalid-query`; `409` `charges-not-final` when a lease event for the period is
still being processed (retry after `Retry-After`).

### 3.4 Get projections

`GET /v1/schedule-projections?legalEntityId=LE01&fromFiscalYear=2027&fromPeriod=1&toFiscalYear=2027&toPeriod=12&groupBy=COST_CENTRE`

| Parameter | Description |
| --- | --- |
| `legalEntityId` | Required. |
| `fromFiscalYear`, `fromPeriod`, `toFiscalYear`, `toPeriod` | Inclusive range, at most 120 periods. |
| `groupBy` | `LEASE`, `COST_CENTRE` or `LEGAL_ENTITY`. Default `LEGAL_ENTITY`. |

```json
{
  "legalEntityId": "LE01",
  "currency": "EUR",
  "groupBy": "COST_CENTRE",
  "rows": [
    {
      "key": "CC-2200",
      "fiscalYear": 2027,
      "periodNumber": 1,
      "rightOfUseCharge": "18340.00",
      "interest": "2210.15",
      "principal": "15489.85"
    }
  ]
}
```

Projections use current schedule versions only and assume no further modifications.

### 3.5 Errors

| Status | `type` | When |
| --- | --- | --- |
| 400 | `https://api.internal/problems/lease-amortisation/invalid-query` | Bad parameters or range over 120 periods. |
| 401 / 403 | `https://api.internal/problems/common/unauthenticated`, `.../common/forbidden` | Token missing or role missing. |
| 404 | `https://api.internal/problems/lease-amortisation/lease-not-found` | Unknown `leaseId`. |
| 404 | `https://api.internal/problems/lease-amortisation/version-not-found` | Unknown version. |
| 409 | `https://api.internal/problems/lease-amortisation/charges-not-final` | Period still being recalculated. |
| 429 | `https://api.internal/problems/common/rate-limited` | Rate limit exceeded. |

## 4. Events published

Topic `leases.schedule-events.v1`. Key: `leaseId`. `version` 1.

```json
{
  "eventId": "4e5f6a7b-8c9d-4e0f-a1b2-c3d4e5f6a7b8",
  "type": "LeaseScheduleRecalculated",
  "version": 1,
  "correlationId": "b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e",
  "occurredAt": "2026-04-01T09:12:44Z",
  "source": "lease-amortisation",
  "payload": {
    "leaseId": "LS-00004521",
    "legalEntityId": "LE01",
    "versionNumber": 2,
    "previousVersionNumber": 1,
    "effectiveDate": "2026-04-01",
    "cause": "TERM_EXTENDED",
    "currency": "EUR",
    "remainingRightOfUse": "51450.00",
    "remainingLiability": "52310.40",
    "endFiscalYear": 2029,
    "endPeriodNumber": 6
  }
}
```

| `type` | Payload fields |
| --- | --- |
| `LeaseScheduleGenerated` | `leaseId`, `legalEntityId`, `versionNumber` (1), `effectiveDate`, `currency`, `initialRightOfUse`, `initialLiability`, `endFiscalYear`, `endPeriodNumber`. |
| `LeaseScheduleRecalculated` | As in the example. |
| `LeaseScheduleEnded` | `leaseId`, `legalEntityId`, `versionNumber`, `endDate`, `cause` (`EXPIRED` or `TERMINATED`). |

## 5. Events consumed

`leases.contract-events.v1`: `LeaseCommenced`, `LeaseModified`, `LeaseTerminated`, published
by lease contract management. Each produces a new schedule version or ends the schedule.

## 6. Idempotency

Consumed events are deduplicated on `eventId`. A `LeaseModified` with an effective date
already covered by an identical version produces no new version. Published events are
delivered at least once; consumers deduplicate on `eventId`.

## 7. Ordering

Keyed by `leaseId` on both topics; events of one lease are processed and published in order.

## 8. Non-functional

| Item | Value |
| --- | --- |
| Availability | 99.5 % monthly. |
| Latency (REST, p95) | 100 ms for a schedule version; 2 s for a projection over 120 periods. |
| Rate limit | 50 requests per second per client. |
| Payload limits | Period charges page size at most 1,000; projection range at most 120 periods. |
| Volume | About 9,000 active leases. |

## 9. Testing with mocks

Stub the REST operations with canned JSON for a lease with two versions, a period-charges page
and a `409` problem response. Produce test `LeaseSchedule*` messages to
`leases.schedule-events.v1` on the test broker (or through an in-memory messaging connector) with key = `leaseId` and
`source` = `lease-amortisation`, including one duplicate delivery.
