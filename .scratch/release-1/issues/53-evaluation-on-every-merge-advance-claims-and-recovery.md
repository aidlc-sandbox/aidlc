# 53: Evaluation on every merge: advance, claims and recovery

**What to build:** the wiring that makes every merge wake one evaluation of the whole Run. The reusable workflow's `guard` job (no secret) checks the actor and reads the event; `advance` reads the snapshot of every repository of the Run, calls "next work", creates each claim branch with the App token (the branch name is the identity and the claim, so two racing evaluations never start the same work twice), and returns a matrix to the `agent` job. Evaluations queue per repository. A push to `main` of a delivery or target repository, a stub dispatch with no inputs, and the end of a run that published a pull request each start the same evaluation. The no-input dispatch also lists claimed branches with no pull request; re-running a failed job finds its claim and uses it; closing a pull request and deleting its branch makes the Work item startable again. The evaluation that finds the Run over says so in its summary (dispatching `report` is wired in ticket 71). See the spec, user stories 10–12, 18–22; section "Orchestration"; ADR-0011.

**Blocked by:** 50, 52

**Status:** resolved

- [x] Merging the Plan pull request claims `aidlc/architecture/<code>` and starts the agent job for it (the Architecture Agent itself arrives in ticket 54)
- [x] `advance` runs no Agent; `guard` holds no secret; the invariants script passes on the new jobs
- [x] Two evaluations racing for one branch create it once; the "two evaluations racing for one branch" and "an Agent job started by `push` to `main`" unverified items are settled and recorded here
- [x] A stub dispatch with no inputs starts whatever is missing and lists claimed branches without a pull request in its summary
- [x] A re-run of a failed agent job reuses its claim
- [x] The Run-over summary appears when nothing can start and nothing is open
- [x] Product documentation: the "run and next work" page and the Stages flowchart (diagram 1)

## Comments

