# Synthetic pilot inputs and the vertical slice

Map: [Release 1 map](../map.md)
Type: grilling
Status: open

## Question

What do the synthetic inputs look like, and which vertical slice of fixed asset management
does release 1 carry to approved code?

Decide the shape and size of the invented functional specification, the invented Northwind Lending
standards and the invented catalog. They must be large and realistic enough to test spec
ingestion and catalog reuse, yet quick to produce. Decide which capability of fixed asset
management is the slice, and how the synthetic inputs are produced and kept free of any real
Northwind Lending material.

## Comments

**2026-11-29, from "Workflow stages and artifact flow".**

- The product's input is the functional specification of one bounded context, cut out
  upstream by a DDD decomposition of the legacy system and approved by people. Fixed asset
  management holds several bounded contexts; the developer's example is depreciation.
- The natural vertical slice is therefore one run on one bounded context. This ticket still
  decides which one and how many epics and stories it carries to approved code.
- Inputs reach the product as Markdown only; the upstream graph is never queried. What the
  functional specification of a bounded context contains beyond the functional description
  (aggregates, domain events, relations with neighbouring contexts) is not known and is
  invented here.
- The synthetic catalog must have both kinds of information per entry: capabilities and
  integration specifications.
- The slice is backend only (the developer's decision): one microservice, no frontend. The
  synthetic inputs need no frontend standards or devkit.
- The synthetic devkit needs a stand-in for the archetype a new microservice's skeleton is
  generated from, and the synthetic standards should be grouped by area.
