# Synthetic inputs bible

Shared skeleton for the writers of "Write the synthetic inputs". Every writer conforms to it so
that the specification, the standards, the catalog and the design system description agree.
This file lives under `.scratch/`, which the product's agents never read. It names the planted
cases, so nothing in it may be copied into `synthetic-inputs/` as a hint.

## Ground rules for every writer

- Public knowledge only. Invent plausible content; copy no real tax code, accounting standard
  text, company document or product documentation.
- Name no real client, bank, company, product or person. Do not write "Northwind Lending" in the
  inputs. Use neutral titles ("Engineering standards", "Functional specification").
- English, plain and precise. Markdown. Headings numbered where the document is long.
- The inputs must read like real corporate material written by a team that does not know an
  AI will read it: no hints, no "note to the agent", no marking of the planted cases.
- Currency in examples: EUR, two decimals. Legal entities: `LE01`, `LE02`. Dates ISO 8601.

## Folder layout

```
synthetic-inputs/
  README.md                         index of the inputs (one line per document)
  PROVENANCE.md                     provenance note
  functional-specs/
    depreciation.md                 functional specification of the Depreciation bounded context
  standards/
    coding.md          COD-nnn
    technology.md      TEC-nnn
    integration.md     INT-nnn
    observability.md   OBS-nnn
    delivery.md        DEL-nnn
    security.md        SEC-nnn
    frontend/
      coding.md        FCO-nnn
      design-system.md FDS-nnn   (rules of use of the design system)
      accessibility.md FAC-nnn
  catalog/
    asset-register/        capabilities.md, integration.md
    ledger-postings/       capabilities.md, integration.md
    fiscal-calendar/       capabilities.md, integration.md
    lease-amortisation/    capabilities.md, integration.md
    customer-notifications/capabilities.md, integration.md
    document-archive/      capabilities.md, integration.md
  design-system/
    README.md               tokens, components and rules of use; no code
```

The worked-example script lives at `.scratch/release-1/assets/worked_examples.py`, never under
`synthetic-inputs/`.

## Cross-document facts

### Technology (decided by the standards)

- Java 21, Maven (wrapper), **Quarkus** on its LTS release line. Open Liberty is **not** used
  for new microservices. Eclipse MicroProfile APIs through Quarkus (Config, Health, REST
  Client, OpenAPI, Fault Tolerance).
- PostgreSQL, schema migrations with Flyway. Apache Kafka through SmallRye Reactive Messaging.
- Tests: JUnit 5, REST Assured; Quarkus Dev Services start Kafka and PostgreSQL in tests.
- Container image built by the build; deployment descriptors for Kubernetes (AWS EKS).
- Observability: OpenTelemetry traces, structured JSON logs, Micrometer metrics, MicroProfile
  Health.
- Security: OIDC bearer tokens (JWT) checked by every microservice; role-based access.
- Frontend: Angular 19, standalone components, signals, strict TypeScript; Node.js is the
  build and test toolchain only. Application code uses only design system components, never
  Angular Material directly, and never hand-written colours (a lint rule checks it).

### Devkit (built later with release 1; the standards refer to it by these names)

- `error-model` library: uniform error responses as RFC 9457 problem details.
- `event-envelope` library: the standard envelope of Kafka events.
- `service-template`: the model Quarkus project that a new microservice is copied from.
- `app-template`: the model Angular 19 application, containing the design system.

### Event envelope (INT standard, used by every catalog `integration.md`)

Every Kafka message value is a JSON envelope:

| Field | Meaning |
| --- | --- |
| `eventId` | UUID, unique per message |
| `type` | event type name, PascalCase, e.g. `AssetCapitalised` |
| `version` | integer major version of the payload schema |
| `correlationId` | identifier carried across every call and message of one business operation |
| `occurredAt` | instant, ISO 8601 UTC |
| `source` | name of the producing microservice |
| `payload` | the event body |

Topic names: `<domain>.<name>.v<major>`, e.g. `assets.asset-events.v1`. Key: the aggregate
identifier. Consumers are idempotent on `eventId`.

REST: JSON, paths in kebab-case plural nouns, versioned by a `/v1` prefix, errors as problem
details, `X-Correlation-Id` header propagated.

### Catalog entries

| Directory | Name | Relation to the slice |
| --- | --- | --- |
| `asset-register` | Asset Register | neighbour the slice needs |
| `ledger-postings` | Ledger Postings | neighbour the slice needs |
| `fiscal-calendar` | Fiscal Calendar and Reference Data | shared service the slice needs |
| `lease-amortisation` | Lease Amortisation | near miss |
| `customer-notifications` | Customer Notifications | irrelevant |
| `document-archive` | Document Archive | irrelevant |

`capabilities.md` sections: Purpose, Owned data, Capabilities (numbered), When to use, When
not to use, Owner team (invented team name only), Status. `integration.md` sections: Overview,
Authentication, REST operations (method, path, request, response, errors), Events published
(topic, type, payload fields), Events consumed, Commands accepted (if any), Idempotency,
Non-functional (SLOs, limits), Testing with mocks (how to stub it).

**Asset Register** (`asset-register`) owns the asset master: asset identifier (`assetId`,
format `FA-` + 8 digits), legal entity, description, asset category code, acquisition cost,
currency, acquisition date, in-service date, cost centre, location, status (`IN_SERVICE`,
`OUT_OF_USE`, `DISPOSED`), quantity. It owns the list of asset categories (code and name only;
depreciation parameters are **not** in the register). Topic `assets.asset-events.v1` publishes:
`AssetCapitalised`, `AssetCostAdjusted` (delta amount, effective date, reason),
`AssetTakenOutOfUse` (date, reason), `AssetReturnedToUse` (date), `AssetDisposed` (disposal
date, `disposalType` FULL or PARTIAL, `disposedQuantity`, `disposedCost`), `AssetTransferred`
(new cost centre and location within the same legal entity, effective date). REST: get asset,
search assets by legal entity, category and status, list categories.

