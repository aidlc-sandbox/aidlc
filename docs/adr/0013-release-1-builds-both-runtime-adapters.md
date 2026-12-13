# Release 1 builds both runtime adapters; the gh-aw one is generated and committed

The product is first used in the corporate environment on GitHub Copilot, and the move there
should change settings, not code. Release 1 therefore builds a second runtime adapter next to
the Claude Code one: a generator that turns each agent definition into a GitHub Agentic
Workflows (`gh-aw`) workflow. The engine and the pinned `gh-aw` version come from the
environment file. This supersedes the part of ADR-0006 that built only the Claude Code adapter
and kept the Copilot side as a mapping table. The rest of ADR-0006 stands: agents are defined
once, and the Copilot cloud agent is not designed for.

The two spikes showed the gate loop running on `gh-aw` with workflow files that differ from the
corporate ones only in `engine:`, across repositories included. Since `guard`, `advance` and
"next work" are plain Actions jobs (ADR-0011), only the agent job changes per runtime.

## Decision

- **One `gh-aw` workflow per agent definition**, compiled with `inlined-imports: true`. The
  agent job of the reusable workflow chooses it by an `if:`.
- **The prompt carries everything.** The body of the agent definition and `product/AGENTS.md`
  are inlined imports of the prompt. No `.github/agents/*.agent.md` is generated and no
  `AGENTS.md` is placed in the checkout:
  - `.agent.md` files work only on `engine: copilot`, so `engine: claude` could not prove
    them;
  - they load from the checkout, which outside the home repository is the caller's;
  - importing them is incompatible with `inlined-imports: true`.
- **The compiled output is committed.** A `workflow_call` callee must exist in
  `.github/workflows/` of the home repository, and the agent App has no Workflows permission.
  So the developer runs a generation script that writes the `gh-aw` sources and runs
  `gh aw compile`, then commits both. A CI check fails when the committed files differ from a
  fresh generation. This is the one exception to ADR-0010.
- **Both adapters live on `main`.** The `runtime` key of the environment file picks the agent
  job, and the sandbox skips the `gh-aw` jobs. After the move the Claude Code adapter stays as
  the sandbox's test bench; its hand-written publishing remains sandbox-only (ADR-0007).
- **Models.** Agent definitions accept only `opus` and `sonnet`, the aliases `gh-aw` documents
  and resolves against the Copilot catalog. `haiku` waits until it is verified.
  Effort (`low`, `medium`, `high`) becomes `CLAUDE_CODE_EFFORT_LEVEL` in `engine.env` on
  `engine: claude` and an `?effort=` suffix on the model alias on `engine: copilot`; both
  unverified (amended on 2026-12-06).
- **Threat detection** stays on, at `gh-aw`'s default. An environment file key can turn it off,
  and it is `null` in `corporate.yaml` until the corporate environment decides its cost.
- **Agent record** (amended on 2026-12-13). On `gh-aw` it is first written with what is known
  before the run: product SHA, agent, model alias and inputs with their origin, plus a link to
  the run. A job of the generated workflow, after the safe outputs, replaces it with the record
  measured from `gh-aw`'s artifacts: duration, turns, tokens, cost in AI credits, and the
  denials, the firewall's blocked domains among them. It has no subscription windows, the one
  accepted difference from ADR-0012 left.
- **`product/runtime-mapping.md`.** One row per field or behaviour of an agent definition:
  its Claude Code form, its `gh-aw` form and its state:
  - proven on the CLI;
  - proven on `gh-aw` with `engine: claude`;
  - compiled only;
  - unverified on Copilot;
  - accepted difference.

  A change that adds a field also adds its row.
- **Skills, drafts and what `gh-aw` posts by itself** (amended on 2026-12-06).
  - The Skills an agent definition names are inlined imports of the prompt too, each with its
    template and self-check.
  - The two Code workflows open draft pull requests, as the Claude Code adapter does, and the
    target's CI marks a draft ready on both adapters. The App's request to the owning team on
    a red draft is unverified on `gh-aw`.
  - `gh-aw` opens an issue when a run fails and comments "Commit pushed" on a Revision. Both
    are accepted differences, and `revision_limit` counts only the Agent's reply comments.

- **What building it showed** (amended on 2026-12-09).
  - A called workflow may not ask for more than its caller grants, even in a job it skips: the
    run fails at startup (seen on 2026-12-09). The compiled `safe_outputs` and `conclusion`
    jobs ask for write on contents, issues and pull requests, so every caller of `agent`, up to
    the stubs, grants that, and the stubs written before were changed once. The workflow
    invariants refuse a write grant on any other job, and the generated jobs still publish only
    with the App's credentials.
  - GitHub reads a workflow together with every workflow it calls, each as often as it is
    called, and past a size it refuses the run at startup with "Maximum object size exceeded",
    in jobs it would skip too. A lock file is about 200,000 characters: a tree of 22 starts,
    one of 24 does not (seen on 2026-12-09). The adapter's first merge put `agent`, and so six
    lock files, four times in the tree of `aidlc`: every run of the sandbox failed at startup
    and the merge was reverted. `aidlc` now reaches `agent` three times, because the evaluation
    at the end of a run is one job for the Agents' end and for a Revision's. The workflow
    invariants hold every workflow tree under a budget below the tree seen to start, so a
    prompt that grows fails `test` and not the sandbox. When the budget is passed, the next
    step is to call the lock files from a workflow of their own, which a stub dispatches.
  - The path check of the Claude Code adapter runs in steps of the `safe_outputs` job, before
    any safe output, on the change rebuilt from `gh-aw`'s bundle. It fails closed: a change
    carried as a patch alone, or one that starts anywhere but where the Agent was put, is
    refused, and so is a request to open a pull request from any branch but the Work item's,
    which `gh-aw` checks in the Agent's own job only. `allowed-files` and `protected-files`
    stay as `gh-aw`'s own layer.
  - The prompt is compiled once, so what one execution is, and the frame of its body and reply,
    are files the agent job writes into the same view before the Agent. The Agent prints the
    title, the body and the reply with a product script and passes them to the safe outputs.
    Nothing checks that the text arrives unchanged, an accepted difference: the path check and
    the Gate do not depend on it.
  - `gh-aw` removes HTML comments from what it publishes, so the adapter's markers are written
    as inline code there. Its failure issue is off: `notify` posts "Work item stopped" on both
    adapters.
  - The Design images are not rendered on `gh-aw` yet, an accepted difference until the render
    runs before the safe outputs.
  - `gh aw compile` needs no secret: `test` generates and compiles with none, and fails on any
    difference.

