# 05: "Skipped", not "failed", in the red-draft comment

**What to build:** the red-draft comment lists a required check that was skipped because a
check it `needs` failed apart from the failed ones: "skipped because `devkit` failed: it runs
once `devkit` passes", without "No output was kept". The verdict still counts a skipped
required check as red. The cause is in `failedChecks` of `product/scripts/core/code-work.ts`
and in `redDraftComment`. The `needs` of each check are read from `target-checks.yml`, not
repeated in code. See DEP-I04 and DEP-F05 of the Run DEP's Retrospective.

**Blocked by:** none. By the order of work, after 04.

**Status:** resolved

- [x] Core tests: a failed check, a skipped check with its failed prerequisite, a skipped check alone; the verdict red in all three
- [x] The comment's text for each case
- [x] Product documentation: `gate.md` and `agents-and-runtimes.md`, where they describe the red-draft comment

## Comments

Done in aidlc#98. `checkNeeds` reads each check's `needs` from `target-checks.yml`, which the
`verdict` job now checks out with `product`; `failedChecks` marks a skipped check and names the
checks it needs that did not pass. The comment lists the failed checks first, then the skipped
ones: "Skipped because `devkit` failed: it runs once `devkit` passes.", or, with no failed need,
"Skipped, though no check it needs failed: read the job in the run." A draft whose only check
was skipped says "One required check was skipped on `<commit>`", and the evidence pack reads the
commit from either header. A skipped check still makes the draft red.

Verified live: the `verdict` executor run locally with the env of its step, on a failed `devkit`
with a skipped `operations` and on a skipped `operations` alone; the stub-tree probes from
`aidlc-sandbox/probe-02` (one workflow calling `target-checks.yml`, one calling `aidlc.yml`,
both at the branch) ended `skipped`, not `startup_failure`; `test` green. Calling both from one
probe workflow is itself a `startup_failure` ("Maximum object size exceeded"), so the probe now
keeps one workflow per stub. Not verified: a real red draft in a Target repository, which comes
with the next Run.
