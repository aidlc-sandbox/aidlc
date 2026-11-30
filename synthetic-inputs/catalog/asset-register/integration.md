# Asset Register: integration specification

## 1. Overview

| Item | Value |
| --- | --- |
| Service name (`source` in events) | `asset-register` |
| REST base path | `/v1` |
| Media type | `application/json` (errors: `application/problem+json`) |
| Topic published | `assets.asset-events.v1` |
| Topics consumed | none |
| Commands accepted | none |

Conventions shared with every service of the catalog apply: the `X-Correlation-Id` request
header is propagated into logs, traces and the `correlationId` of any event the request causes;
if absent, the service generates one and returns it in the response header. Amounts are decimal
strings with exactly the minor units of the currency (for example `"12500.00"` in EUR) accompanied by an ISO 4217 `currency`
field. Dates are ISO 8601 calendar dates; instants are ISO 8601 UTC.

## 2. Authentication

Every REST call requires an OIDC bearer token (JWT) issued by the corporate identity provider,
sent as `Authorization: Bearer <token>`. The service checks signature, issuer, audience
(`asset-register`) and expiry, and authorises by roles in the `groups` claim.

| Role | Grants |
| --- | --- |
| `asset-register-reader` | All `GET` operations below. |
| `asset-register-maintainer` | Capitalisation and maintenance operations of the register's own user interface (not part of this specification). |

Service-to-service callers obtain a token through the client-credentials grant with the role
`asset-register-reader` assigned to their client. Read access to the topic
`assets.asset-events.v1` is granted per consumer group by the platform team on request.

## 3. REST operations

### 3.1 Get an asset

`GET /v1/assets/{assetId}`

| Parameter | In | Description |
| --- | --- | --- |
| `assetId` | path | Asset identifier, `FA-` followed by 8 digits. |

Response `200 OK`:

```json
{
  "assetId": "FA-00012345",
  "legalEntityId": "LE01",
  "description": "CNC milling machine, hall 3",
  "categoryCode": "MACH",
  "acquisitionCost": "84000.00",
  "currency": "EUR",
  "acquisitionDate": "2026-02-10",
  "inServiceDate": "2026-03-02",
  "costCentre": "CC-4100",
  "location": "SITE-NORTH-03",
  "status": "IN_SERVICE",
  "quantity": 1,
  "lastChangedAt": "2026-03-02T08:14:55Z",
  "revision": 3
}
```

| Field | Type | Description |
| --- | --- | --- |
| `assetId` | string | Asset identifier. |
| `legalEntityId` | string | Owning legal entity. |
| `description` | string | Up to 200 characters. |
| `categoryCode` | string | Asset category code. |
| `acquisitionCost` | decimal string | Current capitalised cost, after all cost adjustments and partial disposals. |
| `currency` | string | ISO 4217 code of `acquisitionCost`; the functional currency of the legal entity. |
| `acquisitionDate` | date | Date of acquisition. |
| `inServiceDate` | date | Date the asset was first ready for use. |
| `costCentre` | string | Current cost centre. |
| `location` | string | Current location code. |
| `status` | string | `IN_SERVICE`, `OUT_OF_USE` or `DISPOSED`. |
| `quantity` | integer | Current number of units; 0 after a full disposal. |
| `lastChangedAt` | instant | Commit time of the latest change. |
| `revision` | integer | Incremented on every change; equals the number of events published for the asset. |

Errors: `404` `asset-not-found`; `400` `invalid-asset-id` if the identifier does not match the
format.

### 3.2 Search assets

`GET /v1/assets?legalEntityId=LE01&categoryCode=MACH&status=IN_SERVICE&page=0&size=100`

| Parameter | In | Required | Description |
| --- | --- | --- | --- |
| `legalEntityId` | query | yes | Legal entity. |
| `categoryCode` | query | no | One category code; repeat the parameter for several. |
| `status` | query | no | One status; repeat for several. Default: all statuses. |
| `inServiceFrom`, `inServiceTo` | query | no | Inclusive range on the in-service date. |
| `page` | query | no | Zero-based page number. Default 0. |
| `size` | query | no | Page size, 1 to 500. Default 100. |

