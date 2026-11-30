# Coding standard (backend)

- **Scope:** Java source code of backend microservices, including tests.
- **Version:** 5.1
- **Status:** In force
- **Owner:** Software Engineering Practice
- **Related standards:** technology (TEC), delivery (DEL)

## Rules

### COD-001 Formatting

Code shall follow the formatter configuration shipped with `service-template` (four-space
indentation, line length 120, one top-level type per file). The build runs the formatter check
in `verify`; unformatted code fails the build. Wildcard imports shall not be used.

### COD-002 Package layout

The base package is `<organisation domain>.<service name>`. Below it, code shall be split into
three layers:

| Package | Contains | May depend on |
| --- | --- | --- |
| `domain` | aggregates, value objects, domain services, domain events, repository interfaces | the JDK only |
| `application` | use cases (one class per command or query), transaction boundaries, ports to other systems | `domain` |
| `adapters` | `rest`, `messaging`, `persistence`, `client` sub-packages implementing the ports | `application`, `domain` |

Classes in `domain` shall not import Quarkus, Jakarta, Hibernate, Jackson or SmallRye types. An
architecture test (ArchUnit) in the template checks this.

### COD-003 Naming

Classes and records are nouns in PascalCase; methods are verbs in camelCase; constants are
UPPER_SNAKE_CASE. Use cases are named after the action (`ApproveInvoice`, `FindOpenInvoices`).
Adapter classes end with their role (`InvoiceResource`, `PaymentResultConsumer`,
`JpaInvoiceRepository`). Abbreviations other than well-known ones (`Id`, `Iso`, `Url`) shall
not be used. Domain terms shall be those of the functional specification, in English.

### COD-004 Immutable domain objects

Value objects shall be Java records or final classes with final fields, validated in the
constructor. Aggregates shall not expose setters; state changes go through methods named after
the business operation, which enforce the invariants. Collections returned from domain objects
shall be unmodifiable.

### COD-005 Persistence entities are not domain objects

JPA entities shall live in `adapters.persistence` and be mapped to and from domain objects.
A domain object shall not carry persistence annotations.

### COD-006 Monetary amounts

Monetary amounts shall be held in `java.math.BigDecimal`, always together with their currency
(a `Money` value object or an equivalent pair). `double`, `float` and `BigDecimal(double)`
shall not be used for amounts, rates or quantities that feed amounts. Every division and every
`setScale` call shall state the scale and the `RoundingMode` explicitly; the scale of a stored
amount is the minor units of its currency. Amounts shall be compared with `compareTo`, not
`equals`.

*Example:* `annual.divide(BigDecimal.valueOf(12), 2, RoundingMode.HALF_UP)`.

### COD-007 Rates and intermediate results

Rates and intermediate results of a calculation should keep at least 10 decimal places
(`MathContext.DECIMAL64` or an explicit scale) and be rounded only where the functional
specification says a rounded amount is produced.

### COD-008 Dates and times

Dates and times shall use `java.time`: `LocalDate` for business dates, `Instant` for
technical timestamps, `YearMonth` where a month is meant. `java.util.Date`, `Calendar` and
`java.sql` date types shall not be used outside the persistence adapter. Code shall obtain
"now" from an injected `java.time.Clock`, never from `LocalDate.now()` without one, so that
tests can fix the date.

### COD-009 Null handling

Methods shall not return `null`; a value that may be absent is returned as `Optional`.
`Optional` shall not be used for fields or parameters. Parameters of public methods in
`domain` and `application` shall be checked with `Objects.requireNonNull` or Bean Validation at
the adapter boundary.

### COD-010 Exceptions

Business rule violations shall be thrown as unchecked exceptions extending a
`DomainException` base class, each with a stable error code. The REST adapter maps them to
problem details through `error-model` (INT-006). Exceptions shall not be caught and ignored;
an exception that is caught is either handled, translated with its cause, or logged once at
the boundary. Exceptions shall not be used for normal control flow.

### COD-011 Logging in code

Logging shall use the JBoss Logging API provided by Quarkus with parameterised messages. Log
statements shall follow OBS-003 to OBS-005; `System.out` and `printStackTrace` shall not be
used.

### COD-012 No Lombok

Lombok shall not be used. Records, IDE generation and explicit code cover its uses.

*Rationale:* Lombok changes the compiled code in ways reviewers cannot see and breaks with new
JDK releases.

### COD-013 Method and class size

A method should not exceed 40 lines and a class 400 lines; cyclomatic complexity per method
shall not exceed 10, as reported by the static analysis in the build.

### COD-014 Test naming and structure

Test classes are named after the class under test with the suffix `Test` (unit) or `IT`
(integration). Test methods shall describe the behaviour in the form
`should<Outcome>When<Condition>` (`shouldRejectPaymentWhenAccountIsBlocked`) or use
`@DisplayName` with a sentence. Each test follows arrange, act, assert, and asserts one
behaviour.

### COD-015 Tests of business rules

Every business rule of the functional specification that the code implements shall be covered
by at least one test, and the rule's identifier shall appear in the test's display name or in
a comment above it. Worked examples of the specification shall be reproduced as tests with
their exact figures.

### COD-016 Comments

Comments shall explain why, not what. Public types and methods of `domain` and `application`
shall have a Javadoc sentence. Commented-out code and `TODO` without a ticket reference shall
not be merged.

## Exceptions

A deviation is requested by an architecture decision in the repository (`docs/adr/`) that
names the rule, the code concerned and the reason, approved by the tech lead of the team and
Software Engineering Practice. Generated code (OpenAPI clients, Flyway baselines) is exempt
from COD-001, COD-003 and COD-013 when it is excluded from analysis in the build.
