# Product configuration

Map: [Release 1 map](../map.md)
Type: grilling
Status: open
Blocked by: 03, 07

## Question

What is in the product configuration, where does it live, and how does it reach the runtime?

Decide: the schema and location of the versioned configuration (model, tools and skills per
agent or stage; runtime; approval matrix); whether CODEOWNERS and runtime-specific agent files
are generated from it or written by hand; how the sandbox and the corporate environment are
expressed as two settings of the same configuration; and how it stays separate from the
`.claude/` tooling used to build this repository.

## Comments

**2026-11-29, from "Workflow stages and artifact flow".**

- Which stage reads which reference material is configuration: catalog capabilities or
  integration specifications, devkit, standards by area. The starting table is in that
  ticket's answer.
- The approval matrix has a sixth role, UI/UX, for design proposals, and release 1 exercises
  it. Frontend code is approved by the Tech Lead, like backend code.

**2026-11-30, from "Agent runtime portability".**

- Agent definitions are runtime-neutral; the runtime adapter owns agent file format, allowlist syntax, tokens, workflow steps, limits and transcript capture (ADR-0006). Decide here the schema and location of the definitions and of the mapping table.
- Decide the mechanism by which the adapter keeps dev tooling (`.claude/skills/`, root `CLAUDE.md`) and `.scratch/` out of the agent's view, and where the product instruction file lives before the adapter delivers it as `AGENTS.md`.
- Models are named by family alias (`opus`, `sonnet`, `haiku`). Release 1 generates Claude Code files only.

**2026-11-30, from "Gate loop walking skeleton".**

- Claude Code's bundled skills (`code-review`, `simplify`, `init`, `security-review`, `loop` and others) are always in an agent's context. `--disable-slash-commands` would remove product skills too. Decide whether that matters and how to hide them.
- The adapter installs a pinned Claude Code CLI (2.1.332 in the skeleton) and reads prompts from `main`, never from the pull request branch (ADR-0007).

**2026-12-02, from "Artifact layout, ownership and traceability".**

- The home repository holds the product only (ADR-0008). This ticket places, inside it: the
  delivery repository skeleton pushed by the start-run dispatch; the baseline applied to new
  repositories per kind (visibility, team access, ruleset, `agent` environment, App access);
  the list of allowed scaffolders and the schema of `docs/repositories.yaml`; the pinned tag of
  the reference repository, which is also the scaffolders' version.
- With runs outside the home repository, the agent's view is a checkout of the delivery or
  target repository plus the product's paths of the home repository, never `.claude/`,
  `CLAUDE.md` or `.scratch/`.

**2026-12-02, from "Spec ingestion and catalog consultation".**

- The product configuration holds the table "stage to kinds of reference material" from which
  the sparse checkout patterns are computed (ADR-0009). Its starting value is the Reads column
  of "Workflow stages and artifact flow"; kinds are catalog capabilities, catalog integration
  specifications, devkit and standards by area and group, as `catalog/index.yaml`,
  `standards/index.yaml` and `devkit/index.yaml` of the reference repository name them.
- `devkit/index.yaml` is the list of scaffolders the repository manifest chooses from.
- This ticket places in the home repository: the specification index script with its format
  contract, the coverage check and the catalog consultation check.
