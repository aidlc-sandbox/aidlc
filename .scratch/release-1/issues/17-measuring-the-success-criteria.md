# Measuring the success criteria

Map: [Release 1 map](../map.md)
Type: grilling
Status: resolved
Blocked by: 09, 11, 14, 30

## Question

How is each of the five success criteria computed, from what data, and where is it reported?

The criteria are lead time from spec to approved code pull request, first-pass approval rate
per artifact type, test coverage of generated code, reuse rate of the catalog, and
traceability completeness. Decide the exact definition of each, the events or files it is
computed from, when it is computed, and the form of the report. No root-cause attribution and
no improvement loop: the evaluation stage is out of scope.

## Comments

**2026-11-29, from "Workflow stages and artifact flow".**

- Reuse can be counted from architecture decisions, which name every catalog and devkit entry
  they reuse.
- Pull request kinds, for the first-pass approval rate: Planning (Plan and epics together),
  Architecture (decisions and contracts together), Stories (one per epic), Design (one per
  epic with a user interface), Code (one per story and per target).
- Lead time runs from the functional specification of a bounded context being in the
  repository to the approval of the run's last code pull request.

**2026-11-30, from "Synthetic pilot inputs and the vertical slice".**

- The expected catalog reuse is known in advance: three entries of six, and two devkit
  libraries.
- Five planted cases have a known right outcome each (see the answer of ticket 04). They are
  not success criteria, but the report could show them.
- Only one epic reaches code, so traceability completeness is measured on that epic's chain.

**2026-11-30, from "Gate loop walking skeleton".**

- `claude -p --output-format json` gives per-run `duration_ms`, `num_turns`, `total_cost_usd` and token usage. The skeleton appended them to each pull request body as a table, which is a ready source for lead time and usage.
- Rule suites (`GET /repos/{owner}/{repo}/rulesets/rule-suites`) record whether a merge passed the rules or bypassed them. A merge with `pass` is a clean signal of a real approval.

**2026-12-02, from "Artifact layout, ownership and traceability".**

- Traceability data: YAML front matter of each artifact in the delivery repository (`id`,
  `covers`, `epic`, `decisions`, `targets`, tasks with `target` and `operations`); commit
  footers `Refs:` and `Implements:` in target repositories, kept by merge-commit-only rulesets;
  business-rule tests named after `DEP-BR-nnn`. The checker clones the delivery repository and
  the target repositories its `docs/repositories.yaml` lists; REST code search is too limited.
- Reuse: the `reuses` field of architecture decisions.

**2026-12-02, from "Spec ingestion and catalog consultation".**

- Reuse data is richer than `reuses`: the catalog consultation gives every catalog entry an
  outcome, `reused`, `rejected` or `not-relevant`, with citations for the first two. A rate
  can exclude `not-relevant` entries from its denominator. Expected on the synthetic inputs:
  3 reused, 1 rejected, 2 not relevant.
- Traceability completeness has a script-checked floor: every rule of the specification is in
  the `covers` of at least one epic, or listed in the Plan as excluded with a reason; the same
  holds for an epic's stories.

**2026-12-03, from "Methodology source for stage skills".**

- Every skill ends with a self-check walked before the pull request body. The first-pass
  approval rate is the measure of whether those self-checks catch enough before the gate.
- Agents list their marked assumptions under "Open questions" in the pull request body. Their
  count per pull request may be worth recording next to the first-pass approval rate.

**2026-12-04, from "Code stage quality bar".**

- Test coverage comes from the JaCoCo and Jest reports of the whole module, at an 80 % line
  threshold that the build enforces. The sandbox does not measure coverage of changed code.
- "Every entry in `reuses` is called by the code" is not checked per pull request. Measure it
  here, once on the approved epic. Per pull request, a script only fails code that calls a
  catalog entry outside `reuses`.
