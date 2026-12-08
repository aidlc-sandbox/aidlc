# 77: Roadmap

**What to build:** `docs/roadmap.md`, ordering every Cut toward an enterprise product with the classification decided in "Enterprise roadmap from the cuts" (ticket 41). Three levels (Blocker, Accepted risk, Improvement) plus the sandbox mark, and promotion rules. Waves: Wave 0 Before production (11 Early checks, 12 Blockers), Wave 1 Operable (16 Accepted risks with their signing Role), Wave 2 Wider reach, Wave 3 Many runs, Wave 4 Learning; Unscheduled and Not planned lists; one Mermaid diagram of the dependencies between waves. The register of cuts stays the index and gets no level column. See the spec, section "Documents for people" (Roadmap); user story 131.

**Blocked by:** 74

**Status:** ready-for-agent

- [ ] Every row of the register of cuts, including any added during the build and the slice, appears in exactly one wave or list
- [ ] Wave counts match the classification, adjusted for cuts added since
- [ ] No cost estimates or per-item dependencies
- [ ] The root README links the Roadmap

## Comments

**2026-12-08, from the Retrospective spec.** The evaluation stage is taken up as the
[Retrospective](../../evaluation-stage/spec.md) (ADR-0018). Do not list it in Wave 4: list it
as built, or in progress, depending on its tickets when this one runs. Its four Cuts are in the
register of cuts under "Retrospective": a dispatch that applies an Improvement (Wave 4), reading
the Retrospectives of other Runs and a second Retrospective of a Run (Wave 3), and a
Retrospective of a Run too large for one execution (Wave 2, with the larger Run scope). The
register's row count in the release 1 spec no longer holds. This ticket is best run after the
Retrospective's tickets, and is not blocked by them.
