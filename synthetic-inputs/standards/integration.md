# Integration standard

- **Scope:** how microservices expose and consume REST interfaces and Kafka events, and how
  their contracts are written, versioned and tested.
- **Version:** 3.0
- **Status:** In force
- **Owner:** Integration Architecture
- **Related standards:** technology (TEC), observability (OBS), security (SEC)

## Rules

### INT-001 Contract first

Every REST interface shall be described by an OpenAPI 3.1 document and every Kafka interface
by an AsyncAPI 3.0 document, stored under `src/main/contracts/` and reviewed in a pull request
before the implementation is merged. The running service shall expose the OpenAPI document at
`/q/openapi`, and it shall match the stored document.

### INT-002 Synchronous calls for queries only

Synchronous REST calls between microservices shall be used only for queries that do not change
state in the called service. Commands to another microservice and facts about a change shall
travel over Kafka. A user interface may call its own backend's REST commands directly.

*Rationale:* a chain of synchronous commands couples availability and makes partial failure
hard to recover.

### INT-003 REST resource paths

Paths shall use plural nouns in kebab-case for collections (`/v1/cost-centres`,
`/v1/cost-centres/{costCentreId}`). Verbs shall not appear in paths, except for an action on a
resource expressed as a sub-resource with `POST` (`/v1/purchase-orders/{orderId}/approve`).
Query parameters and JSON properties shall use camelCase.

### INT-004 REST versioning

Every path shall start with a major version prefix, `/v1`. Additive changes (new optional
fields, new operations) stay in the same major version. A breaking change creates `/v2`; the
previous major version shall stay available for at least six months after the consumers have
been told.

### INT-005 Data formats in payloads

Payloads shall be JSON (UTF-8). Dates shall be ISO 8601 dates (`2026-03-31`); instants shall be
ISO 8601 in UTC with a `Z` suffix. Monetary amounts shall carry the value as a decimal with
exactly the minor units of the currency, next to a `currency` field holding the ISO 4217 code;
producers and consumers shall map them to `BigDecimal` (COD-006). Enumerations shall be
UPPER_SNAKE_CASE strings.

### INT-006 Error responses

Every error response shall be a problem details document as defined by RFC 9457, with media
type `application/problem+json`, produced by the `error-model` library. The `type` member shall
be a stable URI per error kind, and validation errors shall list the failing fields. Stack
traces and internal identifiers shall not appear in responses.

### INT-007 Correlation identifier

Every inbound REST request shall carry or receive an `X-Correlation-Id` header (a UUID is
generated when it is missing). The value shall be propagated on every outbound REST call, set
as `correlationId` in every event the operation produces, and written to every log line
(OBS-004). A consumer of an event shall use the event's `correlationId` for the work it does.

### INT-008 Timeouts, retries and circuit breakers

Every outbound REST call shall be made with the MicroProfile REST Client and protected with
MicroProfile Fault Tolerance: a `@Timeout` of at most 2 seconds, at most 3 `@Retry` attempts
with a delay of at least 200 ms and jitter, and a `@CircuitBreaker`. Calls that are not
idempotent shall not be retried.

### INT-009 Commands and facts over Kafka

A fact (something that has happened) shall be published as an event on the producing
service's topic. A command (a request that another service do something) shall be published on
the command topic owned by the receiving service, which answers with result events on its own
topic. A service shall not publish on a topic it does not own, except a command topic.

### INT-010 Event envelope

Every Kafka message value shall be a JSON envelope built with the `event-envelope` library,
with these fields, all mandatory:

| Field | Content |
| --- | --- |
| `eventId` | UUID, unique per message |
| `type` | event type name, PascalCase, for example `AssetCapitalised` |
| `version` | integer major version of the payload schema |
| `correlationId` | identifier carried across every call and message of one business operation |
| `occurredAt` | instant, ISO 8601 UTC |
| `source` | name of the producing microservice |
| `payload` | the event body |

No other top-level fields shall be added.

### INT-011 Event type names

Fact types shall be named in the past tense (`AssetDisposed`, `FiscalPeriodStatusChanged`).
Command types shall end in `Requested` (`PostingBatchRequested`). A type name shall not be
reused for a different meaning.

### INT-012 Topic names

Topics shall be named `<domain>.<name>.v<major>` in lower case kebab-case, for example
`assets.asset-events.v1`. `<major>` equals the `version` of the payloads the topic carries.
Topics are declared in the AsyncAPI document of the owning service.

### INT-013 Message keys

The message key shall be the identifier of the aggregate the event is about (for example the
asset identifier), so that all events of one aggregate are delivered in order. Random or
empty keys shall not be used.

### INT-014 Idempotent consumers

Consumers shall be idempotent on `eventId`: a message whose `eventId` has already been
processed shall be acknowledged without effect. The processed identifiers shall be stored in
the consumer's own database, in the same transaction as the effect, for at least 30 days.
Command receivers shall in addition honour the business idempotency key stated in their
contract.

### INT-015 Schema evolution

Within a major version only additive changes are allowed: new optional fields in `payload`.
Consumers shall ignore unknown fields. Removing or renaming a field, changing its type or its
meaning requires a new major version and a new topic; the producer shall publish on both
topics until the consumers have moved.

### INT-016 Consuming another microservice

A microservice shall consume another microservice only through the operations, events and
commands of that service's published integration specification. Undocumented endpoints,
direct database access and assumptions not stated in the specification shall not be relied on.

### INT-017 Testing against other microservices

Automated tests shall not call other microservices. Each dependency shall be replaced by a
mock built from its published integration specification: WireMock stubs for REST operations
and in-memory messaging connectors (or Dev Services Kafka) for events, using the payload
examples of the specification.

### INT-018 Consumer failure handling

A message that still fails after 3 local attempts shall be sent to the dead-letter topic
`<domain>.<name>-dlt.v<major>` of the consumed topic, with the error in a header, and the
consumer shall continue with the next message. Dead-letter topics shall be monitored (OBS-010).

## Exceptions

A deviation from a rule of this standard is requested by an architecture decision recorded in
the repository (`docs/adr/`) that names the rule, the interface concerned and the reason, and
is approved by Integration Architecture before the interface is published. Exceptions to
INT-006, INT-010 and INT-014 are not granted for new interfaces.
