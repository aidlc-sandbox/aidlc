# Observability standard

- **Scope:** traces, logs, metrics and health checks of backend microservices, including batch
  jobs that run inside them.
- **Version:** 2.4
- **Status:** In force
- **Owner:** Site Reliability Engineering
- **Related standards:** integration (INT), security (SEC), delivery (DEL)

## Rules

### OBS-001 Distributed tracing

Microservices shall emit traces with OpenTelemetry through the `quarkus-opentelemetry`
extension, exported over OTLP to the collector address given by the environment variable
`OTEL_EXPORTER_OTLP_ENDPOINT`. Trace context (W3C `traceparent`) shall be propagated on every
outbound REST call and Kafka message. Sampling is configured by the platform and shall not be
overridden in code.

### OBS-002 Spans for business operations

Each use case of the `application` layer and each batch step shall run in a span named
`<service>.<operation>` (`invoicing.approve-invoice`). Spans shall carry the attributes
`correlation.id` and, where known, the legal entity code. Personal data shall not be put in
span attributes.

### OBS-003 Structured JSON logs

Logs shall be written to standard output as one JSON object per line
(`quarkus-logging-json`). Writing log files inside the container shall not be done.

### OBS-004 Mandatory log fields

Every log line shall contain:

| Field | Content |
| --- | --- |
| `timestamp` | instant, ISO 8601 UTC, millisecond precision |
| `level` | `ERROR`, `WARN`, `INFO`, `DEBUG` |
| `service` | name of the microservice |
| `version` | deployed version of the microservice |
| `logger` | logger name |
| `message` | the message |
| `correlationId` | the correlation identifier of the operation (INT-007), or `none` |
| `traceId`, `spanId` | from the current OpenTelemetry context |

Errors shall add `errorCode` and the exception class; stack traces go in the `exception` field.

### OBS-005 No personal data in logs

Logs shall not contain personal data (names, addresses, e-mail addresses, phone numbers,
national identifiers, account numbers), credentials, tokens or full request and response
bodies. Business identifiers (asset, invoice, batch identifiers) may be logged. See SEC-009.

### OBS-006 Log levels

`ERROR` is for failures that need human action; `WARN` for degraded but handled situations;
`INFO` for business milestones (an operation started, completed, rejected), at most a few lines
per operation; `DEBUG` for diagnosis and off in production. A failure shall be logged once, at
the boundary where it is handled.

### OBS-007 Technical metrics

Microservices shall expose Micrometer metrics in Prometheus format at `/q/metrics`
(`quarkus-micrometer-registry-prometheus`). The HTTP server, REST client, Kafka, JVM and
database pool metrics of the extensions shall stay enabled.

### OBS-008 Metric naming

Custom metric names shall be lower case, dot separated, prefixed with the service name, and
end with the unit where there is one: `<service>.<subject>.<measure>[.<unit>]`, for example
`invoicing.invoices.approved` or `invoicing.approval.duration.seconds`. Tags shall have
bounded values (legal entity code, status, outcome). Identifiers of single records, users or
amounts shall not be used as tags.

### OBS-009 Business metrics for batch jobs

Each batch job or periodic run shall publish, per execution and tagged with the legal entity:
the number of items read, processed, skipped and failed (counters), the duration (timer), and
the outcome (`completed`, `failed`). The total of amounts produced by the run should be
published as a gauge so that it can be reconciled with downstream systems.

### OBS-010 Alerts

Each microservice shall define alerts, kept in the repository next to the deployment
manifests, for at least: error rate of REST requests above 2 % over 5 minutes, p95 latency of
REST requests above 1 second over 10 minutes, consumer lag above 1,000 messages for 15 minutes,
any message on a dead-letter topic (INT-018), and a failed batch run.

### OBS-011 Health checks

Microservices shall expose MicroProfile Health liveness (`/q/health/live`) and readiness
(`/q/health/ready`) checks through `quarkus-smallrye-health`. Readiness shall include the
database and the Kafka connection. Liveness shall not depend on other systems. The Kubernetes
probes (DEL-011) shall use these endpoints.

### OBS-012 Dashboards

Each microservice shall have a dashboard showing the four golden signals (traffic, errors,
latency, saturation) and its business metrics, defined as code in the repository.

## Exceptions

A deviation is requested by an architecture decision in the repository (`docs/adr/`) that
names the rule and the reason, approved by Site Reliability Engineering. No exception is
granted for OBS-005.
