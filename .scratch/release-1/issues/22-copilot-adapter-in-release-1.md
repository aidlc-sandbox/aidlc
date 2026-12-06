# Copilot adapter in release 1

Map: [Release 1 map](../map.md)
Type: grilling
Status: resolved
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

**2026-12-06, from the consistency review.** Three points the answer left open are decided,
and ADR-0013 amended. They are rows of `product/runtime-mapping.md`:

- **Skills.** The Skills an agent definition names are inlined imports of the prompt, each
  with its template and self-check, like the definition's body and `product/AGENTS.md`.
- **Drafts.** The two Code workflows open draft pull requests, as the Claude Code adapter
  does ("Code stage quality bar"); `draft: false` is for the document Stages. The target's CI
  marks a draft ready on both adapters. The App's request to the owning team on a red draft
  ("Reviewer experience on GitHub") is unverified on `gh-aw`.
- **What `gh-aw` posts by itself.** It opens an issue when a run fails and comments "Commit
  pushed" on a Revision ("gh-aw spike"). Both are accepted differences. `revision_limit`
  counts only the Agent's reply comments, on either adapter ("When an agent cannot
  converge").

## Answer

Yes. Release 1 builds the `gh-aw` adapter as a generator next to the Claude Code adapter.
Recorded as
[ADR-0013](../../../docs/adr/0013-release-1-builds-both-runtime-adapters.md), which supersedes
the "only the Claude Code adapter" part of ADR-0006 and amends ADR-0006, ADR-0007, ADR-0010 and
ADR-0012.

Decided with the developer on 2026-12-05. Nothing here was run.

**What release 1 generates**

- One `gh-aw` workflow per agent definition, compiled with `inlined-imports: true`. The agent
  job picks it with an `if:` on the `runtime` key of the environment file. `engine:` and the
  pinned `gh-aw` version also come from the environment file.
- The prompt inlines the agent definition's body and `product/AGENTS.md`.
- No `.github/agents/*.agent.md`. Read in the `gh-aw` documentation, not run:
  - `engine.agent` works only on `engine: copilot`, so `engine: claude` could not prove it;
  - it reads the file from the checkout, which outside the home repository is the caller's;
  - `imports:` of an agent file cannot be combined with `inlined-imports: true`.
- No `AGENTS.md` is placed in the checkout. Copilot CLI would read it, and also `CLAUDE.md`,
  with no flag to turn either off. The check before the agent already refuses a checkout
  holding agent configuration (ADR-0012).
- Sources and `.lock.yml` are committed on `main` of the home repository, because a
  `workflow_call` callee must be a committed file and the agent App has no Workflows
  permission:
  - the developer runs a generation script that also runs `gh aw compile`;
  - a CI check fails on drift between the committed files and a fresh generation.

  This is the one exception to ADR-0010.
- Threat detection stays on, at `gh-aw`'s default. An environment file key can turn it off;
  it is `null` in `corporate.yaml`.
- Agent definitions accept only `opus` and `sonnet`. `gh-aw` resolves aliases against the
  live Copilot catalog and documents no `haiku`, and an alias that matches nothing fails the
  run with `model_unavailable`.

**How it is proven**

- CI runs generation and `gh aw compile` on every change to `product/`.
- At the end of the release 1 build, one real agent goes once through a whole gate loop
  (start, one "Request changes", merge) on `runtime: gh-aw` with `engine: claude`:
  - it costs about 1 USD of the 4.97 USD of API credit already bought, so there is no new
    spend;
  - the current key expires on 2026-12-14, so a new one is created for the run.
- The vertical slice and the measurement of the success criteria run only on the Claude Code
  adapter, on the subscription.
- `copilot -p` with a Copilot Free token is cut (register of cuts).

**Do both adapters run the same gate loop?**

Yes, the same: `guard`, `advance`, "next work" and the reviewers' gestures are shared, and
only the agent job differs. The Claude Code adapter runs it all the time. The `gh-aw` adapter
runs it once in the sandbox and is otherwise kept compiling.

After the move the Claude Code adapter stays as the sandbox's test bench. Its hand-written
publishing remains sandbox-only (ADR-0007).

**Mapping table**

`product/runtime-mapping.md` is created with the adapters. It has one row per field or
behaviour, with its Claude Code form, its `gh-aw` form and its state. The states are:

- proven on the CLI;
- proven on `gh-aw` with `engine: claude`;
- compiled only;
- unverified on Copilot;
- accepted difference.

Known rows: `model`, `tools`, `commands`, `dontAsk`, the denial of MCP, `Task` and web,
`timeout`, `max_turns`, `writes`, protected paths, the transcript, the prompt and threat
detection. The Agent record is one accepted difference. On `gh-aw` it holds the product SHA,
the agent, the model alias and the inputs with their origin, plus a link to the run.
Duration, turns, tokens and denials are read with `gh aw audit`.

**"Painless", as a checklist**

It is in ADR-0013. In short:

1. Set `runtime`, `engine: copilot` and the pinned `gh-aw` in `corporate.yaml`.
2. Put the Copilot token in the `agent` environment.
3. Regenerate and commit.
4. Run the proof loop, then the slice with its planted cases.
5. Turn the "unverified on Copilot" rows into proven ones.
6. Change no agent definition, skill, `product/AGENTS.md`, `guard`, `advance`, "next work",
   revision flow or reviewer gesture.

Step 6 is the acceptance criterion.

**Housekeeping decided here**

- Remove `ANTHROPIC_API_KEY` from the home repository's `agent` and `provisioning`
  environments until the proof run. The session's attempt was refused by its permission
  mode, so the developer does it.

**Cuts** (register updated)

- The `copilot -p` fallback, proven with a Copilot Free token.
- The vertical slice run on `gh-aw`.
- A complete Agent record on `gh-aw`.

**Portability:** this is the portability decision itself. On the move, only `corporate.yaml`,
one secret and the regenerated workflows change, as in the checklist. Cost decisions for the
corporate environment (threat detection and its model, the `gh-aw` AI credit guardrails) are
left to it and are not shaped by the sandbox.
