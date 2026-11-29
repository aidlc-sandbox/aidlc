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
