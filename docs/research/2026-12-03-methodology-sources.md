# Methodology sources for stage skills: inventory

Date: 2026-12-03. Input for the decision "Methodology source for stage skills"
(`.scratch/release-1/issues/13-methodology-source-for-stage-skills.md`). Facts only; the
decision is in that ticket. The commits below are the ones `product/skills/PROVENANCE.md` cites.

## Sources read

| Source | Commit read | Repo license (as read) |
|---|---|---|
| Matt Pocock's skills, vendored at `.claude/skills/` | `255351f0a1d3a3a1b6fcf87200c1110f5e8c5777` (vendored copy). Upstream `main` is now `793bb190af8077b579b3d0e1b6dcfc5f41c21f6f`, 7 commits ahead; of the files below, `domain-modeling/ADR-FORMAT.md`, `code-review/SKILL.md` and `implement/SKILL.md` changed upstream | MIT, "Copyright (c) 2026 Matt Pocock" |
| GitHub Spec Kit, `github/spec-kit` | `451edb8cbf4cb12cb2971b4de9a0c316ff1d22c9` | MIT, "Copyright GitHub, Inc." One extra LICENSE in `extensions/template/` |
| `github/awesome-copilot` | `248b8a4c2574212218cf6b219c9d8c6eca1eefca` | MIT, "Copyright GitHub, Inc." 19 extra LICENSE files in sub-folders (e.g. `skills/anti-ui-slop/` is Apache-2.0); none of the candidates below except `anti-ui-slop` has one |
| AWS AI-DLC, `awslabs/aidlc-workflows` | `444b5c5da83cad7d3078f97b3d459ce522147c6d` (release 2.11.5) | MIT-0 ("MIT No Attribution"), "Copyright Amazon.com, Inc. or its affiliates". No per-file license headers in `core/` |

Read as shallow clones (remote repos) and local files (Pocock). Line counts are `wc -l` at those
commits.

Notes:

- AI-DLC's default branch is no longer the rule-file layout (`aidlc-rules/...`). Version 2 puts
  stage prompts in `core/aidlc-common/stages/<phase>/<stage>.md`, run by its own engine (`aidlc`
  CLI, `{{INVOKE}} engine orchestrate ...`), with per-agent reference in `core/knowledge/`.
- Many awesome-copilot "skills" are converted prompt files. They still use `${input:Name}`
  variables, which are a Copilot prompt-file feature.
- Legend for the "Mode" column: **interactive** = the file tells the agent to ask the user,
  wait for answers or get confirmation; **single-pass** = it can produce its output from inputs
  alone; **reference** = rules or a template with no steps.

## Cross-cutting (applies to how every stage skill is written)

| Candidate | Source, path | Lines | Produces | Mode | Breaks in our setting | Fit |
|---|---|---|---|---|---|---|
| writing-for-agents | Pocock, `.claude/skills/writing-for-agents/SKILL.md` + `SKILL-MECHANICS.md` | 81 + 22 | Guidance for writing skills and agent instructions | reference | Nothing. It is guidance for writing skills, not content to put in one | Good as a guide for writing every stage skill; nothing to copy into a product skill |
| Spec Kit `analyze` command | Spec Kit, `templates/commands/analyze.md` | 275 | Read-only check that spec, plan and tasks agree | interactive at the end ("Would you like me to suggest remediation…") | Shell scripts (`scripts:` frontmatter), `.specify/` paths, extension hooks | Its consistency check could become a self-check step before the agent writes the PR body; it needs heavy rewriting |
| AI-DLC traceability shape | AI-DLC, e.g. `core/aidlc-common/stages/inception/user-stories.md` (Step 8) | (inside 230) | `traceability.json`: each upstream id marked `OK` / `Deferred` / `N/A` / `GAP` with a target | engine-driven | `{{INVOKE}} engine sensor-traceability` writes it | Useful as a pattern for our `covers` links. The engine command itself does not transfer |

## 1. Planning (Plan and epics)

