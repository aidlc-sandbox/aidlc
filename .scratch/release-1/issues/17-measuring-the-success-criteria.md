# Measuring the success criteria

Map: [Release 1 map](../map.md)
Type: grilling
Status: open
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
