# Security standard

- **Scope:** authentication, authorisation, secrets, data protection, dependencies and audit
  of backend microservices and frontend applications.
- **Version:** 4.0
- **Status:** In force
- **Owner:** Information Security Office
- **Related standards:** integration (INT), observability (OBS), delivery (DEL)

## Rules

### SEC-001 Authentication with OIDC bearer tokens

Every REST operation, except the health and metrics endpoints, shall require an OpenID
Connect access token (JWT) in the `Authorization: Bearer` header. Frontend applications obtain
the token from the corporate identity provider with the authorisation code flow and PKCE;
implicit flow shall not be used.

### SEC-002 Token validation in every microservice

Every microservice shall validate the token itself (`quarkus-oidc` or SmallRye JWT): signature
against the provider's published keys, issuer, audience equal to the service's client
identifier, and expiry with at most 30 seconds of clock skew. A microservice shall not trust a
token because another service has already checked it. Service-to-service calls carry a token
obtained by the calling service with the client credentials flow, or the user's token where
the call is on the user's behalf.

### SEC-003 Role-based authorisation

Access shall be granted by roles carried in the token's `groups` claim and checked on each
operation with `@RolesAllowed`. Every REST operation and every user interface route shall
declare the roles allowed; an operation with no declaration shall be denied. Role names are
lower kebab-case and prefixed with the application (`invoicing-approver`).

### SEC-004 Least privilege

Each role shall grant only the operations its business function needs, and read-only roles
shall not reach any operation that changes state. Technical accounts shall have only the
permissions their integration needs, one account per consuming service. Database users of a
microservice shall have no rights on other schemas and no DDL rights outside migrations.

### SEC-005 Segregation of duties for financial operations

An operation that produces or releases financial postings or payments shall be split into a
prepare step and a release step held by different roles. The release shall be refused when the
user releasing is the user who prepared, whatever roles that user holds; the check is made in
the backend against the identities recorded at each step, not only in the user interface.

### SEC-006 Data-level authorisation

Where data is partitioned by legal entity, the backend shall check that the user is entitled
to the legal entity of every record read or changed, from the `legalEntities` claim of the
token (a list of legal entity codes).
Filtering in the user interface alone is not sufficient.

### SEC-007 Input validation

All input from REST requests and Kafka messages shall be validated at the adapter boundary
with Bean Validation (types, mandatory fields, lengths, ranges, formats such as ISO dates and
currency codes) before it reaches the application layer. Invalid input is rejected with a
problem details response (INT-006) or sent to the dead-letter topic (INT-018). SQL shall be
built only with bound parameters.

### SEC-008 Secrets

Secrets (passwords, client secrets, keys, certificates) shall not be stored in the repository,
in container images, in `ConfigMap` objects or in logs. They are kept in the platform secret
store and injected as Kubernetes secrets at run time. The pipeline scans every commit for
secrets and fails on a finding.

### SEC-009 Personal data minimisation

Events and REST responses shall carry only the personal data the consumer needs for its
purpose; identifiers are preferred to names and contact details. Personal data shall not be
written to logs, traces or metrics (OBS-005) and shall not be used in test fixtures; tests use
invented data.

### SEC-010 Transport security

All traffic shall use TLS 1.2 or higher, including traffic inside the cluster and to the
database and Kafka. Plain HTTP listeners shall not be exposed outside the pod.

### SEC-011 Security headers in frontend applications

Frontend applications shall be served with a Content Security Policy that forbids inline
scripts, with `Strict-Transport-Security`, `X-Content-Type-Options: nosniff` and
`frame-ancestors 'none'`. Tokens shall be kept in memory, not in `localStorage` or
`sessionStorage`.

### SEC-012 Dependency vulnerability scanning

The pipeline shall scan the dependencies and the container image of every build. A finding of
high or critical severity (CVSS 7.0 or above) blocks the merge and the deployment. A known
finding in a running service shall be fixed within 7 days if critical and 30 days if high.

### SEC-013 Audit trail for financial changes

Every change to financial data or to the parameters that determine financial amounts shall
write an audit record holding: who (user identifier from the token), when (instant, UTC), what
(operation, entity type and identifier), the values before and after the change, and the
`correlationId`. Audit records shall be append-only, kept in the service's own database for at
least 10 years, and readable by the auditor role.

### SEC-014 Error disclosure

Responses shall not reveal stack traces, SQL, internal host names or whether a resource exists
to a caller who is not allowed to see it (respond `404` rather than `403` in that case).

## Exceptions

A deviation is requested by an architecture decision in the repository (`docs/adr/`) that
states the rule, the risk, the compensating controls and the end date, and is approved by the
Information Security Office before release. No exception is granted for SEC-002, SEC-005 or
SEC-008.
