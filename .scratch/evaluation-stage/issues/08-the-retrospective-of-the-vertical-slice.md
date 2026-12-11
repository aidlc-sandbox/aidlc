# 08: The Retrospective of the Vertical slice

**What to build:** the only end-to-end test of the Retrospective, and the first turn of the improvement loop. On the finished Run of the Vertical slice the developer lets the rule start the Retrospective (or re-runs its claim), reads it as Product steward against the planted cases' key under `.scratch/`, in both directions, drives its Gate to the merge, and carries one Improvement into the Home or Reference repository by hand with its trailer. The slice's Delivery repository was created before the Product steward existed: its Retrospective falls to the operator, which is accepted, and only the required check `checks / retrospective` is added to its ruleset by hand. Everything found wrong in an executor, a fixture or the Skill is fixed in place and recorded in the ticket that decided it. See the spec, user stories 49 and 51; sections "The Product steward and the Gate" and "Further Notes".

**Blocked by:** 05, 06, 07, and release 1's ticket 74.

**Status:** resolved

- [x] `checks / retrospective` is required on the slice's Delivery repository, and how it was added is recorded here
- [x] Every failed planted case appears as a Finding with a cause the developer accepts; no planted case that passed produces a Finding
- [x] Every event of the pack is explained, and the Findings with no actionable cause are few enough to read
- [x] At least one "Request changes" on a Finding produces a Revision that corrects it
- [x] The Retrospective is merged; the report dispatched by its merge shows the seventh type
- [x] One Improvement is applied with `git apply` and merged with its trailer; a new evidence pack of the same Run lists it as applied
- [x] The usage of the Retrospective and of its Revisions is recorded here

## Comments

**2026-12-11, resolved.** Product at `08e59f1` for the proposal and its Revision, then aidlc#82
(`fd4fd6c`) and aidlc#83 (`fdb16df`).

