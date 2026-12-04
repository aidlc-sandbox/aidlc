---
id: DEP-E03-S04
epic: DEP-E03
covers: [DEP-BR-003, DEP-BR-050, DEP-BR-051, DEP-BR-054, DEP-BR-056]
decisions: [DEP-AD-001]
targets: [depreciation-service, depreciation-app]
tasks:
  - id: DEP-E03-S04-T1
    target: depreciation-service
    operations: [getRun, releaseRun, returnRun, acknowledgeRunExceptions]
  - id: DEP-E03-S04-T2
    target: depreciation-app
    operations: [getRun, releaseRun, returnRun, acknowledgeRunExceptions]
---

# DEP-E03-S04 Release a submitted run

PROTOTYPE: written by hand for the ticket "Design proposal form". Epic `DEP-E03` stands for
"Periodic depreciation run"; the operation names are invented.

As an **accounting supervisor**, I want to review a submitted run and release it to the general
ledger, or return it to the accountant with a comment, so that depreciation is posted only
after a second person has checked it.

## Acceptance criteria

1. **Release.** Given a run of LE01 for 2026-P04 in state `SUBMITTED`, prepared by another
   user, not outdated and with no unacknowledged exceptions, when the supervisor releases it
   and confirms, then the run becomes `RELEASED`, the release is recorded with user and time,
   and the page shows the outcome (DEP-BR-050, DEP-BR-054).
2. **Four-eyes.** Given the supervisor prepared, recalculated or submitted the version, when
   they open the run, then they cannot release it, and the reason is stated (DEP-BR-003,
   DEP-BR-050).
3. **Exceptions first.** Given the run report lists exceptions, when the supervisor has not
   acknowledged them, then release is refused; after acknowledging them, release is possible
   (DEP-BR-050).
4. **Outdated run.** Given an event made the run outdated, then release is refused until the
   accountant recalculates (DEP-BR-056).
5. **Return.** Given a submitted run, when the supervisor returns it with a comment, then it
   becomes `CALCULATED` and the comment is recorded (DEP-BR-051).
6. **Closed period.** Given the period was closed after preparation, when the supervisor
   releases, then the release is refused with the reason (DEP-BR-050).

## Tasks

- **DEP-E03-S04-T1** `depreciation-service`: `releaseRun`, `returnRun` and
  `acknowledgeRunExceptions` with the refusals of criteria 2, 3, 4 and 6 as problem details;
  `getRun` exposes `outdated`, `preparedBy`, `submittedBy` and the exceptions with their
  acknowledgement.
- **DEP-E03-S04-T2** `depreciation-app`: the release and return actions on the run detail page,
  as the design proposal of `DEP-E03` shows them.
