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
