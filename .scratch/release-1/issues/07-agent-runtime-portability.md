# Agent runtime portability

Map: [Release 1 map](../map.md)
Type: grilling
Status: resolved
Blocked by: 01

## Question

How are agents authored once so that they run on Claude Code in the sandbox and on Copilot in
the corporate environment?

Decide: which Copilot surface is the intended corporate runtime; which parts of an agent are
written in a portable form (skills, `AGENTS.md`) and which are generated or translated per
runtime (custom agent files, hooks, MCP configuration, the workflow step that starts the
agent); where the line between "agent definition" and "runtime adapter" sits; and what is
accepted as untested until the corporate environment exists.

## Answer

Agents are defined once, runtime-neutral, and a runtime adapter per runtime makes them run.
Release 1 builds only the Claude Code adapter; the Copilot side is a mapping table and a list
of unverified points. Recorded as
[ADR-0006](../../../docs/adr/0006-agents-are-defined-once-only-the-claude-code-adapter-is-built.md);
the glossary gains **Runtime**, **Agent definition** and **Runtime adapter**.

**Corporate runtime**

- GitHub Agentic Workflows (`gh-aw`) on the Copilot engine is the target; `copilot -p` called
  directly in GitHub Actions is the fallback, and agent definitions must work on both.
- The Copilot cloud agent is not designed for (user-token APIs, the starter cannot approve,
  automations outside Git). It is not ruled out forever, so its 59-minute cap and
  `.github/hooks` constraints are not carried.

**Where the line sits**

- **Agent definition** (portable): purpose and description; the prompt body in Markdown;
  the skills it uses (`SKILL.md` with `name` and `description` only); prompts, templates,
  checklists, schemas and scripts referenced by path; the tools it needs in abstract terms
  (read, edit, execute, search); the model family; the reference material it reads.
- **Runtime adapter** (one per runtime): the agent file format (`.claude/agents/*.md` or
  `.github/agents/*.agent.md`), tool allowlist syntax, token and identity, the workflow step
  that starts the agent, opening the pull request, turn and time limits, transcript capture,
  and any hooks or MCP configuration.
- Schema, location and generation of the definitions are left to "Product configuration".

**Rules every agent follows from the walking skeleton on**

- An agent never commits, pushes or opens a pull request. It leaves its changes in the working
  tree with a pull request body file; the adapter commits and opens the pull request as the
  App. In the sandbox this means `claude-code-action` runs with a prompt and later workflow
  steps commit and open the pull request, instead of its own `claude/…` branch handling.
- A revision is a fresh run from the pull request branch, its review comments and the
  artifact. Sessions are never resumed.
- An agent never edits its own configuration: `.github/`, `.claude/`, `AGENTS.md`,
  `CODEOWNERS`.
- No Claude-only fields or behaviours: plugins, `permissionMode`, Claude subagent fields, web
  and todo tools.
- No subagents in release 1: one job, one agent. Cut for speed and portability (Claude
  subagent fields do not translate, `gh-aw` imports one agent file per workflow). If "Stage
  orchestration" or "Code stage quality bar" shows a stage needs delegation, it returns only
  through the portable tool (`Task`, aliased `agent` in Copilot) with a mapping-table row.
- No hooks and no MCP servers by default. Limits live in the adapter's tool allowlist; Jira is
  reached over REST by the workflow, not by the agent. A ticket that introduces a hook or an
  MCP server also writes its Copilot translation into the mapping table.
- The model is named by family alias (`opus`, `sonnet`, `haiku`), accepted by Claude Code,
  Copilot CLI and `gh-aw`. Exact identifiers live in the adapter only if needed. Which family
  each stage uses is still fog ("Model and effort per stage").

**Separation from the tooling that builds this repository**

The product and its dev tooling share one repository, and both Claude Code and Copilot CLI
load `.claude/skills/` and the root `CLAUDE.md` by themselves. A product agent must never load
them, nor read `.scratch/` (where the planted-case key lives). The adapter is responsible: it
gives the agent a view with product files only (for example a checkout excluding `.claude/`,
`CLAUDE.md` and `.scratch/`) and places the product's files where the runtime looks for them.
The rules common to every stage live in one product instruction file that the adapter delivers
as `AGENTS.md` at the root of that view, where both runtimes read it unprompted. The exact
mechanism and the physical location are left to "Product configuration".

**What release 1 builds**

Only the Claude Code adapter. No Copilot generator and no `gh-aw` workflow: cut for speed,
since nothing on the Copilot side can run in the sandbox. A written mapping table (agent
definition field → Claude Code file / Copilot file, model aliases, tool names, allowlist
syntax, transcript capture) is kept with the product, starting from section 5 of the research
findings on `research/copilot-as-the-corporate-runtime`.

**Accepted as untested until the corporate environment exists**

- Whether `gh-aw` honours repository hooks (moot while no hooks are used).
- Whether Copilot CLI accepts App installation tokens.
- Whether a bot's `@copilot` comment starts a revision.
- The protected-files exclusion for `pom.xml` and `AGENTS.md` in `gh-aw`, and its draft pull
  requests by default.
- Whether the org has the needed models enabled (Fable needs an admin).
- How faithfully the tool and model mapping carries over.

In the sandbox the duration of every stage run is measured, with no cap; any stage above
20 minutes is noted as needing a raised `timeout-minutes` in `gh-aw`.

**Portability:** this ticket is the portability plan itself. On the move, the Copilot adapter
is written from the mapping table: `.github/agents/*.agent.md` files, a `gh-aw` workflow per
stage with `copilot-requests: write`, the App as pull request author through safe outputs,
Copilot tool-allowlist syntax and `gh aw audit` for transcripts. Then every point in the
untested list is checked. Agent definitions, skills, prompts, templates, scripts and the
product instruction file move unchanged.

## Comments

**2026-12-06, from the consistency review.** Later tickets changed parts of this answer:

- Superseded by [Gate loop walking skeleton](08-gate-loop-walking-skeleton.md) (ADR-0007): the
  Claude Code adapter runs the pinned CLI (`claude -p`), not `claude-code-action`.
- Superseded by [Product configuration](12-product-configuration.md): the product instruction
  file is `product/AGENTS.md`. The Claude Code adapter passes it with
  `--append-system-prompt-file`; it is not placed as `AGENTS.md` in the agent's view.
- Superseded by [Guardrails and audit](16-guardrails-and-audit.md) (ADR-0012): limits are not
  "the adapter's tool allowlist". Guardrails limit what an Agent can reach. The adapter runs
  `dontAsk` with `--tools`, `Bash(<prefix> *)` allow rules and a fixed denial of MCP,
  subagents and web.
- Superseded by [Copilot adapter in release 1](22-copilot-adapter-in-release-1.md) (ADR-0013):
  release 1 builds the `gh-aw` adapter too, as a generator of one committed workflow per agent
  definition, whose prompt inlines the definition's body and `product/AGENTS.md`. No
  `.github/agents/*.agent.md` is written, now or on the move. Models are `opus` and `sonnet`
  only; `haiku` waits until it is verified.
- Superseded by
  [Model and effort per stage, and the usage budget](36-model-and-effort-per-stage-and-the-usage-budget.md):
  which model each Stage uses is decided there.
