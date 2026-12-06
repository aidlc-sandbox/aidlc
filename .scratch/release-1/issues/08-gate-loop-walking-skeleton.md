# Gate loop walking skeleton

Map: [Release 1 map](../map.md)
Type: prototype
Status: resolved
Blocked by: 02, 05

## Question

What does the smallest working gate loop look and feel like in the sandbox, and do the
unverified GitHub mechanics hold?

Build a throwaway loop with one dummy stage: a manual start makes Claude Code propose a dummy
artifact as a pull request under the App identity; a review comment triggers a revision; a
code-owner approval and merge start a second dummy stage. Use it to answer: does one approval
by the developer satisfy code owners for several teams; can the required-reviewers rule tell
roles apart when one person holds them all; do App-authored pull requests and merges trigger
the next run; how does the revision round behave; what a run costs in time and subscription
usage; what happens when the usage limit is hit.

Also run checks F2–F4 of the provisioning checklist in "Safe agent triggering in a public
repository": that `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1` hides `CLAUDE_CODE_OAUTH_TOKEN` from the
agent's shell, the second-person tests of comments, fork pull requests and the interaction
limit, and the Actions policy insights if a policy exists. The sandbox identities and secret
names are in "Provision the GitHub sandbox".

## Comments

**2026-11-30, from "Agent runtime portability".**

- Build the loop with the portable pattern from the start: Claude Code runs with a prompt and leaves its changes in the working tree with a pull request body file; later workflow steps commit and open the pull request as the App. A revision is a fresh run, never a resumed session.
- Give the agent a view without the dev tooling: no `.claude/`, no root `CLAUDE.md`, no `.scratch/`. Check that the dummy agent really does not see the Pocock skills.
- Measure the duration of each stage run; anything above 20 minutes is a portability note for `gh-aw`.

**2026-12-06, from the consistency review.** Superseded by
[Stage orchestration](11-stage-orchestration.md) (ADR-0011): the next Stage starts from the
`push` to `main` that a merge makes, which evaluates "next work", not from
`pull_request: closed`.

## Answer

The gate loop works in the sandbox using only native pull request gestures:

- a manual dispatch starts a stage;
- an ordinary "Request changes" review starts a revision;
- approving and merging starts the next stage.

The Claude Code adapter runs the pinned Claude Code CLI itself instead of
`claude-code-action`. It is shaped like `gh-aw`: the agent only writes files, and a separate
step publishes them as the App. Recorded as
[ADR-0007](../../../docs/adr/0007-the-claude-code-adapter-runs-the-cli-in-the-shape-of-gh-aw.md).

