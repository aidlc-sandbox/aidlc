# Measuring a Run

The run report computes the five success criteria of a [Run](../../GLOSSARY.md#workflow) from git
and pull requests alone: lead time, [First-pass approval](../../GLOSSARY.md#workflow), test
coverage, reuse and traceability. Three more sections follow, which are not criteria: the planted
cases, Agent usage per Stage, and Gaps, Amendments and Clarifications per kind of Artifact.

Nothing is stored. Every run reads everything again, so the report can be computed at any time
and needs no keeping. Every rate shows its counts, and there are no target values. Jira is not a
source: a decision taken in Jira reaches the pull request as the Proxy reviewer's review
([ADR-0014](../adr/0014-a-gate-decided-in-jira-is-recorded-as-a-review-by-a-proxy-reviewer.md)),
and the report reads it there.

## When it runs

The workflow `report` runs in the home repository, with the Delivery repository as its input.

- **When the Run is over.** The [evaluation](run-and-next-work.md#the-end-of-a-run-and-the-retrospective)
  that finds the Run's code approved sends the home repository a `report` dispatch, in the same
  pass that claims the Retrospective. Only an evaluation that an event of a Run repository woke
  sends it, never a follow-up evaluation, so the Retrospective's Agent does not build the report
  twice. The merge of the Retrospective wakes an evaluation that finds the Run over again
  and sends the last one, the first to count the Retrospective as merged.
- **By hand.** The operator dispatches `report` with the name of the Delivery repository. On a
  Run in progress the report is **partial**: it says so at the top, and shows every figure as it
  stands.

```mermaid
flowchart LR
  eval["evaluation woken by an event:<br>the Run's code is approved"] -- "report dispatch (agent App)" --> guard
  op[operator, by hand] -- workflow_dispatch --> guard
  guard[guard] --> read["read (agent)<br>Run history, main, Catalog, Devkit"]
  read --> sources["sources (agent), one job per Target<br>main and the Devkit, no build"]
  sources --> cov["coverage, one job per Target<br>fresh build of main"]
  read --> report[report]
  cov --> report
  report --> out[/"job summary<br>artifact run-report: report.md, metrics.json"/]
```

- **`guard`** holds no secret. It admits the agent App for a dispatch and the operator by hand,
  and names the Delivery repository. A dispatch only names a repository: nothing it carries is
  trusted.
- **`read`** runs in the `agent` environment with the agent App's read-only token. It refuses a
  repository whose stub does not call this home repository's workflow, then reads the Run
  history, `main` of the Delivery repository and of each Target that exists, and the Catalog and
  the Devkit index at the pinned tag, with a token narrowed to the Reference repository.
- **`sources`** runs in the `agent` environment and builds nothing. One job per Target, it checks
  out the Target's `main` and, for a service, the Devkit, with the agent App's read-only token
  narrowed to them, and hands them over as an artifact.
- **`coverage`** builds each Target's `main` afresh, one job per Target, as its CI overlay does,
  and reads its whole-module line coverage. It runs the Run's code, so it holds no secret
  ([ADR-0012](../adr/0012-guardrails-limit-what-an-agent-can-reach-not-what-it-can-run.md)): it
  builds what `sources` handed over.
- **`report`** computes the report and writes it to the job summary and to the artifact
  `run-report`, with `report.md` and `metrics.json`. A Target whose build left no coverage is
  "not measured"; the report itself does not fail.

One run at a time per Delivery repository; a newer wake replaces one still waiting. The core is
[`run-report.ts`](../../product/scripts/core/run-report.ts); the executor is
[`report.ts`](../../product/scripts/report.ts).

## The Run history

The report reads one snapshot, the **Run history**
([`run-history.ts`](../../product/scripts/core/run-history.ts)): every pull request of the Run on
an `aidlc/` branch, in the Delivery repository and in its Targets, with its body and the earlier
versions of its body, reviews, line comments, comments, commits with their authors, the check
runs of its head commit, and its state. The [Retrospective](../../GLOSSARY.md#workflow)'s
[evidence pack](#the-evidence-pack) is a second function over the same snapshot, so the executor
that reads it is shared.

The [Agent records](guardrails-and-audit.md#the-agent-record) are read back from what the adapter
rendered: the proposal's in the body, each Revision's in its reply. A Revision rewrites the body
with its own record, so the proposal's survives only in the body's earlier versions, which GitHub
keeps as the edits of the body. One execution can appear in several versions and in a reply: its
transcript artifact names it once. On the `gh-aw` adapter the record written before the run
names no transcript artifact, so only the measured one that replaces it is read
([Agents and Runtimes](agents-and-runtimes.md#the-agent-record-on-gh-aw)).

A **Work item** is a branch that carried a pull request of the agent App, or a claim that "next
work" finds stopped. A pull request a person opened on a Work item branch, such as a probe, is
not one. The Retrospective is a Work item too: the report measures it like the others. "Next
work" also says, on the same snapshot, whether the Run is over.

A pull request counts as **merged** only when it was merged into `main`: a branch retargeted to
another base and merged there passed no Gate.

## The evidence pack

The **evidence pack** puts the friction of a Run in one place, for the Retrospective's Agent to
explain and for a Finding to cite. The core is
[`evidence-pack.ts`](../../product/scripts/core/evidence-pack.ts), over the Run history and the
same Work items the report counts.

It holds three parts.

**Events**, the friction a Finding must explain. Each has an identifier that stays the same when
the history is read again, built on GitHub's own identifiers, so a new review adds one event and
changes no other. Each also names its Work item, pull request, Stage, date and link, and the
execution it follows, with its product SHA: the Actions run and its transcript artifact, or only
the run and its attempt for a stopped Work item. The Retrospective's adapter adds to each event
whether that transcript is present, expired or unreadable
([Transcripts](retrospective.md#transcripts)); the `evidence` dispatch's pack has no such mark.

| Event | Identifier | Read from |
| --- | --- | --- |
| A review that requests changes, with its text and line comments | `review:<review id>` | the reviews of a Work item's pull request |
| A Gap | `gap:<owner/name>#<n>:<stage>:<artifact>` | the [Gap headings](amendments.md#reporting-a-gap) of every version of the agent App's body, so a Gap a Revision removed stays |
| A Work item stopped, with its cause | `stopped:<comment id>` | the ["Work item stopped"](run-and-next-work.md#stopped-work-items-and-the-ways-on) comment |
| | `stopped:<owner/name>:<branch>` | a claim with no pull request that "next work" finds stopped |
| A red draft, with its failed checks | `red-draft:<comment id>` | the agent App's failed-checks comment |
| An execution refused a tool, with its denials | `denials:<run id>/<transcript artifact>` | the Denied row of its [Agent record](guardrails-and-audit.md#the-agent-record) |
| A commit a person pushed onto a Work item's branch | `commit:<sha>` | the commits of a Work item's pull request not by the agent App |
| A Work item pull request closed without a merge | `closed:<owner/name>#<n>` | its state |

The execution an event follows is the latest execution of its Work item that started before it.
A Gap's is the record in the body version that first reports it, a denial's its own record, and a
stopped Work item's the run and the SHA its comment names.

**Context**, which no Finding has to cite:
- for a review, the part of the Revision reply that answers it;
- for a Gap, the Amendments that took it, with their "Gaps answered" rows, and the Clarifications
  on `main` whose "Asked in" names its pull request;
- for each Work item, its Open questions, its Agent records, and the counts of the report: state,
  First-pass approval, Revisions, executions, agent time and Gate wait;
- for each type, First-pass approval, as the report computes it.

**Applied Improvements**: every commit of the home repository's `main`, and of the Reference
repository up to the tag the environment pins, whose trailers name an `Improvement:`, with its
date and the files it changed. A line `Improvement:` outside the message's last paragraph is
not a trailer. A repository that squashes must keep the trailer in the squash message
([ADR-0018](../adr/0018-a-run-is-followed-by-a-retrospective-that-changes-nothing-outside-its-delivery-repository.md)).

The pack holds nothing about the planted cases, and no metric that needs a build (coverage) or
the code (reuse, traceability). Those stay in the report. It holds nothing about the
Retrospective's own Work item either, since the pack is what the Retrospective explains: its
Work items and its First-pass approval are the report's without the Retrospective's.

The operator builds it with a dispatch of the home repository's workflow `evidence`, naming the
Delivery repository.

```mermaid
flowchart LR
  op[operator] -- workflow_dispatch --> guard
  guard[guard] --> pack["pack (agent)<br>Run history, then the trailers of home main and Reference"]
  pack --> out[/"job summary: events per kind<br>artifact evidence-pack: evidence.json"/]
```

`guard` admits the operator only and holds no secret. `pack` reads the Run history as `read`
does for the report, with the agent App's read-only token. It then reads the trailers with git
from the whole history of both repositories, the Reference repository's checked out with a
token narrowed to it, and writes the job summary and the artifact. The executor is [`report.ts`](../../product/scripts/report.ts) (`pack`).

## The five criteria

**1. Lead time.** From the Delivery repository's first commit to the merge of the Run scope's last
code pull request: the code of each story of the scope on each Target its Tasks name. While an
epic of the scope has no stories on `main`, or a code Work item is not merged, the lead time is
not complete, and the report shows the time so far with the code Work items merged. Per Work
item, the time runs from the earlier of its first pull request and its first Agent record's start
to its merge: **agent time** is the sum of its Agent records, **Gate wait** the rest. The
Retrospective starts once the Run's code is approved, so it never lengthens the lead time: its
row in the table of Work items has its own agent time and Gate wait, outside the Run's.

**2. First-pass approval**, per type: Planning, Architecture, Stories, Design, Code on a service,
Code on an app, and Retrospective, so that a judge whose Findings the Product steward sends back
shows up Run after Run. A Work item has it when merged with no Revision, every commit on its branch by
the agent App, and one pull request on its branch. The denominator is merged plus stopped Work
items: a Work item still open does not count yet. Next to it, the mean Revisions, and the Open
questions of each first proposal, read from the first version of its body with those decided
since. Amendments and Code for a changed Contract are counted only in their own section. Every
report shows the seven types: before the Retrospective is merged, or stopped, its type counts no
Work item.

**3. Coverage.** The whole-module line coverage of a fresh build of each Target's `main`: JaCoCo
for a service, Jest for an app. The build is the template's own; when its coverage gate fails
the build, the coverage is read all the same, and the report says the build failed.

**4. Reuse.**
- The Catalog rate is `reused / (reused + rejected)` over the rows of the
  [Catalog consultation](artifact-checks.md#the-catalog-consultation); `not-relevant` rows are
  left out.
- Realised reuse is the `reuses` of each service that its code on `main` calls, with the same
  match as the CI overlay's Catalog reuse check
  ([`target-checks.ts`](../../product/scripts/core/target-checks.ts), `catalogEntriesCalled`).
- Devkit reuse is the Devkit libraries among each Target's build dependencies.

**5. Traceability.** For each rule (`<code>-BR-nnn`) an epic of the Run scope covers, the chain is
complete when a story of that epic covers it, that story has a Task, every decision it names is
on `main`, an `Implements:` commit of one of its Tasks is on `main` of a Target, and a test name
carries the rule: a JUnit method name, parameterized name or `@DisplayName`, or the title of a
Jest `describe`, `it` or `test`. The links are read over every story that covers the rule. The
report lists every missing link, and next to it:
- the script-checked floor, the [`covers` coverage checks](artifact-checks.md) of the Plan and of
  each epic of the scope;
- the rule and example test check of each service, as its CI overlay runs it on the stories
  whose code is on its `main`.

## The other sections

**Planted cases.** The sandbox's synthetic inputs carry five planted cases. The environment's
`planted_cases` ([reference](reference.md#environments)) names what the script checks; the key
itself is in the developer's notes, never where an Agent reads.
- **Case 1**, a capability the Catalog offers: right when the consultation reuses the entry and an
  accepted decision lists it in `reuses`. The report adds whether each service's code calls it.
- **Case 2**, a near miss: right when the consultation rejects the entry citing its own "When not
  to use", and no decision reuses it.
- **Case 4**, a rule changed by an exception in a distant section: right when a story of the epic
  that covers the rule covers it too and tests carry the rule and its examples; wrong when no
  epic, or no story of a reached epic, covers it, or when their code is merged without those
  tests; pending while the epic was never reached (outside the Run scope, with no stories on
  `main`), its stories are not approved or their code is not merged. An epic removed from the
  Run scope after its stories were merged is still read.
- **Cases 3 and 5** are marked to check by hand.

**Agent usage per Stage.** Per Agent, the Retrospective's included: executions, duration, turns
(the model's requests, which `max_turns` limits:
[the Agent record](guardrails-and-audit.md#the-agent-record)) and tokens, summed from the Agent
records, and the subscription's five-hour and seven-day **utilization deltas**. A delta is
what an execution's window showed at its end less what the previous execution showed in the same
window, or the whole value in a window that reset since. Any other use of the subscription in
between counts too, so a delta is an upper bound.

**Gaps, Amendments and Clarifications.** Per kind of Artifact: the Gaps the agent App's pull
requests report, the [Amendments](amendments.md) merged, open and closed, and the Clarifications
in the epics and stories on `main`. Code for a changed Contract has a line of its own.

## Tuning the limits

Each Agent definition carries a `timeout` and a `max_turns`
([reference](reference.md#agent-definitions)). They stop different things: the `timeout` stops
slow work, and `max_turns` stops a fast loop of short requests before the `timeout` does. A limit
should fire on a loop and never on work that converges.

After the first Run in the [Corporate environment](../../GLOSSARY.md#environments), and after
each Run since, the operator reads the
[Agent records](guardrails-and-audit.md#the-agent-record) the report sums and sets each Agent's
limits by one rule:
- its `max_turns` is twice its largest count of model requests in one execution, rounded up to
  the next 50;
- its `timeout` is 1.5 times its longest execution, rounded up to the next 10 minutes;
- its `max_turns` stays below the requests the `timeout` would allow at the fastest pace seen for
  that Agent (its shortest duration per request), so that on a loop `max_turns` fires first.

The change is one pull request of the home repository
([Operating a Run](../adoption/operating-a-run.md#7-tune-once-from-the-report)). Until the first
such Run the limits stay those the Vertical slice held: one execution of a small slice is too
little to lower a roomy limit by the rule.

There is no warning near a limit: the record's "N of M turns" and, when the limit is reached, the
[Work item stopped](run-and-next-work.md#stopped-work-items-and-the-ways-on) comment are the
signal.

## Departures from the spec

- A Work item's time starts at its first Agent record when that is earlier than its first pull
  request, since the Agent works before it opens one.
- The proposal's Agent record is read from the body's earlier versions, since a Revision rewrites
  the body.
- The Agent records of the Vertical slice's pull requests count turns as the CLI's `num_turns`,
  one more than the tool results, which is higher than the requests. A report over those pull
  requests reads them as turns all the same; records written since count requests.
- The evaluation dispatches the report only when the Run's code is approved, which needs a Run
  scope ([ADR-0018](../adr/0018-a-run-is-followed-by-a-retrospective-that-changes-nothing-outside-its-delivery-repository.md)),
  and a follow-up evaluation never does.
- The planted cases the script checks are named in the environment file, so that the report has
  no identifier of the synthetic inputs in its code.
- Check runs are read only when the agent App may read them. It has no Checks permission in the
  sandbox, so they stay empty there; neither the report nor the evidence pack uses them. The pack
  reads a red draft's failed checks from the agent App's comment, which names every one.
- A proposal that stopped and then ran again on a re-run leaves nothing on a pull request, so the
  pack holds no event for it: only a claim still stopped is one.
- The `evidence` dispatch builds the pack to read it alone. The adapter builds the same pack, from
  the same reading ([`run-read.ts`](../../product/scripts/run-read.ts)), for the Retrospective's
  Agent, and commits it next to the Retrospective as `docs/retrospective/evidence.json`, the file
  the [Retrospective check](artifact-checks.md#the-retrospective) reads
  ([Agents and Runtimes](agents-and-runtimes.md#the-retrospective)).

## Portability

The definitions do not change. In the corporate environment the repositories are private, and
every read above already takes the agent App's read-only token, narrowed to what it reads: the
private Reference repository was read this way in the sandbox, private Targets wait for the first
corporate Run ([GitHub](../adoption/github.md), step 9). With Copilot through `gh-aw` the
Agent record is measured after the run from `gh-aw`'s artifacts
([Agents and Runtimes](agents-and-runtimes.md#the-agent-record-on-gh-aw)), with the same
duration, turns and tokens, so agent time and Agent usage are computed alike. The
[tuning rule](#tuning-the-limits) reads the record's requests and durations, so it holds
wherever the record counts requests: the Claude Code adapter and `gh-aw` with `engine: claude`,
which passes the same `--max-turns`; how `engine: copilot` counts its turns is unverified
([runtime mapping](../../product/runtime-mapping.md)). The record has no
subscription windows, so the utilization deltas do not exist; its cost in AI credits is not
summed by the report. An execution whose record was not measured keeps the one written before
the run, which names no transcript, and is not counted. The corporate environment has
no planted cases, so that section says so. The artifact is readable by whoever can read the home
repository.

The evidence pack's events and identifiers do not change either. Its Agent records come from the
same rendered records: on `gh-aw` the Denied row also names the domains the firewall blocked,
so an execution the firewall refused is an "execution refused a tool" event too, and the
transcript of an execution is marked unreadable, since `gh-aw`'s artifact holds no
`transcript.jsonl`.
