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
- The slice has two targets (the developer's decision): one microservice and one frontend
  application on Angular 19 and Node.js. It needs at least one story with a user interface,
  so that the Design stage and the UI/UX gate are exercised.
- The synthetic inputs therefore cover both sides: backend and frontend standards grouped by
  area, a backend devkit with a stand-in for the archetype a microservice's skeleton comes
  from, and a frontend devkit with libraries, an invented design system and a stand-in for the
  application scaffolder.
- Node.js is only the frontend toolchain (build and test). There is no server-side layer in
  front of the microservices, so the kinds of target stay two.
