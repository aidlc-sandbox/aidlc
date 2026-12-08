# 65: Gaps and Amendments

**What to build:** a Gap found downstream is corrected upstream (ADR-0016). An Agent that finds an upstream Artifact or the specification contradictory or silent reports a Gap first among the Open questions, under "Gap upstream" in the fixed headings, with the identifier, what is wrong, what it assumed and the proposed correction. The evaluation parses Gaps from open pull requests and starts an Amendment of the cited Artifact on `aidlc/amend/<owning-stage>/<id>-<n>`, run by the definition of the Stage that owns it with the Gaps as inputs; at most one open Amendment per Artifact, taking every open Gap. The Amendment's body links the pull requests it answers and the script-computed list of approved Artifacts and open pull requests citing the amended one. Closing it refuses it (the downstream assumption stands); merging it starts a Revision of each pull request it answers. No new work depending on an Artifact under an open Amendment starts. A gap in the specification is answered as a Clarification in the nearest epic or story, while the specification stays frozen. See the spec, user stories 84–90, 92; sections "Orchestration", "Artifacts, identifiers and formats" (Clarifications), "Pull request body and comments"; ADR-0016.

**Blocked by:** 51, 53, 54

**Status:** resolved

- [x] The Product instruction file defines the Gap report format; the body template's Gap headings are parsed by a tested core
- [x] The citing-Artifacts script is a pure core with tests
- [x] A Gap on an open pull request starts one Amendment with no gesture; the owners are asked for review by their CODEOWNERS
- [x] A merged Amendment starts a Revision of the pull request that asked for it; a closed one counts the Gap as answered
- [x] The Clarifications section format is in the epic and story templates
- [x] The "reading Gaps reliably from Agent-written bodies" unverified item is settled and recorded here
- [x] Product documentation: the "amendments" page and the Amendment sequence (diagram 4)

## Comments

**2026-12-07, from ticket 53.** `readWork` in `product/scripts/advance.ts` sets `gaps` and
`answers` to `[]`: parse them from the bodies there, through a core. The evaluation already puts
Revisions after a merged Amendment in the adapter's matrix, with `pull_request` set. They
bypass the `revise` queue per pull request, and a queued second evaluation would start them
again. Their job must therefore check again that the last commit is older than the merge (as
ticket 52 said), or join that queue.

**2026-12-08, Fable review of PR #42 (what Opus had missed).** A subagent on `model: "fable"`
reviewed the diff and found five defects in orchestration that no test covered. I had seen none
of them, apart from the per-repository scope of concurrency groups, and I had recorded that only
as a known limit and had misjudged its effect. All five are fixed in the second commit of PR #42.

1. **Two Revisions of one pull request from two repositories' Actions.** An evaluation in the
   Delivery repository and an evaluation or review in a Target could revise one pull request at
   once. The second push was refused, and `notify` posted "Work item stopped" on a pull request
   that had just been revised. That also stopped any later Amendment Revision for it.
   - Fix: a refused push now ends quietly when the branch's new head is not older than anything
     the Revision read (`answeredMeanwhile`, tested). Otherwise it stops the Work item as before.
2. **An Amendment that finds its Artifact right could never be published.** `check` failed on
   an empty patch. The claim stayed with no pull request and blocked every dependent Work item
   for good.
   - Fix: it now opens with an empty commit. CODEOWNERS asks nobody for a pull request with no
     files, so the App asks the teams that own the Artifact. The Revision after its merge tells
     the Agent the owners kept the Artifact as it is.
3. **A review-started Revision could swallow the Amendment's.** Only an evaluation passed the
   merged Amendments to `read`. If a review's Revision ran after the merge, its commit made the
   Amendment look answered, but the Agent had never been told about it.
   - Fix: every Revision's `read` now finds the merged Amendments that answer its pull request
     from the Delivery repository's state. The `amendments` input of `agent.yml` is gone.
4. **Closing an Amendment woke no evaluation.** What waited on the Artifact stayed unstarted
   until someone dispatched by hand.
   - Fix: `evaluates` now also returns true for `pull_request` `closed`, unmerged, on an
     `aidlc/amend/` head. The stub already listens to that event, so no stub changes.
5. **The answers marker was the first match anywhere in the body.** A marker the Agent wrote
   would win and survive every Revision. It could name any pull request, which the read token
   would then fetch.
   - Fix: `readAnswers` takes the last marker, `readAgentBody` drops any marker from the
     Agent's text, and the instructions forbid writing one.

