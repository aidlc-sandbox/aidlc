# 66: A changed Contract reaches its Targets

**What to build:** when an Amendment changes an approved Contract, every Target that holds a copy is brought in line. At the start of every Code job the adapter aligns the copies (ticket 62); and where the copy on a Target's `main` still differs, "next work" starts a Code Work item on `aidlc/code/<target>/<contract-id>-<n>` once the Target's queue is free, before the next story. It runs the Code Agent for the Target's kind with the changed Contract as input. See the spec, user story 91; section "Orchestration" ("Next work").

**Blocked by:** 62, 65

**Status:** resolved

- [x] A merged Amendment that changes a Contract starts one Contract Code Work item per affected Target, after any open code pull request there
- [x] The pull request updates the copies and the code, and the contract-copy check goes green
- [x] The report (ticket 71) can count these Work items in their own section: their branch name identifies them

## Comments

**2026-12-09, resolved in PR #43 (merged at `28e842a`).** "Next work" already started Code for
a changed Contract on `aidlc/code/<target>/<contract>-<n>` (ticket 53). The adapter refused that
subject. It is now a Code Work item with no story:

- **`guard`** reads the Bounded context code from the Delivery repository. It refuses a Target
  that neither provides nor consumes the Contract, and a repository that is not the Target's.
- **`work.json`** has no Tasks, and has a `contract` entry: the provider, whether the Target
  provides or consumes it, where the copies are, and `contract.diff`.
  - On a proposal, `align` writes `contract.diff`, and fails when the copies are already in line.
  - A Revision rebuilds it from the pull request's files (`contractChangeOfFiles`).
  - An app reads no design proposal.
- **Instructions.** `product/AGENTS.md` has a new section "A changed Contract", and the prompt
  says the same before the definition's body.
- **`publish`**:
  - it commits `chore(<contract>): bring the Contract copies in line` and then
    `feat(<contract>): bring the code in line with the changed Contract`;
  - both carry `Contract: <provider>` instead of `Refs`/`Implements`, so the CI overlay checks
    the stories already on `main`;
  - the pull request opens as a draft even when the Agent changed no code.
- **The report** finds these Work items with `workItemOfBranch`, which returns
  `kind: "contract-code"` for their branch alone.

**Verified with a local dry run** of `plan`, `prepare`, `align`, `patch` and `check`:

- **Setup.** Clones of `depreciation`, `depreciation-app` and `depreciation-service`. In the
  Delivery clone the Contract `depreciation-service` got a `503` on `listFiscalPeriods`.
- **The run.** `plan` gave `code-app`/`code-service`. `align` brought one copy in line and wrote
  the hunk to `contract.diff`. `check` with an empty patch passed with 0 files.
- **The check.** `target-checks contracts` was red on the unaligned tree and green on the aligned
  one. That covers the second box locally.
- **A bug the dry run found.** `owning_stage` was `contract-code`. It is fixed to `code` before
  the merge.

**Verified live on `aidlc-sandbox/depreciation`, product at `28e842a`:**

- **An operator's Amendment cannot be merged.** I first opened `depreciation#9` by hand on
  `aidlc/amend/architecture/depreciation-service-1`.
  - The ruleset of `main` has no bypass. It asks the `architect`, `devops` and `security`
    teams, and the operator, as author, cannot approve. I closed it.
  - A Contract Amendment therefore has to come from the App. This is worth knowing for the slice.
- **A Contract Gap starts the Architecture Agent's Amendment.**
  - I opened the probe `depreciation#10` on `aidlc/stories/DEP-E02`. It had one heading
    `### Gap upstream · Contract depreciation-service: listFiscalPeriods declares no 503 …`.
  - The evaluation woken by the close of #9 (run 48185622656) already read it. It claimed
    `aidlc/amend/architecture/depreciation-service-2`, the next number after the closed `-1`.
  - It ran the `architecture` Agent: Opus, effort high, 37 turns, 1 min 36 s, 759k tokens in.
    The subscription stood at 44 % (five hours) and 28 % (seven days).
  - The Agent opened `depreciation#11`. It declared a shared `ServiceUnavailable` `503` on seven
    operations that query another service, not only `listFiscalPeriods`, and said so as Q1
    citing DEP-AD-004.
  - CODEOWNERS asked `architect`, `security` and `devops` for review. The reach listed both open
    `#2`.
- **The merge, without a Revision.** I closed the probe #10 first, so that no Revision would
  start. Then I approved #11 as `fabio-vitali`, as the user decided by dialog, keeping the seven
  operations, and merged it (`aa0ef42`).
- **The merged Contract waits behind the open code pull requests.**
  - After the merge, the copies on `main` of both Targets (`ed40322`) differ from the approved
    Contract (`bdf4d56`).
  - The push evaluation (run 48186983706) said "Nothing can start". Both Targets' queues are
    busy with the open `depreciation-service#2` and `depreciation-app#2`, which were not
    touched. That settles "after any open code pull request there".

**Not yet live:** the Agent of a Contract Code Work item, and its draft going green.

- It starts by itself on each Target when its `#2` is merged: on `depreciation-service` as
  `aidlc/code/depreciation-service/depreciation-service-1`, on `depreciation-app` as
  `aidlc/code/depreciation-app/depreciation-service-1`. In both cases it goes before the next
  story.
- If a `#2` gets a "Request changes" first, its Revision brings the copies in line, and after
  its merge nothing is left to do there.
- Until then, a new CI run on a `#2` would fail `contracts`: its copies are now behind.
- After a `#2` merges as it is, the Target's `main` is red on `contracts` until the Contract Code
  pull request merges. Record the first run in ticket 74.

**Probes.** `#9` and `#10` are closed, and their branches are deleted. `#11` is merged and kept:
it is a real change to the Run's Contract.
