# Operating a Run

What the operator does from a functional specification to the Retrospective, and what to do
when something goes wrong. Each step is one gesture; everything between the gestures is started
by the Product, and the Gates are the only pace. How a Run moves is on
[The Run and "next work"](../how-it-works/run-and-next-work.md); the Roles' side of each Gate is
on [Roles](roles.md).

Every dispatch below runs in the home repository and is accepted only from the operator's login
on `main`. The marks are explained in the [guide's README](README.md#the-three-marks).

## The operator's gestures at a glance

What the operator does, and when. Everything else is started by a merge, a review or the end of
the Run: the Stories, Designs, Code, Amendments, Revisions, the run report and the
Retrospective. Approving at the Gates is the Roles' work, on GitHub or from Jira
([Roles](roles.md)).

| Gesture | When: its trigger | How | Step |
| --- | --- | --- | --- |
| Prepare the specification | A Bounded context gets a new functional specification | `specification-index.ts`, a release of the Reference repository, a pull request moving `github.reference_tag` | [1](#1-prepare-the-specification) |
| Start the Run | The environment file pins a tag that holds the specification | `start-run` dispatch | [2](#2-start-the-run) |
| Read the usage and decide the tuning | The Architecture pull request asks for its review | A pull request of the home repository, or nothing | [4](#4-read-the-usage-and-decide-the-tuning) |
| Choose the Run scope | The Architecture pull request is merged: the Run waits for the operator | `scope` dispatch, then approve and merge its pull request | [5](#5-choose-the-run-scope) |
| Tune once from the report | The last code pull request of the scope is merged and the run report is out | A pull request of the home repository, or nothing | [7](#7-tune-once-from-the-report) |
| Carry an Improvement | The Retrospective is merged | `git apply` of its diff, one pull request each | [9](#9-carry-an-improvement) |
| Act on a failure | A "Work item stopped" comment, a red job, or a symptom of the table | The action its row names | [When something goes wrong](#when-something-goes-wrong) |

## Procedure

### 1. Prepare the specification

Write or normalise the functional specification to the format contract
([Writing the inputs](writing-the-inputs.md#the-functional-specification)), choose the Bounded
context's name (kebab-case: it becomes the Delivery repository's name) and its code (upper-case
letters and digits, never the prefix of a Standards file). Check it from the root of a checkout
of the home repository:

```sh
node product/scripts/specification-index.ts write <specification.md> <CODE> /tmp/specification.index.md
```

It prints every line that breaks the contract and writes nothing, or writes the index. Then add
the specification under `functional-specs/` of the Reference repository through its review, tag
a new release, and move the environment file's `github.reference_tag` to it through a pull
request of the home repository.

- **Done when:** the script writes the index, and the environment file pins a tag that holds
  the specification.
- **Unverified** for a real specification: its size against a model's context window, and its
  conformance, are [Early check 9](early-checks.md#9-the-first-real-specification). The slice's
  synthetic specification passed the same script at start-run ([slice][slice]).

### 2. Start the Run

```sh
gh workflow run start-run.yml -R <organization>/<home> \
  -f context=<bounded-context> -f code=<CODE> -f specification=functional-specs/<file>.md
```

Start-run checks everything before it creates anything, then creates the Delivery repository,
and Planning opens the Plan pull request there ([Starting a Run](../how-it-works/repositories.md#starting-a-run)).
A refusal lists every reason in the run's summary and creates nothing.

- **Done when:** the Delivery repository exists and its first pull request, the Plan, asks its
  owners for review; where a holder decides from Jira, its Review issue exists.
- **Verified** ([slice][slice]): run [48518364405](https://github.com/aidlc-sandbox/aidlc/actions/runs/48518364405)
  created `depreciation` and opened `depreciation#1`, whose Review issue AIDLC-46 the `review`
  dispatch created.

### 3. Planning and Architecture

The owners decide the Plan; its merge starts Architecture by itself. The merge of the approved
repository manifest makes provisioning create every Target repository.

- **Done when:** the Architecture pull request is merged and the Target repositories it names
  exist.
- **Verified** ([slice][slice]): `depreciation#3` (2 Targets, 12 decisions) was merged and
  `depreciation-service` and `depreciation-app` were provisioned.

### 4. Read the usage and decide the tuning

Before the Architecture Gate, read the usage of Planning and Architecture and extrapolate Code:
on Copilot, their Agent records and the organization's premium requests
([Runtime](runtime.md), step 4). Change model, effort or limits only through a pull request of
the home repository.

- **Done when:** the extrapolation is written down, and either nothing changes or the change is
  merged.
- **Verified** ([slice][slice]) on the Claude Code adapter, from the utilization deltas of a
  report dispatched by hand: Code was extrapolated to two to four five-hour windows, and nothing
  changed until the Run's report. On Copilot the reading differs: step 4 of
  [Runtime](runtime.md).

### 5. Choose the Run scope

After Architecture the Run takes no epic until the operator chooses, with the Product Manager:

```sh
gh workflow run scope.yml -R <organization>/<home> -f context=<bounded-context> -f epics=<all, or DEP-E01 DEP-E02>
```

It opens a pull request that changes only `docs/run.yaml`; its merge starts Stories for each
epic now in the scope ([Choosing the Run scope](../how-it-works/run-and-next-work.md#choosing-the-run-scope)).

- **Done when:** the scope's pull request is merged and a Stories pull request opens for each
  epic.
- **Verified** ([slice][slice]): `depreciation#2` put DEP-E01 in scope.

### 6. Stories, Design and Code

Each Gate's merge starts what follows: the stories of each epic, its Design when it has an app
Target, then Code per story and Target, one at a time per Target. A Gap reported on the way
opens an Amendment of the upstream Artifact, which its owners decide like any other pull
request ([Gaps and Amendments](../how-it-works/amendments.md)). The operator does nothing here
unless something goes wrong ([below](#when-something-goes-wrong)).

- **Done when:** the last code pull request of the scope is merged, the evaluation of that
  merge says the Run is over and dispatches `report`, whose artifact shows the five success
  criteria ([Measuring a Run](../how-it-works/measuring.md)).
- **Verified** ([slice][slice]) on the Claude Code adapter: 15 Work items to the last merge
  (`depreciation-app#5`), one Gap, its Amendment and two Code for the changed Contract, and the
  report of run [48662402602](https://github.com/aidlc-sandbox/aidlc/actions/runs/48662402602).
  **Unverified** on `gh-aw` with `engine: copilot`: the acceptance pass proves it
  ([Runtime](runtime.md), step 5).

### 7. Tune once from the report

Read the Agent records the report summarises (durations against `timeout`, turns against
`max_turns`, refused commands) and change what they show is wrong, once, through a pull request
of the home repository. `timeout` and `max_turns` follow the
[tuning rule](../how-it-works/measuring.md#tuning-the-limits).

- **Done when:** the tuning's pull request is merged, or it is written down that nothing changes.
- **Verified** ([slice][slice]): `max_turns` was raised for the two Code Agents and for
  Architecture (aidlc#72) from turns read as the CLI's `num_turns`, then put back once the
  records counted model requests, of which no execution had used two thirds of its limit.

### 8. The Retrospective

Nothing to dispatch: the evaluation that finds the Run over claims the Retrospective, and its
Agent opens `docs/retrospective.md` in the Delivery repository for the Product steward
([The Retrospective](../how-it-works/retrospective.md)). Its merge sends the last run report,
which counts it as the seventh type of First-pass approval.

- **Done when:** the Retrospective is merged, and the last report shows its row.
- **Verified** ([Retrospective of the slice][retro]): `depreciation#9`, "7 Findings,
  6 Improvements", one Revision, merged; report run
  [48775641776](https://github.com/aidlc-sandbox/aidlc/actions/runs/48775641776).

### 9. Carry an Improvement

The Product steward carries each Improvement it agrees with, one pull request each. An
Improvement is a unified diff against one file as the Retrospective's Agent read it, with its
commit message and trailer, in the merged `docs/retrospective.md`
([What it writes](../how-it-works/retrospective.md#what-it-writes)).

1. Copy the Improvement's diff from the merged Retrospective into a file, and check it against
   the repository it belongs to: `git apply --check <diff>`. A file changed since the
   Retrospective may need the diff redone by hand.
2. On a branch of that repository, `git apply <diff>`, and commit with the Improvement's own
   message, which ends with the trailer
   `Improvement: <organization>/<delivery repository>#<improvement id>`.
3. In the home repository, run what the changed file requires, and commit it separately: after a
   change under `product/`, `npm run generate`; after one to `product/agents/`,
   `product/skills/` or `product/AGENTS.md`, also `npm run generate:gh-aw -- corporate`. Update
   the Product documentation pages it touches, in the same pull request.
4. Open the pull request; it passes the repository's own review and checks. An Improvement to
   the Reference material is a proposal to its owners; once merged there, it reaches the Product
   only with a new tag pinned in the environment file.
5. Merge with a merge commit, so that the Improvement's commit, and its trailer, stay in the
   history.

An Improvement with no file to change, such as a rule for writing specifications, is prose: carry
it to whoever owns that practice.

- **Done when:** the Product's `evidence` dispatch for the same Run lists the Improvement under
  `improvements.applied`, and the next Retrospective reads it there.
- **Verified** ([Retrospective of the slice][retro]): DEP-I06 was applied with `git apply`,
  committed with its trailer, its reference page regenerated in a second commit, merged as
  aidlc#83, and the `evidence` run [48783631850](https://github.com/aidlc-sandbox/aidlc/actions/runs/48783631850)
  listed it as applied.

## When something goes wrong

Every stopped Work item says why, and the ways on, in the agent App's "Work item stopped"
comment, or in the run's summary for a proposal that opened no pull request
([Stopped Work items and the ways on](../how-it-works/run-and-next-work.md#stopped-work-items-and-the-ways-on)).

| Symptom | Action | Mark |
| --- | --- | --- |
| A job failed on GitHub's side (a 503, a GraphQL error), or a tool was missing on the runner | Re-run the failed jobs: they run again with the same inputs, and nothing is claimed twice | **Verified** ([slice][slice]): provisioning's 503, the Stories Agent's missing `socat`, and `checks / ready`'s GraphQL error each passed on a re-run |
| A proposal failed for a defect of the Product: a claimed branch with no pull request | Fix the Product, then delete the claim's branch and dispatch the Run repository's `aidlc` stub with no inputs | **Verified** ([slice][slice]): the first Code job, after aidlc#69 |
| A code pull request stays a red draft | The Tech Lead asks for the fix with "Request changes"; the Revision reads the failed checks | **Verified** ([slice][slice]): `depreciation-app#1` (a test over its timeout) and `depreciation-service#1` (formatting, after ticket 79) |
| A pull request waits on a Gap | The Amendment's owners decide it; its merge starts what depends on it | **Verified** ([slice][slice]): `depreciation#6`, then Code for the changed Contract on both Targets |
| The Revisions ran out | Push by hand and approve; or close the pull request, delete its branch and dispatch the stub; for an Amendment, closing it refuses it | **Unverified**: the slice never reached the limit |
| A Retrospective missed a defect | "Request changes" with a line comment naming it | **Verified** ([Retrospective of the slice][retro]) |
| A stale proposal should be redone from nothing | Close it, delete its branch, dispatch the stub with no inputs | **Verified** ([Retrospective of the slice][retro]): `depreciation#8` closed, `depreciation#9` proposed afresh |
| The usage limit stopped an Agent (on Copilot, the premium requests) | Re-run the failed jobs once the budget allows | **Unverified**: the slice never reached a limit, and Copilot's message is still to recognise |
| A holder decided in Jira and the issue got no confirmation comment | Read the rule's audit log in Jira; dispatch `review` by hand with the issue key (`gh workflow run review.yml -f issue=<KEY>`); the operator also gets Jira's error email | **Unverified**: never needed in the slice |
| A Run is stopped for good, or unfinished | Leave it stopped and dispatch `retrospective` with the Bounded context: it looks back on the Run as it is | **Unverified**: its refusal was seen live, never its claim |
| The Jira mirror's run failed | Nothing: the next event, or a run by hand, writes the rest. A failure is seen in Actions only | **Verified** ([proof loop][proof]): a 503 from Jira left the proof Run without epics in Jira |

## Portability

The gestures are native GitHub ones and the same on GitHub Enterprise Cloud. On `gh-aw` a
"Work item stopped" comment points to the run and to `gh aw audit` for the cause, which the
compiled workflow does not pass on ([The Run and "next work"](../how-it-works/run-and-next-work.md#portability)).

[slice]: ../../.scratch/release-1/issues/74-run-the-vertical-slice.md
[proof]: ../../.scratch/release-1/issues/73-gh-aw-proof-loop-on-engine-claude.md
[retro]: ../../.scratch/evaluation-stage/issues/08-the-retrospective-of-the-vertical-slice.md
