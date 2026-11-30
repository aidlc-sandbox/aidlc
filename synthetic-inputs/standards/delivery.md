# Delivery standard

- **Scope:** source control, build, tests, packaging, deployment descriptors and versioning
  of backend microservices and frontend applications.
- **Version:** 3.3
- **Status:** In force
- **Owner:** Platform Engineering
- **Related standards:** technology (TEC), security (SEC), frontend coding (FCO)

## Rules

### DEL-001 Trunk-based development

Each repository has one long-lived branch, `main`, which shall always build and be
deployable. Work happens on short-lived branches named `<type>/<ticket>-<short-description>`
(`feat/PRJ-123-invoice-export`) that shall be merged within 3 working days of their creation.
Release branches shall not be created.

### DEL-002 Pull requests

Every change to `main` shall go through a pull request approved by at least one reviewer other
than the author, with all pipeline checks green. Direct pushes to `main` are blocked. A pull
request should change fewer than 400 lines, excluding generated code.

### DEL-003 Commit messages

Commit messages shall follow Conventional Commits 1.0: `<type>(<scope>): <summary>` with type
one of `feat`, `fix`, `refactor`, `test`, `docs`, `build`, `ci`, `chore`, a summary in the
imperative under 72 characters, and `BREAKING CHANGE:` in the footer for incompatible changes.
The ticket identifier shall appear in the footer (`Refs: PRJ-123`).

### DEL-004 Backend build

A microservice shall build, test and package with one command, `./mvnw verify`, on a clean
checkout with no other set-up than a container runtime. The pipeline shall run the same
command.

### DEL-005 Frontend build

A frontend application shall build, lint and test with `npm ci` followed by
`npm run build`, `npm run lint` and `npm test`, with the Node.js LTS version pinned in
`.nvmrc`. The lock file shall be committed.

### DEL-006 Unit and integration tests

Business rules shall be covered by unit tests that run without the framework. Each REST
operation, each consumed and each produced topic, and each repository shall be covered by at
least one integration test (`@QuarkusTest`, Dev Services). Tests shall not depend on their
execution order, on the time of day or on external networks.

### DEL-007 Coverage threshold

Line coverage measured by JaCoCo on new and changed code of a pull request shall be at least
80 %, and the overall line coverage of the module shall not decrease. The pipeline blocks the
merge below the threshold. Frontend applications apply the same threshold with Jest (FCO-012).

### DEL-008 Static analysis gate

The pipeline shall run static analysis on every pull request and block the merge on any new
issue of severity "critical" or "blocker", including the complexity limits of COD-013.

### DEL-009 Container image

The build shall produce the container image of the microservice (Quarkus container image
extension, Jib) tagged with the version and the commit hash. Images shall run as a non-root
user and shall not contain build tools, test code or secrets. Frontend applications are
packaged as static assets in the web server image published by Platform Engineering.

### DEL-010 Deployment descriptors with the code

Kubernetes manifests for AWS EKS shall be kept in the repository under `deploy/`, with a base
and one overlay per environment (`dev`, `test`, `prod`). Each microservice shall have at least
a `Deployment`, a `Service`, a `ConfigMap` and a `HorizontalPodAutoscaler`.

### DEL-011 Deployment settings

The `Deployment` shall set CPU and memory requests and limits, liveness and readiness probes on
the endpoints of OBS-011, and at least 2 replicas in `prod`. The `HorizontalPodAutoscaler`
shall scale on CPU utilisation with a target of 70 % and a maximum stated per service.

### DEL-012 Configuration by environment variables

Configuration that differs between environments shall be supplied as environment variables,
from the `ConfigMap` or from secrets (SEC-008), and read through MicroProfile Config. The same
image shall run unchanged in every environment. Environment names shall not be tested in code.

### DEL-013 Versioning

Microservices, libraries and applications shall use Semantic Versioning 2.0. The version is
derived from the Conventional Commits since the last tag and set by the pipeline on merge to
`main`; it shall not be edited by hand. A breaking change of a published contract increases the
major version (INT-004, INT-015).

### DEL-014 Database changes in deployment

Flyway migrations run at application start. A migration shall be backward compatible with the
previous version of the application, so that a rolling update and a rollback are possible;
destructive changes are made in a later release, after no running version uses the old
structure.

## Exceptions

A deviation is requested by an architecture decision in the repository (`docs/adr/`) that
names the rule, the reason and the end date, approved by Platform Engineering. Exceptions to
DEL-002 and DEL-007 are not granted for code that handles financial data.