Minor findings, also fixed:
- `gaps.md` dropped the code blocks of a Gap section.
- The reach read only the first 100 open pull requests per repository.
- "Work item stopped" on an Amendment offered "close, delete and dispatch", which for an
  Amendment refuses it for good.

Minor findings left as they are:
- Artifact names of two Code Revisions of one story in two Targets from one evaluation could
  collide. This was already true on `main`.
- A Clarification names the Amendment's branch rather than its pull request. This is a known
  limit on the amendments page.

**2026-12-08, resolved in PR #42 (merged at `1c373d1`).**

The unverified item "reading Gaps reliably from Agent-written bodies" is settled: free text is not
reliable. Under the old free heading the sandbox's Agents wrote four Gap headings, and none of
them names one Artifact a script can read:
- "devkit/index.yaml: …"
- "DEP-E01 Contract `openapi.yaml`, …", which would be read as the epic
- "DEP-AD-011 and FCO-011: …"
- "DEP-E01 Design (…)…"

The fix has three parts:
- **A strict heading**: `### Gap upstream · <Kind> <identifier>: <what is wrong>`.
  - The Kind is Plan, Epic, Decision, Contract, Story or Design, and it names the Stage that owns
    the Artifact.
  - A Contract is named by its Target, and a Design by its epic.
  - The heading is parsed by `core/gaps.ts`, and the four real headings are its test fixtures.
- **An unreadable heading starts nothing**, and the adapter names it in an `IMPORTANT` callout on
  the pull request.
- **An Amendment starts only for an Artifact on `main`.**

Other decisions:
- **Answers marker.** The pull requests an Amendment answers are carried by a marker the adapter
  writes, `<!-- aidlc:answers owner/name#n -->`. The last marker counts, and any marker in the
  Agent's text is dropped.
- **Amendment ids in a Revision.** A Revision answers each merged Amendment as `A1`, `A2`, … next
  to `R1`, …, with its patch (capped at 60,000 characters).
- **Every Revision reads the merged Amendments from state.** It queues per pull request
  (`revise-<repo>-<n>`), also from `evaluate`.
- **Clarification format.** It is `### <rule> · <question>`, then `**Answer:**`, `**Asked in:**`
  and `**Decided by:**` naming the Amendment's branch.

Known limits, also on the amendments page:
- A pull request already answered on an Artifact starts no second Amendment of it.
- A Gap on an Artifact not on `main` is silent.
- Concurrency groups do not span repositories. A second concurrent Revision ends quietly instead.
- A close wakes an evaluation only when the operator closes.

**Verified live on `aidlc-sandbox/depreciation`, product at `1c373d1`:**
- **The old free-form Gaps start nothing.** A dispatch of the stub, with `depreciation-service#2`
  and `depreciation-app#2` open and their four Gaps in the old form, gave an evaluation that said
  "Nothing can start" (run 48181960710).
- **A readable Gap starts one Amendment with no gesture.** I opened the probe `depreciation#7` on
  `aidlc/stories/DEP-E02`, with one heading `### Gap upstream · Story DEP-E01-S06: …`. A dispatch
  (run 48182215949) claimed `aidlc/amend/stories/DEP-E01-S06-1` and ran the `stories` Agent with
  the Gap as `gaps.md`.
  - It opened `depreciation#8`. The Agent added a `## Clarifications` entry to DEP-E01-S06 in
    the template's form, and its body has the "Gaps answered" table.
  - The reach listed:
    - the answered `#7`;
    - the approved design `DEP-E01`, which cites the story;
    - the open `depreciation-service#2`, which cites it;
    - the answers marker.
  - CODEOWNERS asked the `product-manager` team for review.
  - The evaluation at the end of the run started nothing more, because one Amendment per
    Artifact is open.
- **Closing refuses the Amendment and wakes an evaluation.** Closing `#8` without a merge woke an
  evaluation (run 48182886902, trigger "`pull_request` (#8 closed)"). It said "Nothing can start":
  the Gap of `#7`, still open, counted as answered.
- **Not exercised live:**
  - **A merged Amendment's Revision.** It would have changed an approved story on `main` and
    revised a hand-made probe. It is covered by `revision.test.ts` and `next-work.test.ts`.
  - **An Amendment that changes nothing.**
- **Probes cleaned up.** `#7` and `#8` are closed, and their branches are deleted.
  `depreciation-service#2` and `depreciation-app#2` were not touched.
