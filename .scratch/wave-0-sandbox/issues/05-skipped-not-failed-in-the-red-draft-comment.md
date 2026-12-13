# 05: "Skipped", not "failed", in the red-draft comment

**What to build:** the red-draft comment lists a required check that was skipped because a
check it `needs` failed apart from the failed ones: "skipped because `devkit` failed: it runs
once `devkit` passes", without "No output was kept". The verdict still counts a skipped
required check as red. The cause is in `failedChecks` of `product/scripts/core/code-work.ts`
and in `redDraftComment`. The `needs` of each check are read from `target-checks.yml`, not
repeated in code. See DEP-I04 and DEP-F05 of the Run DEP's Retrospective.

**Blocked by:** none. By the order of work, after 04.

**Status:** ready-for-agent

- [ ] Core tests: a failed check, a skipped check with its failed prerequisite, a skipped check alone; the verdict red in all three
- [ ] The comment's text for each case
- [ ] Product documentation: the page that shows the red-draft comment
