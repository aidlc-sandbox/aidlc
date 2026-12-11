# 77: Roadmap

**What to build:** `docs/roadmap.md`, ordering every Cut toward an enterprise product with the classification decided in "Enterprise roadmap from the cuts" (ticket 41). Three levels (Blocker, Accepted risk, Improvement) plus the sandbox mark, and promotion rules. Waves: Wave 0 Before production (11 Early checks, 12 Blockers), Wave 1 Operable (16 Accepted risks with their signing Role), Wave 2 Wider reach, Wave 3 Many runs, Wave 4 Learning; Unscheduled and Not planned lists; one Mermaid diagram of the dependencies between waves. The register of cuts stays the index and gets no level column. See the spec, section "Documents for people" (Roadmap); user story 131.

**Blocked by:** 74

**Status:** resolved

- [x] Every row of the register of cuts, including any added during the build and the slice, appears in exactly one wave or list
- [x] Wave counts match the classification, adjusted for cuts added since
- [x] No cost estimates or per-item dependencies
- [x] The root README links the Roadmap

## Comments

**2026-12-08, from the Retrospective spec.** The evaluation stage is taken up as the
[Retrospective](../../evaluation-stage/spec.md) (ADR-0018). Do not list it in Wave 4: list it
as built, or in progress, depending on its tickets when this one runs. Its four Cuts are in the
register of cuts under "Retrospective": a dispatch that applies an Improvement (Wave 4), reading
the Retrospectives of other Runs and a second Retrospective of a Run (Wave 3), and a
Retrospective of a Run too large for one execution (Wave 2, with the larger Run scope). The
register's row count in the release 1 spec no longer holds. This ticket is best run after the
Retrospective's tickets, and is not blocked by them.

**2026-12-11, from ticket 76.** The Adoption guide links `docs/roadmap.md` with no anchor, for
Wave 0, its Early checks and its Accepted risks. Once the page exists, point those links at
their headings: `docs/adoption/README.md` (acceptance checklist, items 1 and 8) and the steps
that name an Early check in `prerequisites.md`, `github.md`, `jira.md`, `runtime.md` and
`operating-a-run.md`. The guide found five items before production that are not rows of the
register of cuts. Decide whether each becomes a Cut, and its level:
- **The reads that private repositories need** (`github.md`, step 9). Each of these jobs reads
  with the workflow's own token, which cannot read a private repository: the `validate` jobs of
  start-run, provisioning, `scope` and `retrospective`; `target-checks` and the Delivery checks'
  checkout of the Reference repository; the `coverage` jobs; the Retrospective's history
  checkout; and the reusable workflows' checkout from a private home repository. Each needs a
  read-only App token. This is a change to the Product, likely a Blocker once repositories are
  private.
- **The home repository's `test` names the sandbox's Reference pin**
  (`checks/reference-pin.ts sandbox`) and checks it out with the workflow's token. Part of the
  item above.
- **One review token per Proxy reviewer,** picked by `record` by Role, once several Roles decide
  from Jira (`jira.md`, step 4). It goes with "Only the Functional Expert decides from Jira".
- **The `agent` environment admits the pull requests' merge refs** (ticket 64; `github.md`,
  step 7). A Revision needs that ref, so narrowing it must be proven. Either an Accepted risk
  signed by Security or a Blocker.
- **`copilot-requests: write`**, which `gh-aw`'s documentation describes as billing Copilot to
  the organization with no personal token (`runtime.md`, step 2). The generator does not use
  it. An Improvement, unless the company forbids personal tokens.

**2026-12-11, resolved.** aidlc#87 (`d5cf8dd`).

**The five items of ticket 76.** Three became rows of the register of cuts:
- the reads that private repositories need, with the home repository's `test` and its Reference
  pin folded in: a Blocker to build in Wave 0, since a Run in private repositories fails at its
  first read;
- an `agent` environment that admits only the refs the Product's events need: an Accepted risk
  signed by Security in Wave 1. Opening a pull request whose workflow runs with the agent App's
  key takes push access, which already allows more, and the Adoption guide's GitHub step 7 asks
  Security to write the decision down either way;
- Copilot billed to the organization with no personal token (`copilot-requests: write`): an
  Unscheduled Improvement, promoted to Wave 0 if Early check 4 finds that the company forbids
  personal tokens.

One review token per Proxy reviewer is not a row of its own: it joins the remedy of "Only the
Functional Expert decides from Jira, and only at Planning" (Wave 2).

**The counts.** The register holds 81 rows: ticket 41's 74, the Retrospective's 4 and the 3
above. 13 Blockers (12 + the private reads), 17 Accepted risks (16 + the merge refs), 22
Improvements in Wave 2 (21 + a Retrospective too large for one execution), 2 in Wave 3 (the
Retrospective's), 4 in Wave 4 (the evaluation stage moved to Taken up, a dispatch that applies an
Improvement added), 22 Unscheduled (21 + `copilot-requests`), and the evaluation stage taken up
as the Retrospective, whose eight tickets are resolved.

**Other changes.**
- Early check 3 links ticket 80: the generated workflow gives the Code Agent no container engine.
  Ticket 80 itself was not touched.
- The promotion of the reading list now waits on planted case 4 in the acceptance pass: the
  slice left it pending, outside its Run scope.
- `GLOSSARY.md`: the Roadmap's level Improvement is not a Retrospective's Improvement.
- The register links the Roadmap instead of ticket 41, and the release 1 spec no longer states
  the register's row count.

**Verified.**
- A script over the register and the page: each of the 81 rows appears exactly once, in the
  counts above; every `roadmap.md#…` link of the Adoption guide and every `cuts.md#…` link of the
  page resolves to a heading.
- No cost estimate and no dependency item by item; the only orderings are ticket 41's, in the
  "Depends on" column of the waves.
- `npm run typecheck`, `npm test` (740 pass) and `npm run check` ("documents for people"
  included) locally; `test` green on aidlc#87. No workflow changed, so no stub-tree probe.
- The root `README.md` already linked `docs/roadmap.md`; the link now resolves.
