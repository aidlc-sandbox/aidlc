# 55: Devkit backend: libraries and `service-template`

**What to build:** the backend half of the Devkit, in the Reference repository, so that the Standards' own checks come from the company's templates and not from the Product. Two libraries: `error-model` (uniform error responses) and `event-envelope` (the Kafka event envelope). A model Quarkus project `service-template` whose `./mvnw verify` runs the formatter, an ArchUnit layer test, the tests, and JaCoCo at 80 % line coverage of the whole module; it carries the OpenAPI match test and a kustomize base with `dev`, `test` and `prod` overlays; Kafka and PostgreSQL come from Dev Services. A rename script turns the template into a named service. The Devkit index gets its rows and the Reference repository a new tag. See the spec, section "Code stage quality bar"; user stories 105, 108.

**Blocked by:** 43

**Status:** resolved

- [x] `./mvnw verify` passes on the template and fails when coverage drops below 80 % or a layer rule is broken
- [x] The two libraries build and install locally (the adapter will install them before a Code Agent runs)
- [x] `kustomize build` succeeds on every overlay
- [x] The rename script produces a buildable service from a Target identifier
- [x] The declared sandbox deviations (no static analysis, no vulnerability scanning, no image build, no changed-code coverage) are written in the Devkit's description
- [x] Devkit index rows for both libraries and the scaffolder; the index CI check is green; a new tag is pushed and `sandbox.yaml` pins it

## Comments

**2026-12-08, resolved (reference PR #3, merged as `b7f3a4e`, tagged `v0.2.0`; home PR #27,
merged as `a01df7f`).** Verified live.

- **The Devkit in `aidlc-sandbox/reference`:**
  - `devkit/error-model` and `devkit/event-envelope`, libraries at
    `com.northwindlending.devkit:<id>:1.0.0`. Each builds alone with its own Maven wrapper and
    imports the same Quarkus BOM as the template.
  - `devkit/service-template`: Quarkus 3.40.2 (the current LTS line, maintained next to 3.33),
    Java 21, Maven 3.9.16 through the wrapper.
  - `devkit/README.md` is the Devkit's description, and it declares the four sandbox
    deviations. The template's own README repeats them in one paragraph, because that README
    becomes the Target's.
  - The index lists `error-model` and `event-envelope` (`kind: library`) and `service-template`
    (`kind: scaffolder`).
- **The `devkit` workflow ran green on the pull request and on the push of the merge.** It
  installs both libraries (9 and 7 tests) the way the adapter will, then runs five jobs:
  - `template`: `./mvnw verify` passed. Dev Services started `postgres:18` and
    `apache/kafka-native:4.2.0`, 15 tests passed, and JaCoCo reported "All coverage checks have
    been met". `kustomize build` (v5.8.3) passed on `dev`, `test` and `prod`.
  - `renamed`: the same results on the service that `rename.ts depreciation-service` wrote.
  - `format-probe`: `verify` failed with "The following files had format violations".
  - `layer-probe`: a domain class that returns a `jakarta.ws.rs.core.Response` made the
    ArchUnit rule fail ("Architecture Violation").
  - `coverage-probe`: 400 lines that no test runs made JaCoCo fail ("lines covered ratio is 0.17,
    but expected minimum is 0.80").
- **`index` stayed green**, and its `npm test` now also runs the rename script's unit tests
  (14 in all).
- **`depreciation#2`, `checks / repository-manifest`:**
  - The rerun of the failed job (run 47893199851, attempt 2) still read `v0.1.0`. A rerun keeps
    the product's `job.workflow_sha` (`be6cbd2`), and the tag comes from that commit. It failed
    with both errors, as before.
  - With the developer's go-ahead, the pull request was closed and reopened, which started a
    new run (48079723537). That run read the product at `a01df7f` and the Reference repository
    at `v0.2.0`. Only one error remains: "depreciation-app: the scaffolder app-template is not
    in the Devkit index at the pinned tag", which ticket 56 fixes.
  - The other four checks passed. The `aidlc` run of the close (48079703885) ran `guard` and
    `dispatch`, and started no Agent.

**Decisions taken here:**

- **Base package `com.northwindlending.<identifier without hyphens>`** (COD-002). The group id
  is `com.northwindlending`. The rename replaces `service-template` everywhere: artifact,
  `quarkus.application.name` (the events' `source`), image, Kubernetes names and database. It
  refuses an identifier that is not kebab-case or that gives a Java keyword.
- **The rename script is `node devkit/service-template/rename.ts <target-id> <destination>`.**
  It is a pure core (`rename-core.ts`, unit-tested by `index`) plus an executor, and it needs
  only Node.js 24. It copies the template, leaving out its own files and `target/`.
  - It sorts the Java imports again: the new package can sort differently, and the formatter
    check then failed on the renamed service. This was found locally and fixed before the
    pull request.
- **The formatter is Spotless with palantir-java-format**: 4 spaces, 120 columns, no wildcard
  imports. The check is bound to `process-sources`, so a formatting failure comes first.
- **`*Test` and `*IT` both run in surefire's test phase**, so one JaCoCo data file holds the
  plain unit tests (the jacoco-maven-plugin agent) and the `@QuarkusTest` classes
  (`quarkus-jacoco`, `reuse-data-file`). The check is `BUNDLE` / `LINE` / `0.80`. The build
  step warns that `quarkus.jacoco.reuse-data-file` is unrecognized, because the extension is a
  test dependency. A comment in `application.properties` says the warning is expected.
- **The OpenAPI match test** compares path, method, `operationId` and response codes of
  `/q/openapi` with `src/main/contracts/openapi.yaml`, so each response needs an
  `@APIResponse`. Schemas are not compared. The product's own OpenAPI check (ticket 14) stays
  separate.
- **ArchUnit runs as plain `archunit` in a JUnit Jupiter test**, without the
  `archunit-junit5` engine, because the Quarkus BOM brings JUnit 6.
- **The `Example` aggregate** shows each layer at work: a `DomainException` with a stable code
  mapped through `error-model`, a Panache repository with a Flyway migration, and an event in
  the envelope keyed by the aggregate on `examples.example-events.v1`. Each has an integration
  test. The provisioning first commit replaces `src/main/contracts/`, and Code replaces the
  rest.

**Not done, and known limits:**

- **The `devkit` checks are not required by the ruleset of `reference`.** Only `index` is. They
  run on every pull request and on `main`, and adding them as required needs a ruleset change.
- **Library versions are fixed at `1.0.0`** and nothing publishes them. A change to a library
  needs a new version in its POM and in `devkit.version` of the template.
- **`checks/fixtures/reference/devkit/index.yaml` still has the shape of `v0.1.0`** (empty). No
  test needs the new rows.
- **No `mvnw.cmd`**: the wrapper is the POSIX script only.
- **Ticket 57** runs `rename.ts` and installs the libraries before a Code Agent. The commands
  are in `devkit/README.md`.
