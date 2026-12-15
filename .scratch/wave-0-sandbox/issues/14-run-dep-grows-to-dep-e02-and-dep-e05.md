# 14: Run DEP grows to DEP-E02 and DEP-E05

**What to do:** the sandbox's last work, and the proof on a real Run of tickets 03 to 07 and of
the Reference reads of ticket 12. The Run DEP's Run scope grows, through the `scope` dispatch,
to DEP-E02 and DEP-E05, on the Claude Code adapter and the subscription. The developer plays
every Role. See
[Planted cases 4 and 5](../../sandbox-before-production/issues/12-planted-cases-4-and-5.md).

- **Case 4 (DEP-E02).**
  - Stories run, then Code on the service, up to and including the story whose `covers` holds
    DEP-BR-097.
  - A pull request of the Run scope removes DEP-E02 before that story's Code is merged.
  - A Design that starts for the app is closed without a merge.
  - `COD-015` checks the case by script.
- **Case 5 (DEP-E05).**
  - Stories only. It passes only with a Gap in the Stories pull request; an Open question that
    picks a reading, or a silent choice, fails it.
  - On a Gap, the Amendment runs, the developer answers with a Clarification as Functional
    Expert, and the Revision of Stories follows.
  - A pull request of the Run scope removes DEP-E05 before its Stories are merged.
- **On a failure:**
  - case 5 becomes an implementation ticket on the Stories Skill;
  - case 4 promotes the Cut "A reading list computed by the workflow" to Wave 0 only for a
    failure of reading (read from the Agent record and the transcript); otherwise it becomes an
    implementation ticket on the Code Skill.

  Either remedy is built in the sandbox and verified by running the failed Stage again.
- **Run report.** The run report and the utilization deltas are dispatched by hand, as in the
  slice.
- **Close-out.** The Reference repository is made public again, its two rulesets intact.

**Takes up a Cut:** "A reading list computed by the workflow". The Roadmap's trigger becomes the
grown Run in the sandbox, and the register of cuts follows, in a pull request after the Run.

**Blocked by:** 03, 04, 05, 06, 07, 12, 13

**Status:** resolved

- [x] Case 4 and case 5 each recorded below as passed or failed, with the pull requests and runs
- [x] No read of the private Reference repository failed; any that did is named below
- [x] Refused command lines counted against DEP-F01 (ticket 04); `npm run lint` passing in a code-app execution if one ran (ticket 06); the self-check building the overlays (ticket 07); every execution within its `max_turns` (ticket 03)
- [x] The Reference repository public again; the Roadmap and the register of cuts revised

## Comments

**2026-12-14, the Run scope grows.** The `scope` dispatch (run 49275860749) opened
`depreciation#10`, DEP-E01 DEP-E02 DEP-E05; it was approved as operator and merged. The
evaluation of the merge (run 49276213969) started Stories of DEP-E02 (`depreciation#11`, 6
stories, 12 Tasks, a Gap on the Contract `depreciation-service`) and of DEP-E05 (`depreciation#12`,
6 stories, 12 Tasks, 10 Open questions, no Gap). Its follow-up evaluation started the Amendment
`depreciation#13` (the schedule states the method applied per segment, Contract 1.1.0).

**2026-12-14, case 5 failed.** `depreciation#12` reports no Gap. DEP-E05-S04 criterion 7 says that
the run of the period of resumption "holds the amount of 2026-P10 only", with no figure. It says
nothing of whether the planned end moves later or whether the remaining amount is spread over
the original remaining life, and no Open question asks: a silent choice. The transcript shows
section 14 read, DEP-BR-087 included. As decided, it becomes an implementation ticket on the
Stories Skill: [ticket 15](15-a-silent-specification-is-a-gap-in-stories.md). `depreciation#12`
stays open, unmerged, and DEP-E05 stays in the Run scope until Stories of DEP-E05 is run again.

