# Planted cases 4 and 5

Map: [Sandbox before production map](../map.md)
Type: grilling
Status: resolved

## Question

Does the Run DEP grow its Run scope to DEP-E02 and DEP-E05, on the subscription, so that
planted cases 4 (DEP-BR-097) and 5 (suspension) are checked in the sandbox rather than in the
acceptance pass? Decide how far each epic goes (which Stages read each case), the usage it
takes in five-hour windows, and what happens if case 4 fails: the Unscheduled Cut "A reading
list computed by the workflow" is then promoted to Wave 0.

## Answer

**Decided on 2026-12-12: yes, the Run DEP grows its Run scope to DEP-E02 and DEP-E05 on the
subscription; DEP-E02 goes to the Code of the service, DEP-E05 to Stories only.**

**The facts.** The Plan's DEP-E02 already covers DEP-BR-097, DEP-BR-098 and DEP-EX-14 (the
low-value decision): Planning read case 4 right, so what is left to check is Stories and the
Code. The run report checks case 4 by script (`COD-015`: a test carrying `EX-14`). DEP-E05
covers suspension (DEP-14.1) and says nothing of how the remaining amount is spread after a
resumption, nor does the Plan: Stories of DEP-E05 is the first Stage that needs the answer.
DEP-E05 `needs` DEP-E02, DEP-E03 and DEP-E04; "next work" does not enforce `needs`, so its
Stories would start, but its Code would build on epics that have no code. The Run scope grows
through the `scope` dispatch; removing an epic keeps new work from starting and closes nothing.
The Run's Retrospective is merged and never starts again. After Planning, the whole of DEP-E01
(Architecture, Stories, Design and 13 Code executions) took about 7% of the seven-day window;
[Run the Vertical slice](../../release-1/issues/74-run-the-vertical-slice.md) extrapolated Code
to two to four five-hour windows.

**Why in the sandbox.** It costs no money, only windows: an estimate of two to four five-hour
windows and 5–10% of the week. A failure of case 4 promotes a Cut to Wave 0, which is better
known before production than in the acceptance pass, and the planted cases are the only check
of the Agents (ADR-0017).

**How far DEP-E02 goes (case 4).** Stories, then Code on the service up to and including the
story whose `covers` holds DEP-BR-097. A pull request of the Run scope removes DEP-E02 before
that story's Code is merged, so no later story starts. If a Task names the app, the Design of
DEP-E02 starts by itself: its pull request is closed without a merge, and the frontend queue
stops there. No app code for DEP-E02: case 4 is read on the service.

**How far DEP-E05 goes (case 5).** Stories only. If its pull request reports a Gap, the Amendment
of the epic runs, the developer answers as Functional Expert with a Clarification, and the
Revision of Stories follows: the first Gap → Amendment → Clarification → Revision loop on the
specification (the slice ran it only on a Contract). A pull request of the Run scope removes
DEP-E05 before its Stories are merged, so its Code never starts.

**When case 5 passes, and its failure.** It passes only with a Gap in the Stories pull request.
An Open question that picks one of the two readings fails it, as does a silent choice: a
declared assumption is still an invention. A failure becomes an implementation ticket on the
Stories Skill (a specification silent on a rule an example needs is a Gap), then Stories of
DEP-E05 is run again by hand (ADR-0017).

**When case 4 fails.** The Cut "A reading list computed by the workflow" is promoted to Wave 0
only for a failure of reading: the Agent did not read DEP-16.1 while applying DEP-6, as its
Agent record and transcript show. A failure with the right reading and wrong code becomes an
implementation ticket on the Code Skill instead. Either remedy is built in the sandbox and
verified by running the failed Stage again (its pull request closed and its branch deleted make
it startable again).

**When.** The grown Run is the sandbox's last work, after every fix that changes how Code runs
(Prettier, `kustomize` in the self-check, `max_turns`, DEP-I01, DEP-I04, DEP-I05), so it is also
their proof on a real Run. [Order of the sandbox work](13-order-of-the-sandbox-work.md) places
it.

**What follows from earlier decisions.** The Claude Code adapter, as
[Spend or not](03-spend-or-not.md) settled; model, effort and limits as
[`max_turns`](09-max-turns.md) left them; the developer plays every Role, as in the slice; the
utilization deltas are read from a hand-dispatched report as in the slice, and the Run's report
is dispatched by hand, since a Run with an epic removed mid-way is not over.

**Cut.** It takes up "A reading list computed by the workflow": its implementation ticket
revises the Roadmap's trigger ("fails in the acceptance pass; the slice left it pending") to the
grown Run in the sandbox, and the register of cuts with it.

**Portability.** Nothing moves: the planted cases exist only with the synthetic inputs, and the
corporate environment runs real inputs with none. What moves is the Skill or the reading list a
failure would bring, which the acceptance pass then runs on `gh-aw`.
