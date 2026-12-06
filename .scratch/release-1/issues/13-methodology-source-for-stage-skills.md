# Methodology source for stage skills

Map: [Release 1 map](../map.md)
Type: grilling
Status: resolved
Blocked by: 03, 07

## Question

Where does the content of each stage's skill come from?

For each stage, decide whether its prompts and templates are written from scratch or adapted
from GitHub Spec Kit, Matt Pocock's skills, `github/awesome-copilot` or AWS AI-DLC (all
permissively licensed; see `docs/research/2026-11-29-platform-and-tooling.md`). Decide how
borrowed content is vendored and attributed, and what the experience of building this
repository with Pocock's skills says about the choice.

## Comments

**2026-11-29, from "Workflow stages and artifact flow".**

- Release 1 needs skills for five stages: Planning (Plan and epics), Architecture
  (architecture decisions and contracts), Stories (stories with tasks), Design (design
  proposals) and Code, the last for two kinds of target: a Java microservice and an Angular
  application.

**2026-11-30, from "Agent runtime portability".**

- Skills use only the `name` and `description` frontmatter fields; prompts, templates and checklists are plain Markdown referenced by path. Borrowed content must not rely on Claude-only behaviour (plugins, `permissionMode`, subagents, web and todo tools).

**2026-12-02, from "Spec ingestion and catalog consultation".**

- Reading rules that the stage skills must carry, whatever their source: Planning and
  Architecture read the whole specification; Stories, Design and Code read
  `docs/specification.index.md`, then the sections of the identifiers in the upstream `covers`,
  then every rule the index lists as citing one of them. The Architecture skill writes the
  catalog consultation: one architecture decision with an outcome (`reused`, `rejected`,
  `not-relevant`) for every catalog entry.
- Reference material is already selected by the workflow when the agent starts (ADR-0009), so
  a skill never tells an agent where to fetch it, only that it is in the reference folder.

**2026-12-06, from the consistency review.** Superseded by
[Reviewer experience on GitHub](35-reviewer-experience-on-github.md): an Open question is
answered by a line comment on its line. Only a "Request changes" review starts a Revision; a
comment starts nothing, and "Approve" accepts every assumption not answered.

## Answer

Product skills are written in our own words. The four sources are reading material, and text
is copied only where a template fits almost as it is. Every candidate in the sources either
holds a conversation (asks questions, waits for approval) or is driven by its own CLI and
scripts. Our agents run once, without interaction, must stay portable to Copilot and use our
vocabulary (Plan, `covers`, `DEP-E01-S03-T2`). The inventory of what each source offers, with
licenses and commits, is
[docs/research/2026-12-03-methodology-sources.md](../../../docs/research/2026-12-03-methodology-sources.md).
The glossary gains **Skill**.

**Principles**

- **Borrow by reading.** A skill is written from scratch with the sources open. A file is
  copied only when it fits almost unchanged. Heavily adapted text is no longer comparable with
  its upstream, so tracking upstream would cost and give nothing.
- **Skills hold method, never Northwind Lending's rules.** A skill never names a library, a
  version or a coding convention; it tells the agent to follow the Standards in its reference
  folder. Stack material such as awesome-copilot's Quarkus and JUnit skills is therefore left
  out: it would contradict the Standards as soon as they change, and the corporate Standards
  replace the synthetic ones.
- **One skill per kind of artifact, not per agent.** Templates and self-checks belong to the
  artifact, and a revision uses the same skill as the proposal. Rules common to every agent
  (identifiers, front matter, gap reports, the pull request body file, never committing) live
  in `product/AGENTS.md`, not in a skill. The body of an agent definition states the job
  (inputs, steps, what to deliver); the skill states the method and the artifact's form.

  | Agent | Skills |
  | --- | --- |
  | `planning` | `plan-and-epics` |
  | `architecture` | `architecture-decision`, `contract` |
  | `stories` | `story-with-tasks` |
  | `design` | `design-proposal` |
  | `code-service` | `code-service`, `test-first` |
  | `code-app` | `code-app`, `test-first` |

- **Shape of a skill.** `product/skills/<skill>/` holds `SKILL.md` (the steps), a template of
  the artifact and a self-check the agent walks before it writes the pull request body. What a
  script checks (coverage, catalog consultation, traceability) the self-check delegates to
  `product/scripts/` and does not repeat. This is the shape that worked with Pocock's skills
  (a format file beside the steps) plus Spec Kit's `analyze` consistency check, moved before
  the gate.

**What building this repository with Pocock's skills says**

