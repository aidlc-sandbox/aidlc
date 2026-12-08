# 58: Scope dispatch

**What to build:** the operator chooses the Run scope (all epics, or named ones) with a `scope` dispatch in the home repository. It opens a pull request on `aidlc/scope/<code>` changing only `docs/run.yaml`, reviewed and merged like any other; no Work item and no Agent. It refuses an identifier that is not an epic on `main`. See the spec, user stories 7–9; section "Orchestration" (Events).

**Blocked by:** 50

**Status:** resolved

- [x] With the epics on `main`, a `scope` dispatch naming one epic opens a pull request changing only `docs/run.yaml`, owned by the operator
- [x] An identifier that is not an epic on `main` is refused with a message, and nothing is opened
- [x] The dispatch admits only the operator

## Comments

**2026-12-08, resolved (PR #31, merged as `69b504c`).** Verified live on
`aidlc-sandbox/depreciation`, with every dispatch sent by `fabio-vitali`, the operator.

- **`test` was green on PR #31:** typecheck, 381 tests (13 new in `core/scope.test.ts`),
  actionlint on `scope.yml` and all seven static checks. The invariants check accepts `open`:
  it has the `agent` environment, the actor and triggering-actor guard, and `contents: read`.
- **An identifier that is not an epic on `main`** (run 48117005649, `epics=DEP-E01, DEP-E09`):
  `validate` failed with "DEP-E09 is not an epic on main of aidlc-sandbox/depreciation; its
  epics are DEP-E01, …, DEP-E08". `open` was skipped and nothing was opened.
- **A repository that is not a Delivery repository** (run 48117128208, `context=reference`):
  "aidlc-sandbox/reference is not a Delivery repository of aidlc-sandbox/aidlc: its
  .github/workflows/aidlc.yml does not call the home repository's workflow". Nothing was opened.
- **Naming one epic** (run 48117613356, `epics=DEP-E01`, the developer's choice for the Vertical
  slice, by dialog): `validate` and `open` were green.
  - `open` minted the agent App token for `depreciation` alone.
  - It opened `depreciation#3`, "Run scope of DEP: DEP-E01", on `aidlc/scope/DEP`, authored by
    `aidlc-sandbox-agent[bot]`, with a review requested from `fabio-vitali` through CODEOWNERS.
  - The pull request has one commit, `24b2131`, whose parent is the `main` commit read
    (`21de1d4`). It changes only `docs/run.yaml`, which holds `- DEP-E01` under a two-line
    header. The trailers are `Scope dispatch: <run>` and `Product: aidlc-sandbox/aidlc@69b504c…`.
  - The body says "On `main`: no epic yet", "Comes into the Run scope: DEP-E01" and "Leaves the
    Run scope: nothing".
  - The five required checks passed. `aidlc / guard` and `aidlc / dispatch` passed too, and
    nothing was evaluated, because the App is not an admitted actor.
- **A dispatch with that pull request open** (run 48117868062, `epics=all`) was refused with
  "aidlc-sandbox/depreciation#3, a pull request of the Run scope, is open: merge or close it
  first".
- **The merge** (`6fa5304`, approved and merged as `fabio-vitali` with the developer's go-ahead,
  by dialog; push run 48117989045):
  - `advance` wrote "`aidlc/stories/DEP-E01` in `aidlc-sandbox/depreciation`: claimed, its Agent
    starts" and created the branch at `6fa5304`.
  - The adapter's `guard` failed with "the Stage "stories" has no Work item in the adapter yet",
    as expected before ticket 59. `read`, `agent` and `publish` were skipped.
  - `evaluate-again` listed `aidlc/stories/DEP-E01` under "Claimed branches with no pull
    request". **The claim is left for ticket 59**, whose first run finds it again (re-run the
    failed job, or delete the branch and dispatch).
  - `aidlc/scope/DEP` stays at `24b2131`. A merged pull request ends it in "next work", so it is
    neither open nor a claim.
- **The same scope again after the merge** (run 48118503455, `epics=DEP-E01`) was refused with
  "the Run scope on main of aidlc-sandbox/depreciation is already DEP-E01: nothing to open".
- **"The dispatch admits only the operator"** was verified by the core's tests, not live: no
  other account can dispatch in the home repository. Those tests cover another actor, a re-run
  by someone else, the agent App and a ref other than `main`.

**Decisions taken here:**

- **Two jobs, as provisioning has.**
  - `validate` holds no secret and reads with the home `GITHUB_TOKEN`.
  - `open` runs in the home repository's `agent` environment. It mints an agent App token for
    the Delivery repository alone, with `contents: write` and `pull-requests: write`, plans
    again, then writes the commit through the Git data API (tree, commit, then the ref) and
    opens the pull request.
  - The author is the agent App, so the operator, who owns `docs/run.yaml`, can approve.
- **The epics input is `all` alone, or identifiers separated by commas or spaces.** Repeats are
  dropped. The epics are written in the Plan's order.
- **An epic on `main` is the `id` of a `docs/epics/*.md` on `main`,** read by `deliveryMain`,
  the same function the evaluation uses. Nothing can be named before the Plan is on `main`,
  not even `all`.
- **The dispatch refuses:**
  - while a pull request of the Run scope is open (no update in place);
  - a scope equal to the one on `main`. `all` equals only `all`, because it takes a later
    epic of an amended Plan, and every epic by name does not.
- **A branch left by an earlier pull request of the Run scope** is moved to the new commit with
  a forced update.
- **`readMain` moved to `product/scripts/main-files.ts`,** shared by the evaluation and the
  scope dispatch. `provisioning.ts` exports `isDeliveryStub`.

**Known limits:**

- In the corporate environment the Delivery repository is private, and `validate`'s
  `GITHUB_TOKEN` cannot read it. `validate` would refuse it as "not a Delivery repository". It
  needs a read-only App token there. Provisioning's `validate` has the same limit
  (Portability of `repositories.md`). This one is noted in the Portability section of
  `run-and-next-work.md`.
- `docs/run.yaml` is not checked by a required check. A scope pull request opened before an
  Amendment that removes an epic could still be merged. The evaluation then ignores an epic
  that the Plan does not list.
- A `docs/run.yaml` on `main` that does not parse stops both the evaluation and the dispatch,
  so the dispatch cannot repair it. Only the dispatch writes the file.
