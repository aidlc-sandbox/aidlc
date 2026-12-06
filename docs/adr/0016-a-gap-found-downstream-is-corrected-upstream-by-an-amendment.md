---
status: accepted, amends ADR-0011
---

# A gap found downstream is corrected upstream by an Amendment

A Stage writes only its own Artifacts (ADR-0005), so a later Agent that finds an approved
Artifact wrong, or the specification silent or contradictory, cannot fix it. People should not
have to formalise the correction either. We decided that the Agent that finds a Gap reports it
in its pull request, and that the Gap starts an Amendment with no gesture: a Work item of the
upstream Stage on the approved Artifact, which passes the Gate of that Artifact's owners
again. When the Amendment is merged, the pull request that asked for it gets a Revision with
no gesture. The functional specification stays frozen for a Run, and the answer to a gap in it
goes into the nearest epic or story as a Clarification.

This amends ADR-0011:

- "Next work" has a second Work item on the same subject: the Amendment, on the branch
  `aidlc/amend/<stage>/<id>-<n>`, one open per Artifact. `<stage>` is the Stage that owns the
  Artifact, because a design proposal shares its epic's identifier and is amended by the
  Design Agent. A Contract takes the identifier of the Target that provides it (amended on
  2026-12-06).
- A Gap in an open pull request with no Amendment is work that can start. The run that
  publishes a pull request evaluates "next work" again before it ends, because the App's
  events wake nothing.
- A merged Amendment starts a Revision of each pull request it answers that is still open and
  older than the merge, as a "Request changes" review does.
- While an Amendment is open, no Work item that depends on its Artifact starts.
- Every Code job, a proposal or a Revision, begins with the adapter bringing the Target's
  copies in line with the approved Contracts; the Agent then changes only the code, because
  the copies stay a protected path (ADR-0012). A code pull request that is open when a
  Contract changes therefore carries the new copy at its next Revision.
- An approved Contract that still differs from a Target's copy on `main` once that Target's
  queue is free starts a Work item of Code there, before the next story (both points amended
  on 2026-12-06: the Work item used to start at once and its Agent to update the copy, which
  the limit of one open code pull request per Target and the protected path both prevented).

## Considered options

- **The reviewer starts the Amendment by hand,** with a dispatch naming the Artifact and the
  Gap. Rejected. The person would have to formalise what the Agent already knows, and it adds
  a gesture outside the review. The dispatch stays as recovery.
- **A person corrects the upstream Artifact with their own pull request.** Rejected. The
  rulesets of a delivery repository have no bypass and an author cannot approve their own pull
  request, so in the sandbox, where the developer is every Role, it could never pass its Gate.
- **The downstream Agent corrects the upstream Artifact in its own pull request.** Rejected.
  The wrong Roles would approve it, and it breaks ADR-0005.
- **A changed specification starts the Amendments downstream.** Rejected for release 1. It is
  the heaviest case and the slice does not need it.

## Consequences

- The owners of the upstream Artifact learn of a Gap from the review request of the Amendment.
  No other notice is needed.
- Closing the Amendment's pull request is how its owners refuse it. The downstream assumption
  then stands and the Gap is answered.
- Approved Artifacts that cite the amended one are listed in the Amendment's pull request, by
  a script, and are not redone. Open pull requests that cite it wait for their reviewer.
- A Revision is no longer only an answer to a review: a merged Amendment also starts one.
