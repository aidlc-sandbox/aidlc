# Customer Notifications: integration specification

## 1. Overview

| Item | Value |
| --- | --- |
| Service name (`source` in events) | `customer-notifications` |
| REST base path | `/v1` |
| Command topic (consumed) | `notifications.notification-requests.v1` |
| Topic published | `notifications.delivery-events.v1` |

Notifications are requested through the command topic. REST serves delivery status and the
list of notification types. Customer identifiers (`customerId`) are those of the customer
master.

## 2. Authentication

OIDC bearer token (JWT), audience `customer-notifications`, roles in the `groups` claim:
`customer-notifications-reader` for the operations below. Producing to the command topic
requires registration of the producing service and of the notification types it may request.

## 3. REST operations

`GET /v1/notifications/{notificationId}` returns one notification and its delivery attempts:

```json
{
  "notificationId": "N-2026-000918273",
  "requestId": "6a7b8c9d-0e1f-4a2b-8c3d-4e5f6a7b8c9d",
  "customerId": "C-0045128834",
  "type": "STATEMENT_AVAILABLE",
  "status": "DELIVERED",
  "channel": "EMAIL",
  "templateVersion": 7,
  "attempts": [
    { "channel": "EMAIL", "at": "2026-04-03T09:00:02Z", "outcome": "DELIVERED" }
  ]
}
```

`GET /v1/notification-types` lists types with `type`, `allowedChannels`, `mandatory` and
`placeholders`.

Errors (RFC 9457): `https://api.internal/problems/customer-notifications/notification-not-found`
(404), `https://api.internal/problems/customer-notifications/invalid-request` (400), and the
common `unauthenticated`, `forbidden` and `rate-limited` types.

## 4. Commands accepted

`NotificationRequested` on `notifications.notification-requests.v1`, key `customerId`:

```json
{
  "eventId": "1f2e3d4c-5b6a-4798-8a7b-6c5d4e3f2a1b",
  "type": "NotificationRequested",
  "version": 1,
  "correlationId": "0c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f",
  "occurredAt": "2026-04-03T08:59:58Z",
  "source": "card-services",
  "payload": {
    "requestId": "6a7b8c9d-0e1f-4a2b-8c3d-4e5f6a7b8c9d",
    "customerId": "C-0045128834",
    "type": "CARD_BLOCKED",
    "placeholders": { "cardLast4": "4421", "blockedAt": "2026-04-03T08:59:50Z" },
    "urgent": true
  }
}
```

| Field | Description |
| --- | --- |
| `requestId` | Caller-supplied UUID; idempotency key. |
| `customerId` | Recipient. |
| `type` | A registered notification type. |
| `placeholders` | Values for the template's placeholders; unknown or missing ones reject the request. |
| `urgent` | Bypasses quiet hours; allowed only for types flagged as urgent. |

## 5. Events published

Topic `notifications.delivery-events.v1`, key `customerId`: `NotificationSent`,
`NotificationDelivered`, `NotificationFailed` (with `failureReason`), `NotificationSuppressed`
(with `suppressionReason`: `NO_CONSENT`, `NO_CHANNEL`, `DAILY_LIMIT`). Each carries
`notificationId`, `requestId`, `customerId`, `type` and `channel`.

## 6. Events consumed

`customers.preference-events.v1` from the customer master, to keep channel preferences and
consents current.

## 7. Idempotency and ordering

A repeated `requestId` within 30 days is not sent again; the original status events are not
republished. Events are ordered per `customerId`.

## 8. Non-functional

Availability 99.9 %. Urgent messages handed to the gateway within 10 s (p95); others within
5 minutes outside quiet hours. 2,000 requests per second in total; placeholders at most 4 KB
per request. REST rate limit 100 requests per second per client.

## 9. Testing with mocks

Assert on the `NotificationRequested` messages your service produces on the test broker.
Simulate outcomes by producing `NotificationDelivered`, `NotificationFailed` and
`NotificationSuppressed` messages with `source` = `customer-notifications`, and serve canned
REST responses for a delivered and a failed notification.
