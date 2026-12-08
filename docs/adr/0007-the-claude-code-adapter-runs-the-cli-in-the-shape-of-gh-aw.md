# The Claude Code adapter runs the CLI itself, in the shape of gh-aw

The corporate runtime is `gh-aw` on the Copilot engine (ADR-0006). The sandbox's Claude Code
adapter is built so that moving to it changes the adapter, not the flow:

- Agents are started only by native GitHub events:
  - a dispatch starts a stage;
  - an ordinary "Request changes" review (`pull_request_review`) starts a revision;
  - merging an approved pull request starts the next work items, through the `push` to `main`
    that the merge makes. The walking skeleton used `pull_request: closed`; ADR-0011 replaced
    it.
- The agent only writes files in the working tree. A separate step, holding the App token,
  commits and opens the pull request or pushes the revision, as `gh-aw` `safe-outputs` do.
- The adapter installs a pinned Claude Code CLI and runs `claude -p`, as the fallback runs
  `copilot -p`.

The walking skeleton ("Gate loop walking skeleton") ran this loop end to end.

## Considered options

- **`anthropics/claude-code-action`:** rejected. It does not support `push` events and
  rejects bot actors. On pull requests authored by the App it denies shells and test runners,
  so a Code revision could not run its tests.
- **A `/revise` comment as the revision trigger:** rejected. Reviewers should use only the
  ordinary pull request review. It was needed only while the secrets' environment admitted
  `main` alone; the environment now also admits `refs/pull/*/merge`.
- **Running `gh-aw` itself in the sandbox with `engine: claude`:** rejected. `gh-aw` does not
  accept a Claude subscription token, only a billed API key, and the sandbox must cost
  nothing.
  - "gh-aw spike" ran the same loop this way on API credit. It works with the same native
    gestures, and the workflow files differ from the corporate ones only in `engine:`.
  - It costs about 0.23 to 0.26 USD and 5.5 minutes per run, against 0.09 to 0.10 USD and
    1 minute for the CLI. More than half the cost is `gh-aw`'s threat detection.
  - The loop needs `draft: false`, `checkout: pull-request: false` on the stage workflow, and
    App credentials per safe output. `draft: false` is for the document Stages: the Code
    workflows open drafts (ADR-0013, amended on 2026-12-06).
  - `gh-aw` loads `.claude/`, `CLAUDE.md` and `AGENTS.md` from `main` as agent configuration.
  - ADR-0013 keeps this rejection for the vertical slice and allows one proof run of the
    generated `gh-aw` workflows on already-bought API credit.

## Consequences

- The `agent` environment admits pull request merge refs, which removes a layer of defence
  in depth. That is acceptable only while the agent App has no Workflows permission,
  CODEOWNERS covers `/.github/`, and only collaborators open pull requests.
- Every agent job checks that the developer's login is both `github.actor` and
  `github.triggering_actor`, and skips the App's own events. A workflow that starts a
  Revision also admits the Proxy reviewer's login, for `pull_request_review` events only
  (ADR-0015, amended on 2026-12-06).
- The adapter reads prompts and agent configuration from `main`, never from the pull request
  branch. A pull request's merge ref keeps the workflow it was opened with until its branch is
  updated.
- No GitHub token reaches the agent: the job that runs an agent mints the App token only
  after the agent has finished. The token that claims a work item's branch is minted in a
  separate job that runs no agent (ADR-0011).
  - Amended on 2026-12-07: the App token is minted in a `publish` job on a fresh runner, never
    on the runner the agent used. The agent job carries the agent's change out as a patch; the
    publish job applies it to a fresh checkout at the same commit, runs the path check and then
    publishes, as `gh-aw` runs `safe-outputs` in a job of their own. A process the agent left
    running, or a git hook or configuration it wrote under `.git/`, cannot reach the token.
  - Amended on 2026-12-07 (ticket 51): a Revision also mints the App token before its agent
    runs, in a `read` job on a runner of its own that runs no agent. It reads the reviews, the
    comments and the teams of their authors, and at `revision_limit` answers a review with a
    comment. The agent's runner still never holds a token.
  - Amended on 2026-12-08 (ticket 64): a `notify` job on a runner of its own, which runs no
    agent, mints the App token after a job of the adapter failed or was cancelled, to post "Work
    item stopped". It says `always()` and reads the jobs' results itself, because a job killed
    by its `timeout-minutes` ends cancelled, and GitHub skips a job after it whose condition is
    `failure() || cancelled()`.
- Amended on 2026-12-07: Skills reach the agent as files of its read-only view, named in its
  prompt, and `--disable-slash-commands` empties the CLI's own list of Skills. A Skill the CLI
  would find elsewhere (a working tree, a user folder, a built-in plugin) is neither listed nor
  callable, which is the same shape as `gh-aw` inlining the Skills into its prompt.
- The adapter does by hand what `gh-aw` provides:
  - collecting the reviewer's comments;
  - checking the changed paths against the agent's `writes` and the protected paths, which
    replaced refusing changes outside the stage's folder (ADR-0012, amended on 2026-12-06);
  - opening or updating the pull request as the App;
  - keeping the run metrics.
  
  That code is sandbox-only and is not ported.
- `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1` hides the subscription token from the agent's shell.
  It needs `bubblewrap`, `socat` and the AppArmor user-namespace sysctl on the runner.
  Claude Code's full Bash sandbox does not work nested inside it on hosted runners.