- The skills that worked best here (grilling, wayfinder, prototype) are interactive and do not
  transfer: a product agent cannot ask. Where it would have asked, it writes a marked
  **assumption** in the artifact and lists it under "Open questions" in the pull request body.
  The reviewer answers with a review comment, which starts a revision. This is Spec Kit's
  `[NEEDS CLARIFICATION]` moved into the gate.
- Their shape transfers: short skills, a separate format file, vocabulary taken from the
  glossary.
- No dev skill is copied into `product/` as it is. ADR-0006 already keeps them away from
  agents at run time; this keeps them out as a source too.
- Product skills are written with the dev skill `writing-for-agents`.

**Source per skill**

| Skill | Written from | Left out, and why |
| --- | --- | --- |
| `plan-and-epics` | Pocock `to-tickets`: epics are vertical slices, each carrying working behaviour across every target it needs, never a layer. AI-DLC `units-generation`: dependency rules (unique names, no cycles, depend only on declared epics). `covers` and order are ours | awesome-copilot `breakdown-epic-pm` and `breakdown-plan`: KPIs, business value, estimates |
| `architecture-decision` | Pocock `ADR-FORMAT.md` (the format of this repository's ADRs) plus our front matter (`id`, `covers`, `targets`, `reuses`). The catalog consultation template is new: one row per catalog entry with outcome and reason | AI-DLC and awesome-copilot ADR formats: heavier to review. No source has a catalog consultation |
| `contract` | AI-DLC `contract-design`: a table of boundaries plus OpenAPI 3.1 for operations and AsyncAPI 3.0 for events, the format already fixed. MIT-0, so useful parts may be copied | Spec Kit `plan` phase 1: five bullet points, no template |
| `story-with-tasks` | Spec Kit `spec-template.md` story block: Given/When/Then acceptance criteria. AI-DLC `user-story-patterns`: INVEST and splitting patterns. The Task line is ours: identifier, one target, the contract operations or components it touches, **no file paths** | Spec Kit's file paths on tasks: for a new target the files do not exist yet, and paths go stale before review ends |
| `design-proposal` | AI-DLC `refined-mockups` (mockups per screen, interactions, mapping to the design system) and `component-spec-template` (states, inputs and outputs, responsive behaviour), reworded for Angular | AI-DLC's WCAG and UX guides: accessibility is in the frontend Standards (`FAC-nnn`). awesome-copilot's design skills need MCP or a browser |
| `test-first` | Pocock `tdd`: red-green loop, rules on tests and mocks. "Confirm seams with the user" becomes "the seams are the contract operations and the story's acceptance criteria". Examples rewritten without a language | awesome-copilot `tdd-red/green/refactor`: three agents |
| `code-service`, `code-app` | Our own, method only: read the story and its Tasks for this target, work in the skeleton provisioning already committed, run the definition's commands. Before the pull request body, a self-review on the two axes of Pocock's `code-review` (Standards and Spec), without its subagents. A few rules from AI-DLC `code-generation` (never weaken a quality target to pass, `data-testid` on UI elements) | Pocock `implement` (commits), Spec Kit `implement` (asks), awesome-copilot Quarkus and JUnit material (stack rules). No source has Angular content |

What counts as good enough code (coverage, contract conformance, catalog reuse) stays with
"Code stage quality bar". How a design proposal shows screens in a pull request stays with
"Design proposal form".

**Provenance**

- `product/skills/PROVENANCE.md` has one row per skill: the sources read (repository, path,
  the commit in the research file) and whether text was copied or only used as inspiration.
- MIT's condition applies to "copies or substantial portions". The copyright notice of an MIT
  source goes into `product/skills/licenses/` only when text from it is copied. AI-DLC is
  MIT-0 and needs no notice, but it is listed all the same.
- Sources stay at the commits read on 2026-12-03. There is no duty to follow upstream, because
  the text is ours. awesome-copilot has folder-level licenses (`skills/anti-ui-slop/` is
  Apache-2.0), so a folder's license is checked before anything is copied from it.

**Cut for speed or left open**

- Writing the skills is build work, done with release 1, not a ticket.
- No ADR: the skills are cheap to rewrite, so the choice is easy to reverse.
- Whether a self-check catches enough before the gate is measured by the first-pass approval
  rate ("Measuring the success criteria").

**Portability**

- Skills, templates and self-checks are plain Markdown with only `name` and `description` in
  their front matter, so they move unchanged. Copilot loads `SKILL.md` natively.
- No skill depends on the runtime; commands come from the agent definition, which the adapter
  translates.
- In the corporate environment the real Standards replace the synthetic ones without touching a
  skill, because skills hold no rules.
- `product/skills/PROVENANCE.md` and the licenses folder go with the product. Before the
  company adopts the product, its legal review should read them.
