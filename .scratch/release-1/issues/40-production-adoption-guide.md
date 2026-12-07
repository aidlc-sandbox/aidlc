# Production adoption guide

Map: [Release 1 map](../map.md)
Type: grilling
Status: resolved
Blocked by: 39

## Question

What written guide does release 1 hand over so that Northwind Lending can take the product
from the sandbox to the corporate environment, and what does it contain?

The developer wants precise written instructions: a list of prerequisites, how to configure
Jira and GitHub, the workflow, the human Roles, and how to write the functional
specification, the Standards and the Catalog. Decide:

- **Boundary with Out of scope.** The map rules "Moving to the corporate environment" out of
  this effort. Whether the guide is only written in release 1 (from the Portability lines and
  what the slice verified) while the move itself stays out, or whether part of the move comes
  in.
- **Outline:** prerequisites (accounts, licences, Apps, tokens, runners), GitHub
  configuration (organization, teams per Role, Apps, environments, rulesets, the home,
  reference, delivery and target repositories), Jira configuration (project, issue types,
  workflow of `Review`, groups, Automation rule), the Runtime (`gh-aw` on Copilot, the
  checklist of ADR-0013), the people in each Role and what each does at its Gate, and how a
  Run is started and recovered.
- **Input formats.** How the functional specification is written to the format contract
  (ADR-0009), how Standards and their checks are written, how a Catalog entry and its index
  files are written, and how the Devkit is described. Whether these are examples, templates or
  a reference, and how the guide points to the synthetic inputs as worked examples.
- **Verified or not.** How the guide marks a step that only the corporate environment can
  verify (the "Unverified" items of the tickets).
- **Where it lives** and how it stays true, together with "Human documentation of the
  product".
- **What is cut for speed,** with a line in the [register of cuts](../cuts.md).

## Comments

**2026-12-06, added by the developer before `/to-spec`.** Known so far:

- Every ticket answer ends with a Portability line, and ADR-0013 holds the checklist that
  moves the Runtime to `gh-aw` on Copilot.
- The register of cuts marks the cuts that return by themselves in the corporate environment
  as **sandbox**.

**2026-12-06, from [Human documentation of the product](39-human-documentation-of-the-product.md).**
The Product documentation lives in `docs/how-it-works/`, with values only in its generated
`reference.md`; a root `README.md` links the adoption guide next to it. Its page `gate.md`
points here for each Role's duties at its Gate, so the guide owns those duties.

**2026-12-06, from [Enterprise roadmap from the cuts](41-enterprise-roadmap-from-the-cuts.md).**
The acceptance checklist gains three kinds of line: the Roadmap's eleven Early checks come
first, before the setup is invested in; each sandbox Blocker is a "verify the company's Devkit
brings it back" line; and one line reads "Accepted risks of the Roadmap signed". The invariant
that hides documents from Agents also covers `docs/roadmap.md`.

**2026-12-06, from the consistency review.** `writing-the-inputs.md` tells the authors of the
Standards that a rule on branch names must admit the product's branches, `aidlc/**`. A Work
item's branch is its identity ("Stage orchestration", ADR-0011), and the synthetic DEL-001
does not admit it.

## Answer

The Adoption guide is a folder of hand-written Markdown pages, `docs/adoption/`, in the home
repository. It tells Northwind Lending how to install and use the product in the corporate
environment. Release 1 only writes it; the move itself stays Out of scope. Decided with the
developer on 2026-12-06; nothing here was built. No new ADR: nothing in it is hard to reverse.
The glossary gains **Adoption guide**.

**Boundary**

- Release 1 writes the guide from the Portability lines of the tickets, the checklist of
  ADR-0013 and what the vertical slice verified. No step is carried out in the corporate
  environment.
- The guide says how to install what release 1 contains. Which cuts must be taken up before
  production is decided by "Enterprise roadmap from the cuts"; the guide's acceptance
  checklist links that roadmap's "before production" list.
- It describes only the corporate target state. The sandbox's adaptations (the admin bypass on
  the `main` ruleset, one person in every Role, Functional Expert on a mail alias,
  `functional-expert` holding only the Proxy reviewer) are not steps: one table, "What the
  sandbox did differently", lists them and links the **sandbox** lines of the
  [register of cuts](../cuts.md).

**Readers**

One guide in three parts: people who install it (GitHub organization and Jira site
administrators, DevOps), Role holders who decide at a Gate, and the authors of the inputs
(functional specification, Standards, Catalog, Devkit).

**Where it lives**

- `docs/adoption/` next to `docs/how-it-works/`, linked from the root `README.md` decided in
  "Human documentation of the product".
- Like the Product documentation, it never repeats a value from `product/` and links
  `reference.md` instead. It lives outside `product/`, and the invariant of the workflow `test`
  is extended: no file under `product/` links to or names `docs/adoption/`, so no Agent sees
  it.
