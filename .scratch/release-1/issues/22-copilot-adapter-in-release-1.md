# Copilot adapter in release 1

Map: [Release 1 map](../map.md)
Type: grilling
Status: open
Blocked by: 12, 21, 23, 25

## Question

Does release 1 build the Copilot runtime adapter as well as the Claude Code one, and how is it
proven before the move to the corporate environment?

The developer wants the move to the corporate environment, where the product will first be
used with GitHub Copilot, to be as painless as possible. This reopens ADR-0006, which builds
only the Claude Code adapter and keeps the Copilot side as a mapping table.

Decide:

- whether release 1 generates `gh-aw` workflows and `.github/agents/*.agent.md` files from the
  same agent definitions;
- how that adapter is tested in the sandbox, depending on "Copilot in the sandbox at no cost";
- whether both adapters run the same gate loop, or one is only kept compiling;
- what "painless" means concretely, as a checklist of what changes on the move.

The Copilot cloud agent stays out of the design for the reasons in ADR-0006.

## Comments

**2026-11-30, from "Gate loop walking skeleton".**

- The Claude Code adapter already follows `gh-aw`'s shape (ADR-0007): native triggers, an
  agent that only writes files, and a separate step that publishes as the App. Its hand-written
  publish step is what `gh-aw` `safe-outputs` replace.

**2026-11-30, from "Copilot in the sandbox at no cost".**

- At no cost the sandbox can at best run `copilot -p --no-ask-user` in Actions with a Copilot
  Free PAT (unverified), using automatic model selection only. `gh-aw` on Copilot and the
  model mapping can be proven only in the corporate environment, or in the sandbox with a paid
  organization plan.
- `gh-aw` itself can be tried in the sandbox with `engine: claude` ("gh-aw spike").

**2026-12-01, from "gh-aw spike".**

- The gate loop runs as real `gh-aw` workflows that differ from the corporate ones only in
  `engine:`, once three defaults are overridden (`draft: false`, `checkout: pull-request:
  false` on the stage workflow, App credentials per safe output).
- A run costs about 0.23 to 0.26 USD of API credit and about 5.5 minutes. More than half the
  cost is threat detection. The CLI adapter takes 0.09 to 0.10 USD and about 1 minute.
- To decide here: `gh-aw` loads `.claude/`, `.github/`, `CLAUDE.md` and `AGENTS.md` from
  `main` as agent configuration on pull request events, and the root `CLAUDE.md` always. With
  the dev tooling in the same repository, agents see the Pocock skills, against ADR-0006.
- `ANTHROPIC_API_KEY` stays in the `agent` environment until this ticket decides. It expires
  on 2026-12-14, and its workspace is capped at 10 USD a month.

**2026-12-01, from "Home repository and target repositories".**

- Runs may move out of the home repository into delivery repositories created from a clean
  template, which removes the dev-tooling conflict for every stage that runs there, as long as
  templates carry no agent files.
- Unverified and decisive for `gh-aw`: whether a `gh-aw` `workflow_call` callee reads prompts
  and `.github` from the home repository or from the caller's base commit on a review event,
  and whether the home repository's root `CLAUDE.md` reaches the agent job. Needs a spike.

**2026-12-03, from "Product configuration".**

- Agent definitions are `product/agents/<agent>.md`, Markdown with front matter: `name`,
  `description`, `model`, `skills`, `tools` (abstract), `commands`, `reads`. Nothing
  runtime-specific is committed (ADR-0010): a Copilot adapter would generate its
  `.github/agents/*.agent.md` and allowlists at job time.
- The product instruction file is `product/AGENTS.md`. The Claude Code adapter appends it to
  the system prompt; a Copilot adapter would place it as `AGENTS.md` where Copilot reads it
  (amended ADR-0006).
- The runtime and its pinned version are keys of the environment file selected by
  `AIDLC_ENVIRONMENT`; `corporate.yaml` exists with unknown values set to `null`.

**2026-12-05, from "Cross-repository gate loop".**

- A `gh-aw` workflow runs as a `workflow_call` callee of a stub in another repository only
  when compiled with `inlined-imports: true`. By default its activation skips the `.github`
  checkout across repositories and fails to find the prompt.
- Its agent then works in the caller's checkout and loads the caller's root `CLAUDE.md`, not
  the home repository's. With runs in delivery and target repositories that carry no agent
  files, the dev-tooling conflict with ADR-0006 found by "gh-aw spike" is gone.
- The stub must pass `secrets: inherit` and grant the compiled jobs' permissions, write
  included. A run cost 5.6 minutes and about 13.7 AIC, in line with "gh-aw spike".
- `ANTHROPIC_API_KEY` is now also a secret of the home repository's `provisioning` environment,
  which writes it to every new repository's `agent` environment.

**2026-12-05, from "Stage orchestration".**

- `guard` and `advance` are plain Actions jobs and belong to no runtime adapter. Only the
  agent job changes per runtime (ADR-0011).
- Under `gh-aw` each agent definition is its own compiled workflow, chosen by an `if:` per job,
  because `uses:` cannot be computed from the matrix.
- The branch is the work item's identity. `gh-aw` lets the agent name it, so the prompt
  dictates the name, with `preserve-branch-name: true` and `allowed-branches` on the pattern
  (read in the documentation and source of v1.2.2, not run).
- `advance` creates the branch as a claim before the agent runs. Whether `create-pull-request`
  accepts a branch that already exists, or needs `recreate-ref`, is not known.
- `push-to-pull-request-branch` pushes to the head branch of the triggering pull request
  unchanged, which is what a revision needs.

**2026-12-05, from "Guardrails and audit".**

- The mapping table gains rows for: `dontAsk` mode; `tools` to `--tools`; `commands` to
  `Bash(<prefix> *)`; the product-wide denial of MCP, `Task`, WebFetch and WebSearch; `timeout`
  and `max_turns`; the transcript (`stream-json` against `gh aw audit`) (ADR-0012).
- `writes` and the protected paths, which include agent configuration at any depth, must map to
  `gh-aw`'s allowed files and branch patterns. The check before the agent refuses a checkout
  holding `.claude/**`, `CLAUDE.md` or `AGENTS.md`. A `gh-aw` callee loads the caller's
  `CLAUDE.md`, so the two must agree.
