# Write the synthetic inputs

Map: [Release 1 map](../map.md)
Type: task
Status: open
Blocked by: 04

## Question

Write the documents of the synthetic inputs, as decided in
[Synthetic pilot inputs and the vertical slice](04-synthetic-pilot-inputs-and-the-vertical-slice.md),
so that the tickets that need to see them can proceed. Agent alone; nothing here is run by the
product's workflows.

1. The functional specification of the Depreciation bounded context: 30 to 40 pages, numbered
   sections, identified rules, worked numeric examples, aggregates, domain events and relations
   with neighbouring bounded contexts.
2. The standards: one short file per area with numbered rules (coding, technology,
   integration, observability, delivery, security) and the frontend group (coding, use of the
   design system, accessibility).
3. The catalog: six microservices, each with `capabilities.md` and `integration.md`.
4. The description of the design system: its tokens, its components and its rules of use. No
   code.
5. A provenance note stating that everything is invented from public knowledge.

Rules:

- Write from public knowledge only. The depreciation rules are plausible and invented.
- Compute every worked example with a script, never by hand, so that the examples can be
  trusted as expected results of tests.
- Plant the five cases listed in the answer of ticket 04.
- Put everything in a provisional folder, `synthetic-inputs/`. "Artifact layout, ownership and
  traceability" decides the final place.
- Do not build the executable devkit (libraries and skeletons). It is built with release 1.

The answer records the paths, the size of each document, and the key of the planted cases:
where each one is and what the right outcome is.
