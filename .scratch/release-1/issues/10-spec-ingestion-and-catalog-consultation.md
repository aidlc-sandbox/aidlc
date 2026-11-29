# Spec ingestion and catalog consultation

Map: [Release 1 map](../map.md)
Type: grilling
Status: open
Blocked by: 04, 09, 18

## Question

How do agents read a functional specification too large for one context, and how do they
consult the catalog?

Decide: whether specs are split and indexed ahead of time or searched on demand; how spec
sections get the stable identifiers that traceability needs; whether ingestion is itself a
stage with a gate; the format of the catalog and of the standards; and how an agent is made to
check the catalog before writing new code, so that the reuse rate can be measured.

## Comments

**2026-11-29, from "Workflow stages and artifact flow".**

- Ingestion is not a stage and has no gate: that part of the question is settled. The
  functional specification of one bounded context is already in the repository when Planning
  starts.
- The catalog has two kinds of information per entry: capabilities, and integration
  specifications. Architecture reads capabilities only; Code reads the integration
  specification of the entries the architecture decisions name; Planning and Stories read
  neither. Whatever is decided here must let an agent select by kind and by entry.
- Architecture decisions name every catalog entry they reuse, which is what the reuse rate
  can be counted from.
- The mechanisms are compared in
  [Exposing standards and the catalog to agents](18-exposing-standards-and-the-catalog-to-agents.md).
- Catalog and devkit are separate: the catalog holds microservices, the devkit holds libraries
  and starting tools such as the Maven archetype. Standards are grouped by area (coding,
  technology, integration, observability, delivery). See `GLOSSARY.md`.
- Each catalog microservice has two files, `capabilities.md` and `integration.md`. Today all of
  them sit in one repository; soon each pair will live in its own microservice's repository.
- Which stage reads which kind of reference material is a starting table in the answer of
  "Workflow stages and artifact flow"; the mapping itself belongs to the product configuration.
- Still unknown, and asked by the research: whether the source repositories lay out standards
  areas as directories.
