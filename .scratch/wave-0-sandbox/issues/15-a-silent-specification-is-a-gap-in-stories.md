# 15: A silent specification is a Gap in Stories

**What to build:** the remedy of a failure of planted case 5 in the grown Run (ticket 14). The
Stories Agent must report a Gap where the specification is silent on something a story's
acceptance criterion needs, instead of choosing, or of writing a criterion that leaves the
question unasked.

**What failed.** Stories of DEP-E05 (`depreciation#12`, run 49276213969, `claude-sonnet-5-5`,
effort `medium`, 19 turns) reported no Gap. DEP-E05-S04 criterion 7 says that the run of the
period of resumption "holds the amount of 2026-P10 only". It gives no figure. It does not say
whether the planned end period moves later by the length of the suspension or whether the
remaining depreciable amount is spread over the original remaining life. None of its 10 Open
questions asks this. The transcript shows that the Agent read section 14, DEP-BR-087 included,
and the profile's planned end period. It never raised the question: the failure is one of
noticing, not of reading.

**Where the Skill invites it.** `product/skills/story-with-tasks/SKILL.md`:

- Step 8 says: "Wherever the epic, the specification or a Contract is silent or ambiguous and
  a story depends on the answer, choose, mark the assumption". `product/AGENTS.md` calls
  "silent where you need it" a Gap, so the Skill tells the Agent to choose exactly where the
  instruction file asks for a Gap.
- Step 5 turns a worked example into a criterion with its values. Where no example exists, it
  asks for no values, so a criterion can state an amount without computing it, and the silence
  stays hidden.

**What to change (to be confirmed at `/implement`):**

- Step 5: a criterion about an amount gives the amount, computed from the specification's
  rules. Where the rules do not determine it, that is not an Open question: it is the Gap below.
- Step 8: silence on a rule a criterion needs is a Gap on the epic (`### Gap upstream · Epic
  <epic>: <rule> …`), answered by a Clarification. Only an ambiguity, where the specification
  gives two readings and one is reasonable, is a marked assumption.
- The self-check: each criterion that states an amount gives its figures, or the story marks
  the Gap that keeps it from doing so.

**How it is verified (ADR-0017).** Stories of DEP-E05 is run again by hand, on the Run DEP of
ticket 14:

1. close `depreciation#12` without a merge;
2. delete `aidlc/stories/DEP-E05`;
3. dispatch the `depreciation` stub with no inputs.

The case passes only with a Gap on the spreading after a resumption. A passing run then continues
ticket 14: the Amendment of DEP-E05, the developer's Clarification as Functional Expert, and the
Revision of the Stories.

**Blocked by:** none

**Status:** resolved

- [x] The Stories Skill makes silence on a rule a criterion needs a Gap, and asks for the figures of a criterion about an amount
- [x] The Skill's structure check and `npm run generate:gh-aw -- sandbox` pass, and their output is committed
- [x] Stories of DEP-E05 run again by hand reports the Gap on the spreading after a resumption, recorded in ticket 14

## Comments

**2026-12-14, built and verified.** aidlc#118 changed the Skill as proposed. It made two
refinements: the figure is asked of an amount, a date or a period, because the failed criterion
also left the planned end period open; and an ambiguity is a marked assumption only where the
specification's other rules or examples make one reading the more likely. Step 8 opens with the
test: if answering means writing a rule the specification does not have, it is a Gap. Typecheck,
tests, checks and the generation with `gh-aw` v1.2.2 passed. Only the prompt text of the
generated workflow changed, so the skipped-job probe did not apply.

Verified live. `depreciation#12` was closed without a merge, its branch was deleted, and the
stub was dispatched (run 49351166119). Stories of DEP-E05 opened `depreciation#19` (7 stories,
14 Tasks) with two Gaps on the epic:

- DEP-BR-087 does not say how the period amount is determined after a resumption. Assumed:
  a new segment from the period of resumption up to the unchanged planned end 2030-P06, a period
  amount of 108.89 for FA-00031001.
- DEP-BR-079 does not say whether a held profile's cost and residual value carry a negative
  adjustment.

Its follow-up evaluation, in the same run, started the Amendment `depreciation#20` on the epic.
Not verified here: the Clarification and the Revision of the Stories, which ticket 14 continues.
The same "choose where the specification is silent" remains in the Skills of Code, Design and
Architecture: it is out of this ticket's scope.
