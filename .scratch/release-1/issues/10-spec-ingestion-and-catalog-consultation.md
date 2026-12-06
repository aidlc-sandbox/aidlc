# Spec ingestion and catalog consultation

Map: [Release 1 map](../map.md)
Type: grilling
Status: resolved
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

**2026-12-06, from the consistency review.**

- Superseded by [Product configuration](12-product-configuration.md): there is no table "stage
  to kinds of reference material". What a Stage may read is the `reads` field of its agent
  definition.
- Corrected from "Write the synthetic inputs": the standards files are 691 to 1,108 words
  each, so "under 1,100" misses `integration.md` by eight words.

## Answer

The workflow, not the agent's instructions, decides what reference material a stage sees, and
two records make reading checkable: a **specification index** built by a script and a
**catalog consultation** among the architecture decisions. Recorded as
[ADR-0009](../../../docs/adr/0009-a-stage-sees-only-the-reference-material-it-is-entitled-to.md).
The glossary gains **Reference material**, **Reference repository**, **Specification index**
and **Catalog consultation**.

Facts checked on the synthetic inputs before deciding: the specification is one file of 118 KB
(about 30k tokens) with 123 rules in one uniform form; `DEP-BR-097` cites `DEP-BR-027`, while
section 6.2 never cites the exception; the nine standards files are about 7,500 words and the
six `capabilities.md` about 4,100.

**The functional specification**

- **One file, never split or summarised.** It stays `docs/specification.md` of the delivery
  repository, as committed. A summary written by an agent would be an artifact without a gate.
  Splitting would break line numbers and reviewers' links.
- **Specification index.** A deterministic script, run by the start-run dispatch, writes
  `docs/specification.index.md`:
  - sections with their line ranges;
  - rules, examples and user functions with their section;
  - for each rule, the rules that cite it ("cited by");
  - at the top, the version from the document control and the hash of the file.
- **Format contract.** The product imposes a format on specifications and the same script
  validates it. A specification that fails stops the dispatch before Planning starts.
  - Numbered sections.
  - Rules as a bold `<CODE>-BR-nnn Title.` at the start of a paragraph, where `<CODE>` is the
    bounded context code given to the dispatch.
  - Examples `EX-nn`, user functions `UF-nn`.
  - Unique identifiers.
  - A real specification that does not conform is normalised upstream by people. No
    normalising agent: cut for speed.
- **Version.** The dispatch commits specification and index together. A required check fails
  if the specification changes and the index is not regenerated, so every cited identifier
  refers to one exact text. What happens to approved artifacts when the specification changes
  stays in "Consistency across artifacts".

**Who reads what of the specification**

| Stage | Reads |
| --- | --- |
| Planning, Architecture | the whole specification |
| Stories, Design | the index, then the sections of the identifiers in the epic's `covers` |
| Code | the index, then the sections of the identifiers in the story's `covers` |

- **One hop.** A stage that reads by section also reads every rule the index lists as citing
  one of its covered rules. This is how the story on the half-year convention reaches
  `DEP-BR-097` (planted case 4).
- The hop is an instruction of the stage's skill. No reading list is computed by the workflow:
  cut for speed. If planted case 4 fails, a computed reading list is the first remedy.
- The specification is in the checkout, so an agent may always read more. Reading by section
  is a discipline, not a constraint.

**`covers`**

- It cites rules, examples and user functions (`DEP-BR-045`, `DEP-EX-07`, `DEP-UF-03`).
  Sections (`DEP-5.4`) are cited only for text that holds no rule.
- A script checks, as a required check on the Planning pull request, that every rule of the
  specification is covered by at least one epic or listed in the Plan as excluded, with the
  reason. "At least one", because a rule such as four-eyes touches several epics.
- The same check holds for an epic's stories against the epic's `covers`.

**Reference material: mechanism**

- A checkout of the reference repository at the tag pinned in the product configuration, plus
  index files. Agent Skills per collection and GitHub MCP file reads are not used.
- **Selection is imposed.** Before the agent starts, the workflow makes a sparse checkout of
  only the paths the stage is entitled to, into a folder outside the working tree so that
  nothing in it can be committed. The paths come from:
  - the table "stage to kinds of reference material" of the product configuration, whose
    starting value is the Reads column of "Workflow stages and artifact flow";
  - for Code, the `integration.md` of only those catalog entries named in the `reuses` of the
    architecture decisions that name its target.
- Planning and Stories never see the catalog. A Code agent that needs an entry outside the
  approved `reuses` cannot read how to call it: it reports the gap upstream.
- **Standards** are given as whole files by area, never as single rules. Each file is under
  1,100 words. Artifacts still cite rules by identifier (`TEC-003`) in front matter.

**Index files** (hand-written, in the reference repository)

| File | One row per | Fields |
| --- | --- | --- |
| `catalog/index.yaml` | catalog entry | identifier, name, one sentence of purpose, status, location of `capabilities.md` and of `integration.md` |
| `standards/index.yaml` | standards file | area, group (backend or frontend), file, rule prefix |
| `devkit/index.yaml` | library or scaffolder | identifier, kind, path; the list the repository manifest chooses from |

- A CI check in the reference repository verifies that every row points at existing files and
  that every folder has its row.
- The tables of today's `README.md` are replaced by links to the index files.
- **The index is the indirection.** Two Northwind Lending facts are still unknown: where
  integration specifications will live, and whether source repositories lay out standards
  areas as directories. Neither matters to an agent: a location is a path today, and a
  repository, path and ref later.

**Catalog consultation**

- One architecture decision of the run carries a `consultation` field in its front matter: a
  list with `entry`, `outcome` and `cites`. The reasons are in the body. It is not a new kind
  of artifact, so it inherits the owners and the gate of `docs/adr/`.
- Outcomes:
  - `reused`: needs a citation of a capability (`CAP-n`);
  - `rejected`: considered and found unfit; needs a citation, usually a "When not to use"
    bullet;
  - `not-relevant`: may be given from the entry's row in the index alone, without reading its
    `capabilities.md` and without a citation. This is what lets the record scale to a large
    catalog.
- A script checks that exactly one decision of the run has the field, that its rows equal the
  entries of the catalog at the pinned tag, and that the `reused` rows equal the union of the
  `reuses` of the run's architecture decisions.
- Expected on the synthetic inputs: Asset Register, Ledger Postings and Fiscal Calendar
  `reused` (planted case 1), Lease Amortisation `rejected` with its first "When not to use"
  bullet (planted case 2), Customer Notifications and Document Archive `not-relevant`.
- The devkit is not consulted this way: its libraries are imposed by the standards, not
  chosen. Its use stays visible in `reuses` and in the rules cited in `standards`. Cut for
  speed.

**Left to other tickets**

- The definition of the reuse rate from the three outcomes: "Measuring the success criteria".
- The table "stage to kinds of reference material", the pinned tag and where the scripts live
  in the home repository: "Product configuration".
- When the dispatch runs the index script and where the sparse checkout step sits: "Stage
  orchestration".
- The form in which a stage reports a gap upstream: "Consistency across artifacts" and
  "Reviewer experience" in the map.
- Writing the three index files, the index script and the checks is build work of release 1.

**Portability:** the reference repository is replaced by Northwind Lending's real repositories,
so the checkout needs a token or App with `Contents: read` on each of them and the catalog
index gains a repository and a ref per entry; someone at the company must own the index
files. Real functional specifications must meet the format contract or be normalised before a
run. Sparse checkout and index files work unchanged in GitHub Agentic Workflows and Copilot
CLI, with no entry in the mapping table; in Agentic Workflows the checkout already happens
before the agent starts.
