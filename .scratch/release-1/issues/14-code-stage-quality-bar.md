# Code stage quality bar

Map: [Release 1 map](../map.md)
Type: grilling
Status: open
Blocked by: 03, 04

## Question

What must the code stage produce and prove before it asks the Tech Lead for review?

Decide: Quarkus or Open Liberty for the vertical slice; the project skeleton a microservice
starts from; the test approach and the coverage threshold; which checks run in CI before the
pull request is marked ready (build, tests, coverage, catalog reuse, standards); how Kafka and
PostgreSQL dependencies are handled in tests; and which deployment descriptors are generated
given that nothing is deployed to EKS.

## Comments

**2026-11-29, from "Workflow stages and artifact flow".**

- The unit is one code pull request per story and per target, holding code, tests and
  deployment descriptors, approved by the Tech Lead alone.
- Code must conform to the contract approved in Architecture; conformance can be an automated
  check.
- The first code pull request on a new microservice carries its skeleton, generated from the
  devkit's archetype.
- Code reads the integration specification only of the catalog entries that the architecture
  decisions name.
