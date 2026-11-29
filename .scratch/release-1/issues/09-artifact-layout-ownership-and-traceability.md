# Artifact layout, ownership and traceability

Map: [Release 1 map](../map.md)
Type: grilling
Status: open
Blocked by: 03

## Question

Where does each artifact live in the repository, which role owns each path, and what
identifiers make the chain from spec to code checkable?

Decide: the directory layout for the product and for the pilot's artifacts in the monorepo,
including where generated microservices go; the file format of each artifact, including the
ADR format; the mapping from the approval matrix to CODEOWNERS paths and teams, and how a gate
that needs three roles (architecture decisions) is expressed when one person holds every role
in the sandbox; and the identifier scheme and link mechanism that make spec, epic, story or
task, architecture decision and code traceable by a script.

## Comments

**2026-11-29, from "Workflow stages and artifact flow".**

- Artifacts to place: the Plan, epics, architecture decisions, one contract per microservice,
  stories (tasks inside, each with an identifier and a target), design proposals (one per epic
  with a user interface) and code per target, for a microservice and a frontend application.
- Each stage writes only its own artifacts, so a path can map to exactly one group of owning
  roles.
- Links already decided: architecture decisions name the targets and the catalog and devkit
  entries they reuse; tasks name a target and may point at contract operations.
- Artifacts belong to a run on one bounded context; the layout must let several runs coexist.
- The contract's format is open: OpenAPI for operations is assumed, the format for events is
  not chosen.

**2026-11-30, from "Synthetic pilot inputs and the vertical slice".**

- The synthetic inputs are written to a provisional folder, `synthetic-inputs/`. Decide their
  final place here: functional specification, standards (one file per area), catalog (two
  files per microservice), devkit (two backend libraries, a model Quarkus project, a model
  Angular application holding the design system).
- The functional specification has numbered sections and identified rules; standards have
  numbered rules such as `INT-004`. The identifier scheme can build on both.
- The key of the planted cases stays under `.scratch/`. The product's agents must not read
  that folder.
