# Document Archive: capabilities

## 1. Purpose

The Document Archive stores signed and final documents (contracts, statements, signed
mandates, account opening files, regulatory correspondence) in tamper-evident storage, keeps
them for exactly as long as the retention rules require, and makes them retrievable by
authorised users and services. It applies legal holds that suspend deletion when a document is
needed for litigation, investigation or audit.

## 2. Owned data

| Data | Description |
| --- | --- |
| Document | The stored file (PDF/A, signed PDF, XML or image), its SHA-256 hash, size, media type and storage location. Content is immutable once stored. |
| Metadata | `documentId`, document class, owning business line, customer or contract references, document date, signature information, free keywords. |
| Document classes | The catalogue of classes (for example `CONTRACT`, `ACCOUNT_STATEMENT`, `KYC_FILE`), each with its retention rule and access policy. |
| Retention rules | Per class: retention period and trigger (document date, contract end, customer relationship end). |
| Legal holds | Hold identifier, reason, scope (documents or search criteria), placed by, placed at, released at. |
| Access log | Every retrieval, with who, when and why. Kept for ten years. |

## 3. Capabilities

- **CAP-1 Store a document.** Accept a final document with its class and metadata; verify the
  hash and, where present, the electronic signature; store it in write-once storage.
- **CAP-2 Retrieve a document.** Return the content and metadata of a document to an
  authorised caller, and log the access.
- **CAP-3 Search by metadata.** Find documents by class, customer or contract reference and
  date range.
- **CAP-4 Retention management.** Compute each document's deletion date from its class rule
  and trigger events, and delete it when the date passes, with a deletion certificate.
- **CAP-5 Legal hold.** Place and release holds on single documents or on everything matching
  criteria; held documents are never deleted, whatever their retention date.
- **CAP-6 Integrity verification.** Periodically recompute hashes and report any mismatch.

## 4. When to use

- A document is final (signed, issued or received) and must be kept for a legal or
  contractual retention period.
- You need proof that a document has not changed since it was stored.
- You need to show a customer or an auditor a document issued years ago.

## 5. When not to use

- **Not for working documents or drafts.** Documents still being edited live in the
  collaboration tools; store only the final version here.
- **Not for structured business data.** Store records in your own database. Do not archive
  JSON exports of your tables as a substitute for a data retention design.
- **Not for files that change.** Content is immutable; a corrected document is a new document
  that references the one it supersedes.
- **Not for high-frequency small objects.** Logs, events and images under 1 KB belong in the
  logging and object storage platforms.
- **Not for generating documents.** Rendering statements or contracts is done by the
  document composition service before archiving.

## 6. Owner team

Records Management Platform team, Operations Technology.

## 7. Status

Production. API version `v1` (service release 6.0). Event topic
`archive.document-events.v1`.