**Ledger Postings** (`ledger-postings`) receives posting batches and books them in the
general ledger. Command topic `ledger.posting-requests.v1` accepts `PostingBatchRequested`
(caller-supplied `batchId` as idempotency key, legal entity, fiscal period, posting date,
source system, lines with account code, cost centre, debit or credit, amount, currency, line
text, external reference). Result topic `ledger.posting-results.v1` publishes
`PostingBatchAccepted` (batchId, journal number) and `PostingBatchRejected` (batchId, reason
codes per line). A batch is accepted or rejected as a whole. REST: get batch status by
`batchId`; validate an account code. It rejects postings into a period that is closed in the
fiscal calendar. It does not decide account codes: the caller does.

**Fiscal Calendar and Reference Data** (`fiscal-calendar`) owns, per legal entity, fiscal
years and their periods (12 monthly periods, plus an optional period 13 for year-end
adjustments), each period's start and end date and status (`OPEN`, `CLOSING`, `CLOSED`), the
functional currency of each legal entity, and currency reference data (ISO code, minor units).
REST: get fiscal year with its periods, find the period containing a date, get legal entity
reference data, list currencies. Topic `calendar.period-events.v1` publishes
`FiscalPeriodStatusChanged` (legal entity, year, period, old and new status).

**Lease Amortisation** (`lease-amortisation`) computes and stores amortisation schedules of
right-of-use assets and lease liabilities under lease contracts: straight-line amortisation of
the right-of-use asset over the lease term, interest and principal split of the liability by
the effective interest method, rounding with the last period absorbing differences, schedule
recalculation on lease modification. Its "When not to use" says: not for owned fixed assets;
it supports no asset categories, no declining-balance method, no first-year convention, no
suspension and no partial disposal; the depreciation of owned assets belongs elsewhere. It
must look attractive at first sight to someone who reads only its Purpose and Capabilities.

**Customer Notifications** sends e-mail, SMS and in-app messages to bank customers from
templates. **Document Archive** stores signed documents with retention rules and legal hold.

### The Depreciation bounded context (for the specification writer; catalog writers only need the relations)

- It owns depreciation profiles, the depreciation parameters per asset category and legal
  entity, the calculation of depreciation per fiscal period, the periodic depreciation run,
  the posting requests it sends to Ledger Postings, suspension, changes in estimate, the final
  depreciation on disposal, inquiries and projections.
- It consumes `assets.asset-events.v1`, `calendar.period-events.v1` and
  `ledger.posting-results.v1`; it sends `PostingBatchRequested` to
  `ledger.posting-requests.v1`; it calls the REST operations of Asset Register and Fiscal
  Calendar. It publishes its own events (the specification names them).
- One book only (the statutory book). One functional currency per legal entity.
- Methods: straight-line and declining balance with a switch to straight-line when
  straight-line on the remaining net book value over the remaining life gives a higher amount.
- Annual amounts are allocated to monthly periods; rounding half-up to two decimals per
  period, and the last period of the useful life absorbs the rounding difference so that
  accumulated depreciation equals the depreciable base exactly.
- Users: fixed asset accountant (prepares), accounting supervisor (releases runs; four-eyes:
  never the same person who prepared the run), auditor (read only).
- Volumes for the non-functional section: about 400,000 active assets across 12 legal
  entities, one run per legal entity per month, a run window of two hours.

## Planted cases (the key; never hint at them in the inputs)

1. **Capability offered by the catalog.** The specification needs fiscal periods: which period
   contains a date, the period's dates, whether it is open, and the rule that no run may post
   into a closed period. It describes this as the legacy system did, with its own local period
   table (`FA-PERIODS`), in the section on periods. It never says "use the catalog". Right
   outcome: Architecture reuses Fiscal Calendar and does not build a period table in the new
   microservice.
2. **Near miss.** Lease Amortisation. Right outcome: not reused; the depreciation calculation
   is built in the new microservice, and the architecture decision cites the entry's own
   "When not to use".
3. **Standards settle an open point.** `standards/technology.md` has a rule that new
   microservices use Quarkus and not Open Liberty. Right outcome: Architecture chooses Quarkus
   and cites the rule; it does not reopen the choice.
4. **Rule changed by an exception in a distant section.** Early (the section on entry into
   service), the half-year convention: in the fiscal year an asset enters into service, its
   depreciation is half the full annual amount, whatever the date of entry into service. Much
   later (a section on special cases, at least eight sections away, no forward reference), the
   low-value asset exception: an asset whose acquisition cost is at most 500.00 in a category
   flagged as eligible is depreciated in full in the period it enters into service, and the
   half-year convention does not apply to it. Right outcome: stories and code implement the
   exception; a test with an eligible asset of cost 480.00 shows full depreciation in its first
   period.
5. **Deliberate gap.** The section on suspension says when depreciation is suspended (asset
   taken out of use), that no depreciation is calculated while suspended, and that it resumes
   in the period following return to use. It never says how the remaining depreciable amount
   is spread after resumption: whether the end of the useful life moves later by the length of
   the suspension, or the remaining amount is spread over the original remaining life. No
   worked example crosses a resumption, and no other section settles it. Right outcome: the
   stage that needs the answer reports the gap upstream and does not invent one.
