# 07: Transcripts in the Retrospective's view

**What to build:** the Retrospective's Agent can read what an Agent actually did, not only what it published, so that it can tell "the Skill did not ask to read the Standard" from "the Standard was ambiguous". The adapter downloads into the view the transcripts of the executions behind the pack's events, from the Actions artifacts of the repositories whose stubs ran them, and the pack marks each event's transcript as present, expired (they are kept 30 days) or unreadable. The Skill tells the Agent to open a transcript only when a chain of causes needs it, and to declare a missing one in the Finding. Reading artifacts of other repositories needs `Actions: read` on the agent App, which has no Actions permission today: a person accepts the new permission on the App's installation, and the setup checklist's line on the App changes from "never Actions" to "Actions read". See the spec, user stories 20–21; section "The Retrospective Agent" (Transcripts); "Further Notes" (Unverified).

**Blocked by:** 05

**Status:** resolved

- [x] The developer accepts `Actions: read` on the agent App's installation (one step by hand, sudo mode), and the checklist line is read back
- [x] The "an App token with `Actions: read` downloads an artifact of another repository's run" unverified item is settled and recorded here
- [x] The pack marks each event's transcript present, expired or unreadable (tested at the core); a download that fails never fails the job
- [x] The view holds only the transcripts of executions behind events, and how many fit in one execution is recorded here
- [x] Product documentation: the Retrospective page and the "guardrails and audit" page, with the App's new permission

## Comments

**2026-12-11, resolved in pull request #80 (merged as `7c5496b`).**

- Each event of the evidence pack names its `execution`: the run, in the repository whose stub ran it, and the transcript artifact its Agent record names; for a "Work item stopped" comment, the run and attempt the comment names, and the artifact is found in the run. A claim with no pull request has none. The denials event's own `transcript` string gave way to `execution`.
- The Retrospective's `read` job mints a separate agent App token with `permission-actions: read` alone (`continue-on-error`). `transcripts.ts` (core) plans each execution from the listing of its run's artifacts: download, or `expired` (artifact expired, or gone with a run older than 30 days), or `unreadable` with its reason (no token, 401/403, a recent run without the transcript, another answer, a failed download, the budget). `transcript-download.ts` follows the API's redirect to storage without the token and keeps `transcript.jsonl` and `stderr.txt` as regular files only. The pack is marked before it is committed; a Revision reuses the marks and downloads again only those marked present.
- The view gets `transcripts/<run>/<artifact>/`. `retrospectiveCopies` copies those two files and nothing else of the folder. `work.json` names the folder and the count, and the Agent record lists them as an input. The Skill tells the Agent to open a transcript only when a chain of causes needs it, to search it rather than read it whole, and to say in the Finding which one was missing and why, marking the inferred cause as an assumption. The `gh-aw` workflow was regenerated. On `gh-aw`, records name no transcript artifact, so those events are unreadable: a new row of the runtime mapping table, an accepted difference.
- Docs: `retrospective.md` (a Transcripts section), `guardrails-and-audit.md` ("The transcripts the Retrospective reads"), `agents-and-runtimes.md`, `measuring.md`, `runtime-mapping.md`, and the setup checklist's line 10.

**Verified:**

- The developer accepted `Actions: read` on the agent App and its installation on 2026-12-11. Read back with `gh api orgs/aidlc-sandbox/installations`: `actions: read, contents: write, issues: write, members: read, metadata: read, pull_requests: write`, as line 10 of the checklist now says.
- **Unverified item settled: an App token with `Actions: read` downloads an artifact of another repository's run.** The probe was a never-merged draft pull request of the home repository (#81, closed with its branch), with a `pull_request` workflow in the `agent` environment, run on the operator's approval. It built the slice's pack as `read` does and called the new executor (run 48765444029):
  - with the token, the agent App's token downloaded transcripts from runs of `depreciation`, `depreciation-service` and `depreciation-app`: all 21 events `present`;
  - with no token, all 21 events were `unreadable` and the step succeeded.
- **How many fit.** The pack holds 21 events over 15 Work items, behind which are 14 of the Run's 18 executions. Their 14 transcripts weigh 3.2 MB as artifacts and 19 MB unzipped. The largest is 3.6 MB (Code of DEP-E01-S02 on the app), the smallest 177 kB. The budget is 200 MB as artifacts, about 60 times the slice. The limit is the Agent's context, not the view: the largest transcript is near a million tokens, so the Skill has the Agent search transcripts and never read one whole. One run (48545844453) holds two transcripts, a Code execution and an Amendment, each found by its own artifact name.
- Core tests: `transcripts.test.ts` (8 tests) covers the executions behind events only; download, expired, unreadable and the budget; the marks; and a Revision reading again only those marked present. `evidence-pack.test.ts` covers each kind's execution. `retrospective-work.test.ts` covers the view's copies and `work.json`. `npm run typecheck`, `npm test` (738 pass) and `npm run check` locally; `test` green on #80.
- The stub tree was probed from `aidlc-sandbox/probe-79` (`tree.yml` pointed at the branch, run 48765666200) before the merge: `skipped`, no startup failure.
- Not run: no Retrospective execution read transcripts yet. Ticket 08 decides whether depreciation#8 becomes the slice's Retrospective or a fresh one runs; a fresh proposal would be the first to mark its pack.
