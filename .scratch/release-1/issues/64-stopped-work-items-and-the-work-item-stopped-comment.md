# 64: Stopped Work items and the "Work item stopped" comment

**What to build:** a non-converging Agent stops instead of burning the budget, and the operator knows what to do without reading logs. After a failed or cancelled agent or `revise` job, the `notify` job (no Agent) mints the App token and posts "Work item stopped" on the pull request (or reports the claim when there is none): the cause, the run, the product SHA and the three ways on (re-run; a push by hand and an approval; close, delete the branch and dispatch). It mentions nobody. The adapter writes the cause before exiting on `max_turns`, the usage limit (saying "re-run after the reset") or the path check. Stopped states are read from state by "next work", never stored. See the spec, user stories 93–94, 97; sections "Orchestration" (Stopped Work items), "Pull request body and comments".

**Blocked by:** 51, 53

**Status:** resolved

- [x] A forced failure of an agent job produces the comment with the right cause; re-running the job uses its claim
- [x] A Revision at `revision_limit` answers "Request changes" with the comment and runs no Agent
- [x] The "`notify` job after a `timeout-minutes` kill" and "what a usage-limit stop prints" unverified items are settled and recorded here
- [x] Product documentation: the Work item state diagram (diagram 7) on the "run and next work" page

## Comments

**2026-12-07, from ticket 53.** Every evaluation already lists the stopped Work items in its
summary, with the ways on (`evaluationSummary` in `core/advance.ts`). `notify` goes in the
adapter after a failed or cancelled `agent` job. The matrix job of `evaluate.yml` and
`evaluate-again` run after it.