Response `200 OK`:

```json
{
  "items": [
    {
      "assetId": "FA-00012345",
      "legalEntityId": "LE01",
      "description": "CNC milling machine, hall 3",
      "categoryCode": "MACH",
      "acquisitionCost": "84000.00",
      "currency": "EUR",
      "acquisitionDate": "2026-02-10",
      "inServiceDate": "2026-03-02",
      "costCentre": "CC-4100",
      "location": "SITE-NORTH-03",
      "status": "IN_SERVICE",
      "quantity": 1,
      "lastChangedAt": "2026-03-02T08:14:55Z",
      "revision": 3
    }
  ],
  "page": 0,
  "size": 100,
  "totalItems": 1
}
```

Items have the same fields as in 3.1, sorted by `assetId`. Errors: `400` `invalid-query` (for
example, missing `legalEntityId` or `size` above 500).

### 3.3 List asset categories

`GET /v1/asset-categories`

Response `200 OK`:

```json
{
  "items": [
    { "categoryCode": "BLDG", "name": "Buildings" },
    { "categoryCode": "MACH", "name": "Machinery and equipment" },
    { "categoryCode": "VEHI", "name": "Vehicles" },
    { "categoryCode": "ITHW", "name": "IT hardware" },
    { "categoryCode": "FURN", "name": "Furniture and fittings" },
    { "categoryCode": "SOFT", "name": "Purchased software" }
  ]
}
```

The list is the same for every legal entity and changes rarely; callers may cache it for up to
24 hours.

### 3.4 Errors

Errors are RFC 9457 problem details. The `type` URIs of this service:

| Status | `type` | When |
| --- | --- | --- |
| 400 | `https://api.internal/problems/asset-register/invalid-asset-id` | Path identifier not in `FA-` + 8 digits format. |
| 400 | `https://api.internal/problems/asset-register/invalid-query` | Missing or malformed query parameter. |
| 401 | `https://api.internal/problems/common/unauthenticated` | Missing, expired or invalid token. |
| 403 | `https://api.internal/problems/common/forbidden` | Token lacks the required role. |
| 404 | `https://api.internal/problems/asset-register/asset-not-found` | No asset with that identifier. |
| 429 | `https://api.internal/problems/common/rate-limited` | Rate limit exceeded; see `Retry-After`. |

Example:

```json
{
  "type": "https://api.internal/problems/asset-register/asset-not-found",
  "title": "Asset not found",
  "status": 404,
  "detail": "No asset with identifier FA-00099999.",
  "instance": "/v1/assets/FA-00099999",
  "correlationId": "3f0c2a8e-4b1d-4d4e-9a57-0b8f0f6a2c11"
}
```

## 4. Events published

Topic `assets.asset-events.v1`. Key: `assetId`. Every message value is the standard event
envelope (`eventId`, `type`, `version`, `correlationId`, `occurredAt`, `source`, `payload`).
All payloads carry `assetId`, `legalEntityId` and `revision` (the asset revision after the
change). `version` is `1` for every type below.

Full envelope example:

```json
{
  "eventId": "5b6f1f0e-9c3e-4d61-8f7a-2f3b2d1e6a90",
  "type": "AssetCapitalised",
  "version": 1,
  "correlationId": "3f0c2a8e-4b1d-4d4e-9a57-0b8f0f6a2c11",
  "occurredAt": "2026-03-02T08:14:55Z",
  "source": "asset-register",
  "payload": {
    "assetId": "FA-00012345",
    "legalEntityId": "LE01",
    "revision": 1,
    "description": "CNC milling machine, hall 3",
    "categoryCode": "MACH",
    "acquisitionCost": "84000.00",
    "currency": "EUR",
    "acquisitionDate": "2026-02-10",
    "inServiceDate": "2026-03-02",
    "costCentre": "CC-4100",
    "location": "SITE-NORTH-03",
    "quantity": 1
  }
}
```