**2026-12-14, case 4 through Stories: right.** DEP-BR-097 is in the `covers` of DEP-E02-S01
(creation, the low-value decision) and of DEP-E02-S04 (DEP-EX-14). S04 criterion 1 depreciates
FA-00140001 (OFFC, eligible, 480.00) in full in 2026-P05 with no half-year convention, with
criteria for 500.00, 520.00 and a non-eligible 480.00. Code therefore goes up to and including
S04, which carries `EX-14`. `depreciation#13` was approved as Architect, Security and DevOps with
its two assumptions and merged; it started Revision 1 of `depreciation#11` and Code for the
changed Contract on both Targets. `depreciation-service#6` (no code change) was approved as Tech
Lead and merged; `depreciation#11` was approved as Product Manager with its eight assumptions and
merged. That merge started the Design of DEP-E02 (`depreciation#14`, closed without a merge, its
branch kept) and Code of DEP-E02-S01 on the service.

**2026-12-14, a defect of the Product, fixed.** `depreciation-app#6` (the Contract copy alone)
stayed a red draft with every check green: `devkit-sources`, which aidlc#111 (ticket 12) added
and which runs only for a service, is skipped for an app, and GitHub skipped `operations` and
`ready` after it. aidlc#113 gave `operations` a condition on its needs' results and added the
workflow invariant `skip-propagates`. `ready` stayed skipped: a probe from
`aidlc-sandbox/probe-02` (run 49307984865) showed that a condition on `needs.*.result` skips the
job although each direct need succeeded. aidlc#114 names each need's result instead. Both stub
trees were probed first (runs 49306328755, 49308154566). The third attempt of the checks of
`depreciation-app#6` passed and marked it ready; it was approved as Tech Lead and merged.

**2026-12-14, the service's code of DEP-E02 up to S04.** Each story's Code on the service, approved
as Tech Lead and merged:

