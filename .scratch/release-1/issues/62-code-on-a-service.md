# 62: Code on a service

**What to build:** when a story's Target is a `service` and the Target's queue is free, the `code-service` Agent works test-first on `aidlc/code/<story>` in the Target repository. Before the Agent the adapter builds and installs the Devkit libraries locally and brings the Target's contract copies in line with the approved Contracts; the Agent reads the index and the story's `covers` plus one hop, the Standards and Devkit for its kind, and the `integration.md` of only the entries in the approved `reuses`. It runs build, lint and tests in its own run and self-reviews against the Standards and the story before writing the body. After it the adapter runs the product's checks, commits with Conventional Commits footers `Refs: <story>` and `Implements: <tasks>`, and opens a draft. A red draft names the failed check and the rules it touches, and the App requests the owning team's review; "Request changes" on a red draft starts a Revision that receives the failed checks' output. A Catalog entry needed outside `reuses` is reported as a Gap. See the spec, user stories 16–17, 40, 80–82, 91–92, 95–96; sections "Code stage quality bar", "Links from code", "The Claude Code adapter".

**Blocked by:** 59, 61

**Status:** resolved

- [x] `code-service` definition (`sonnet`, `medium`, 60 minutes, 200 turns) and Skills `code-service` and `test-first`
- [x] Once the Stories pull request merges, the evaluation starts the service code Work item in the Target repository (the "evaluation at the end of a publishing run starting work in another repository" unverified item is settled here)
- [x] Business-rule tests carry the rule's identifier; unit tests without the framework for rules, `@QuarkusTest` for operations, topics and repositories; Catalog services as WireMock stubs and in-memory connectors
- [x] The pull request opens as a draft with the footers on its commits
- [x] On a red draft the App requests the `tech-lead` team's review (the "App requesting a team's review with Members read" unverified item is settled here); a Revision on it receives `checks.md` (the Revision is covered by the tests only, see Comments)
- [x] The "Docker under the scrub" unverified item is settled on the first run and recorded here

## Comments

**2026-12-07, from ticket 53.** The evaluation calls the adapter with `stage: code` and
`subject: <story>`. The Target is not in the branch, so this ticket adds it as an input (the
evaluation knows it from `start.item.target` in `core/advance.ts`). The adapter's checkout of a
Target repository from a run of another repository uses that run's `github.token`. That works
for public sandbox repositories, but not for private ones.

**2026-12-08, from ticket 59.** The push run of `depreciation#4` (merge `87135e6`) claimed
`aidlc/code/DEP-E01-S01` in `aidlc-sandbox/depreciation-service` at its `main` (`dbdf4d1`). The
adapter's `guard` failed with "the Stage "code" has no Work item in the adapter yet". DEP-E01-S01
has one Task, `DEP-E01-S01-T1` on `depreciation-service`, with the operations
`listFiscalPeriods` and `onFiscalPeriodStatusChanged`. To run it, delete
that branch in `depreciation-service` and dispatch the `aidlc` stub of `depreciation` with no
inputs.

**2026-12-08, from ticket 61.** The CI overlay of every Target now requires `checks / devkit`,
`contracts`, `rule-tests`, `operations`, `catalog-reuse` and `deployment`, and its last job,
`ready`, marks a draft ready once they pass. It does that only on an `aidlc/code/…` branch of
the Target, and only for the agent App's and the operator's events.

- The code stories are the branch's story plus the stories that the `Refs:` trailers name. Each
  commit the adapter makes must carry `Refs: <story>`.
- `operations` needs every OpenAPI operation of the story's Tasks served with its
  `operationId` (`@Operation(operationId = …)`).
- `rule-tests` needs every rule of `covers`, and every example of a covered section, in a test's
  method name or `@DisplayName`.
- A red draft stays a draft. Asking the team's review on it is this ticket's.
- On the probe, marking ready requested nobody, because the author was the team's only member.
  Check that a pull request authored by the App asks `tech-lead`.