The prototype ran four loops on 2026-11-30 (pull requests #1 to #6). It is archived, never
merged, on the branch `prototype/gate-loop-walking-skeleton`:

    git show prototype/gate-loop-walking-skeleton:.github/workflows/proto-gate-loop.yml

**What the loop looks like**

1. A secret-free `route` job checks that `github.actor` and `github.triggering_actor` are the
   developer, then decides the mode from the event.
   - `workflow_dispatch` starts stage 1.
   - `pull_request_review` with state `changes_requested` starts a revision.
   - `pull_request: closed` with `merged` starts the next stage.
2. The `agent` job runs in the `agent` environment. It does a sparse checkout without
   `.claude/`, `CLAUDE.md` and `.scratch/`, and takes the prompt from `main`. A new proposal
   starts from an empty stage folder. Then it runs `claude -p`.
3. The workflow refuses any change outside the stage's folder.
4. Only after that does it mint the App token, commit as `aidlc-sandbox-agent[bot]`, and open
   the pull request or push the revision with a reply comment. Every body ends with a metrics
   table.
5. A revision is a fresh run. It reads a file of the developer's own reviews, line comments
   and conversation comments, which the workflow collects.

**The questions**

- **One approval, several code-owner teams.** Yes. One approval by the developer is recorded
  "on behalf of" both `architect` and `security`, and `reviewDecision` becomes `APPROVED`.
  Merge rule suites say `pass`, not `bypass`.
- **Required-reviewers rule and roles.** It cannot tell roles apart when one person holds them
  all. One approval satisfied the `tech-lead` and `devops` rules together, with result `pass`.
  Both mechanisms request the right teams automatically. In the sandbox a role is a request,
  not an enforced separation.
- **App-authored pull requests and merges.** Pull requests, pushes and comments made with the
  App token start workflows; the actor guard skips the App's own events. A merge starts the
  next stage through `pull_request: closed`.
- **The environment and pull request events.** GitHub evaluates every pull request event
  against `refs/pull/N/merge`. The `agent` environment first admitted `main` only and rejected
  them. It now also admits the deployment branch pattern `refs/pull/*/merge`, which GitHub
  honours.
  - This drops one layer of defence in depth: a collaborator's pull request that edited a
    workflow could reach the secrets.
  - It is accepted because the App has no Workflows permission, CODEOWNERS covers
    `/.github/`, only collaborators can open pull requests, and the developer is the only
    collaborator.
- **The revision round.** It works, and a fresh run handles one or two requests correctly.
  - Pull request events take the workflow file from the merge ref, which GitHub does not
    refresh when `main` moves. A pull request opened before a workflow change keeps the old
    workflow until its branch is updated.
  - Prompts read from the checked-out branch go stale the same way, so the adapter reads them
    from `main`.
- **Time and usage.**
  - An agent job takes 44 to 66 seconds, of which 28 to 34 seconds is the agent itself.
  - A dummy run takes 9 or 10 turns and 120k to 170k tokens, almost all cache reads, and about
    2.5k to 3k output tokens.
  - The notional cost is about 0.09 to 0.10 USD per run on Sonnet.
  - Every stage is far below the 20-minute `gh-aw` concern.
- **The usage limit.** Observed only, not provoked, by the developer's choice: provoking it
  would also block interactive work until the reset. About 18 agent invocations in two hours
  did not reach the limit. What a stopped run looks like is still unseen.
- **F2.** Passed. With `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1` the agent's shell sees
  `CLAUDE_CODE_OAUTH_TOKEN` absent, and `/proc` does not expose it.
  - With the CLI adapter no GitHub token reaches the agent at all.
  - The scrub needs `bubblewrap` and `socat` on the runner, plus
    `kernel.apparmor_restrict_unprivileged_userns=0`.
  - Claude Code's full Bash sandbox does not work nested inside the scrub on hosted runners
    (`apply-seccomp ... CAP_SYS_ADMIN`).
- **F3.** Not verified: no second person is available. Moved to the corporate environment,
  where the repository is private.
- **F4.** Nothing to read, since no Actions policy exists (step A5 was skipped).
- **The agent cannot see the dev tooling.** Confirmed: no `CLAUDE.md`, no `AGENTS.md` and none
  of the repository's skills.
  - Claude Code's bundled skills (`code-review`, `simplify`, `init`, `security-review`,
    `loop` and others) are always in the agent's context.
  - What the agent reports about the directory listing is unreliable. Trust the workflow's own
    `ls`.

**Paths tried and dropped**

- **A `/revise` comment as the revision trigger.** It worked, but it adds a gesture that is
  not part of a normal pull request review. The developer rejected it.
- **A secret-free relay from a review to a dispatch.** GitHub reports the dispatched run's
  actor as `github-actions[bot]`, which defeats the developer-login guard.
- **`push` on `main` for chaining.** It works at the GitHub level, but it is not needed once
  `pull_request: closed` reaches the environment.
- **`claude-code-action`.** It rejects `push` events and bot actors. On pull requests
  authored by the App it denies shells and test runners (`restrict_untrusted_prs`). Its
  nested `oven-sh/setup-bun` was also missing from the organization's actions allow-list.
- **`gh-aw` with `engine: claude` in the sandbox.** Its docs say "`CLAUDE_CODE_OAUTH_TOKEN` is
  not supported by GitHub Agentic Workflows". It needs `ANTHROPIC_API_KEY`, which is billed,
  and the sandbox must cost nothing.

**Settings changed**

- The `agent` environment admits `refs/pull/*/merge` as well as `main`. This change is kept.
- `oven-sh/setup-bun` was added to the organization's actions allow-list, and two
  `required_reviewers` entries to the `main` ruleset, for the test. Both were removed when the
  prototype was cleaned up.

**Portability:**

- `gh-aw` on the Copilot engine supports the same triggers natively (`pull_request_review`,
  `pull_request: closed`). It opens pull requests and pushes revisions as the App through
  `safe-outputs`, which is the step this adapter writes by hand.
- `copilot -p` replaces `claude -p` in the fallback.
- In a private repository the environment needs no branch restriction, and separate people per
  role make CODEOWNERS and the required-reviewers rule enforce role separation.
- The subprocess scrub and its runner packages are Claude Code specifics.