- A script checks that every covered `DEP-BR-nnn` and every `EX-nn` of a covered section has a
  test carrying its identifier. Its output is the code end of the traceability chain.

**2026-12-05, from "Jira mirror".**

- Jira is not a source for any criterion. It is a one-way copy of approved work, written
  after each gate; every measure is read from GitHub.

**2026-12-05, from "Stage orchestration".**

- The workflow stores no state (ADR-0011), so every measure is read from git and pull
  requests. A work item is one pull request on a branch `aidlc/<stage>/<id>`; its revisions
  are the "Request changes" reviews answered by the agent.
- First-pass approval of a work item is a merged pull request with no revision.
- A red draft is revised through a "Request changes" review too, so decide whether that
  revision counts against first-pass approval.
- Lead time starts at the start-run dispatch. A run is over when nothing can start and nothing
  is open, and the evaluation's job summary says so; nothing else is started at that moment, so
  a final report needs its own trigger or is computed on demand.
- The product SHA is in the footer of every pull request body and in the reply comment of
  every revision.

**2026-12-05, from the scope redraw.**

- Approvals from Jira are now in release 1, so "Jira is not a source for any criterion" may
  no longer hold. An approval or a rejection can be given in Jira, and the wait for a Jira
  reviewer is part of the lead time. Whether every measure can still be read from GitHub
  depends on where "Gate with Jira approvals" puts the evidence of a Gate, and on whether a
  rejection from Jira reaches the pull request as a "Request changes" review. This ticket
  waits on it.

**2026-12-05, from "Guardrails and audit".**

- Every pull request body (proposal) and revision reply comment carries an **Agent record**:
  product SHA, model, duration, turns and tokens, permission denials, inputs with their origin,
  and a link to the transcript. It lasts as long as the pull request and is the place to read
  per-execution measures (ADR-0012).
- Transcripts are Actions artifacts kept 30 days, so a measure that needs them must be taken
  within that window.

**2026-12-06, from the consistency review.** Superseded by
[Consistency across artifacts](37-consistency-across-artifacts.md): the run report gains a
section that counts Gaps, Amendments and Clarifications per kind of Artifact. Decided in the
review: First-pass approval keeps its six types and counts proposals only. An Amendment and
the Code Work item of a changed Contract are outside it and appear only in the new section. A
Revision that a merged Amendment starts still costs its pull request the First-pass approval.

## Answer

Every criterion is computed by one script, on demand, from git, pull requests and their
reviews. Nothing is stored between computations, so the report can be regenerated at any
time. Decided with the developer on 2026-12-05; nothing here was run. The glossary gains
**First-pass approval**. No ADR: the report is regenerable and its definitions are cheap to
change.

**Where and when**

- A `report` workflow in the home repository, with the delivery repository as its input. Its
  script lives under `product/` and is tested against a fixture snapshot of the repositories,
  as "next work" is (ADR-0011).
- It starts on a manual `workflow_dispatch`, and once on its own: the evaluation that finds
  "the run is over" (nothing can start, nothing is open) dispatches it. That is an event, not a
  poll.
- Jira is not a source. ADR-0014 keeps the evidence of a Gate decided in Jira on the pull
  request, as the Proxy reviewer's review, so every measure is still read from GitHub.

**Form**

- The job summary, plus an Actions artifact holding `report.md` and `metrics.json`. The
  sources (git history, pull requests, reviews, the Agent record in each body and revision
  reply) last as long as the repositories, so the report itself needs no keeping: download the
  artifact when a record is wanted, or run it again.
- Every rate is shown with its counts. On the vertical slice the denominators are tiny (one
  Planning, one Architecture, one Stories, one Design work item, then one code work item per
  story and target).
- No target values. The criteria must be measurable in release 1, not met, and with no human
  baseline a target would be invented. The only threshold is the 80 % line coverage the build
  already enforces.

**1. Lead time**

- Start: the first commit of the delivery repository, made by the start-run dispatch. It
  lives in git; the dispatch's own Actions run expires after 90 days.
