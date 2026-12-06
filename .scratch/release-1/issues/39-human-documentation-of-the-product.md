# Human documentation of the product

Map: [Release 1 map](../map.md)
Type: grilling
Status: resolved

## Question

What is the documentation of Northwind AI-SDLC written for the people who build and run it,
and never read by an Agent, and how does it stay true without becoming a second source of
truth?

The developer wants it to make the whole mechanism of the product clear (Stages, Gates,
"next work", Revisions and Amendments, the path from Jira, the Runtime adapters, guardrails),
with many visual parts: flow diagrams and sequence diagrams. Decide:

- **Audience and boundary.** Who reads it (the product's developers, Role holders, DevOps), and
  what keeps it out of every Agent's view. Product Agents see only `product/` and the
  Reference material they are entitled to (ADR-0009, ADR-0010); the dev tooling is another
  question.
- **Where it lives** and how it is organised: a folder of the home repository, its index, and
  its relation to `docs/brief.md`, `docs/adr/`, `GLOSSARY.md` and the research files.
- **Single source of truth.** What the documentation explains and what it only points to.
  Which parts are generated from `product/` (the Approval matrix, the Stages, the Agent
  definitions' models and limits) and checked by the workflow `test` (ADR-0017), and which
  are written by hand.
- **Visual form.** The diagram notation (Mermaid in Markdown renders on GitHub and is
  versioned), which diagrams are required (the five Stages, the Gate loop, a Revision, an
  Amendment, the path from Jira, cross-repository calls), and whether any is generated.
- **When it is written and kept current:** with the build, after the vertical slice, and the
  rule that a change to the product changes its documentation in the same pull request.
- **What is cut for speed,** with a line in the [register of cuts](../cuts.md).

## Comments

**2026-12-06, added by the developer before `/to-spec`.** Known so far:

- The developer asked for this documentation as a release 1 deliverable, aimed exclusively at
  humans, so that the product configuration stays the single source of truth for Agents.
- The ADRs and the ticket answers hold the reasons; this documentation holds the mechanism
  as built.

## Answer

The Product documentation is a folder of hand-written Markdown pages with Mermaid diagrams,
plus one generated reference page, in `docs/how-it-works/` of the home repository. It explains
the mechanism as built; the Product configuration, the code and the ADRs stay the sources.
Decided with the developer on 2026-12-06; nothing here was built. No new ADR: nothing in it is
hard to reverse. The glossary gains **Product documentation**.

**Audience and boundary**

- Written for the people who build the product (today the developer and the dev tooling
  sessions) and the people who run it (DevOps, whoever starts and recovers a Run). Role
  holders get one page, "What happens at a Gate", which shows the loop from the reviewer's
  side and points to "Production adoption guide" for each Role's duties at its Gate. The pull
  request body and the Review issue's info panel already explain themselves.
- No Agent reads it. It lives outside `product/`, and an Agent sees `product/` only through a
  sparse checkout that lists what to include (ADR-0010), plus the Reference material it is
  entitled to (ADR-0009).
- A new invariant in the workflow `test` (ADR-0017): no file under `product/` links to or
  names `docs/how-it-works/`, so a Skill or Agent definition cannot point an Agent at it.
- Dev tooling sessions are not Agents and may read it, but it is not their source: `CLAUDE.md`
  does not list it among the files to read first.

**Where it lives**

- `docs/how-it-works/`, with `README.md` as index (GitHub shows it when the folder is opened).
- `docs/brief.md` stays frozen history and is not updated.
- `docs/adr/` holds the why; the documentation holds the how and links the ADR of every
  mechanism it explains.
- `GLOSSARY.md` stays the only definition of terms: the documentation uses and links them and
  never defines them again.
- `docs/research/` is evidence, cited only where a page needs it.
- A minimal `README.md` at the repository root (there is none today, and the repository is
  public): one paragraph on what Northwind AI-SDLC is, and links to the Product
  documentation, the production adoption guide, the enterprise roadmap, the ADRs and the
  glossary.

**Pages**

| Page | Content | Diagrams |
| --- | --- | --- |
| `README.md` | Index, one-paragraph overview, reading order | |
| `overview.md` | Run, the five Stages, Artifacts, Roles and Gates | 1 |
| `repositories.md` | Home, reference, delivery and target repositories; stubs and the reusable workflow; the Apps and the Proxy reviewer; environments `agent`, `jira`, `provisioning`, `gate` | 6 |
| `run-and-next-work.md` | Starting a Run (format contract, specification index, provisioning), "next work" on push and dispatch, branches as identity and claim, `docs/run.yaml`, a stopped Work item, recovery | 2, 7 |
| `gate.md` | "What happens at a Gate": the pull request body, Open questions, Approve and Request changes, a Revision | 3 |
| `amendments.md` | Gaps, Amendments, Clarifications | 4 |
| `jira.md` | The Review issue, the path from Jira and its checks, the Jira mirror | 5 |
| `agents-and-runtimes.md` | Agent definitions, Skills, selection of Reference material, the two Runtime adapters, model and effort, the Agent record | 8 |
| `guardrails-and-audit.md` | What limits an Agent, transcripts, retention | |
| `measuring.md` | The `report` workflow and the five success criteria | |
| `testing.md` | How the product is tested (ADR-0017) | |
| `reference.md` | Generated, see below | |

**Single source of truth**

- `reference.md` is generated entirely from `product/` by a small TypeScript generator (pure
  core, as ADR-0017): the Approval matrix; each Stage with its Agent definition and every field
  (model, effort, `timeout`, `max_turns`, `reads`, `writes`, Skills); `revision_limit` and the
  other settings of `product.yaml`; the Role-to-team mapping of both environment files,
  sandbox and corporate. It is committed, and the workflow `test` fails when it differs from
  what the generator produces, like the drift check of the `gh-aw` workflows.
- Hand-written pages never repeat a value from `product/`; they link `reference.md`. The only
  generated text is that one file, so there are no markers inside hand-written pages.

**Visual form**

- Mermaid in Markdown, rendered by GitHub and versioned with the text. All diagrams are
  hand-written; none is generated, because they show the mechanism, which changes only with
  the code.
- Eight required diagrams:
  1. flowchart of the five Stages with their Gates and owners;
  2. sequence of the Gate loop: dispatch, the Agent's job, pull request, review, merge, push to
     `main`, "next work";
  3. sequence of a Revision;
  4. sequence of an Amendment started by a Gap;
  5. sequence of the path from Jira: transition, Automation rule, workflow `review`, the Proxy
     reviewer's review, confirmation comment;
  6. flowchart of the repositories (home, reference, delivery, target) with stubs, reusable
     workflow, Apps and environments;
  7. state diagram of a Work item: branch, draft, ready, changes requested, stopped, merged;
  8. flowchart of the Runtime adapters: Agent definition to CLI flags, or to a generated
     `gh-aw` workflow.
- The Jira mirror, guardrails and the `report` get text and tables only.

**When it is written and kept current**

- Written with the build: every pull request that builds a mechanism writes or updates its
  page. After the vertical slice, one pass corrects every page against what the Run showed.
- The rule "a change to `product/` or `.github/` changes the Product documentation in the same
  pull request" goes into `CLAUDE.md`, since the dev tooling sessions build the product.
- Only `reference.md` is enforced by the workflow `test`. The rest is a discipline.

**Cut for speed** (also in the [register of cuts](../cuts.md))

| Cut | To take it up again |
| --- | --- |
| A documentation site: only GitHub renders the pages | A static site generator over the same folder, published from the home repository. |
| A check that a pull request changing `product/` or `.github/` updates its page | A table from paths to pages and a check in the workflow `test` that fails when a mapped path changes without its page. |
| Screenshots of the GitHub and Jira screens | Capture them during the vertical slice and link them from `gate.md` and `jira.md`. |
| Generated diagrams: the Stage flowchart can drift from `product.yaml` | Generate it into `reference.md` from the Stages and the Approval matrix. |

**Portability:** the documentation moves with the home repository and renders the same on
GitHub Enterprise Cloud. `reference.md` already shows the corporate environment file next to
the sandbox one. Pages that describe the Claude Code adapter as the running Runtime, and the
sandbox's single-person Roles, are rewritten when the Runtime moves to `gh-aw` on Copilot; the
same-pull-request rule covers it, since the move changes `product/`.