| Candidate | Source, path | Lines | Produces | Mode | Breaks in our setting | Fit |
|---|---|---|---|---|---|---|
| to-tickets | Pocock, `.claude/skills/to-tickets/SKILL.md` | 105 | Vertical-slice tickets with blocking edges, one file each | interactive (step 4 "Quiz the user… Iterate until the user approves") | `disable-model-invocation` (Claude-only frontmatter); `/setup-matt-pocock-skills` tracker config; publishes to a tracker | Close in shape: slices plus dependencies is what our Plan records. Needs the quiz step removed and the output pointed at Plan and epic files |
| breakdown-epic-pm | awesome-copilot, `skills/breakdown-epic-pm/SKILL.md` | 58 | Epic PRD (goal, personas, journeys, functional and non-functional requirements, KPIs, out of scope, business value) | interactive ("ask clarifying questions") | Fixed output path `/docs/ways-of-work/plan/...`; SaaS product-manager persona | Partial: one epic at a time from an idea, not a bounded context's spec split into epics; no order, dependencies or `covers`. KPIs and business value are outside our Plan, which has no estimates |
| breakdown-plan | awesome-copilot, `skills/breakdown-plan/SKILL.md` | 509 | Epic > Feature > Story/Enabler > Test issue hierarchy with labels, estimates, Kanban | single-pass, but aimed at creating GitHub issues and projects | GitHub Projects/issue automation; story points and estimates | Poor: tracker automation and estimates go against "no estimates or dates" |
| Spec Kit `tasks` command and template | Spec Kit, `templates/commands/tasks.md`, `templates/tasks-template.md` | 224 + 252 | Phased `tasks.md` with dependency graph | single-pass apart from hooks | Setup shell scripts, `.specify/extensions.yml` hooks, `handoffs:` frontmatter | Poor for Planning: one feature broken into tasks, with no epic level |
| units-generation | AI-DLC, `core/aidlc-common/stages/inception/units-generation.md` | 202 | Units of work, a dependency graph with no cycles (YAML edge block), story-to-unit map, traceability | interactive (plan with `[Answer]:` questions; plan approval) | `aidlc` engine calls, record directory layout, `{{HARNESS_DIR}}` | Good fit for the content: the YAML edge-block rules (unique names, no cycles, dependencies on declared units only) map well onto Plan order and dependencies. The question/approval flow and the engine must be removed |
| delivery-planning | AI-DLC, `core/aidlc-common/stages/inception/delivery-planning.md` | 291 | Bolt plan, team allocation, sequencing rationale (WSJF), external dependency map | interactive | Engine; Bolt and mob vocabulary | Poor: scheduling and staffing are outside our Plan |
| spec-kit-epic (community, not GitHub's) | `pmckeown/spec-kit-epic` @ `0c5e76f677f3676ba315f4f9d688c89ee15ce753`, `commands/speckit.epic.plan.md` | 230 | Epic split into features with gates, dependency edges and milestones (`epic.yml`) | interactive (asks for the integration target and other input) | Spec Kit extension runtime, `__SPECKIT_COMMAND_*__` placeholders | Close in idea (an epic split into ordered features with a decision ledger). Third-party, 5 stars; only this file was read: **unverified** beyond it |

## 2. Architecture (architecture decisions, catalog consultation, contracts)

| Candidate | Source, path | Lines | Produces | Mode | Breaks in our setting | Fit |
|---|---|---|---|---|---|---|
| ADR-FORMAT | Pocock, `.claude/skills/domain-modeling/ADR-FORMAT.md` | 47 | Minimal ADR template plus "when to write one" criteria | reference | Nothing (`domain-modeling/SKILL.md` around it is interactive) | Good for the template, and it matches this repo's own ADRs. The catalog consultation (an outcome for every entry) has no equivalent here |
| create-architectural-decision-record | awesome-copilot, `skills/create-architectural-decision-record/SKILL.md` | 97 | Detailed ADR (front matter, coded POS-/NEG-/ALT-/IMP- bullets) | interactive (asks for missing inputs) | `${input:...}` variables (Copilot prompt syntax); fixed `/docs/adr/adr-NNNN-` naming | Usable template once the input-asking is removed; heavier than our ADR style |
| adr-generator agent | awesome-copilot, `agents/adr-generator.agent.md` | 224 | Same ADR format as above, as an agent | interactive ("ask the user") | Copilot agent file (no `tools:` here, but `name` is a display name) | Same as above; repeats the skill |
| adr-template | AI-DLC, `core/knowledge/aidlc-architect-agent/adr-template.md` | 146 | ADR template (Status, Date, Context, Decision, Consequences +/-/neutral, Alternatives with pros and cons) plus when to write one, lifecycle, index | reference | None (plain Markdown) | Good, single-pass reference; standard Nygard-style |
| domain-design | AI-DLC, `core/aidlc-common/stages/inception/domain-design.md` | 220 | `components.md` (YAML component catalogue with dependencies, entity ownership, external dependencies, Mermaid view) plus `decisions.md` ADR log | interactive (questions; boundary options chosen "at the gate") | Engine calls; AWS-platform support agent | Good fit for the content: the well-formedness rules (each entity has one owner, dependencies symmetric and without cycles) suit choosing Targets. The questions must be removed |
| contract-design | AI-DLC, `core/aidlc-common/stages/inception/contract-design.md` | 124 | `contract-summary.md`: a table of boundaries, an OpenAPI or AsyncAPI YAML block per contract, ownership rules, open questions | interactive (plan questions) | Engine; it reads units-generation outputs | **Closest match for the Contract** (operations as OpenAPI, events as AsyncAPI, both in one artifact). The questions and the engine must be removed |
| api-design-guide | AI-DLC, `core/knowledge/aidlc-developer-agent/api-design-guide.md` | 82 | REST naming, status codes, error format, pagination, versioning, OpenAPI/AsyncAPI | reference | None | Overlaps with Northwind's integration standards, which come from reference material |
| Spec Kit `plan` command, Phase 1 | Spec Kit, `templates/commands/plan.md` (Phase 1: data-model, contracts, quickstart) | 170 | `data-model.md`, `contracts/`, `quickstart.md`, `research.md` | mostly single-pass; Phase 0 sends out "research agents" | Setup shell script, extension hooks, `handoffs:` frontmatter, subagents for research, constitution gate | Weak: the contract instructions are 5 bullet points. **There is no data-model or contracts template file in `templates/` at this commit** |
| Spec Kit `plan-template.md` | Spec Kit, `templates/plan-template.md` | 113 | Technical context, constitution check, project structure, complexity tracking | reference | `__SPECKIT_COMMAND_PLAN__` placeholders | Weak: it is a per-feature implementation plan, not ADRs |
| breakdown-epic-arch | awesome-copilot, `skills/breakdown-epic-arch/SKILL.md` | 66 | Epic architecture spec (Mermaid diagram, enablers, stack, T-shirt size) | single-pass | Hard-coded stack (TypeScript/Next.js, tRPC, Turborepo, Stack Auth) | Poor: the stack is baked in, and it includes an estimate |
| api-architect agent | awesome-copilot, `agents/api-architect.agent.md` | 41 | Guidance plus working code for API clients | interactive ("mentor the engineer") | Copilot agent | Poor |

Catalog consultation: **no source has an equivalent** (a recorded outcome reused / rejected /
not-relevant for every entry of a reuse catalog). The nearest are AI-DLC `domain-design`
`external_dependencies` and the "Alternatives Rejected" note.

## 3. Stories (stories with Tasks and acceptance criteria)

| Candidate | Source, path | Lines | Produces | Mode | Breaks in our setting | Fit |
|---|---|---|---|---|---|---|
| to-tickets local ticket template | Pocock, `.claude/skills/to-tickets/SKILL.md` (template block) | (inside 105) | Ticket: what to build, blocked by, acceptance-criteria checkboxes | interactive for the whole skill; the template itself is reference | As for Planning | Small and close to a story with acceptance criteria. It has no Task-to-Target field |
| to-spec template | Pocock, `.claude/skills/to-spec/SKILL.md` | 75 | Spec: problem, solution, long list of user stories, implementation and testing decisions, out of scope | mostly single-pass ("Do NOT interview"), but step 2 says "Check with the user" | `disable-model-invocation`; tracker publishing | Partial: user-story format and the "no file paths" rule; works at spec level, not per story |
| Spec Kit `spec-template.md` | Spec Kit, `templates/spec-template.md` | 131 | Prioritized user stories with independent test, Given/When/Then acceptance scenarios, FR-ids, entities, success criteria | reference (the `specify` command around it is interactive, up to 3 clarification questions) | `$ARGUMENTS`; branch naming | Good for the story block and its Given/When/Then acceptance criteria; the spec-level sections do not apply |
| Spec Kit `tasks-template.md` and the format rules in `tasks.md` | Spec Kit, `templates/tasks-template.md`, `templates/commands/tasks.md` | 252 + 224 | `- [ ] T001 [P] [US1] Description with file path` checklist, grouped by story | single-pass apart from hooks | Setup scripts, hooks, `handoffs:` | Partial: the task id and story label format is reusable; "exact file path" conflicts with tasks that name a Target and with the "no file paths" rule in other sources |
| user-stories | AI-DLC, `core/aidlc-common/stages/inception/user-stories.md` | 230 | `stories.md` (`US{g}.{s}` ids, `AC{g}.{s}.{n}` criteria, MoSCoW, dependencies, INVEST notes), personas, traceability | interactive (questions; a mob of subagents; approval gate) | Engine; subagent dispatch for the mob; contribution files | The id scheme and traceability are useful; the flow does not transfer |
| user-story-patterns | AI-DLC, `core/knowledge/aidlc-product-agent/user-story-patterns.md` | 123 | INVEST, story-splitting patterns, acceptance-criteria guidance | reference | None | Good plain reference |
| breakdown-feature-prd | awesome-copilot, `skills/breakdown-feature-prd/SKILL.md` | 61 | Feature PRD with user stories and acceptance criteria (checklist or Given/When/Then) | interactive ("ask clarifying questions") | Fixed output path | Partial; works at PRD level |
| breakdown-plan User Story template | awesome-copilot, `skills/breakdown-plan/SKILL.md` (lines 186–230) | (inside 509) | Story issue: statement, acceptance criteria, technical tasks, dependencies, definition of done, estimate | reference block | Issue numbers, labels, story points | Its "Technical Tasks" list under a story matches our shape; estimates and labels must go |

None of the sources has "each Task names one Target".

## 4. Design (UI design proposal for an epic, Angular 19, design system given)

| Candidate | Source, path | Lines | Produces | Mode | Breaks in our setting | Fit |
|---|---|---|---|---|---|---|
| refined-mockups | AI-DLC, `core/aidlc-common/stages/inception/refined-mockups.md` | 108 | Mockups for each story or screen, interaction spec, design-system mapping, responsive spec, accessibility checklist | interactive (questions) | Engine; `{{HARNESS_DIR}}` path | **Closest stage-level match.** The generation step is only 3 lines; the substance is in the knowledge files below |
| rough-mockups | AI-DLC, `core/aidlc-common/stages/ideation/rough-mockups.md` | 100 | Low-fidelity wireframes (ASCII or structured text), user flow, information architecture, one accessibility note per screen | interactive | Engine | Partial: wireframes as text suit a PR-reviewed Markdown artifact |
| component-spec-template | AI-DLC, `core/knowledge/aidlc-design-agent/component-spec-template.md` | 61 | Per-component table: states, props/inputs, responsive behaviour, accessibility, usage | reference | Usage example is in JSX-like syntax | Good, plain template; needs Angular wording (inputs/outputs) and a mapping to the design system |
| ux-guide, wireframing-guide, interaction-design-patterns, accessibility-wcag | AI-DLC, `core/knowledge/aidlc-design-agent/*.md` | 139, 109, 146, 120 | Nielsen heuristics, WCAG 2.1 AA, form/table/navigation patterns, wireframe fidelity | reference | Mentions Figma/Balsamiq as tools (text only) | Usable as a checklist; may overlap with Northwind's frontend Standards |
| prototype, UI branch | Pocock, `.claude/skills/prototype/UI.md` | 112 | Several radically different UI variants on one route behind `?variant=`, with a floating switcher | interactive (user flips variants in a browser) | Running dev server; human picks; throwaway branch | Its "radically different variants" idea could feed a proposal, but its output is running code, not a reviewable design artifact |
| se-ux-ui-designer agent | awesome-copilot, `agents/se-ux-ui-designer.agent.md` | 296 | JTBD analysis, journey maps, Figma-ready flow descriptions, accessibility checklist | interactive ("Always Ask About Users First") | Copilot `tools:` and `model: GPT-5` frontmatter; `web/fetch` | Poor: UX research, not a UI proposal; the accessibility checklist section is reusable |
| a11y instructions | awesome-copilot, `instructions/a11y.instructions.md` | 731 | WCAG 2.2 AA rules, anti-patterns | reference | `applyTo:` (Copilot-only frontmatter) | Reference only; long |
| penpot-uiux-design, web-design-reviewer, premium-frontend-ui, anti-ui-slop | awesome-copilot, `skills/...` | 1705 total, 370, 113, 426 total | Penpot designs over MCP; screenshot review; "award-level" visual styling; design-quality router | mixed | Penpot needs MCP; web-design-reviewer needs browser automation; anti-ui-slop is **Apache-2.0** with a NOTICE file | Not usable: MCP and browser are excluded, and their style goals do not suit an enterprise design system |
| spec-kit-extension-wireframe (community) | `TortoiseWolfe/spec-kit-extension-wireframe` @ `7c5051d5b6d82549214564a762f0da44449a3d27`, `commands/generate.md` | (10570 bytes) | SVG wireframes from `spec.md`, light/dark themes | single-pass (from first 40 lines) | Spec Kit extension runtime; its own SVG theme templates and viewer | Possible idea (SVG wireframes in a PR); only the opening of the file was read: **unverified** |

Summary for Design: no source writes a "design proposal for an epic against a given design
system" in one pass. AI-DLC has the most material (stage outline plus design knowledge files),
but its stage files are short and interactive. Spec Kit core has nothing for UI design.

## 5. Code (`code-service`: Java 21 / Quarkus / Maven; `code-app`: Angular 19)

| Candidate | Source, path | Lines | Produces | Mode | Breaks in our setting | Fit |
|---|---|---|---|---|---|---|
| tdd | Pocock, `.claude/skills/tdd/SKILL.md` + `tests.md` + `mocking.md` | 38 + 77 + 59 | Red-green loop rules, good/bad tests, mocking rules | interactive ("confirm [seams] with the user… No test is written at an unconfirmed seam") | Calls the `codebase-design` skill via the Skill tool; TypeScript examples | Good for the method; the seam confirmation must become "seams come from the Contract and the acceptance criteria". Examples are not Java |
| implement | Pocock, `.claude/skills/implement/SKILL.md` | 17 | Run tdd, then code-review, then commit | partly interactive ("If ambiguous, ask") | Skill tool calls; **commits** (our agents never commit); `disable-model-invocation` | Poor: mostly orchestration that conflicts with ADR-0006 |
| code-review | Pocock, `.claude/skills/code-review/SKILL.md` | 89 | Two-axis review (Standards and Spec) plus Fowler smell baseline | single-pass, but asks for a fixed point if none is given | **Two parallel subagents** | The smell baseline and the two-axis idea could become a self-check list; the subagent structure does not transfer |
| codebase-design | Pocock, `.claude/skills/codebase-design/SKILL.md` (+ DEEPENING, DESIGN-IT-TWICE) | 114 (+37, 44) | Deep-module vocabulary | reference (DESIGN-IT-TWICE uses subagents) | DESIGN-IT-TWICE subagents | Optional background; overlaps with Northwind coding Standards |
| Spec Kit `implement` command | Spec Kit, `templates/commands/implement.md` | 222 | Runs tasks.md phase by phase and ticks tasks off | interactive (stops and asks when checklists are incomplete) | Shell scripts, hooks, checklists folder | Poor |
| code-generation | AI-DLC, `core/aidlc-common/stages/construction/code-generation.md` | 650 | Code-generation plan, code, unit-test instructions, code summary, source manifest | interactive (plan approval step) | Engine (8 calls), subagent reviewer, record layout | A few critical rules transfer (never weaken quality targets to pass; modify in place; `data-testid` on UI). Most of the file is engine flow |
| code-generation-guide, testing-guide | AI-DLC, `core/knowledge/aidlc-developer-agent/code-generation-guide.md`, `core/knowledge/aidlc-quality-agent/testing-guide.md` | 148, 171 | Pattern selection, web API and database checklists, brownfield rules, test pyramid, quality gates | reference | None | Generic; likely duplicates Northwind's Standards |
| quarkus instructions | awesome-copilot, `instructions/quarkus.instructions.md` | 52 | Quarkus conventions (extensions, CDI, REST, Panache, Flyway, OIDC, testing) | reference | `applyTo:` (Copilot-only frontmatter); points to code.quarkus.io | Good content for `code-service`, but it is stack *standards*. Under our rules that belongs in reference material, not in a skill |
| quarkus-application-development, quarkus-dev-services-and-testing, create-quarkus-project | awesome-copilot, `skills/...` | 386 total, 82, 252 total | Quarkus coding, tests, scaffolding | mostly single-pass; rule 3 "Ask the user before adding Kafka, OIDC…" | Quarkus CLI and `./mvnw quarkus:dev` (needs a JVM in the runner); asks before adding infrastructure | Good, verified on Quarkus 3.40/3.27 with Java 21. Same issue: it is stack knowledge, which the Devkit and Standards should own |
| java-junit (+ java-junit5-assertions instructions) | awesome-copilot, `skills/java-junit/` (86 + 298 refs), `instructions/java-junit5-assertions.instructions.md` (167) | 384 + 167 | JUnit 5/6, AssertJ, Mockito conventions | reference; asks before changing production behaviour | `applyTo:` on the instructions file | Same as above |
| tdd-red / tdd-green / tdd-refactor agents | awesome-copilot, `agents/tdd-*.agent.md` | 68, 60, 94 | Test-first phases from a GitHub issue | single-pass for each phase | Copilot `tools:` lists (`github/*`, `execute/*`); three separate agents | Poor: split across three agents |
| Angular 19 | — | — | — | — | — | **No source has Angular-specific prompts or instructions.** awesome-copilot has only an Electron/Angular agent (`agents/electron-angular-native.agent.md`, not relevant) and passing mentions. `code-app` content must be written from scratch or come from the Devkit and Standards |
| Deployment descriptors | — | — | — | — | — | No source has a usable prompt; `quarkus-native-and-container` (awesome-copilot) covers container images only and was not read in full (**unverified**) |

## Licenses

- **MIT (Pocock, Spec Kit, awesome-copilot, the two Spec Kit community extensions).** The
  permission is subject to one condition, quoted from the license text: "The above copyright
  notice and this permission notice shall be included in all copies or substantial portions of
  the Software." The text attaches the condition to "copies or substantial portions". It does
  not define "substantial" and does not mention ideas, structure or inspiration. So the text
  itself gives a condition for copied or substantially copied material and is silent on
  material that is only used as inspiration. (This is a reading of the license text, not legal
  advice.) The repository already keeps Pocock's notice in
  `.claude/skills/LICENSE-mattpocock-skills`, and `pr/CREDITS.md` is an example of upstream
  crediting copied material.
- Copyright holders as written: Pocock "Copyright (c) 2026 Matt Pocock"; Spec Kit and
  awesome-copilot "Copyright GitHub, Inc.". The two community extensions are MIT according to
  the GitHub API; their LICENSE files and copyright holders were not read (**unverified**).
- **AI-DLC is MIT-0.** The GitHub API reports SPDX `MIT-0`; the LICENSE file is headed "MIT No
  Attribution", "Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved." It grants
  the same rights as MIT ("use, copy, modify, merge, publish, distribute, sublicense, and/or
  sell") and **leaves out the condition to keep the notice**. Its text therefore asks for no
  attribution. The warranty disclaimer is the same as MIT's.
- **Exception inside awesome-copilot:** `skills/anti-ui-slop/` carries its own Apache-2.0
  LICENSE, a NOTICE file and a MODIFICATIONS file. Apache-2.0 has its own conditions (keep
  NOTICE, state changes). It is not a recommended candidate, but folder-level licenses there
  must be checked before copying anything from that repository.
