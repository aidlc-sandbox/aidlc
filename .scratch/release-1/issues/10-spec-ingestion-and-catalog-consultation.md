# Spec ingestion and catalog consultation

Map: [Release 1 map](../map.md)
Type: grilling
Status: open
Blocked by: 04, 09, 18, 20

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

**2026-11-30, from "Synthetic pilot inputs and the vertical slice".**

- The functional specification is one Markdown document of 30 to 40 pages with numbered
  sections, identified rules and worked examples. It fits in one context window but not in
  every prompt next to standards and catalog. A specification larger than a context window is
  not exercised in release 1.
- Standards: about ten short files with numbered rules, six areas plus a frontend group.
- Catalog: six microservices. Three are expected to be reused, one is a near miss, two are
  irrelevant. Neighbouring bounded contexts appear as catalog entries.
- Two planted cases test this ticket's mechanisms: a rule changed by an exception in a distant
  section, and the near-miss catalog entry.
- The documents are written by "Write the synthetic inputs", which now blocks this ticket.

**2026-11-30, from "Agent runtime portability".**

- Product agents use no MCP servers by default (ADR-0006). If GitHub MCP file reads are chosen, this ticket also writes their Copilot translation into the mapping table; sparse checkout and skills need none.

**2026-12-02, from "Artifact layout, ownership and traceability".**

- Standards, catalog and devkit move to a public repository `aidlc-sandbox/reference`
  (`standards/`, `catalog/`, `devkit/`), checked out at a tag pinned in the product
  configuration. A functional specification waits in `functional-specs/` of the reference
  repository until its run starts, then is `docs/specification.md` of the delivery repository
  (ADR-0008).
- The specification's identifiers (`BR-nnn`, `EX-nn`, `UF-nn`, numbered sections) are
  qualified by the bounded context code from its document control when cited outside it:
  `DEP-BR-045`, and sections as `DEP-5.4` (ASCII only). The code is an input of the start-run
  dispatch; the specification does not declare one today. Artifacts cite them in a `covers` front matter field.
