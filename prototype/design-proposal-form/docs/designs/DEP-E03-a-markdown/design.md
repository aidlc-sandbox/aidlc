---
id: DEP-E03
kind: design-proposal
epic: DEP-E03
stories: [DEP-E03-S04]
targets: [depreciation-app]
operations: [getRun, releaseRun, returnRun, acknowledgeRunExceptions]
screens: [run-detail]
dialogs: [release-run, return-run]
---

# DEP-E03 Design proposal: Periodic depreciation run

PROTOTYPE, variant A: Markdown only. Covers one story, [DEP-E03-S04 Release a submitted
run](../../stories/DEP-E03/DEP-E03-S04.md).

## Screens and dialogs

| Screen or dialog | Route | Pattern | Stories |
| --- | --- | --- | --- |
| Run detail | `/runs/:runId` | 5.2 Detail page | DEP-E03-S04 |
| Release run | dialog on Run detail | 5.4 Confirmation of irreversible financial actions | DEP-E03-S04 |
| Return run | dialog on Run detail | 3.6 `ds-dialog`, kind `form` | DEP-E03-S04 |

## Run detail

**Purpose.** The supervisor checks a submitted run and releases or returns it. Only the parts
DEP-E03-S04 adds or changes are described; the report sections come from DEP-E03-S02.

**Data.** `getRun`: `legalEntity`, `period`, `version`, `state`, `outdated`, `preparedBy`,
`submittedBy`, `submittedAt`, `profileCount`, `totalCurrent`, `totalCatchUp`, `currency`,
`exceptions[]` (`assetId`, `reason`, `acknowledged`), `permissions.canRelease`,
`permissions.releaseBlockedBy`.

**Component tree**

```
ds-page-layout  pageTitle="Run LE01 2026-P04"  backLink=/runs  breadcrumbs=Runs › LE01 2026-P04
├─ actions
│  ├─ ds-button variant=secondary  "Return to accountant"     → opens Return run
│  └─ ds-button variant=danger     "Release run"              → opens Release run
├─ message   (outcome of release or return, live region)
└─ content
   ├─ section "Summary"   label/value pairs
   │    State: ds-status-badge kind=in-progress label="Submitted"
   │    Version 2 · Prepared by A. Rossi · Submitted by A. Rossi on 28 Apr 2026, 16:05
   │    Profiles depreciated 1,284 · Current 41,902.18 EUR · Catch-up 312.40 EUR
   ├─ section "Exceptions (3)"
   │    ds-table caption="Exceptions of version 2"  columns: Asset (link) · Reason · Status
   │    ds-button variant=secondary "Acknowledge 3 exceptions"   (hidden when none)
   └─ section "Report" … (DEP-E03-S02)
```

