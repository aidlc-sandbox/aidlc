# Fiscal Calendar and Reference Data: integration specification

## 1. Overview

| Item | Value |
| --- | --- |
| Service name (`source` in events) | `fiscal-calendar` |
| REST base path | `/v1` |
| Media type | `application/json` (errors: `application/problem+json`) |
| Topic published | `calendar.period-events.v1` |
| Topics consumed | none |
| Commands accepted | none |

The service is read-mostly. Consumers read the calendar and reference data over REST and
follow period status changes on the event topic. Shared conventions apply: `X-Correlation-Id`
is propagated; dates are ISO 8601 calendar dates; instants are ISO 8601 UTC.

Identifiers used throughout:

| Field | Description |
| --- | --- |
| `legalEntityId` | Legal entity code, for example `LE01`. |
| `fiscalYear` | Integer; the calendar year in which the fiscal year starts. |
| `periodNumber` | Integer, 1 to 12 for regular periods, 13 for the year-end adjustment period. |

## 2. Authentication

REST calls require an OIDC bearer token (JWT) from the corporate identity provider, audience
`fiscal-calendar`, authorised by roles in the `groups` claim.

| Role | Grants |
| --- | --- |
| `fiscal-calendar-reader` | Every operation in section 3. |
| `fiscal-calendar-maintainer` | Period status changes and calendar generation in the service's own user interface (not part of this specification). |

Service clients obtain tokens through the client-credentials grant. Read access to
`calendar.period-events.v1` is granted per consumer group on request to the owner team.

## 3. REST operations

### 3.1 Get a fiscal year with its periods

`GET /v1/legal-entities/{legalEntityId}/fiscal-years/{fiscalYear}`

Response `200 OK`:

```json
{
  "legalEntityId": "LE01",
  "fiscalYear": 2026,
  "startDate": "2026-01-01",
  "endDate": "2026-12-31",
  "hasPeriod13": true,
  "periods": [
    { "periodNumber": 1, "startDate": "2026-01-01", "endDate": "2026-01-31", "status": "CLOSED" },
    { "periodNumber": 2, "startDate": "2026-02-01", "endDate": "2026-02-28", "status": "CLOSED" },
    { "periodNumber": 3, "startDate": "2026-03-01", "endDate": "2026-03-31", "status": "CLOSING" },
    { "periodNumber": 4, "startDate": "2026-04-01", "endDate": "2026-04-30", "status": "OPEN" },
    { "periodNumber": 5, "startDate": "2026-05-01", "endDate": "2026-05-31", "status": "OPEN" },
    { "periodNumber": 6, "startDate": "2026-06-01", "endDate": "2026-06-30", "status": "OPEN" },
    { "periodNumber": 7, "startDate": "2026-07-01", "endDate": "2026-07-31", "status": "OPEN" },
    { "periodNumber": 8, "startDate": "2026-08-01", "endDate": "2026-08-31", "status": "OPEN" },
    { "periodNumber": 9, "startDate": "2026-09-01", "endDate": "2026-09-30", "status": "OPEN" },
    { "periodNumber": 10, "startDate": "2026-10-01", "endDate": "2026-10-31", "status": "OPEN" },
    { "periodNumber": 11, "startDate": "2026-11-01", "endDate": "2026-11-30", "status": "OPEN" },
    { "periodNumber": 12, "startDate": "2026-12-01", "endDate": "2026-12-31", "status": "OPEN" },
    { "periodNumber": 13, "startDate": "2026-12-31", "endDate": "2026-12-31", "status": "OPEN" }
  ],
  "statusAsOf": "2026-04-02T07:30:00Z"
}
```

| Field | Type | Description |
| --- | --- | --- |
| `startDate`, `endDate` | date | First and last day of the fiscal year. |
| `hasPeriod13` | boolean | Whether the year has a year-end adjustment period. |
| `periods[]` | array | Periods in ascending `periodNumber`. |
| `periods[].status` | string | `OPEN`, `CLOSING` or `CLOSED`, current at `statusAsOf`. |
| `statusAsOf` | instant | Time at which the statuses were read. |

