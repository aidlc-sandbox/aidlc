# Consistency across artifacts

Map: [Release 1 map](../map.md)
Type: grilling
Status: open

## Question

What happens when a later Artifact contradicts an approved earlier one, or when the
functional specification changes after Artifacts exist, and how much of it is in release 1?

Settled: a Stage that finds a gap upstream reports it and never fixes it in place. Decide:

- **Scope first.** Which of the cases below release 1 handles, and which are ruled out of
  scope or cut.
- **Who is told** about a gap report, and where it is written.
- **How an earlier Gate is passed again.** "Next work" has no rule for a second Work item on
  the same subject.
- **What waits meanwhile:** the Work items that depend on the Artifact in question.
- **A Contract that proves wrong** after stories or code exist. Contracts are frozen before
  stories are written.
- **A specification that changes** during a Run.
- **A Target added after its stories exist.**

## Comments

**2026-12-06, graduated from the map's "Not yet specified".** Known so far:

- The specification index records the specification's version and hash, and a check fails
  when the specification changes without it ("Spec ingestion and catalog consultation").
- Two kinds of gap report exist: a gap in the specification, and a Code stage that needs a
  catalog entry outside the approved `reuses` ("Code stage quality bar").
- A Target added after its stories exist needs the event after provisioning that "Stage
  orchestration" cut.
- Earlier sessions marked this "possibly beyond release 1".
