# 75: Correct the Product documentation after the slice

**What to build:** one correcting pass over `docs/how-it-works/` so it describes the Product as it actually ran. Every page and all eight Mermaid diagrams are checked against the code and the slice's evidence; anything the build changed is corrected; `reference.md` stays generated. See the spec, section "Documents for people" (Product documentation); user stories 126–128, 132.

**Blocked by:** 74

**Status:** resolved

- [x] All pages listed in the spec exist: README index, overview, repositories, run and next work, gate, amendments, jira, agents and runtimes, guardrails and audit, measuring, testing, reference
- [x] The eight diagrams are present and match the behaviour observed in the slice
- [x] No hand-written page states a configured value; they link `reference.md`, the ADRs and the glossary
- [x] Every page ends with Portability; nothing under `product/` names these pages (`test` green)

## Comments

**2026-12-08, from the Retrospective spec.** This ticket is best run after the tickets of the
[Retrospective](../../evaluation-stage/spec.md), and is not blocked by them. If they are
resolved, the pass also covers the Retrospective page, and the Improvements that the slice's
Retrospective proposed for the Product documentation's sources (Skills, Agent definitions,
Product configuration) are checked here against what was applied.

**2026-12-08, from ticket 64.** The Work item state diagram (diagram 7) on
`run-and-next-work.md` was never seen rendered: `npm run check` does not parse Mermaid. Look at
it on GitHub in this pass. If the slice reaches a real usage-limit stop, check that its "Work
item stopped" cause matches what the page says.

**2026-12-11, resolved.** aidlc#84 (`cce6a49`), one commit on `docs/how-it-works/` alone, no file
under `product/` or `.github/`, so no stub-tree probe and no `gh-aw` regeneration.

**How it was checked.** Five read-only audits ran in parallel, one per group of pages. Each
compared every statement of its pages with the code on `main`, not with the other pages, and
with the slice's evidence in the Comments of tickets 60–74 and evaluation-stage 01–08. Every
discrepancy was confirmed in the code before it was corrected. Then:
- every Mermaid block (21) was parsed with mermaid 11 under jsdom;
- every relative link and anchor resolves;
- every page ends with Portability;
- `npm run typecheck`, `npm test` (738 pass) and `npm run check` passed locally;
- `test` passed on the pull request.

**The diagrams.**
- **1, Stages.** The diagram left out two things:
  - the Run scope between Architecture and Stories;
  - the Retrospective after the Run, at the Product steward's Gate.

  It also had Code wait for Design on every epic with a user interface. In the code only an app
  Target waits for it (`next-work.ts`, `design/<epic>` among an app's dependencies only).
- **5, Jira path.** A refusal moves the issue Back to review first and comments after it. The
  diagram had the reverse. Check 1, check 7 and a head that moved since `read` write nothing.
- **6, repositories.** Adds `evaluate`/`agent`, which claim and open every Work item after
  Planning, and the `report` dispatch.
- **7, Work item states.** Seen rendered on GitHub, before and after: it renders. It was wrong
  in substance:
  - a Work item is at the limit as soon as the reply of the Revision that reaches
    `revision_limit` is posted, not at the next "Request changes";
  - a push by hand does not bring it back to Open: the reply count stays, so the way on is a
    push, then the approval and the merge.

  Added:
  - the `retrospective` dispatch's claim;
  - a merged Amendment that starts a Revision;
  - a pull request closed with its branch kept;
  - the Amendment's close as its way on;
  - the `read` job among those that stop a proposal.

  Planning, which nobody claims, is said next to the diagram.
- **8, Runtime adapters.**
  - `notify` runs after any failed or cancelled job;
  - the job is named `gh-aw-<agent>`;
  - threat detection runs unless the environment file turns it off;
  - the definition feeds `guard` and the CLI's flags;
  - adds the Retrospective's inputs.
- **2, 3, 4** matched the code.

**The usage-limit stop.** The slice never reached one. Ticket 74 records only utilization, and no
"Work item stopped" for that cause. The page's text still matches `failureCause` in
`agent-work.ts`. The first real stop should still be checked against it (ticket 64).

**Behaviour corrected besides the diagrams.**
- The Retrospective Agent appears where the Agents and the adapter's callers are listed.
- A Revision's `publish` rewrites the body before it posts the reply.
- Only Amendments merged into `main` count.
- The `review` workflow uses three environments (`jira`, `agent`, `gate`).
- The ways on for an Amendment (the close refuses it), at the limit and after a failure.
- A merged Amendment starts no Revision for a pull request that is stopped or waits for another
  Amendment.
- Team access is derived, and provisioning grants it too.
- A specification must define at least one rule.
- `test` checks out the Reference repository before `npm run check`, and locally it must be
  checked out by hand.
- The transcripts are in the Retrospective's view.
- The transcript artifact is named by the Work item's kind, not its Stage.
- `validate` refuses a `github` setting with no value yet and a specification path that is not
  Markdown.
- The `checks` stub runs the Catalog consultation.
- The `gh-aw` `notify` is described as built.
- The stale sentence about a Stage whose Agent the adapter lacks is removed.
- The sandbox's unreadable files in the working tree, which keep an app's lint from passing in
  the Agent's run, are described as a limitation (DEP-F02, not corrected).
- `checks / retrospective` was added by hand to the slice's Delivery repository's ruleset, as
  ticket 08 records.

**Configured values removed.** Each is replaced by a link to the reference page:
- the corporate visibility, Runtime and engine;
- "DevOps owns" the manifest;
- the Tech Lead as default owner;
- the ruleset's booleans;
- the `functional-expert` team as the one decided in Jira;
- the Run scope's owner and protected path;
- the stale-approval dismissal;
- the "required" mark of each Delivery check;
- the package files and the design system's folder outside an app's `writes`;
- the Retrospective's single `writes`, Skill and reads.

Glossary links pointed at `#language`, the top of the glossary. They now point at the section
that defines each term.

**The Retrospective's Improvements against what was applied.** Of the Improvements of
depreciation#9 (merged), only DEP-I06 is on `main` (aidlc#83). The reference page already shows
`catalog.integration` in the Architecture Agent's `reads`, and the pages describe the kinds of
Reference material without values. No page describes DEP-I01 to DEP-I05 as applied:
- no list of refused shell forms in the Product instruction file;
- no fix of prettier's `EACCES`;
- no `kustomize` in the self-check (it runs only in the CI overlay's `deployment`);
- no "skipped" in the red-draft comment;
- no Jest timeout.

**Left alone.**
- `max_turns` as a stop cause stays as the code has it. That an execution ended `success` above
  its limit is ticket 81, `needs-triage`.
- The App's installation permissions named in `guardrails-and-audit.md`, `measuring.md` and
  `retrospective.md` (Actions read, no Checks) come from the setup checklist, not the Product
  configuration. They stay.
