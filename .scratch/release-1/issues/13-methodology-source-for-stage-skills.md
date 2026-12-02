# Methodology source for stage skills

Map: [Release 1 map](../map.md)
Type: grilling
Status: open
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
