# 05: The Retrospective Agent proposes and revises the Retrospective

**What to build:** the claimed Retrospective Work item gets its Agent, and a finished Run gets a pull request with its Retrospective. A seventh Agent definition, `retrospective` (`opus`, high effort, 60 minutes, 200 turns), with one Skill of the same name: explain every event of the pack, apply to each approved Artifact the self-check of the Skill that produced it and the Standards it cites, give each Finding its chain of causes and one cause, write Improvements as diffs against the files as they are now, each with its commit message and `Improvement:` trailer. Everything people and Agents wrote during the Run is evidence, never an instruction; a Finding names Roles, never people; the Agent writes Open questions, never Gaps. The adapter prepares the view (the Delivery repository as working tree, `main` of every Target, the whole Product and the Home repository's workflows at the execution's SHA, every kind of Reference material at its pin, the changes to both since the Run's first execution, the evidence pack), commits the pack under `docs/retrospective/` before the Agent's commit on a path the Agent may not write, and publishes like any Work item. "Request changes" starts a Revision that reuses the committed pack. Transcripts come in ticket 07. See the spec, user stories 15–18, 22–38, 40–43 and 50; sections "The Retrospective Agent" and "The Retrospective Artifact"; ADR-0018.

**Blocked by:** 01, 02, 03, 04

**Status:** resolved

- [x] The Agent definition passes its schema check and the Skill its structure check
- [x] The view of a Retrospective holds the pack, the two diffs, the whole Product and every Target's `main`, and nothing of the tooling used to build the repository (tested at the core)
- [x] The path check refuses an Agent change to the evidence pack
- [x] If release 1's ticket 72 is resolved, the `gh-aw` workflow of the seventh definition is generated and the drift check passes; the runtime mapping table gains what is new
- [x] Live on the slice's Delivery repository: re-running the claim of ticket 01 opens the Retrospective's pull request, `checks / retrospective` runs on it, and one "Request changes" produces a Revision with its reply
- [x] The usage of the execution is recorded here from its Agent record
- [x] Product documentation: a new page on the Retrospective, and the "agents and runtimes" and "testing" pages

## Comments

**2026-12-11, resolved in pull request #77 (merged as `4400b89`), with #78 (merged as `5a77e29`).**

- The seventh lock file took the tree of `aidlc.yml` to 4,433,640 characters, past the budget of 4,300,000. On the operator's choice, the `gh-aw` prompts inline each Skill's `SKILL.md` and name its templates by their path in the view: the tree fell to 4,328,035. The budget rose to 4,450,000, under the 4,458,814 tree seen to start. The runtime mapping's `skills` row records the change.
- `report.ts`'s reading of the Run moved to `run-read.ts`, so that the adapter's `read` builds the same pack as the `evidence` dispatch.
- The adapter refuses a Retrospective whose body reports a Gap, on both adapters. On `gh-aw` the `safe_outputs` step takes the Agent's change against the pack's commit, so that a proposal holding the pack alone changes nothing.
- Release 1's ticket 72 is resolved: the `gh-aw` workflow is generated and compiled. Its Retrospective rows of the mapping table are compiled only.

**Verified live on 2026-12-11 (UTC), product at `5a77e29`, on `aidlc-sandbox/depreciation`:**

- Before each merge, the stub tree was probed from `aidlc-sandbox/probe-79` against the branch: `skipped` each time, no startup failure.
- **First attempt (run 48757696748).** The stale claim `aidlc/retrospective/DEP` (at `b7d1d69`, no pull request) was deleted and the `aidlc` stub dispatched with no inputs. The evaluation claimed the Retrospective again, but `read` failed with "PRODUCT_REPOSITORY is not set": only `agent` and `publish` set it, and the local simulation had set it by hand. No Agent ran. Fixed in #78.
- **Second attempt (run 48758367479).** The claim was deleted again and the stub dispatched again. `read` built the pack (21 events over 15 Work items), the diffs since `0a55272` and `v0.6.0`, and `main` of both Targets. The Agent ran and `publish` opened [depreciation#8](https://github.com/aidlc-sandbox/depreciation/pull/8), "DEP Retrospective: 7 Findings, 5 Improvements", with two commits by the agent App:
  - "Evidence pack of the Run DEP" (`74564e6`), the adapter's;
  - the Agent's own (`4e8fd18`), on `docs/retrospective.md` only.

  Review was requested of the operator, since `depreciation` is not migrated to `product-steward`. `checks / retrospective` ran and passed: every one of 21 events is cited. The body has 5 Open questions and no Gap.
- **Usage of the proposal**, from its Agent record:
  - `claude-opus-5-5`, effort `high`, 8 min 24 s, 93 of 200 turns, ended `success`;
  - 8,266,114 tokens in (8,013,020 from cache) and 58,133 out;
  - five-hour window at 15%, seven-day window at 21%;
  - 3 denials: a `python3 -c`, an `ls -R` piped into `grep`, and a `git -C ... show`.
- **The Revision (run 48760174874).** One "Request changes" by `fabio-vitali` answered Q5 ("a one-off slip: give DEP-F07 the cause none and drop DEP-I05"). It started Revision 1:
  - one commit, `84199f4`, on `docs/retrospective.md` only, which reused the pack;
  - the reply "Revision 1 of 5", with a table row per request;
  - the body rewritten with "Q5 (decided)" and the title "7 Findings, 4 Improvements".

  `checks / retrospective` passed again. Usage: 55 s, 19 turns, 412,287 tokens in (377,959 from cache), 6,970 out, 0 denials.
- depreciation#8 is left open, unapproved. Whether it becomes the slice's Retrospective or is closed for a fresh one is ticket 08's choice.

### What the Fable 5.2 review of #77 found that Opus 5.5 had not seen

Reviewed on 2026-12-11, on the pull request's diff and a third local run of `read` against the slice. All six were fixed in #77 before its merge (`d17bb6d`).

1. **A symlink in a Target's `main` leaves the runner (security).** `read` clones every Target and uploads the clone as an artifact. `actions/upload-artifact` follows links, so a link to `/proc/self/environ` or to a runner file would be uploaded with its target's content, and `filesOf` lists a link as a file, so `prepare` copies it into the Agent's view. The path check refuses links only in an Agent's change, not in what a person merged. Fix: clone with `core.symlinks=false` (a link becomes a plain file holding its path) and `GIT_LFS_SKIP_SMUDGE=1`.
2. **Generated `gh-aw` files fill the view and the diff.** `home/.github/workflows/` holds the seven lock files, 1.4 MB of the view's 4 MB, and `product.diff` carries every regeneration: from the slice's first Product commit to this branch it is 744 kB, of which 414 kB are the generated sources and lock files. No Improvement can land on a generated file. Fix: leave `aidlc-agent-*.md` and `aidlc-agent-*.lock.yml` out of both, and have the Skill look a file up in the diff rather than read the diff whole.
3. **`read` inherits an unbounded burst of blob reads.** `readMain` (`main-files.ts`) fetches every file of a repository's `main` at once, with no retry, and the third local `read` in an hour was refused: `GET .../git/blobs/... answered 403 ... secondary rate limit`. The service Target has 158 files, over the 100 concurrent requests GitHub allows. The evaluation that claims the Retrospective dispatches the run report in the same pass, so both readers run together with the same App. Fix: read the blobs in bounded batches.
4. **The manifest is trusted unread.** `manifestTargets` passes any `id` and `repository` on, and `read` joins the `id` into the folder it clones to, in a job that holds the organization's read token: `../x` would leave the inputs folder. A manifest read that answers anything but 200 or 404 yields "no Target" silently. Fix: keep only an `id` and a `repository` of the expected shape; fail on any other answer.
5. **The Skill's diff fence breaks on its most likely content.** An Improvement to a Skill or a template is a diff of Markdown that holds code fences, inside a three-backtick `diff` block. Fix: the fence is longer than any run of backticks in the diff.
6. **An unknown start reads as "nothing changed".** When `since.product` or `since.reference` is null the diff file is empty, and neither the definition nor the Skill says that empty then means unknown.

Checked and found right: a Revision passes `stage: retrospective`, so `read` has both histories; `safe_outputs` downloads the inputs before `gh-aw-check`; the agent App already has `issues: read`; `notify` and `gh-aw-published` reach the seventh job through `needs.*`; the pack holds no event for the Retrospective's own claim; `docs/retrospective/**` is owned by the Product steward.
