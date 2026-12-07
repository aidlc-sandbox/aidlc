# 64: Stopped Work items and the "Work item stopped" comment

**What to build:** a non-converging Agent stops instead of burning the budget, and the operator knows what to do without reading logs. After a failed or cancelled agent or `revise` job, the `notify` job (no Agent) mints the App token and posts "Work item stopped" on the pull request (or reports the claim when there is none): the cause, the run, the product SHA and the three ways on (re-run; a push by hand and an approval; close, delete the branch and dispatch). It mentions nobody. The adapter writes the cause before exiting on `max_turns`, the usage limit (saying "re-run after the reset") or the path check. Stopped states are read from state by "next work", never stored. See the spec, user stories 93–94, 97; sections "Orchestration" (Stopped Work items), "Pull request body and comments".

**Blocked by:** 51, 53

**Status:** ready-for-agent

- [ ] A forced failure of an agent job produces the comment with the right cause; re-running the job uses its claim
- [ ] A Revision at `revision_limit` answers "Request changes" with the comment and runs no Agent
- [ ] The "`notify` job after a `timeout-minutes` kill" and "what a usage-limit stop prints" unverified items are settled and recorded here
- [ ] Product documentation: the Work item state diagram (diagram 7) on the "run and next work" page

## Comments

**2026-12-07, from ticket 53.** Every evaluation already lists the stopped Work items in its
summary, with the ways on (`evaluationSummary` in `core/advance.ts`). `notify` goes in the
adapter after a failed or cancelled `agent` job. The matrix job of `evaluate.yml` and
`evaluate-again` run after it.