Errors: `404` `legal-entity-not-found`; `404` `fiscal-year-not-found` (the year has not been
generated yet, or is before 2015).

### 3.2 Find the period containing a date, or periods by status

`GET /v1/legal-entities/{legalEntityId}/fiscal-periods?date=2026-03-15`

`GET /v1/legal-entities/{legalEntityId}/fiscal-periods?status=OPEN`

| Parameter | In | Description |
| --- | --- | --- |
| `date` | query | Calendar date. Returns the one regular period (1 to 12) containing it. |
| `status` | query | `OPEN`, `CLOSING` or `CLOSED`; repeat for several. Returns matching periods across all generated years, including period 13. |

Exactly one of `date` and `status` is required. Response `200 OK`:

```json
{
  "items": [
    {
      "legalEntityId": "LE01",
      "fiscalYear": 2026,
      "periodNumber": 3,
      "startDate": "2026-03-01",
      "endDate": "2026-03-31",
      "status": "CLOSING",
      "statusChangedAt": "2026-04-01T16:00:12Z"
    }
  ]
}
```

With `date`, `items` holds exactly one element. Period 13 is never returned for a date: a
booking dated on the last day of the year belongs to period 12 unless the caller addresses
period 13 explicitly. Errors: `404` `period-not-found` when no generated year contains the
date; `400` `invalid-query` when neither or both parameters are given.

### 3.3 Get legal entity reference data

`GET /v1/legal-entities/{legalEntityId}`

```json
{
  "legalEntityId": "LE01",
  "legalName": "Group Holding S.A.",
  "country": "LU",
  "functionalCurrency": "EUR",
  "fiscalYearStartMonth": 1,
  "active": true
}
```

| Field | Description |
| --- | --- |
| `functionalCurrency` | ISO 4217 code in which the legal entity keeps its books. Changes only by a formal change of functional currency, announced months ahead. |
| `fiscalYearStartMonth` | 1 to 12. Periods are whole calendar months starting from this month. |
| `active` | False for legal entities that have been merged or liquidated; their calendars remain readable. |

`GET /v1/legal-entities` lists all legal entities with the same fields.

### 3.4 List currencies

`GET /v1/currencies`

```json
{
  "items": [
    { "code": "EUR", "numericCode": "978", "name": "Euro", "minorUnits": 2 },
    { "code": "CHF", "numericCode": "756", "name": "Swiss franc", "minorUnits": 2 },
    { "code": "JPY", "numericCode": "392", "name": "Yen", "minorUnits": 0 },
    { "code": "KWD", "numericCode": "414", "name": "Kuwaiti dinar", "minorUnits": 3 }
  ]
}
```

`GET /v1/currencies/{code}` returns one currency. Currency data changes only when ISO 4217
changes.

### 3.5 Errors

| Status | `type` | When |
| --- | --- | --- |
| 400 | `https://api.internal/problems/fiscal-calendar/invalid-query` | Missing, conflicting or malformed parameter. |
| 401 | `https://api.internal/problems/common/unauthenticated` | Missing or invalid token. |
| 403 | `https://api.internal/problems/common/forbidden` | Missing role. |
| 404 | `https://api.internal/problems/fiscal-calendar/legal-entity-not-found` | Unknown legal entity. |
| 404 | `https://api.internal/problems/fiscal-calendar/fiscal-year-not-found` | Year not generated. |
| 404 | `https://api.internal/problems/fiscal-calendar/period-not-found` | No period contains the date. |
| 404 | `https://api.internal/problems/fiscal-calendar/currency-not-found` | Unknown currency code. |
| 429 | `https://api.internal/problems/common/rate-limited` | Rate limit exceeded. |

