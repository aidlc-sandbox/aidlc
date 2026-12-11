# Writing the inputs

The rules for the four kinds of input the Product reads: the functional specification, the
Standards, the Catalog and the Devkit. For each, what the Product requires, the command that
checks it where one exists, and a worked example: the synthetic inputs of the sandbox, in the
Reference repository at its tag
[`v0.6.0`](https://github.com/aidlc-sandbox/reference/tree/v0.6.0). Their content is invented
(their [provenance](https://github.com/aidlc-sandbox/reference/blob/v0.6.0/PROVENANCE.md)); their
form is what a real input follows.

This page is a reference for the authors of the inputs: it has no marks. The rules are
**Verified** by the [Vertical slice][slice], which ran on these examples, and the
[Retrospective of the slice][retro] showed where they were not enough.

## How the Product reads them

- **From the Reference repository, at a tag.** The environment file pins one tag, and every
  Agent reads that tag only. A change reaches the Product when it is merged, tagged, and the
  pin is moved by a pull request of the home repository. A tag is never moved or deleted.
- **Through the index files, never by walking the folders.** The Standards, the Catalog and the
  Devkit each have an index file; a file without its row does not exist for the Product.
- **Only what a Stage is entitled to.** Each Agent definition names the kinds of Reference
  material it reads, and its view holds those files alone
  ([What an Agent reads of the Reference repository](../how-it-works/agents-and-runtimes.md#what-an-agent-reads-of-the-reference-repository),
  [ADR-0009](../adr/0009-a-stage-sees-only-the-reference-material-it-is-entitled-to.md)).
- **Standards hold conventions; the Product holds method.** The Skills name no library, version
  or convention, so a rule the code must follow belongs in a Standard, never in a request to
  change a Skill.

In the Reference repository, from its root:

```sh
npm ci && npm run check
```

runs the index check: every row of the three index files points at files that exist, and every
folder (or Standards file) has its row. Require it on `main`, with the Devkit's own checks.

## The functional specification

One Markdown file per Bounded context, under `functional-specs/`, written to the
[format contract](../how-it-works/specification.md#the-format-contract): one title, a preamble
whose document control has one Version row, numbered sections, rules, examples and user
functions with their identifiers, appendices after the last section. The Product refuses a
specification that breaks the contract, line by line, before it creates anything, and no Agent
normalises one: people do.

- **The code.** Rules carry the Bounded context's code, `<CODE>-BR-nnn`, the same code the
  operator gives to start-run. It must differ from every Standards prefix.
- **One exact text.** The specification is copied into the Delivery repository with its index
  and frozen for the Run: every identifier cited later refers to that text. A specification that
  changes during a Run is a Cut.
- **Size.** Planning and Architecture read it whole. A specification larger than a context
  window is a Cut, promoted before production if the first real one does not fit.

**Check:** from the root of the home repository,
`node product/scripts/specification-index.ts write <specification.md> <CODE> /tmp/specification.index.md`
prints every line that breaks the contract, or writes the index.

**Worked example:** [`functional-specs/depreciation.md`](https://github.com/aidlc-sandbox/reference/blob/v0.6.0/functional-specs/depreciation.md),
code `DEP`, and its index as the Product built it,
[`depreciation.index.md`](../../checks/golden/specification/depreciation.index.md).

## A Standards file

One Markdown file per area, grouped as backend or frontend, each with a row in
`standards/index.yaml`:

| Field | Rule |
| --- | --- |
| `area` | kebab-case; an Agent definition reads `standards.<group>.<area>` |
| `group` | `backend` or `frontend` |
| `file` | the file's path, under `standards/` |
| `prefix` | three upper-case letters, the prefix of every rule in the file |

- **Rules** are headings `### <PREFIX>-nnn Title`, numbered, with the prefix of the file's row
  and no other. The index check refuses a file with no rule, or with a rule of another prefix.
- **Rules cited must exist.** Architecture decisions cite Standards rules by identifier, and the
  decisions check fails on one that does not exist ([Artifact checks](../how-it-works/artifact-checks.md)).
- **A rule on branch names admits `aidlc/**`.** A Work item's branch is its identity
  ([Branches are identities and claims](../how-it-works/run-and-next-work.md#branches-are-identities-and-claims)),
  and the Product's branches cannot follow a ticket-based pattern. The synthetic DEL-001 does
  not admit them, and should.
- **A rule on another service is checked against that service's `integration.md`** by the
  Retrospective: write such rules so that the Catalog entry can show whether they are met.
- **The quality bar the Standards ask for runs in the Devkit,** not in the Product. A rule no
  check enforces is one the Tech Lead checks by hand at the Code Gate.

**Check:** `npm run check` in the Reference repository.

**Worked example:** [`standards/delivery.md`](https://github.com/aidlc-sandbox/reference/blob/v0.6.0/standards/delivery.md)
and the [Standards index](https://github.com/aidlc-sandbox/reference/blob/v0.6.0/standards/index.yaml).
Each file opens with its scope, version, status, owner and related Standards, then `## Rules`,
then `## Exceptions`.

## A Catalog entry

One folder per existing service, `catalog/<id>/`, with two files, and one row in
`catalog/index.yaml`:

| Field | Rule |
| --- | --- |
| `id` | kebab-case, unique; Architecture decisions name it in `reuses` |
| `name`, `purpose` | one line each: the index is what an Agent reads first |
| `status` | kebab-case, such as `production` |
| `capabilities`, `integration` | the paths of the two files, inside `catalog/` |

- **`capabilities.md`** says what the service offers and when to use it. Each capability is a
  list item that starts with a bold `CAP-n`: the Catalog consultation cites them, and a reuse
  that cites anything else fails its check
  ([The Catalog consultation](../how-it-works/artifact-checks.md#the-catalog-consultation)).
  Write "When to use" and "When not to use" as bullets: a rejection cites one.
- **`integration.md`** says how to call it: authentication, operations, commands and events
  with their exact field names, errors, idempotency, ordering, and how to test with mocks. The
  Architecture and Code Agents copy what they read here into Contracts and clients, so a field
  name that is wrong or missing here is wrong in the code. The slice's Retrospective found nine
  fields of a Contract that did not match an entry's `integration.md`, and its applied
  Improvement made Architecture read these files ([Retrospective of the slice][retro],
  DEP-F08 and DEP-I06).

**Check:** `npm run check` in the Reference repository for the index; the Delivery repository's
`checks / catalog-consultation` for every consultation of the entry.

**Worked example:** [`catalog/ledger-postings/`](https://github.com/aidlc-sandbox/reference/tree/v0.6.0/catalog/ledger-postings)
and the [Catalog index](https://github.com/aidlc-sandbox/reference/blob/v0.6.0/catalog/index.yaml).

## The Devkit

The libraries Target code uses, the scaffolders Target repositories are created from, and the
design system's static kit, each with a row in `devkit/index.yaml`: `id` (kebab-case), `kind`
(`library`, `scaffolder` or `static-kit`) and `path` (under `devkit/`). A `README.md` describes
each entry, how to use it, and every declared deviation from the Standards.

- **A scaffolder** is a template folder with a `rename.ts`, which provisioning runs as
  `node <path>/rename.ts --without-example <target id> <destination>` from the Reference
  repository at its pinned tag. The renamed template without its example must pass its own
  checks on its first commit: the Devkit's CI builds it that way. It must not write the
  Product's stubs, a Contract copy or agent configuration; provisioning adds the Contract of a
  service in `src/main/contracts/` and the copies an app consumes in `contracts/<provider>/`
  ([Provisioning the Target repositories](../how-it-works/repositories.md#provisioning-the-target-repositories)).
- **The template's example stays in the Devkit,** as the pattern a Code Agent follows.
- **The template carries the quality bar.** The Target's `devkit` check runs what the template's
  build runs: formatter, tests, coverage, and the static analysis, vulnerability scanning and
  image build the synthetic Devkit left out
  ([acceptance checklist](README.md#acceptance-checklist), item 6). What a Code Agent's build
  may run in its own run is on [Agents and Runtimes](../how-it-works/agents-and-runtimes.md#what-a-code-agents-build-can-run).
- **The static kit** draws the design system's tags in a design proposal's HTML mocks; its
  description says how a mock is written and what the kit reports.

**Check:** `npm run check` in the Reference repository for the index; the Devkit's own CI for
the templates, as the synthetic `devkit` workflow does.

**Worked example:** [`devkit/README.md`](https://github.com/aidlc-sandbox/reference/blob/v0.6.0/devkit/README.md),
the scaffolders [`service-template`](https://github.com/aidlc-sandbox/reference/tree/v0.6.0/devkit/service-template)
and [`app-template`](https://github.com/aidlc-sandbox/reference/tree/v0.6.0/devkit/app-template),
and the [Devkit index](https://github.com/aidlc-sandbox/reference/blob/v0.6.0/devkit/index.yaml).

## Portability

The real Standards, Catalog, Devkit and scaffolders replace the synthetic ones without touching
a Skill. In the corporate environment the Reference material belongs to its owners: an
Improvement to it is a proposal to them through their own review
([The Retrospective](../how-it-works/retrospective.md#portability)).

[slice]: ../../.scratch/release-1/issues/74-run-the-vertical-slice.md
[retro]: ../../.scratch/evaluation-stage/issues/08-the-retrospective-of-the-vertical-slice.md
