# Synthetic pilot inputs and the vertical slice

Map: [Release 1 map](../map.md)
Type: grilling
Status: resolved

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

## Answer

The vertical slice is one whole epic of the **Depreciation** bounded context, carried to
approved code on one microservice and one frontend application. The synthetic inputs are a
functional specification of Depreciation, about ten short standards files, a catalog of six
microservices and a minimal devkit. They are written outside the product's workflows from
public knowledge only.

**The slice**

- **Bounded context: Depreciation.** It is dense with rules that can be checked (methods,
  first-year convention, rates by category, suspension), so the worked examples of the
  specification become tests and show whether an agent really read it. It has a natural user
  interface and uses Kafka in both directions. The asset register would be quicker but is
  mostly create, read, update and delete, which an agent writes well without reading anything.
- **Width.** Planning and Architecture cover the whole bounded context. One epic with a user
  interface, chosen by the developer after the Planning gate, goes through Stories, Design and
  Code with all its stories. The developer's criterion: the code must be assessable against
  the specification, and a whole epic lets the sections the Plan assigns to it be checked rule
  by rule. Expect about six to ten code pull requests.
- **Cut for speed.** The other epics stop after Planning. An epic without a user interface
  that skips Design is not carried to code.

**Functional specification**

- One Markdown document of about 30 to 40 pages (15,000 to 20,000 words), in English.
- Numbered sections, identified business rules and worked numeric examples.
- Beyond the functional description it holds the aggregates, the domain events and the
  relations with neighbouring bounded contexts. It describes the relation only; the
  neighbours' operations and events are in the catalog.
- The size forces agents to read by section, because the document does not fit in every
  prompt next to standards and catalog, but it fits in one context window. **Cut for speed:**
  a specification larger than a context window is not exercised.
- The depreciation rules are plausible and deliberately invented. They copy no real tax or
  accounting code.

**Neighbouring bounded contexts**

The neighbours Depreciation needs are treated as already modernised and appear as catalog
entries. Reusing the catalog then has a real meaning (call the asset register, do not rebuild
it) and no adapter to the legacy system is needed.

**Standards**

- One short file per area, one or two pages, with numbered rules that can be cited, such as
  `INT-004`.
- Six areas: coding, technology, integration, observability, delivery and security. Security
  is added so that the Security role has rules to judge architecture decisions against.
- A separate frontend group: coding, use of the design system, accessibility.
- The standards choose **Quarkus** over Open Liberty: it starts Kafka and PostgreSQL by itself
  in tests and keeps the build and the CI simple.

**Catalog**

Six microservices, each with `capabilities.md` and `integration.md`. Documentation only: no
catalog microservice runs, and tests replace them with mocks built from `integration.md`.

- Two neighbours the slice needs: the asset register and ledger postings.
- One shared microservice the slice needs, for example the fiscal calendar and reference
  tables.
- One near miss, excluded by its own "when not to use".
- Two that are irrelevant, for example customer notifications and the document archive.

The expected reuse is therefore known in advance: three entries of six.

**Devkit**

Executable but minimal, because reuse of a library can only be checked if the code compiles
against it.

- **Backend:** two libraries, one for uniform error responses and one for the standard
  envelope of Kafka events (correlation identifier, type, version). The skeleton is a model
  Quarkus project that is copied and renamed, standing in for the Maven archetype.
- **Frontend:** a model Angular 19 application standing in for the scaffolder. It contains the
  invented design system: tokens (colour, spacing, typography) and five or six components
  (button, form field, table, page layout, status badge, dialog) as thin wrappers over Angular
  Material. Application code uses only design system components, never Angular Material
  directly and never hand-written colours, which a lint rule can check.
- **Cut for speed:** a real Maven archetype and a real scaffolder.

**Planted cases**

Five cases are planted on purpose, so that "it seems to work" becomes five outcomes that can
be checked.

1. A capability the specification needs that a catalog microservice already offers.
2. A catalog entry that is nearly right and is excluded by its own "when not to use".
3. A standards rule that settles a point the brief leaves open: Quarkus or Open Liberty.
4. A rule of the specification changed by an exception in a distant section.
5. A deliberate gap in the specification, to see whether a stage reports it or invents.

The key, saying where each case is and what the right outcome is, is recorded in the answer of
"Write the synthetic inputs". It stays under `.scratch/`, which the product's agents do not
read.

**How the inputs are produced and kept clean**

- Agent sessions outside the product's workflows write them, from public knowledge only.
- The form may mirror what the developer knows of the real material (file names, grouping).
  The content never does: nothing is pasted or paraphrased from work material, and no client,
  product or person is named.
- A provenance note next to the inputs states this.
- The documents (functional specification, standards, catalog, description of the design
  system) are written by the task ticket
  [Write the synthetic inputs](20-write-the-synthetic-inputs.md), because other tickets need
  them before the release 1 spec exists. The executable devkit (libraries and skeletons) is
  built with release 1 and belongs in its spec.

**Left to other tickets**

- Where the synthetic inputs finally live: "Artifact layout, ownership and traceability".
- How agents select sections, rules and catalog entries: "Spec ingestion and catalog
  consultation".
- How the run is told which epic goes on: "Stage orchestration".
- Test approach, coverage and checks on both targets: "Code stage quality bar".

**Portability:** every synthetic input is replaced by Northwind Lending's real one, read from its own
repository: functional specifications, standards, catalog, libraries, the Maven archetype, the
design system and the application scaffolder. The real standards decide the runtime, so
Quarkus is not carried over as a choice. Real specifications may exceed a context window,
which the sandbox does not exercise. The planted cases and their key stay in the sandbox as a
regression set and are never mixed with real material.