**2026-12-08, resolved (PR #36, fixes #37 and #38).** What was verified live:

- **The run.** I deleted `aidlc/code/DEP-E01-S01` in `depreciation-service` and dispatched the
  `aidlc` stub of `depreciation` with no inputs. The evaluation of `depreciation` (run
  48147353835) started the Work item, and its `publish` wrote to `depreciation-service`. That
  settles "evaluation at the end of a publishing run starting work in another repository".
- **Before the Agent.** The adapter installed the Devkit libraries (two `BUILD SUCCESS`). The
  Contract copies were already in line with `depreciation` at `87135e6`, so there was no
  alignment commit.
- **The Agent.** It ran `claude-sonnet-5-5` and ended `success` after 167 turns in 835 s. It used
  10.8 M tokens in and 108 k out; the subscription stood at 10 % (five hours) and 24 % (seven
  days).
  - Denied: compound Bash commands that start with `cd` into the view or the reference, under
    `dontAsk`. The Agent went on with single commands.
  - The Agent's self-check (`target-checks.ts self-check`) passed: both Contract copies match, and
    all 7 rules and examples of DEP-E01-S01 have a test that names them.
- **Docker under the scrub: settled, and not available.** Inside the Agent's sandbox, `docker ps`
  answers "Cannot connect to the Docker daemon at unix:///var/run/docker.sock". Quarkus Dev
  Services therefore fail, and so does every `@QuarkusTest`/`*IT`.
  - The Agent ran its 51 unit tests (`-Dtest='*Test'`) and left the `*IT` tests unrun.
  - The Target's `checks / devkit` ran them with Docker: 72 tests, `BUILD SUCCESS`, coverage
    included.
  - So the CI of the draft is the first run of the integration tests, and a red draft is the
    expected way to learn that they fail.
- **Spotless inside the sandbox.** `spotless:check` fails with "Empty 'commondir'". The work tree
  is a git worktree whose common directory the sandbox does not show. The Agent ran
  `spotless:apply` and verified with `-Dspotless.check.skip=true`. The Target's CI ran Spotless
  normally, and it passed.
- **The draft and the footers.** `publish` passed the path check: 53 files, all inside `writes`
  and outside the protected paths. It opened the draft
  [depreciation-service#2](https://github.com/aidlc-sandbox/depreciation-service/pull/2).
  - Its single commit is by `aidlc-sandbox-agent[bot]`:
    `feat(DEP-E01-S01): Fiscal periods and their status`, with `Refs: DEP-E01-S01`,
    `Implements: DEP-E01-S01-T1` and `Product: aidlc-sandbox/aidlc@60c8f8b…`.
  - The body carries 2 Gaps upstream and 7 Open questions:
    - Gap: `listFiscalPeriods` declares no `503`.
    - Gap: the field names of `FiscalPeriodStatusChanged` differ from the published Fiscal
      Calendar specification.
    - Questions: Q1–Q7.
  - The test files: unit tests without the framework for the rules (`FiscalYearTest`,
    `CallerTest`, `ListFiscalPeriodsTest`, `RecordPeriodStatusTest`); `@QuarkusTest` `*IT` for
    the resource, the consumer and the repository; the Fiscal Calendar as a WireMock stub
    (`FiscalCalendarStub`).
- **Green.** All six required checks passed on #2. `ready` marked it ready, and
  `aidlc-sandbox-agent[bot]` requested the review of the `tech-lead` team. That settles "App
  requesting a team's review with Members read" on a pull request the App authored. #2 waits
  for the Tech Lead's review.
- **Red: a probe without an Agent.** I opened draft
  [depreciation-service#3](https://github.com/aidlc-sandbox/depreciation-service/pull/3) as the
  operator, on `aidlc/code/PROBE-62`, changing a Contract copy. It found two bugs:
  - **#37.** `red` was skipped although `verdict` reported `red=true`. GitHub skips a job when
    any job before it failed, a dependency's dependency included. `red` now starts with
    `!cancelled()` next to its own login guard. The workflow invariants allow a status function
    only next to a job's own guard.
  - **#38.** With one failed check, download-artifact put its file straight into `reports/`, and
    the comment said "No output was kept". Each check now writes `<check>.txt`, and `verdict`
    downloads with `merge-multiple`.
  - After both fixes, `contracts` failed, `verdict` passed and `red` ran. The App commented with
    the marker, the CAUTION callout and the `::error` line of `contracts`, and requested the
    `tech-lead` team's review. The probe is closed and its branch deleted.

Known limits:

- **A Revision on a red draft is not verified live.** The red PR was the operator's, so it
  starts no Revision. `checks.md` reaching the view is covered by the tests and by the local dry
  run of `read`/`prepare` only.
- **Each red run adds a new comment and does not edit the earlier one.** `read` takes the latest
  App comment with the marker.
- **The Agent cannot run its integration tests**, because there is no Docker in its sandbox. If
  a later Target needs them in the Agent's own run, it needs a Docker socket inside the sandbox
  or Testcontainers Cloud. Both are outside the free sandbox.