| `type` | Payload fields (besides `assetId`, `legalEntityId`, `revision`) |
| --- | --- |
| `AssetCapitalised` | `description`, `categoryCode`, `acquisitionCost`, `currency`, `acquisitionDate`, `inServiceDate`, `costCentre`, `location`, `quantity`. The status is `IN_SERVICE`. |
| `AssetCostAdjusted` | `deltaAmount` (signed decimal string), `currency`, `effectiveDate`, `reason` (`LATE_INVOICE`, `CREDIT_NOTE`, `CORRECTION`), `newAcquisitionCost`. |
| `AssetTakenOutOfUse` | `date` (first day out of use), `reason` (free text, up to 200 characters). |
| `AssetReturnedToUse` | `date` (first day back in use). |
| `AssetDisposed` | `disposalDate`, `disposalType` (`FULL` or `PARTIAL`), `disposedQuantity`, `disposedCost`, `currency`, `remainingQuantity`. For `FULL`, `remainingQuantity` is 0 and `disposedCost` equals the cost before disposal. |
| `AssetTransferred` | `effectiveDate`, `previousCostCentre`, `newCostCentre`, `previousLocation`, `newLocation`. Always within the same legal entity. |

Example payload of a partial disposal:

```json
{
  "assetId": "FA-00020871",
  "legalEntityId": "LE02",
  "revision": 4,
  "disposalDate": "2026-09-15",
  "disposalType": "PARTIAL",
  "disposedQuantity": 10,
  "disposedCost": "3200.00",
  "currency": "EUR",
  "remainingQuantity": 30
}
```

## 5. Events consumed

None. Changes to the asset master are entered in the register's own user interface or through
its bulk upload.

## 6. Commands accepted

None.

## 7. Idempotency

- `GET` operations are safe and idempotent.
- Each event has a unique `eventId`. The register publishes with at-least-once delivery: after
  a broker failover a message may be delivered twice with the same `eventId`. Consumers must
  deduplicate on `eventId`.
- `revision` increases by exactly one per event of the same asset. A consumer that sees a
  revision lower than or equal to the last one it processed for that asset can discard the
  message; a gap means a message was missed and the consumer should re-read the asset over
  REST.

## 8. Ordering

Messages are keyed by `assetId`, so all events of one asset arrive in commit order on one
partition. There is no ordering across assets. The topic has 12 partitions and a retention of
30 days; it is not compacted.

## 9. Non-functional

| Item | Value |
| --- | --- |
| Availability | 99.9 % monthly, business hours and month-end close included. |
| Latency (REST, p95) | Get asset 50 ms; search 300 ms for a page of 100. |
| Event latency | 95 % of events published within 2 s of commit. |
| Rate limit | 200 requests per second per client; `429` with `Retry-After` beyond. |
| Payload limits | Search page size at most 500; event messages at most 16 KB. |
| Volume | About 400,000 active assets; up to 30,000 events on a month-end day. |

## 10. Testing with mocks

The Asset Register does not run in the test environments of consuming services. Stub it as
follows.

- **REST.** Serve canned responses with the shapes above from an HTTP stub (for example a
  WireMock stub or a test REST client implementation). Provide at least: an asset in each
  status, a partially disposed asset (`quantity` lower than at capitalisation), a `404`
  problem response for an unknown `assetId`, and the category list of 3.3.
- **Events.** Produce test messages to `assets.asset-events.v1` on the test broker (or through an in-memory messaging connector), wrapped
  in the standard envelope with a fresh `eventId`, key = `assetId`, `source` =
  `asset-register`. Cover each `type` at least once, a duplicate delivery (same `eventId`
  twice), and a sequence for one asset (capitalised, taken out of use, returned to use,
  partially disposed, fully disposed) in revision order.
- Keep the canned payloads in the consumer's test resources, one JSON file per event type,
  so that a schema change in this specification shows up as a single place to update.