- **What the proof run showed** (amended on 2026-12-10).
  - `gh-aw` publishes commits, never a working tree: its tools build the bundle from the
    commits of a local branch and answer a change that is not committed with an error. The
    adapter was built on the opposite belief, and its first proof run published nothing. The
    Agent now runs a product script that commits its change on the Work item's branch, as one
    commit with the Claude Code adapter's message and the agent App as author, before any safe
    output. The Agent still never runs git itself.
  - `allow-empty: true` does not mean "an empty pull request may open": once it is set `gh-aw`
    builds no patch at all, and every proposal is published empty. It is off. So an Amendment
    that changes nothing opens no pull request on `gh-aw`, an accepted difference; Code for a
    changed Contract still opens on the commit of its Contract copies.
  - Two tests read `runtime: claude-code` in the sandbox environment file, so switching the
    Runtime failed `test`. They hold under either value now: switching `runtime` is again the
    only change.
  - `gh-aw` writes the commit again through GitHub's API when it pushes: the message stays,
    the author is the agent App, GitHub signs it, and its date is the push's. A Revision
    therefore reads the reviews newer than a commit dated after they were read, and a review
    submitted while the Agent ran waits for the next request: an accepted difference.
  - `gh-aw` keeps a new pull request's body as passed, and writes a rewritten body and a
    comment again from what it parsed. Whitespace moves, `<details>` and `<summary>` land on
    two lines, and `<code>` inside `<sub>` shows as text: the footers carry code spans on
    `gh-aw`, and the reader of a body's Agent part allows for the two lines.
  - Threat detection opened an issue of its own, "[aw] Detection Runs", when it warned on the
    first run. It is off (`report-as-issue: false`), like `gh-aw`'s other issues.
  - With the pull request outputs `gh-aw` allows the Agent `git add`, `git commit` and their
    like. Only the prompt keeps the Agent from git: an accepted difference, since what is
    published is still the change the path check read.

## Proof in the sandbox

- **Every change.** On every change to `product/`, CI runs generation and `gh aw compile`.
- **One end-to-end run.** At the end of the release 1 build, one real agent goes once through
  a whole gate loop (start, one "Request changes", merge) with `runtime: gh-aw` and
  `engine: claude`. The run costs about 1 USD of API credit already bought. `ANTHROPIC_API_KEY`
  is removed from the environments until then and recreated for that run.
- **The vertical slice.** It and the measurement of the success criteria run only on the Claude
  Code adapter, on the subscription.
- **Not run in the sandbox.** Copilot itself, in any form. The `copilot -p` fallback stays a row
  of the mapping table.

## The move, as a checklist

Only the runtime part of the move is listed here; the rest of the move is a later effort.

1. `corporate.yaml`: `runtime: gh-aw`, `engine: copilot`, a pinned `gh-aw` version. Decide
   the remaining `null` values, threat detection and its model included.
2. Put the Copilot token (`COPILOT_GITHUB_TOKEN`) in the `agent` environment. It gives model
   access only, and pull requests stay the App's. Put it in `provisioning` too: start-run and
   provisioning write the model token that `runtime` and `engine` name into the `agent`
   environment of each Run repository they create, and fail when it is missing there (amended
   on 2026-12-11).
3. Run the generation script with `engine: copilot` and commit. The drift check passes.
4. Run one acceptance pass: the same gate loop as the sandbox proof, then the slice with its
   five planted cases.
5. Turn every "unverified on Copilot" row of the mapping table into "proven", or fix it: model
   aliases, `max_turns`, denials, transcript.
6. Change none of these: agent definitions, skills, `product/AGENTS.md`, `guard`, `advance`,
   "next work", the revision flow and the reviewers' gestures.

Step 6 is the acceptance criterion of this decision. A move that has to touch those files
means the design failed.

## Considered options

- **Keep the mapping table only (ADR-0006 as written).** This is the fastest option, but the
  move would start by writing an adapter that has never run.
- **A `copilot -p` adapter, proven with a Copilot Free token.** It is the only way to run
  Copilot at no cost, but it proves the fallback, not the target. It is limited to automatic
  model selection, so it says nothing about the model mapping. Cut.
- **Running the whole slice on `gh-aw`.** `gh-aw` takes only a billed API key, and a run
  costs about 2.5 times as much and 5.5 times as long as the CLI. The sandbox must cost
  nothing.
- **A job after `safe-outputs` that completes the Agent record in the pull request body.**
  This is hand-written publishing again, exactly what the generator is meant to avoid.
  Taken up on 2026-12-13 all the same (amended): without the record, agent time and so the
  success criteria cannot be measured on `gh-aw`. The job is generated with each workflow and
  replaces only the record; the Agent's change, body and reply still go through the safe
  outputs.
