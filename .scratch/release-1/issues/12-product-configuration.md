# Product configuration

Map: [Release 1 map](../map.md)
Type: grilling
Status: resolved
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

**2026-12-06, from the consistency review.** Later tickets changed parts of this answer:

- Superseded by [Guardrails and audit](16-guardrails-and-audit.md) (ADR-0012): in `dontAsk`
  mode `tools` become `--tools` and `commands` become `Bash(<prefix> *)` allow rules, with a
  product-wide denial of MCP, subagents and web. They are no longer `--allowedTools` with
  `Bash(mvn:*)`. Agent definitions also gain `writes`, `timeout` and `max_turns`.
- Superseded by [Copilot adapter in release 1](22-copilot-adapter-in-release-1.md) (ADR-0013):
  - release 1 also generates the `gh-aw` workflows and commits them, with a drift check. It is
    the one exception to "nothing runtime-specific is committed";
  - the Copilot adapter places no `AGENTS.md` and writes no `.github/agents/*.agent.md`: the
    prompt inlines the definition's body and `product/AGENTS.md`;
  - `runtime` in the environment file is `claude-code` or `gh-aw`, not `copilot`; `engine`
    and the pinned `gh-aw` version are further keys;
  - `model` accepts only `opus` and `sonnet`;
  - the mapping table is `product/runtime-mapping.md`, not a file of `adapters/claude-code/`.
- Superseded by
  [Model and effort per stage, and the usage budget](36-model-and-effort-per-stage-and-the-usage-budget.md):
  `planning` and `architecture` run on `opus` with high effort, the other four on `sonnet`
  with medium effort, and `effort` is a new optional field.

**2026-12-06, from the consistency review, on what an Agent sees.** "The agent sees all of
`product/`" is replaced, and ADR-0010 amended. The sparse checkout includes `AGENTS.md`,
`scripts/` and `schemas/`, and the adapter copies in the Skills the agent definition names.
The Agent never sees `agents/`, the other Skills, `config/`, `skeletons/` or
`runtime-mapping.md`. Otherwise Planning could read the Skills of Code as files, against the
constraint that `skills` is meant to be.

## Answer

The product configuration lives under one folder, `product/`, of the home repository. It is the
only place where agents, ownership and environments are written. Runtime files and ownership
files are derived from it when they are needed and are never committed. Recorded as
[ADR-0010](../../../docs/adr/0010-the-product-configuration-is-the-single-source.md), with a
one-line amendment to
[ADR-0006](../../../docs/adr/0006-agents-are-defined-once-only-the-claude-code-adapter-is-built.md)
on how the product instruction file is delivered. The glossary gains **Approval matrix** and
**Product instruction file**.

