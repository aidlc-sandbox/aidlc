# 03: The evidence pack of a Run

**What to build:** one command turns the history of a Run into its evidence pack, so that the friction of a Run can be read in one place before any Agent exists. A pure function over the Run history snapshot that the run report already reads (release 1, ticket 71) returns: the events a Finding must explain (a review that requests changes, a Gap, a stopped Work item, a red draft with its failed checks, an execution with permission denials, a commit by a person on a Work item's branch, a Work item pull request closed without a merge), each with an identifier that does not change when the history is read again; the context of each event and of each Work item (Revision replies, Amendments and Clarifications, Open questions, Agent records, counts); and the Improvements already applied, read from `Improvement:` trailers in the history of the Home repository and of the Reference repository up to its pin. Nothing about the planted cases, and no metric that needs a build or the code. A dispatch in the Home repository, with the Delivery repository as input, uploads the pack as an artifact and summarises its events per kind. See the spec, user stories 9–14 and 19; section "The Run history and the evidence pack".

**Blocked by:** release 1's tickets 62 (red drafts), 64 (the "Work item stopped" comment), 65 (the Gap headings) and 71 (the Run history snapshot).

**Status:** ready-for-agent

- [ ] One test case per event kind, and one for each kind of context attached to it
- [ ] Reading the same snapshot twice gives the same identifiers; a new review adds one event and changes no other identifier
- [ ] Applied Improvements are read from trailers, with their date and files; a commit without the trailer is not one
- [ ] The run report's counts from the shared snapshot do not change
- [ ] Live on the slice's Delivery repository: the dispatch produces a pack, and its events are checked by hand against the pull requests of the slice
- [ ] Product documentation: the evidence pack on the "measuring" page

## Comments

**2026-12-09, from release 1's ticket 71.** The Run history snapshot is `RunHistory` in
`product/scripts/core/run-history.ts`, read by `product/scripts/report.ts read`. Its check runs
are null in the sandbox: the agent App has no Checks permission, so `GET .../check-runs`
answers 403. Grant it Checks read, or read the red drafts from the agent App's failed-checks
comment (`CHECKS_MARKER`), which already names every failed check. The Agent records of a pull
request, the proposal's included, come from `recordsOf`.

