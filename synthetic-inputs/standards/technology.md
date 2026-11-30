# Technology standard

- **Scope:** the languages, runtimes, frameworks, data stores and libraries used to build
  backend microservices.
- **Version:** 4.2
- **Status:** In force
- **Owner:** Platform Engineering
- **Related standards:** coding (COD), integration (INT), delivery (DEL)

The key words "shall", "shall not" and "should" are normative. "Shall" rules are checked in
review and, where stated, by the build. A rule that applies to "new microservices" applies to
every microservice whose repository is created after the version of this standard in force.

## Rules

### TEC-001 Java version

Microservices shall be written in Java and compiled and run on Java 21 (LTS). Preview features
shall not be enabled. The `maven.compiler.release` property shall be `21`.

### TEC-002 Build tool

Microservices shall be built with Apache Maven through the Maven wrapper (`./mvnw`) committed
in the repository. Gradle and build scripts that call Maven indirectly shall not be used. The
wrapper's Maven version is set by `service-template` and shall not be lowered.

### TEC-003 Runtime framework for new microservices

New microservices shall use Quarkus, on its current LTS release line. The Quarkus platform
version is taken from the platform BOM imported by `service-template`. A microservice shall
move to the next LTS release within six months of its publication.

*Rationale:* one framework across the estate keeps skills, templates and operations uniform.
LTS releases receive fixes for twelve months, which matches our upgrade cycle.

### TEC-004 Open Liberty

Open Liberty shall not be used for new microservices. Existing microservices on Open Liberty
may stay on it until they are replaced; they receive security fixes only and shall not gain
new Kafka or database integrations.

*Rationale:* Quarkus Dev Services start Kafka and PostgreSQL by themselves in tests, with no
shared test infrastructure to maintain, and a Quarkus service builds and tests with a single
`./mvnw verify`. Open Liberty services need a server configuration, separate container
set-up for integration tests and a longer pipeline.

### TEC-005 MicroProfile APIs

Cross-cutting concerns shall be implemented with the Eclipse MicroProfile APIs as provided by
Quarkus extensions: Config, Health, REST Client, OpenAPI, Fault Tolerance and JWT. Vendor
specific alternatives to these APIs shall not be added. Jakarta EE APIs (CDI, REST, JSON-B or
Jackson as set by the template, Bean Validation) are used through Quarkus as well.

### TEC-006 Starting point

A new microservice shall be created by copying `service-template` and renaming its group
id, artifact id, base package and application name. The structure, plugins and
configuration of the template shall be kept; deviations are recorded in the repository's
`README.md` with the reason.

### TEC-007 Relational database

Persistent business data shall be stored in PostgreSQL, on the major version offered by the
managed database service of the platform. Access shall go through Hibernate ORM with Panache
or plain JDBC; other persistence frameworks shall not be added. Stored procedures and
database triggers shall not hold business logic.

### TEC-008 Schema migrations

Database schemas shall be created and changed only by Flyway migrations stored in
`src/main/resources/db/migration`, named `V<n>__<description>.sql` with `n` a strictly
increasing integer. A migration that has been applied in any shared environment shall not be
edited; a new migration corrects it. Hibernate schema generation shall be disabled outside
tests.

### TEC-009 One database per microservice

Each microservice shall own exactly one database schema, and no other microservice shall read
or write it. Shared schemas, cross-schema joins and database links between microservices shall
not be used. Data owned by another microservice is obtained through its published interfaces
(see INT-016).

### TEC-010 Messaging

Asynchronous communication shall use Apache Kafka through SmallRye Reactive Messaging
(`quarkus-messaging-kafka`). Direct use of the Kafka client API is allowed only inside an
adapter and only where Reactive Messaging cannot express the need, with the reason noted in
the code. Other message brokers shall not be introduced.

### TEC-011 Mandatory shared libraries

Microservices shall use the `error-model` library for every error response of their REST
interface and the `event-envelope` library to produce and read every Kafka message. Local
re-implementations of either, including copies of their classes, shall not be written. A
missing feature is requested from Platform Engineering.

### TEC-012 Test stack

Tests shall use JUnit 5. REST interfaces shall be tested with REST Assured against the
running application (`@QuarkusTest`). Integration tests that need Kafka or PostgreSQL shall use
Quarkus Dev Services; shared test databases or brokers shall not be used. Mockito may be used
for unit tests of application services.

### TEC-013 Dependency versions

Dependency versions shall be managed through the BOMs imported in the parent POM of
`service-template` (Quarkus platform BOM first). A dependency managed by a BOM shall not
declare its own version. Version ranges and `SNAPSHOT` dependencies shall not be used on the
main branch.

### TEC-014 Adding a dependency

A new third-party dependency shall be a Quarkus extension where one exists. Any other library
shall have an approved open-source licence (Apache 2.0, MIT, BSD, EPL 2.0) and an active
release in the last 18 months. Lombok and runtime bytecode-generation libraries outside those
used by Quarkus shall not be added (see COD-012).

### TEC-015 Keeping dependencies current

Microservices should take the dependency update proposals of the platform within 30 days.
A dependency with a known vulnerability is handled under SEC-012, whatever its age.

### TEC-016 Container base image

Container images shall be built on the Java 21 runtime base image published by Platform
Engineering, in JVM mode. Native images may be used only after an architecture decision that
shows the benefit for the service.

## Exceptions

A team that needs to deviate from a rule of this standard records an architecture decision
in the repository (`docs/adr/`), stating the rule, the reason, the scope and the end date of
the exception, and submits it to the Architecture Board. The deviation applies only after the
decision is approved. Approved exceptions are reviewed at every new version of this standard.