**Layout of the home repository**

    product/
      AGENTS.md                      the product instruction file
      agents/<agent>.md              agent definitions
      skills/<skill>/SKILL.md        product skills, with their templates and checklists
      config/product.yaml            approval matrix, baseline per kind of repository
      config/environments/sandbox.yaml
      config/environments/corporate.yaml
      schemas/*.schema.json
      scripts/                       specification index with its format contract, coverage
                                     check, catalog consultation check, traceability check
      skeletons/delivery/            stubs and empty folders, pushed by the start-run dispatch
      skeletons/target-overlay/      stubs and CI, pushed by provisioning
    adapters/claude-code/            adapter scripts and the mapping table
    .github/workflows/               reusable stage workflows, start-run, provisioning, checks

- Outside `product/` are only the workflows, which GitHub requires under `.github/workflows/`,
  the adapter and the dev tooling (`.claude/`, `CLAUDE.md`, `.scratch/`, `docs/`).
- The agent sees all of `product/`, scripts included, so it can run the coverage check itself
  before it finishes. It never sees `adapters/` or the workflows.
- The list of allowed scaffolders is not in the configuration. It is `devkit/index.yaml` of the
  reference repository at the pinned tag ("Spec ingestion and catalog consultation"). The
  product pins only the tag.

**Agent definitions**

- Six definitions, one Markdown file each with YAML front matter; the body is the prompt:
  `planning`, `architecture`, `stories`, `design`, `code-service`, `code-app`.
- Code has two because its two kinds of target read different standards and devkit entries
  and run different commands (`mvn` against `npm` and `ng`). One parameterised Code agent was
  rejected: it puts conditional reading lists and allowlists inside one definition.
- A revision uses the same definition as the proposal; only its inputs differ.
- Front matter:

  | Field | Holds |
  | --- | --- |
  | `name`, `description` | identity |
  | `model` | family alias (`opus`, `sonnet`, `haiku`); `sonnet` for all until "Model and effort per stage" |
  | `skills` | names of skills under `product/skills/` |
  | `tools` | abstract tools: `read`, `edit`, `search`, `execute` |
  | `commands` | command prefixes `execute` may run, e.g. `mvn`, `bash product/scripts/coverage-check.sh` |
  | `reads` | kinds of reference material, resolved against the reference repository's `index.yaml` files |

- **There is no separate table "stage to kinds of reference material".** It is the union of the
  `reads` fields, so each definition says what it reads. Its starting values are the Reads
  column of "Workflow stages and artifact flow".
  - Examples of kinds: `catalog.capabilities`, `standards.backend.coding`,
    `standards.frontend`, `devkit`, `devkit.design-system`.
  - One kind is computed: `catalog.integration.approved`. The adapter resolves it to the
    `integration.md` of the catalog entries named in the `reuses` of the approved architecture
    decisions that name the agent's target (ADR-0009).

**Configuration and environments**

- `product/config/product.yaml` holds what does not change between environments:
  - **The approval matrix:** for each kind of repository (`delivery`, `service`, `app`), path
    to roles. Its starting value is the ownership table of "Artifact layout, ownership and
    traceability", written with role names such as `architect`, never team handles.
  - **The baseline per kind of repository:** visibility class, team access by role, the
    ruleset's settings (code owners, required checks, merge commits only, no bypass) and the
    `agent` environment's branch policy.
- **Two environment files with one schema**, selected by the home repository's variable
  `AIDLC_ENVIRONMENT`:
  - runtime (`claude-code` or `copilot`) and the pinned CLI version;
  - organization, reference repository and its pinned tag, which is also the scaffolders'
    version;
  - mapping from role to team, and the developer's login for the actor guard;
  - Jira site and cloudId;
  - visibility of new repositories.
- Release 1 fills in only `sandbox.yaml`. `corporate.yaml` has every key with unknown values
  set to `null`, so the schema is shown to work for two environments and nothing is invented.

**What is derived, and when** (ADR-0010)

- **Ownership.** No skeleton or overlay carries a CODEOWNERS file. Provisioning, and the
  start-run dispatch for delivery repositories, generate CODEOWNERS and the
  `required_reviewers` rules from the approval matrix and the role-to-team mapping when they
  create the repository. The three-role gate is written once.
- **Runtime files.** Nothing runtime-specific is committed. The Claude Code adapter turns the
  definition into CLI flags when the agent's job starts:
  - `model` becomes `--model`;
  - `tools` and `commands` become `--allowedTools`, for example `execute` with `mvn` becomes
    `Bash(mvn:*)`;
  - the body becomes the prompt.
  
  A future Copilot adapter generates its own files from the same definitions, following the
  mapping table.
- **Validation.** Four JSON Schemas live in `product/schemas/`: `product.yaml`, the environment
  files, the agent definitions' front matter and the repository manifest
  (`docs/repositories.yaml`, which provisioning already validates). A CI check in the home
  repository validates the configuration on every push. It also checks that every skill named
  in `skills` exists, and that every kind in `reads` exists in the index files of the reference
  repository at the pinned tag.

**How the Claude Code adapter keeps the agent's view clean**

Facts checked in the Claude Code documentation:

- `AGENTS.md` is read natively from version 2.1.277, but only when no `CLAUDE.md` exists in or
  above the working directory.
- `--add-dir <dir>` loads skills from `<dir>/.claude/skills/`.
- `CLAUDE_CODE_DISABLE_BUNDLED_SKILLS=1` removes the bundled skills and keeps custom ones.
- `--disable-slash-commands` removes every skill, the product's included.

The agent's job therefore:

- checks out the delivery or target repository as the working tree, and the home repository's
  `product/` at `main` into `$RUNNER_TEMP/product`, by a sparse checkout that lists what to
  include;
- copies only the skills named in the definition's `skills` into
  `$RUNNER_TEMP/product/.claude/skills/` and starts the CLI with `--add-dir $RUNNER_TEMP/product`.
  The field becomes a constraint: Planning cannot see the skills of Code;
- passes the product instruction file with `--append-system-prompt-file`, so nothing is
  written into the working tree and no file precedence is relied on;
- sets `CLAUDE_CODE_DISABLE_CLAUDE_MDS=1` and `CLAUDE_CODE_DISABLE_BUNDLED_SKILLS=1`, and passes
  `--strict-mcp-config` with no servers. This answers the walking skeleton's question about
  bundled skills (`code-review`, `simplify` and the others): they are removed, not tolerated.

The first real run of the adapter verifies this once. The test checkout holds a planted
`CLAUDE.md` and a `.claude/skills/canary/`, and the transcript must show neither and only the
definition's skills. This is build work, not a new ticket.

**Which version of the product a run uses**

- The stubs in delivery and target repositories call the home repository's reusable workflows
  at `@main`. Every stage uses the current product, also in the middle of a run. This is
  consistent with ADR-0007's "prompts from `main`".
- The adapter writes the product's commit SHA into the body of every pull request it opens and
  into the run metrics. Every artifact can then be traced to the product version that proposed
  it.
- Pinning a product tag per run was cut for speed: fixing a prompt during a run would mean
  updating the stubs of every repository.

**Cut for speed or left open**

- Changing the approval matrix does not reach repositories that already exist. Release 1 has
  one run.
- Which model and effort each agent uses stays in "Model and effort per stage". It now has a
  field to land in.
- Where the agent's inputs (stage, epic or story, review comments) sit outside the working
  tree, and how the product SHA reaches the pull request body, are left to "Stage
  orchestration".
- Whether `CLAUDE_CODE_DISABLE_CLAUDE_MDS` also stops `AGENTS.md` is not documented. It does
  not matter while the working tree holds no `AGENTS.md`, and the canary run shows it.

**Portability**

- Agent definitions, skills, `product/AGENTS.md`, `product.yaml` and the schemas move
  unchanged.
- `corporate.yaml` gets its values: the Copilot runtime, the company's organization and
  teams, its Jira site and its reference repositories.
- The Copilot adapter places the product instruction file as `AGENTS.md` and writes
  `.github/agents/*.agent.md` from the definitions. It translates `tools` and `commands` into
  Copilot's allowlist syntax. All of this is generated, never committed.
- Instead of per-repository rulesets, the generator writes one organization ruleset targeted by
  a custom property.
- Existing target repositories in the company may already have their own `AGENTS.md`. How the
  product instruction file sits next to it is decided by the Copilot adapter.
- A product shared by several teams will probably want tagged releases pinned per run, in
  place of `@main`.

**2026-12-10, from the Run of the Vertical slice (74).** The computed kind
`catalog.integration.approved` took every id of the decisions' `reuses` as a Catalog entry, but
`reuses` names Devkit entries too (the Catalog consultation check allows them). The first Code
Work item of the slice, `depreciation-service` DEP-E01-S01, failed before its Agent on
`the approved Catalog entry "app-template" is not in catalog/index.yaml` (DEP-AD-001 reuses
`service-template`, `app-template` and `design-system`). Fixed in place by aidlc#69:
`resolveReads` skips the Devkit entries and still refuses an id in neither index.