**2026-12-07, resolved (PR #25, merged as `2abf62c`).** Verified live on
`aidlc-sandbox/depreciation`, with every gesture made as `fabio-vitali`, the operator.

- **`test` was green** on the pull request: 322 tests passed, `checks/run.ts` reported `ok` for
  all seven checks, and actionlint passed on `evaluate.yml`. The invariants check accepts
  `advance`: it has the `agent` environment, the actor and triggering-actor guard, and
  `contents: read`.
- **A dispatch with the Plan pull request still open** (run 47883057852):
  - `aidlc / guard`, then `evaluate / guard` and `evaluate / advance`, all green;
  - the summary read "Nothing can start." and did not report the Run over;
  - `dispatch`, `revise` and both follow-up evaluations were skipped.
- **Merging the Plan pull request** (`depreciation#1`, merge `9959078`, run 47883334114):
  - The Gate: `aidlc-proxy-reviewer` approved as Functional Expert with its token from `.env`.
    This was outside the Jira path, which is not built yet, as agreed with the developer.
    `fabio-vitali` then approved, and merged.
  - `advance` minted a read-only token ("Creating token for all repositories owned by
    aidlc-sandbox"), then a claim token for `depreciation` only.
  - It wrote "`aidlc/architecture/DEP` in `aidlc-sandbox/depreciation`: claimed, its Agent
    starts". The branch was created at `9959078`, the `main` commit it read.
  - The matrix job `evaluate / aidlc/architecture/DEP` called the adapter. Its `guard` failed
    with "the Stage "architecture" has no Work item in the adapter yet", and `read`, `agent`
    and `publish` were skipped. The claim stayed.
  - `evaluate-again` ran after the failure. Its summary listed the branch under "Claimed
    branches with no pull request", followed by the ways on.
- **A dispatch with no inputs lists the claim** (run 47883700914): "Nothing can start.",
  then `aidlc/architecture/DEP` under "Claimed branches with no pull request".
- **A re-run of the failed job reuses its claim** (run 47883334114, attempt 2, "Re-run
  failed jobs"):
  - `evaluate / advance` kept its start time from attempt 1 (17:49:55): it did not run again.
  - Only the matrix job ran again (17:51:18), with the same inputs. It failed in `guard` for
    the same reason.
  - No branch was created twice. `evaluate-again` ran once more and listed the same claim.
  - That the Agent's commit goes onto the claim is seen first with a real Agent in ticket 54.
- **Deleting the branch makes the Work item startable again** (run 47884099719): after
  `DELETE aidlc/architecture/DEP` and a dispatch, `advance` claimed it again at `9959078`. The
  adapter failed the same way, and `evaluate-again` listed the claim. The branch is left
  claimed for ticket 54.
- **"Two evaluations racing for one branch" is settled: GitHub creates a ref once.**
  - Three concurrent `POST /repos/aidlc-sandbox/depreciation/git/refs` for a throwaway branch
    at one commit answered one `201 Created` and two `422 "Reference already exists"`. The
    branch was then deleted.
  - `claimOutcome` reads that 422 as a race another evaluation won, and starts nothing.
  - Inside one repository, evaluations queue in the `advance-<delivery>` group anyway.
- **"An Agent job started by `push` to `main`" is settled for the environment, not yet for the
  Agent.**
  - The `push` run of the merge ran `advance` in the `agent` environment with the App's secrets.
  - It also called the adapter, whose jobs use the same environment on the same ref.
  - That the Agent itself runs is seen in ticket 54, the first Stage with an Agent after
    Planning.
- **The Run-over summary was not seen live.** The Run is far from over. `advance.test.ts`
  covers it, and `advance` exposes `run_over` for ticket 71.

**Decisions taken here:**

- **The evaluation is its own reusable workflow, `evaluate.yml`** (`guard`, `advance`, then the
  adapter as a matrix). Four callers use it:
  - `aidlc` for a push to `main` or a dispatch on `main`;
  - `aidlc` once more (`evaluate-again`) when the first evaluation started Agents, even if
    some failed, so their claims are listed at once;
  - `aidlc` after a Revision that published (`evaluate-after-revise`, from the adapter's new
    `published` output);
  - start-run after Planning.
  It is only one level deep: what a follow-up evaluation starts waits for the next event.
- **Two App tokens in `advance`, and neither reaches an Agent:**
  - a read-only token for the whole organization (contents, pull requests and issues), because
    the Targets are known only once the manifest is read, and only those that exist can be
    named;
  - a contents-write token scoped to the repositories it claims in.
- **The actor guard of an evaluation admits the operator only.** A Revision started by the
  Proxy reviewer therefore gets no follow-up evaluation (spec user story 102). The next push or
  dispatch does that work.
- **The claim is the branch at the `main` commit the evaluation read.** The adapter still
  checks out `main` for a proposal, and its push is a fast-forward of the claim.
- **The adapter's inputs are the two parts of the branch, `aidlc/<stage>/<subject>`.** An
  Amendment gets `stage: amend`, and Code for a changed Contract gets
  `subject: <target>/<contract>-<n>`. Ticket 62 and later add what the branch does not say
  (the Target).
- **A claim GitHub refuses for any reason other than "already exists"** is named in the
  summary and left to the next evaluation. The other claims still start.
- **Reading the snapshot:**
  - The code comes from `docs/specification.index.md`.
  - `docs/run.yaml` is the string `all` or a list of epic identifiers. Anything else stops the
    evaluation.
  - Decisions are `docs/adr/*.md`, stories `docs/stories/*.md`, and a Design is approved when
    `docs/designs/<epic>/design.md` is on `main`.
  - A Contract is a digest of its file names and blob SHAs: in the Delivery repository
    `docs/contracts/<target>/*`; in a Target `src/main/contracts/*` (its own) and
    `contracts/<provider>/*` (the ones it consumes).
  - A Target repository with no `main` yet, or one the App cannot see, does not exist yet.
- **`work-items.ts` is the one `WorkItem` and `branchOf`.** `next-work.ts` and the adapter use
  it; the adapter's `WorkItem` now has `kind` in place of `stage`.

**Known limits, from the code review:**

- Two evaluations in different repositories can each claim a different Code branch on one
  Target if their snapshots straddle a merge. For example, a story from the older snapshot and
  a changed Contract from the newer one. The window is seconds wide. The one-open-code-branch
  limit holds otherwise.
- If `advance` dies between creating claims and writing the matrix, those claims get no Agent
  until "delete the branch and dispatch".
- A skipped matrix job shows its name as `matrix.branch`, because GitHub does not expand the
  matrix of a job that does not run. This is cosmetic.
- "Evaluation" and "claim" are not in `GLOSSARY.md` yet.
