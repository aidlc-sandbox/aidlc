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

**Status:** ready-for-agent

- [ ] The Stories Skill makes silence on a rule a criterion needs a Gap, and asks for the figures of a criterion about an amount
- [ ] The Skill's structure check and `npm run generate:gh-aw -- sandbox` pass, and their output is committed
- [ ] Stories of DEP-E05 run again by hand reports the Gap on the spreading after a resumption, recorded in ticket 14
