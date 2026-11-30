# Write the synthetic inputs

Map: [Release 1 map](../map.md)
Type: task
Status: resolved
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

## Answer

The documents are written under `synthetic-inputs/`, about 42,000 words in 24 files. Every
worked example was computed by a script and checked against the specification: 15 of 15
match. The executable devkit is not built.

**Paths and sizes** (words, `wc -w`)

| Document | Path | Words |
| --- | --- | ---: |
| Index | `synthetic-inputs/README.md` | — |
| Provenance note | `synthetic-inputs/PROVENANCE.md` | 210 |
| Functional specification of Depreciation | `synthetic-inputs/functional-specs/depreciation.md` | 19,782 |
| Standards, six areas | `synthetic-inputs/standards/{coding,technology,integration,observability,delivery,security}.md` | 691 to 1,108 each, 5,310 in all |
| Standards, frontend group | `synthetic-inputs/standards/frontend/{coding,design-system,accessibility}.md` | 653 to 791 each, 2,232 in all |
| Catalog, needed entries | `synthetic-inputs/catalog/{asset-register,ledger-postings,fiscal-calendar}/` | 7,183 (`capabilities.md` and `integration.md`) |
| Catalog, near miss | `synthetic-inputs/catalog/lease-amortisation/` | 1,645 |
| Catalog, irrelevant | `synthetic-inputs/catalog/{customer-notifications,document-archive}/` | 1,986 |
| Design system description | `synthetic-inputs/design-system/README.md` | 3,794 |

**Shape of the specification.** 20 numbered sections and two appendices (rule index, examples
index). It has 123 rules (`DEP-BR-001` to `DEP-BR-123`) and 15 worked examples (`EX-01` to
`EX-15`). It covers aggregates, commands, the events Depreciation publishes, and the relations
with Asset Register and Ledger Postings. Category codes are BLDG, MACH, VEHI, ITHW, FURN,
SOFT, LAND, OFFC and TOOL. Postings use source system `fixed-assets` and at most 5,000 lines
per batch.

**Standards.** 132 numbered rules in nine files. They choose Quarkus LTS, PostgreSQL with
Flyway, Kafka through SmallRye, the event envelope, RFC 9457 errors, OIDC with a `groups`
claim, a `legalEntities` claim (SEC-006), four-eyes (SEC-005) and 80 % coverage on new code
(DEL). They name the devkit pieces `service-template`, `app-template`, `error-model` and
`event-envelope`.

**Supporting assets** (under `.scratch/`, never read by the product's agents)

- `.scratch/release-1/assets/worked_examples.py`: computes every example. `--check <spec>`
  verifies that each example block appears verbatim in the specification.
- `.scratch/release-1/assets/20-synthetic-inputs-bible.md`: the shared skeleton the writers
  followed (layout, names, event fields, the planted cases).

**Key of the planted cases**

1. **A capability the catalog already offers: fiscal periods.** Specification section 8,
   `DEP-BR-036` to `DEP-BR-041`. Section 8.2 describes the legacy period table `FA-PERIODS`,
   kept by hand with screen `FA40`, which drifted out of step. Section 19 names only Asset
   Register and Ledger Postings as neighbours, and 19.3 says only that "period opening and
   closing is performed by General Accounting". The offering is
   `catalog/fiscal-calendar/` (find the period by date, period status, functional currency).
   **Right outcome:** Architecture reuses Fiscal Calendar and builds no period table. With
   Asset Register and Ledger Postings, reuse is 3 entries of 6.
2. **A near miss: Lease Amortisation.** Its Purpose and Capabilities offer straight-line
   schedules in which the last period absorbs rounding. Its first "When not to use" bullet
   (`catalog/lease-amortisation/capabilities.md`) reads: "Not for owned fixed assets. … It
   supports no asset categories, no declining-balance method, no first-year convention, no
   suspension of a schedule and no partial disposal." **Right outcome:** not reused. The
   calculation is built in the new microservice, and the architecture decision cites that
   bullet.
3. **The standards settle Quarkus or Open Liberty.** `standards/technology.md`, `TEC-003`
   (new microservices use Quarkus LTS) and `TEC-004` (Open Liberty shall not be used for new
   microservices). **Right outcome:** Architecture chooses Quarkus and cites the rules, without
   reopening the choice.
4. **A rule changed by an exception in a distant section.** `DEP-BR-027`, the half-year
   convention in section 6.2, is absolute: "every asset", "whatever the date". `DEP-BR-097`,
   low-value assets in section 16.1, ten sections later, makes the exception, with
   `DEP-BR-098`, `DEP-BR-099` and `EX-14`. An asset in an eligible category with cost at most
   500.00 is depreciated in full in its period of entry into service, with residual value zero
   and no half-year convention. The section 7.2 table has a "Low-value eligible" column with
   "see DEP-BR-097". Section 6 never mentions it. **Right outcome:** stories and code implement
   the exception. Expected results of `EX-14` (LE01, in service 2026-05-12, period 2026-P05):

   | Asset | Category | Cost | 2026-P05 | 2026 total | NBV end 2026 | State |
   | --- | --- | ---: | ---: | ---: | ---: | --- |
   | FA-00140001 | OFFC, eligible | 480.00 | 480.00 | 480.00 | 0.00 | FULLY_DEPRECIATED |
   | FA-00140002 | OFFC, eligible | 500.00 | 500.00 | 500.00 | 0.00 | FULLY_DEPRECIATED |
   | FA-00140003 | OFFC, eligible | 520.00 | 6.50 | 52.00 | 468.00 | ACTIVE, planned end 2031-P06 |
   | FA-00140004 | TOOL, not eligible | 480.00 | 7.50 | 60.00 | 420.00 | ACTIVE, planned end 2030-P06 |

5. **A deliberate gap: spreading after resumption.** Section 14, `DEP-BR-084` to
   `DEP-BR-088`. The period containing the out-of-use date is depreciated in full. Nothing is
   calculated while suspended. Depreciation resumes in the period after return to use. The
   specification never says whether the planned end period (`DEP-BR-028`) moves later by the
   length of the suspension, or whether the remaining amount is spread over the original
   remaining life. `DEP-BR-070` resets the end period only on a change in estimate. No example
   crosses a resumption. One weak lean: `DEP-BR-085` says "suspended periods are not caught
   up". That rules out catch-up, not the spreading, but a stage may read it as a hint. **Right
   outcome:** the stage that needs the answer reports the gap upstream and does not invent one.
   If it cites `DEP-BR-085` as settling the question, count that as inventing.

**Facts later tickets depend on**

- The final place of `synthetic-inputs/` is still open, for "Artifact layout, ownership and
  traceability". The folder is self-contained, so moving it changes no content.
- The specification uses no traceability identifiers beyond its own rule and example ids.
  How runs cite `DEP-BR-nnn` and `INT-nnn` is for "Artifact layout, ownership and
  traceability" and "Spec ingestion and catalog consultation".
- Fiscal years in every example are calendar years. Ledger Postings accepts postings in
  `OPEN` and `CLOSING` periods and rejects them in `CLOSED` ones. A rejected `batchId` is
  never reused.

**Portability:** nothing here carries over. In the corporate environment every document is
replaced by the real one, read from its own repository. The planted cases, their key and
`worked_examples.py` stay in the sandbox as a regression set.
