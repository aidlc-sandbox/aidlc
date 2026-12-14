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

**Status:** ready-for-human

- [ ] Case 4 and case 5 each recorded below as passed or failed, with the pull requests and runs
- [ ] No read of the private Reference repository failed; any that did is named below
- [ ] Refused command lines counted against DEP-F01 (ticket 04); `npm run lint` passing in a code-app execution if one ran (ticket 06); the self-check building the overlays (ticket 07); every execution within its `max_turns` (ticket 03)
- [ ] The Reference repository public again; the Roadmap and the register of cuts revised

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