**Low-fidelity wireframe**

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ ‹ Back   Runs › LE01 2026-P04                                                │
│ Run LE01 2026-P04                    [Return to accountant] [ Release run ]  │
├──────────────────────────────────────────────────────────────────────────────┤
│ Summary                                                                      │
│   State            (●Submitted)                                              │
│   Version          2                                                         │
│   Prepared by      A. Rossi          Submitted  28 Apr 2026 16:05 by A. Rossi│
│   Profiles         1,284                                                     │
│   Current          41,902.18 EUR     Catch-up   312.40 EUR                   │
│                                                                              │
│ Exceptions (3)                                     [Acknowledge 3 exceptions]│
│   Asset        Reason                                   Status               │
│   FA-00071202  Cost centre 4410 not accepted by GL      (▲Not acknowledged)  │
│   FA-00069914  No account mapping for category VEHL     (▲Not acknowledged)  │
│   FA-00070555  Remaining amount below zero              (▲Not acknowledged)  │
└──────────────────────────────────────────────────────────────────────────────┘
```

**States**

| State | Condition (from `getRun`) | What changes |
| --- | --- | --- |
| Ready to release | `state=SUBMITTED`, `canRelease` | Both actions enabled. |
| Exceptions to acknowledge | unacknowledged exceptions | "Release run" disabled, tooltip "Acknowledge the 3 exceptions first". Status badges `warning` "Not acknowledged". |
| Exceptions acknowledged | all acknowledged | Badges `neutral` "Acknowledged by you"; acknowledge button hidden; release enabled. |
| Prepared by you | `releaseBlockedBy=FOUR_EYES` | "Release run" disabled, tooltip "You prepared or submitted this version; another supervisor must release it". See Open question 1. |
| Outdated | `outdated=true` | Page message (warning) "An asset changed after calculation. The accountant must recalculate before release." "Release run" disabled; "Return to accountant" enabled. |
| Releasing | after confirm | Dialog `processing`; page unchanged behind it. |
| Released | `state=RELEASED` | Badge `success` "Released"; both actions hidden; page message (success) "Run released. Posting to the general ledger has started." |
| Refused by the backend | problem details from `releaseRun` | Dialog closes; page message (error) with the problem title, e.g. "Period 2026-P04 was closed on 29 Apr 2026". |
| Loading, load error | 5.6 | Skeleton of summary and table; error with "Retry". |

**Interactions**

| Action | Operation | Outcome |
| --- | --- | --- |
| Acknowledge 3 exceptions | `acknowledgeRunExceptions` | Button `loading`; on success badges change, release enabled, message "3 exceptions acknowledged". |
| Release run | opens Release run | |
| Return to accountant | opens Return run | |
| Asset link | none | navigates to `/profiles/:assetId`. |

## Release run (dialog)

`ds-dialog` kind `confirmation`, pattern 5.4.

| Input | Value |
| --- | --- |
| `title` | "Release run" |
| `message` | "Release version 2 of the run of LE01 for 2026-P04: 1,284 profiles, total 42,214.58 EUR, to the general ledger? Posting starts at once and cannot be undone here." |
| `confirmLabel` | "Release run" |
| `confirmVariant` | `danger` |
| initial focus | "Cancel" |

On confirm: `releaseRun` with the run's version; `processing` until the answer.

```
┌───────────────────────────────────────────────────────────┐
│ Release run                                               │
│ Release version 2 of the run of LE01 for 2026-P04:        │
│ 1,284 profiles, total 42,214.58 EUR, to the general       │
│ ledger? Posting starts at once and cannot be undone here. │
│                                  [›Cancel‹] [Release run] │
└───────────────────────────────────────────────────────────┘
```

## Return run (dialog)

`ds-dialog` kind `form`.

| Element | Component | Detail |
| --- | --- | --- |
| Title | | "Return run to the accountant" |
| Comment | `ds-form-field` `type=textarea`, `required` | label "Comment for the accountant", hint "Say what to check or correct", max 1,000 characters |
| Confirm | | "Return run", `primary` |

On confirm: `returnRun` with the comment. Success: badge `neutral` "Calculated", message
"Run returned to A. Rossi".

## Badge mapping of run states

| State | Kind | Label |
| --- | --- | --- |
| `CALCULATING` | `in-progress` | Calculating |
| `CALCULATED` | `neutral` | Calculated |
| `SUBMITTED` | `in-progress` | Submitted |
| `RELEASED` | `in-progress` | Released, posting |
| `POSTED` | `success` | Posted |
| `REJECTED` | `error` | Rejected by ledger |
| `DISCARDED` | `neutral` | Discarded |
| `FAILED` | `error` | Failed |

## Open questions

1. **Four-eyes: hide or disable "Release run"?** Assumed disabled with the reason, because the
   supervisor can see why and FDS 5.2 says "not yet possible" is disabled. A reviewer may
   prefer hidden, since for this version it is never possible to this user.
2. **Acknowledgement granularity.** Assumed one action for all exceptions of the version. The
   specification says only "exceptions that the supervisor has not acknowledged".