- End: the merge of the run scope's last code pull request. The merge closes the work item,
  and a person merges even when the approval came from Jira.
- Broken down per work item and per Stage: from its first pull request opening to its merge,
  split into agent time (the sum of durations in its Agent records) and Gate wait (the rest).
  Waiting for a decision from Jira is Gate wait like any other: from ready for review to the
  Proxy reviewer's review.

**2. First-pass approval rate**

- A work item has **First-pass approval** when it is merged with no Revision, every commit on
  its branch is the App's, and its branch carried only one pull request.
- Against it: a Revision of a red draft, a rejection from Jira (the Proxy reviewer's "Request
  changes"), a person's commit on the branch, a stopped work item, and a work item proposed
  again after its branch was deleted. The branch `aidlc/<stage>/<id>` is the work item's
  identity, so all pull requests on it are one work item, and its lead time starts at the
  first.
- Denominator: finished work items, merged or stopped.
- Six types: Planning, Architecture, Stories, Design, Code on a microservice, Code on a
  frontend application.
- Shown next to it: mean Revisions per work item, and the count of "Open questions" in each
  first proposal.

**3. Test coverage**

- Line coverage of the whole module, per target, on the `main` of each target repository:
  JaCoCo for Quarkus, Jest for Angular.
- The `report` job checks out `main` and runs the build itself. That is deterministic,
  independent of any retention, and uses runner minutes but no subscription allowance, since
  no agent runs.
- Branch coverage and coverage of changed code stay out (the latter is already a sandbox cut).

**4. Reuse rate**

- Catalog: from the catalog consultation, `reused / (reused + rejected)`; `not-relevant`
  entries are left out of the denominator. Expected on the synthetic inputs: 3 reused,
  1 rejected, 2 not relevant.
- Realised reuse: how many entries in `reuses` are actually called by the code on the targets'
  `main`, using the same match against each entry's `integration.md` that "Code stage quality
  bar" uses to fail calls outside `reuses`. This is where "every entry in `reuses` is called"
  is measured, once on the approved epic.
- Devkit: the devkit libraries among each target's build dependencies. Expected: two. There is
  no consultation record for the devkit (a cut of "Spec ingestion and catalog consultation").

**5. Traceability completeness**

- Per rule, on the epic of the vertical slice. A `DEP-BR-nnn` covered by that epic has a
  complete chain when an epic covers it, a story covers it, that story has at least one task,
  the story's `decisions` exist, a commit with an `Implements:` footer for one of its tasks is
  in a target repository, and a test carries the rule's identifier.
- Rate: rules with a complete chain over rules covered by the epic. The report lists every
  missing link.
- Also reported: the script-checked floor (every rule of the specification is in an epic's
  `covers` or excluded in the Plan with a reason, and the same for the epic's stories), and the
  rule and example test check of "Code stage quality bar".
- The checker clones the delivery repository and the target repositories its
  `docs/repositories.yaml` lists.

**Two sections that are not criteria**

- Planted cases: the five cases of "Write the synthetic inputs", with the outcome checked by
  script for cases 1, 2 (catalog consultation) and 4 (`covers` of the stories and the test
  check), and "to check by hand" for the others.
- Agent usage per Stage: executions, duration, turns and tokens, summed from the Agent records.
  It feeds "Model and effort per stage, and the usage budget". Transcripts are not needed, so
  the 30-day window does not bind the report.

**Cut** (in the [register of cuts](../cuts.md))

- Target values for the criteria.

**Portability:** nothing in the definitions changes. In the corporate environment the
repositories are private, so the artifact is readable only by people with access to the home
repository; with Copilot through `gh-aw` the Agent record is shorter (ADR-0013), and agent
time per work item falls back to the linked run's duration until the full record is taken up
again. Coverage of changed code returns with the Devkit's corporate template and can be added
next to whole-module coverage.