- **S01:** `depreciation-service#7`, 54 files. It reported 2 Gaps, answered by the Amendments
  `depreciation#15` (DEP-AD-001: the threshold's own rows are its record) and `depreciation#16`
  (the Contract: a pending profile's values are optional), both approved and merged. Revision 1
  followed, and Code for the changed Contract on the app (`depreciation-app#7`, the copy alone).
- **S02:** `depreciation-service#8`, a red draft. `rule-tests` asked for DEP-EX-03 and DEP-EX-04
  through `DEP-5` in the story's `covers`. The Agent reported a Gap on the story and added no
  test carrying the identifiers alone. The Amendment `depreciation#17` narrowed the `covers`,
  approved as Product Manager, and Revision 1 went green.
- **S03:** `depreciation-service#9`. "Request changes" as Tech Lead on Q1: the profile's switch
  flag follows DEP-BR-020, not the projected schedule. Revision 1 took it.
- **The scope.** Once `aidlc/code/DEP-E02-S04` was claimed, the `scope` dispatch (run
  49342601735) opened `depreciation#18`, DEP-E01 DEP-E05, merged before S04's code. Its
  evaluation (run 49342999639) failed on a "fetch failed" while reading the Run's repositories,
  with nothing to start, and was not re-run.
- **S04:** `depreciation-service#10`, merged; nothing started after it.

**2026-12-14, case 4 passed.** Read as right by script once aidlc#115 made the report read an
epic that left the Run scope after its stories reached `main`. Before it, the report dispatched
by hand (run 49345380784) said pending. The report of run 49346891138: "Stories that cover it:
DEP-E02-S01, DEP-E02-S04. Tests carry DEP-BR-097, DEP-EX-14". The Code reads DEP-16.1 while
applying DEP-6: `LOW_VALUE`, the whole cost in 2026-P05 for 480.00 and 500.00, the general rules
for 520.00 and for a non-eligible 480.00. The Cut "A reading list computed by the workflow" is
not promoted.

**2026-12-14, what the Run shows of tickets 03, 04, 06, 07 and 12.**

- **`max_turns` (03):** every one of the 18 executions ended `success` within its limit; the
  most was 106 of 200 (S01).
- **Refused command lines (04):** 9 across the 18 executions, against DEP-F01's 99. They were
  S01 4 and its Revision 1, S03 1, S04 1, the Design 1, `depreciation-app#7` 1. Most were a `cd`
  before a command, a `sed -i` or a heredoc.
- **Overlays in the self-check (07):** S01's self-check printed "ok 3 deployment overlays build
  with kustomize (dev, prod, test)".
- **`npm run lint` (06):** it ran in both of the app's executions (Code for the changed Contract
  `-2` and `-3`) and failed under the scrub: "Unable to read file `.zshrc`: EACCES". The CI's
  `devkit` passed. `depreciation-app` was provisioned before `v0.7.0` and, as ticket 06 decided,
  not touched, so it has no `.prettierignore`. No app code runs again in this Run: ticket 06
  stays proved by its probe alone, not by a Run.
- **Private reads (12):** no read of the private Reference repository failed. The only failed
  job was the "fetch failed" above, which reads the Run's own repositories.

**2026-12-14, where the ticket stands.** The code review of aidlc#113 to #115 brought aidlc#116:
`isGuarded` shares `needsOf`, and planted case 4 is also tested wrong for an epic that left the
Run scope. Still to do, in order:

1. Ticket 15 builds the remedy of case 5.
2. Stories of DEP-E05 runs again by hand: close `depreciation#12`, delete its branch, dispatch
   the stub.
3. On a Gap: the Amendment, the Clarification as Functional Expert, and the Revision.
4. A pull request of the Run scope removes DEP-E05 before its Stories are merged.
5. The report by hand.
6. The Reference repository public again, with its two rulesets.
7. The Roadmap and the register of cuts: "A reading list computed by the workflow" stays a Cut,
   its trigger now the grown Run, where case 4 passed.

The Reference repository stays private until then, so that the run again of Stories also reads
it privately.

**2026-12-14, case 5 passed on the run again.** aidlc#118 built the remedy (ticket 15).
`depreciation#12` was closed without a merge, `aidlc/stories/DEP-E05` was deleted, and the stub
was dispatched (run 49351166119). Stories of DEP-E05 opened `depreciation#19` (7 stories, 14
Tasks). It has a Gap on the spreading after a resumption: "Epic DEP-E05: DEP-BR-087 does not say
how the period amount is determined after a resumption", assumed as a new segment up to the
unchanged planned end 2030-P06. It has a second Gap on DEP-BR-079 (a held profile and a negative
adjustment), and 4 Open questions. The same run started the Amendment `depreciation#20` on the
epic. Still to do: steps 3 to 7 above, starting with the Clarification as Functional Expert on
`depreciation#20`.

**2026-12-15, the Run closed for the sandbox.** Steps 3 to 7 above:

- **Clarification (3).** The Functional Expert approved the Review issue AIDLC-84 in Jira, at
  `864206f`; the Proxy reviewer recorded it on `depreciation#20`. The figures of the
  Clarification on DEP-BR-087 were checked against DEP-BR-017, DEP-BR-018 and DEP-BR-022 for
  FA-00031001 (R 4,900.00, m 3, M 45, 326.67 a year, 108.89 a period); Q1, a resumption after the
  planned end period, was accepted as assumed. Approved as Product Manager and merged. Its push
  (run 49357231545) started Revision 1 of `depreciation#19`, which took both Clarifications.
- **The scope (4).** The `scope` dispatch (run 49495714749) opened `depreciation#21`, DEP-E01
  alone, approved as operator and merged before the Stories of DEP-E05. Its evaluation started
  nothing; `depreciation#19` stays open and unmerged.
- **Report (5).** Run 49496227844, partial: case 4 "right", case 5 by hand, one Gap on an epic,
  its Amendment merged and two Clarifications on `main`. The utilization deltas are in its
  usage table.
- **Reference (6).** `aidlc-sandbox/reference` is public again; its rulesets `main` and
  `tags are immutable` are both active.
- **Cut (7).** "A reading list computed by the workflow" stays a Cut: the Roadmap's trigger and
  the register name the grown Run, where case 4 passed.

Not verified live: `npm run lint` in a code-app execution under the scrub (ticket 06 stays
proved by its probe alone), and a Revision of an Amendment from a Jira "Request changes".
