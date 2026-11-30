# Document Archive: integration specification

## 1. Overview

| Item | Value |
| --- | --- |
| Service name (`source` in events) | `document-archive` |
| REST base path | `/v1` |
| Topic published | `archive.document-events.v1` |
| Topics consumed | `customers.relationship-events.v1`, `contracts.contract-events.v1` (retention triggers) |
| Commands accepted | none |

Documents are stored and retrieved over REST, because the content travels in the request or
response body. Document identifiers have the format `DOC-` followed by 12 digits.

## 2. Authentication

OIDC bearer token (JWT), audience `document-archive`, roles in the `groups` claim:
`document-archive-writer` (store), `document-archive-reader` (retrieve and search, limited to
the document classes granted to the caller), `document-archive-hold-manager` (legal holds,
granted to the legal department's application only). Every retrieval requires an
`X-Access-Reason` header (free text, up to 200 characters), which is written to the access log.

## 3. REST operations

| Method and path | Purpose |
| --- | --- |
| `POST /v1/documents` | Store a document: `multipart/form-data` with a `metadata` JSON part and a `content` part. Returns `201` with `documentId`. |
| `GET /v1/documents/{documentId}` | Metadata only. |
| `GET /v1/documents/{documentId}/content` | The stored file, with `Digest` header (SHA-256). |
| `GET /v1/documents?class=CONTRACT&contractRef=K-778812&from=2020-01-01&to=2026-12-31` | Search by metadata, paged (`page`, `size` up to 200). |
| `POST /v1/legal-holds` | Place a hold on document identifiers or criteria. |
| `POST /v1/legal-holds/{holdId}/release` | Release a hold. |

Metadata part of a store request:

```json
{
  "class": "CONTRACT",
  "businessLine": "RETAIL_LENDING",
  "customerRefs": ["C-0045128834"],
  "contractRefs": ["K-778812"],
  "documentDate": "2026-03-12",
  "sha256": "9f2b5c1e8a7d4f3b6c0e1a2d5f8b7c4e3a6d9f0b1c2e5a8d7f4b3c6e9a0d1f2b",
  "keywords": ["mortgage", "signed"]
}
```

Response `201 Created`:

```json
{
  "documentId": "DOC-000184459023",
  "class": "CONTRACT",
  "storedAt": "2026-03-12T14:22:09Z",
  "retentionUntil": null,
  "retentionTrigger": "CONTRACT_END",
  "signatureVerified": true
}
```

Errors (RFC 9457), type URIs under `https://api.internal/problems/document-archive/`:
`hash-mismatch` (422), `signature-invalid` (422), `unknown-class` (400),
`document-not-found` (404), `document-deleted` (410, with the deletion certificate
reference), `class-not-granted` (403), `payload-too-large` (413), plus the common types.

## 4. Events published

Topic `archive.document-events.v1`, key `documentId`, `version` 1: `DocumentStored`,
`DocumentDeleted` (with `deletionCertificateId`), `LegalHoldPlaced`, `LegalHoldReleased`.

```json
{
  "eventId": "7e8f9a0b-1c2d-4e3f-8a4b-5c6d7e8f9a0b",
  "type": "DocumentStored",
  "version": 1,
  "correlationId": "3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f",
  "occurredAt": "2026-03-12T14:22:09Z",
  "source": "document-archive",
  "payload": {
    "documentId": "DOC-000184459023",
    "class": "CONTRACT",
    "contractRefs": ["K-778812"],
    "customerRefs": ["C-0045128834"],
    "documentDate": "2026-03-12"
  }
}
```

## 5. Events consumed

`ContractEnded` and `CustomerRelationshipEnded` set the start of retention periods for
documents with the matching trigger.

## 6. Idempotency and ordering

A store request may carry an `Idempotency-Key` header (UUID); a repeat within 24 hours returns
the original `201` response. Storing identical content without the header creates a second
document. Events are ordered per `documentId`.

## 7. Non-functional

Availability 99.9 %. Store p95 1 s for 5 MB; metadata p95 100 ms; content retrieval p95 500 ms
for 5 MB. Maximum document size 100 MB. Rate limit 50 requests per second per client.

## 8. Testing with mocks

Stub `POST /v1/documents` with a canned `201` response and a `422` `hash-mismatch` problem
response, and `GET .../content` with a small PDF fixture. Produce `DocumentStored` test
messages on the test broker where your service reacts to them.