**The choice.** depreciation#8 (ticket 05: Revision 1, a pack from before ticket 07, with no
`execution` and no transcript marks) was closed without a merge. The operator's reason: a fresh
proposal is the first Retrospective that reads transcripts, and a Revision on #8 would have read
none. Its branch was deleted, which makes the Retrospective startable again. The `aidlc` stub of
`depreciation` was then dispatched with no inputs (run 48768880140). The evaluation claimed
`aidlc/retrospective/DEP` again, and the Agent opened
[depreciation#9](https://github.com/aidlc-sandbox/depreciation/pull/9), "7 Findings, 6
Improvements". It holds two commits by the agent App: the evidence pack (`fb469fc`) and
`docs/retrospective.md` (`9104cce`).

**The required check.** As `fabio-vitali`, through the REST API, `checks / retrospective` was
appended to `required_status_checks` of the ruleset `main` (29181650) of `depreciation`. The PUT
sent the ruleset's own fields back unchanged. The read-back shows eight required checks and every
other rule identical. It was added before #9 opened, and the check ran and passed on each of its
commits.

**Transcripts, live for the first time.** All 21 events of the pack were marked `present` (14
executions). The Findings rest on them where the published record could not decide:
- DEP-F02: prettier stops with `EACCES` on files the CLI's sandbox plants in the working tree.
  Checked by hand in the transcript of depreciation-app run 48659521302: `.bashrc`, `.zshrc`,
  `.gitconfig`, `.mcp.json`, … each refused.
- DEP-F04: the Edit tool's patch that dropped the line break in `kustomization.yaml`.
- #8's Q2, "if a transcript shows the noise", is settled as a Finding of its own.

**Read as Product steward against the key, both ways.**
- Planted cases 1 to 3 passed (ticket 74) and no Finding is about them. DEP-F07 and DEP-F08 are
  about the field names of reused Catalog entries, not the reuse. Cases 4 and 5 are outside the
  Run scope, so none failed and none needed a Finding.
- Every one of the 21 events is cited.
- One Finding has no actionable cause: DEP-F03, Spotless and Dev Services in the Agent's shell,
  already corrected by aidlc#71.
- The three diffs (DEP-I01, I05, I06) pass `git apply --check` against the Home and against the
  Reference repository at `v0.6.0`.
- What #9 missed: it reported no defect a Gate approved. Yet the Contract on `main` still breaks
  INT-016, which it cites. #8 had found this as its DEP-F03.

**The Revision.** One "Request changes" with a line comment on DEP-F07 asked for a
`missed-by-gate` Finding on the Contract, `breaks` INT-016, with DEP-I06's cause and target. It
named three mismatches (`adjustmentAmount`/`deltaAmount`, `outOfUseDate`/`date`,
`lines[].account`/`accountCode`). Revision 1 (run 48772130829, commit `1f370b5`) added DEP-F08:
- nine wrong fields over five messages, the three named plus `returnToUseDate`/`date`,
  `costCentre`/`newCostCentre`, `location`/`newLocation`, `period`/`periodNumber`, the batch's
  `currency` that belongs on its lines, and `reasonCodes`/`reasons`, plus the missing
  `batchReasons`;
- two of the new ones spot-checked against `integration.md` (`returnToUseDate`, `reasonCodes`):
  both right;
- the reply "Revision 1 of 5", with one row per request;
- `checks / retrospective` green.

#9 was approved with Q1 to Q5 as assumed and merged at 11:41 UTC (`ee7c4a4`). Accepted defect:
DEP-F08 links Contract lines as `blob:<path>#L<line>`, a convention of pull request bodies, so
its 10 links do not resolve in the merged file.

**The Skill, fixed in aidlc#82.** The defect was decided here.
- Step 3's "done when" named only the walk of each Artifact. It now also names each cited
  Standards rule, a rule on another service checked against that entry's `integration.md`.
- The self-check asked that every diff apply, but the Agent has no `git`: its
  `git apply --check` was one of 6 denials. It now says to compare each hunk with the file.
- The `gh-aw` workflow was regenerated. The stub tree was probed from `aidlc-sandbox/probe-79`
  (`tree.yml` at the branch, run 48772304584): `skipped`.

**The report dispatched by the merge** (home run 48775641776, read at 11:43 UTC):
- lead time 12.6 h, unchanged; the Retrospective's row (#8, #9, merged) is outside it;
- First-pass approval gains the seventh row: Retrospective `0 of 1`, mean Revisions 2 (one on #8,
  one on #9), 5 Open questions in the first proposal;
- "Agent usage per Stage" gains `retrospective`: 4 executions, 21.8 min, 273 turns.

Ticket 06 expected 2 executions and mean Revisions 1 with #8 alone. Closing #8 for a fresh one
is counted honestly: one Work item, two pull requests, never first-pass.

**The Improvement.** DEP-I06 (`catalog.integration` in the `reads` of
`product/agents/architecture.md`, supported by DEP-F07 and DEP-F08) was applied with `git apply`
from the merged Retrospective. Its commit `61d740d` uses the Improvement's message with the
trailer `Improvement: aidlc-sandbox/depreciation#DEP-I06`, and a second commit regenerates the
reference page. The `gh-aw` workflows compiled unchanged, so no workflow changed. It was merged
as aidlc#83. A new `evidence` dispatch of the same Run (run 48783631850) lists it under
`improvements.applied`: `61d740d`, files `product/agents/architecture.md`. The other five
Improvements are not carried. DEP-I01 to DEP-I05 stay in the merged Retrospective for later
pull requests, DEP-I05 in the Reference repository.

**Usage**, from the Agent records:

| Execution | Run | Duration | Turns | Tokens in (from cache) | Out | Five-hour | Seven-day | Denials |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Proposal, #9 | 48768880140 | 9 min 23 s | 114 of 200 | 14,311,111 (14,045,733) | 64,185 | 25% | 22% | 6 |
| Revision 1, #9 | 48772130829 | 3 min 8 s | 47 of 200 | 2,046,899 (1,951,753) | 22,639 | 27% | 23% | 0 |

- The proposal's six denials:
  - `mkdir`/heredoc for a Python script to parse transcripts;
  - `echo $TMPDIR`;
  - running that script;
  - a `grep` and a `sed` on view files;
  - `git apply --check`.
- With #8's proposal and Revision (ticket 05), the report counts the Retrospective's 4
  executions: 21.8 min, 273 turns, 25,036,411 tokens in, 151,927 out.
- The fresh proposal read 14 transcripts and took 6 million tokens in more than #8's, almost all
  from cache. Its record read the seven-day window at 22%, against 21% at #8's proposal.