- The mechanism stays in the Product documentation; the guide links it and says what to do.

**Pages**

| Page | Kind | Content |
| --- | --- | --- |
| `README.md` | Index | Reading order per reader, the three marks, the acceptance checklist, "What the sandbox did differently" |
| `prerequisites.md` | Procedure | GitHub Enterprise Cloud and Copilot licences (a seat for each Proxy reviewer), the Jira site with Automation, the machine accounts, the agent and provisioning Apps, every token with its scope and keeper, runners; a "who provides what" table (IT, DevOps, Jira administrator) |
| `github.md` | Procedure | Organization and Actions policy, a team per Role, installing the Apps, the environments `agent`, `jira`, `provisioning` and `gate` with their secrets, the home and reference repositories, generated rulesets and CODEOWNERS, delivery and target repositories created by provisioning, the baseline for private repositories |
| `jira.md` | Procedure | The project, the types `Review` and Epic, Story, Sub-task, the workflow of `Review` with its group condition and comment validator, groups, the Automation rule and its token, holders' account ids in the environment file, the plan's quota of rule runs |
| `runtime.md` | Procedure | ADR-0013's checklist as steps: `corporate.yaml` with every `null` value to decide, the Copilot token, generation and the drift check; models and effort on the Copilot plan |
| `roles.md` | Reference | Each Role's duties at its Gate (see below) |
| `operating-a-run.md` | Procedure | Preparing the inputs and checking the format contract, `docs/run.yaml`, the dispatch; a symptom-to-action table: a stopped Work item, no confirmation comment from Jira, a failed web request seen only in the rule's audit log, the usage limit reached, an open Gap |
| `writing-the-inputs.md` | Reference | For each kind of input, its rules, the command that checks them where one exists, and the file of the Reference repository (`aidlc-sandbox/reference`) that is its worked example |

**Procedures and marks**

- Installation pages are numbered procedures in order, and every step ends with a "done when"
  check a person can verify by hand. Roles and input formats are reference pages.
- Every step carries one mark: **Verified** (proven in the sandbox, linking the ticket or the
  Run that proved it), **Unverified** (expected but never proven, saying what would prove it)
  or **Corporate only** (no sandbox counterpart, such as Enterprise Cloud settings or the
  Copilot token).
- An acceptance checklist at the end of the guide collects every Unverified and Corporate only
  step. It is the first verification pass in the corporate environment and absorbs step 4 of
  ADR-0013's checklist.

**Roles at their Gates**

`roles.md` owns each Role's duties at its Gate, as "Human documentation of the product"
assigned. For each Role: who should hold it at Northwind Lending; which Gates it decides
(linking the Approval matrix in `reference.md`); where it decides (GitHub, or Jira when the
holder has no GitHub account); what it looks at (linking the per-Role checks of the pull
request body, never copying them); what Approve and Request changes mean (an approval accepts
the assumptions listed under Open questions); and its duties outside the Gate, such as DevOps
approving the manifest of Targets.

**Input formats**

Rules plus worked examples, no templates: the specification's format contract (ADR-0009), a
Standards file and its checks, a Catalog entry and its index files, the description of the
Devkit, each with its checking command where one exists and its counterpart in the Reference
repository, `aidlc-sandbox/reference`.

**When it is written and kept true**

- Written once, after the vertical slice, because only then are the Verified marks true. No
  draft exists before that.
- From then on, the same-pull-request rule in `CLAUDE.md` from "Human documentation of the
  product" covers it too: a pull request that changes `product/` or `.github/` updates the
  affected pages of the guide.
- The move to the corporate environment, when it happens, turns Unverified marks into
  Verified ones.

**Cut for speed** (also in the [register of cuts](../cuts.md))

| Cut | To take it up again |
| --- | --- |
| Templates for the inputs: only rules and the synthetic inputs as examples | One empty skeleton per kind of input in `docs/adoption/templates/`, checked by the same commands as the inputs. |
| A script that checks the corporate setup: "done when" checks are by hand | A dispatched workflow that compares teams, environments, Apps and the Jira workflow with the baseline in `product.yaml`, extending the drift check of public-repository settings. |
| Screenshots of the GitHub and Jira administration screens | Capture them during the first corporate setup and link them from `github.md` and `jira.md`. |
| A translated or non-technical version beyond the per-Role page | Translate `roles.md` first, then the rest as readers need it. |

**Portability:** the guide *is* the portability work: it describes the corporate environment
and marks what the sandbox could not prove. It moves with the home repository and renders the
same on GitHub Enterprise Cloud. The first corporate setup works through its acceptance
checklist, turns Unverified into Verified and corrects the steps that turned out wrong.