```json
{
  "type": "https://api.internal/problems/fiscal-calendar/period-not-found",
  "title": "Fiscal period not found",
  "status": 404,
  "detail": "No fiscal period of LE01 contains 2028-02-14; fiscal year 2028 has not been generated.",
  "instance": "/v1/legal-entities/LE01/fiscal-periods",
  "correlationId": "9a8b7c6d-5e4f-4a3b-9c2d-1e0f9a8b7c6d"
}
```

## 4. Events published

Topic `calendar.period-events.v1`. Key: `legalEntityId`. `type` `FiscalPeriodStatusChanged`,
`version` 1.

```json
{
  "eventId": "2c3d4e5f-6a7b-4c8d-9e0f-1a2b3c4d5e6f",
  "type": "FiscalPeriodStatusChanged",
  "version": 1,
  "correlationId": "7d6c5b4a-3f2e-4d1c-8b0a-9f8e7d6c5b4a",
  "occurredAt": "2026-04-01T16:00:12Z",
  "source": "fiscal-calendar",
  "payload": {
    "legalEntityId": "LE01",
    "fiscalYear": 2026,
    "periodNumber": 3,
    "oldStatus": "OPEN",
    "newStatus": "CLOSING",
    "changedAt": "2026-04-01T16:00:12Z",
    "reason": "Month-end close started"
  }
}
```

| Field | Description |
| --- | --- |
| `legalEntityId`, `fiscalYear`, `periodNumber` | The period that changed. |
| `oldStatus`, `newStatus` | `OPEN`, `CLOSING` or `CLOSED`. Allowed transitions: `OPEN` to `CLOSING`, `CLOSING` to `CLOSED`, `CLOSING` to `OPEN` (close aborted), `CLOSED` to `OPEN` (reopening). |
| `changedAt` | Commit time of the change. |
| `reason` | Free text entered by the controller, up to 200 characters. |

Generation of a new fiscal year does not publish events; its periods start `OPEN`. Consumers
that need the new year read it over REST.

## 5. Events consumed

None.

## 6. Commands accepted

None. Period status is changed only through the service's user interface.

## 7. Idempotency

`GET` operations are safe and idempotent. Events are delivered at least once; consumers
deduplicate on `eventId`. Applying a `FiscalPeriodStatusChanged` whose `newStatus` equals the
status the consumer already holds is harmless.

## 8. Ordering

Events are keyed by `legalEntityId`: all status changes of one legal entity arrive in commit
order. There is no ordering across legal entities. The topic is not compacted and has a
retention of 90 days, so a new consumer reading from the start sees the last
90 days of changes; it should load the current state over REST (3.1 or 3.2) when it starts,
then follow the topic.

## 9. Non-functional

| Item | Value |
| --- | --- |
| Availability | 99.95 % monthly. |
| Latency (REST, p95) | 30 ms for every operation. |
| Event latency | Status changes published within 1 s of commit. |
| Rate limit | 500 requests per second per client. |
| Caching | Responses carry `ETag` and `Cache-Control: max-age=300`; currency and legal entity data `max-age=86400`. A consumer that caches periods must apply period events to its cache rather than wait for expiry. |
| Payload limits | None relevant; the largest response (a fiscal year) is under 4 KB. |

## 10. Testing with mocks

The service does not run in consumers' test environments. Stub it as follows.

- **REST.** Canned responses for the four operations, for `LE01` and `LE02`, with fiscal year
  2026 having period 13. Include a period in each status (for example 1 and 2 `CLOSED`, 3
  `CLOSING`, the rest `OPEN`), a date lookup that falls on the last day of the year (returns
  period 12), and `404` problem responses for an ungenerated year and an unknown legal entity.
- **Events.** Produce `FiscalPeriodStatusChanged` messages to `calendar.period-events.v1` on
  the test broker, key = `legalEntityId`, `source` = `fiscal-calendar`. Cover `OPEN` to
  `CLOSING`, `CLOSING` to `CLOSED`, a reopening `CLOSED` to `OPEN`, and a duplicate delivery.
- Keep stub data in one place so that the REST responses and the events tell a consistent
  story: a test that closes period 3 by event should then see `CLOSED` from the REST stub.
