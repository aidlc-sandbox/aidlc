# 13: The Early checks as a procedure

**What to build:** documentation only.

**The Early checks become a procedure of the Adoption guide,** read before anything else. Each
check states:
- what to do;
- "Done when";
- on failure, which fallback or promoted Cut applies and who decides.

Today a check is one line, and its fallback is scattered over the Roadmap, the ADRs and the
register of cuts. After tickets 08, 10 and 11, the list holds:

- Early checks 1, 4, 5, 6, 8, 9 and 11.
- **Early check 3,** with the content of
  [A service's build on `gh-aw`](../../sandbox-before-production/issues/16-a-services-build-on-gh-aw.md):
  - the opening question, "where do the runners run?";
  - the two probed routes (the socket route where the runners' network already filters egress;
    route A confined where it does not), what each costs, and who decides (Security with
    whoever owns the runners);
  - Done when a Code execution of a service on `gh-aw` runs `./mvnw verify` to the end;
  - the cost until the company chooses (more red drafts, no check lost);
  - one line to check by hand: no runner listener on a non-loopback address.

  It links [What each route printed](../../sandbox-before-production/assets/14-what-each-route-printed.md).
- **Early check 10,** reduced to GitHub's refusal: the first corporate Run repeats the two
  calls of [Early check 10 in the sandbox](../../sandbox-before-production/issues/04-early-check-10-in-the-sandbox.md).
- **A new Early check:** "who can edit the Automation rule in the company's Jira", from
  [A dedicated repository for the call from Jira](../../sandbox-before-production/issues/06-a-dedicated-repository-for-the-call-from-jira.md).
  It goes into `docs/adoption/jira.md`, step 5, as the question to Security.

The procedure does not point to the Preflight: no reading has two names.

**The Roadmap.**
- The Cut "A dedicated repository for the workflow that receives the call from Jira" moves from
  the Blockers to build to the Accepted risks. It is signed by Security, with the mitigation
  "only the Product's operators can edit the rule; the rule's audit log" and the promotion
  "promoted to Wave 0 if the Early check finds other editors". The Promotion paragraph and the
  counts change with it.
- The register of cuts' row for that Cut gets the Relay design as its remedy, with a link to
  the decision.
- **Every Wave 0 item that stays with the corporate environment says why, once:**
  - the remaining Early checks;
  - the real Maven archetype and scaffolder;
  - the Adoption guide steps;
  - the four **sandbox** verifications;
  - the Vertical slice on `gh-aw`, which is the acceptance pass;
  - what the acceptance pass inherits from tickets 02, 07, 08, 10 and 12.

**Blocked by:** 08, 10, 11

**Status:** resolved

- [x] One procedure per remaining Early check, each with "Done when", fallback and decider
- [x] The Roadmap's Wave 0 states each corporate item's reason once; the Accepted risk and its promotion; the counts
- [x] The register of cuts' Relay row; `docs/adoption/jira.md`, step 5

## Comments

**2026-12-14, resolved.** Documentation only.

- **The procedure** is a new page of the Adoption guide, `docs/adoption/early-checks.md`, named
  first in its reading order and in item 1 of its acceptance checklist. It keeps the Roadmap's
  numbers (1, 3, 4, 5, 6, 8, 9, 10, 11 and the new 12) and names no Preflight check. Each check
  says what to do, "Done when", what applies on a failure and who decides, and its mark.
- **The Roadmap.** Its Early checks are a table that links each procedure and says, once, why only
  the corporate environment settles it. A new last section of Wave 0, "What stays with the
  corporate environment", gives the reason for every other corporate item, the acceptance pass's
  inheritance from tickets 02, 07, 08, 10 and 12 included. The Jira Cut moved to the Accepted
  risks, signed by Security, with a new column "Promoted to Wave 0 if"; the counts are 8
  Blockers and 19 Accepted risks.
- **Beyond the ticket:** Early check 8's failure promotes the Wave 2 Cut "Extending an existing
  target repository" when only the company's own process may create repositories; the Roadmap
  says so next to the Cut. The Adoption guide's and `agents-and-runtimes.md`'s links to an Early
  check point to its procedure.
- **Verified:** `npm run check`, and a local check of every relative link and anchor of the
  changed pages. Nothing here runs live: every check is the first corporate Run's.
