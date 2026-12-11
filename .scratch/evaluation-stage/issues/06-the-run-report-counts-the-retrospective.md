# 06: The run report counts the Retrospective

**What to build:** the run report measures the judge like every other Agent. First-pass approval gains a seventh type, Retrospective, with the same definition as the other six and its mean Revisions; "Agent usage per Stage" gains the Retrospective's agent time and usage. Lead time still ends at the last code merge, so the Retrospective never lengthens a Run. The report dispatched when the Retrospective is merged is the first to show the type. See the spec, user stories 4–5 and 47–48; section "The run report".

**Blocked by:** 01, and release 1's ticket 71.

**Status:** resolved

- [x] A fixture with a Retrospective merged after one Revision gives the seventh type without First-pass approval, and one merged as proposed gives it
- [x] Lead time is the same with and without a Retrospective in the fixture
- [x] A Run with no Retrospective yet shows the type with zero Work items and does not fail
- [x] Product documentation: the "measuring" page

## Comments

**2026-12-11, resolved in pull request #79 (merged as `1fef7bc`).**

- `typeOf` gives `retrospective` for `aidlc/retrospective/<code>`, so the Retrospective is a Work item: the seventh row of First-pass approval, with the same definition and its mean Revisions, its row in the lead time's table of Work items, and its Agent in "Agent usage per Stage". Lead time is computed from the code merges alone, as before; the report notes that the Retrospective's row is outside it.
- The evidence pack still leaves out the Retrospective's own Work item, as it did while `typeOf` gave `null`: the pack is what the Retrospective explains, and an `evidence` dispatch after the Retrospective opened would otherwise hand it its own reviews as events. Its First-pass approval stays on the six types of the Run, and the test of the shared counts compares them with the report's without the seventh row. The pack the Agent reads is unchanged, so no Agent, Skill or `gh-aw` file changed and no workflow either (no stub probe needed).
- Docs: `measuring.md` (Work items, the pack, lead time, First-pass approval, Agent usage) and the "At the Gate and after" section of `retrospective.md`.

**Verified:**

- Core tests on hand-written fixtures, each failing against the old core: a Retrospective merged after one Revision gives `0 of 1`, mean Revisions 1; merged as proposed, all seven types `1 of 1`; with none, or one still open, the type shows `0 of 0` and `–`; lead time start, end, duration and code Work items are equal with and without it; Agent usage counts its proposal's and its Revision's executions (2, 13 min, 24 turns). The pack's test, with a Retrospective pull request carrying a review that requests changes and a person's commit, holds no event and no Work item of it, and fails without the filter.
- `npm run typecheck`, `npm test` (728 pass) and `npm run check` locally; `test` green on #79.
- Not verified live. Reading `aidlc-sandbox/depreciation` locally with the operator's token in place of the agent App's, to compute the report over depreciation#8 while open, was refused by the session's permission classifier and not attempted another way. No `report` run since 09:54 UTC holds depreciation#8 (opened 10:03). The report dispatched when the Retrospective is merged is checked by ticket 08: it should show the Retrospective row `0 of 1`, mean Revisions 1 (Revision 1 of depreciation#8), and a `retrospective` row in Agent usage with 2 executions, and an unchanged lead time.