**2026-12-08, resolved (PR #41, merged as `652e9c2`).** Verified live on `aidlc-sandbox/aidlc`
(a throwaway workflow) and on `aidlc-sandbox/depreciation` (a probe pull request, with the
developer's go-ahead by dialog). `depreciation-service#2` and `depreciation-app#2` were not
touched.

- **`test` was green** on #41: typecheck, 455 tests (12 new: 8 in `work-item-stopped.test.ts`, 2
  in `agent-record.test.ts`, 1 in `agent-work.test.ts`, the limit test rewritten), actionlint and
  all seven static checks.
- **"A `notify` job after a `timeout-minutes` kill" is settled, and the plan of ticket 26 would
  have failed.** A throwaway workflow on `probe/64-timeouts` of the home repository (run
  48171475843, branch deleted) showed:
  - A job killed by its own `timeout-minutes` ends **`cancelled`**, not `failure`. Its `always()`
    steps still run after the kill. Its outputs, those written before the kill and after it,
    reach the jobs after it.
  - A job after it whose `if` is `failure() || cancelled()` is **skipped**: `cancelled()` means
    the run was cancelled, and `failure()` means a job failed. Only `always()` and `!cancelled()`
    run.
  - A step killed by its own `timeout-minutes` ends `failure`, and the later `always()` steps of
    its job run.
  - A job cancelled while it waited in a concurrency group ends `cancelled` with no output at
    all (`{}`).
  - So `notify` says `always()`, then reads the results itself. Its `if` keeps its own login
    guard and has no `||`: `!(!contains(needs.*.result, 'failure') &&
    !contains(needs.*.result, 'cancelled'))`. An `agent` job with no `began` output was
    replaced in the queue of its branch, and stops nothing.
- **"What a usage-limit stop prints" is settled from the CLI's code, not live.** Reaching the
  limit would spend the sandbox's budget. I read the bundled code of `@anthropic-ai/claude-code-linux-x64`
  2.1.337, the pinned version:
  - The `result` has subtype **`success`**, with `is_error: true`, the text "You've hit your
    <limit> · resets <time>" and `api_error: "usage_limit_reached"`.
  - The assistant message before it carries `error: "rate_limit"`, the same `api_error`, and in
    `api_error_params.rate_limit_info` the limit (`rateLimitType`) and its reset (`resetsAt`).
  - **This was a bug.** `record` took that result for a success, so a stopped Agent's partial
    change would have been published. `agentRecord` now reads `isError`, `errorText` and
    `usageLimit`. `failureCause` says "the Agent stopped at the subscription's usage limit
    (`five_hour`), which resets at …: re-run after the reset". A `success` that is an error is
    no longer a success.
- **A forced failure of an agent job** (probe `depreciation#6`, branch `aidlc/stories/DEP-E09`):
  - The branch held a `CLAUDE.md`. `aidlc-proxy-reviewer` opened the pull request, and
    `fabio-vitali` requested changes (review 6250433056).
  - Run 48173563810: `read` planned Revision 1. `agent` failed in "Refuse agent configuration",
    before the CLI was installed, so no Agent ran. `publish` was skipped and `notify` passed.
  - The App's comment (7532900275):
    - "### Work item stopped · `aidlc/stories/DEP-E09`";
    - **Cause:** "the working tree holds agent configuration, so no Agent starts: CLAUDE.md";
    - the run, the product `652e9c2` and the three ways on;
    - the marker. It mentions nobody.
- **Re-running the failed jobs** (attempt 2): only `agent` and the jobs after it ran again.
  `guard` and `read` kept their attempt-1 times. `agent` downloaded the Revision's inputs that
  `read` had kept, and failed the same way. `notify` posted again with "attempt 2" (7532925437).
  That a re-run of a proposal finds its claim was seen live in ticket 53. The comment's text
  for a proposal, which goes in the summary, is covered by the tests.
- **A Revision at `revision_limit`:**
  - A throwaway workflow on the probe branch posted five reply markers as the App, on
    `pull_request`. Its ref `refs/pull/6/merge` is admitted by the `agent` environment.
  - Then `fabio-vitali` requested changes again (review 6250485479). In run 48174243083, `read`
    ended with no Agent; `agent`, `publish` and `notify` were skipped.
  - The App posted "Work item stopped" with the cause "it has had 5 of 5 Revisions
    (`revision_limit`), so no Agent runs for it: the review of `fabio-vitali` as the operator
    is not answered", and two ways on, with no re-run.
  - It posted one such comment for each "Request changes" not yet answered: the new review, and
    the first one, which the failed Revision had never answered.
- **"Next work" reads it back.** A dispatch of the stub with no inputs (run 48174579382) said
  "Nothing can start." It listed `aidlc-sandbox/depreciation#6`, on `aidlc/stories/DEP-E09`, as
  having reached `revision_limit`, with the ways on. #6 is now closed and its branch deleted.

**Decisions taken here:**

- **Every step of the adapter that fails writes its message as the step's `cause` output**
  (`fail()` in `agent-job.ts`). Each job passes the first `cause` it has. A failed job with no
  cause "failed at a step that names no cause: see the run". A cancelled one "reached its time
  limit (of N minutes for `agent`), or someone cancelled the run".
- **The `record` step names the Agent's own stop:**
  - its `max_turns`;
  - the usage limit;
  - its `timeout` (the step that runs the CLI then fails);
  - a cancel (that step is cancelled);
  - an error of its session.
  It does not run when the Agent never started, so the step that failed before it is the cause.
- **`read` refusing a pull request** (closed, on another branch, from a fork) is not a stopped
  Work item: it writes `refused=true`, and `notify` posts nothing.
- **At the limit, `read` posts the same "Work item stopped" comment** in place of the earlier
  limit comment. The cause is the limit, and the re-run is left out because it would stop the
  same way. The `revision-limit` marker per review stays, so each review is answered once.
- **For a proposal, `notify` writes the text in the run's summary**, next to the claim. Opening
  an issue stays cut (`cuts.md`, ticket 26).
- **The marker `WORK_ITEM_STOPPED_MARKER` moved to `core/work-item-stopped.ts`.** `next-work.ts`
  re-exports it.
- **Every cause is cut to one line, and `@` before a name gets a word joiner.** So a path that
  the Agent chose cannot mention anyone in the App's comment.
- **ADR-0007 is amended** for `notify`.

**Known limits:**

- **Any workflow file in a same-repository pull request reaches the App's key.** The `agent`
  environment admits `refs/pull/*/merge`, so such a workflow runs with its secrets. The
  probe's fixture used exactly that. It needs push access to the repository, which already
  allows much more, but a corporate setup should admit only `main` and the reusable workflows'
  own refs, or require the operator's approval on the environment.
- **A usage-limit stop is read from the CLI's code, not from a live stop.** The first real stop
  should be checked against the record's summary line "stopped by the usage limit".
- **The state diagram was not looked at rendered.** `npm run check` does not parse Mermaid. Look
  at it on GitHub at the next documentation pass (ticket 75).
- **`notify` adds a runner only when a job failed**, but its `npm ci` makes it about 25 s.

