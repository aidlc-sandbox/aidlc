# 55: Devkit backend: libraries and `service-template`

**What to build:** the backend half of the Devkit, in the Reference repository, so that the Standards' own checks come from the company's templates and not from the Product. Two libraries: `error-model` (uniform error responses) and `event-envelope` (the Kafka event envelope). A model Quarkus project `service-template` whose `./mvnw verify` runs the formatter, an ArchUnit layer test, the tests, and JaCoCo at 80 % line coverage of the whole module; it carries the OpenAPI match test and a kustomize base with `dev`, `test` and `prod` overlays; Kafka and PostgreSQL come from Dev Services. A rename script turns the template into a named service. The Devkit index gets its rows and the Reference repository a new tag. See the spec, section "Code stage quality bar"; user stories 105, 108.

**Blocked by:** 43

**Status:** ready-for-agent

- [ ] `./mvnw verify` passes on the template and fails when coverage drops below 80 % or a layer rule is broken
- [ ] The two libraries build and install locally (the adapter will install them before a Code Agent runs)
- [ ] `kustomize build` succeeds on every overlay
- [ ] The rename script produces a buildable service from a Target identifier
- [ ] The declared sandbox deviations (no static analysis, no vulnerability scanning, no image build, no changed-code coverage) are written in the Devkit's description
- [ ] Devkit index rows for both libraries and the scaffolder; the index CI check is green; a new tag is pushed and `sandbox.yaml` pins it
