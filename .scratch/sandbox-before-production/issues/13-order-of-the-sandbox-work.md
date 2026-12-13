# Order of the sandbox work

Map: [Sandbox before production map](../map.md)
Type: grilling
Status: resolved
Blocked by: 01, 02, 03, 04, 05, 06, 07, 08, 09, 10, 11, 12, 14, 15, 16

## Question

In what order is the sandbox work built, and as which implementation tickets? Order the
decisions of this map together with the map's "Ready to hand off" items into tickets ready for
an agent, under one implementation feature directory, and say which Roadmap rows each one
moves to Taken up.

## Answer

**Decided on 2026-12-13: fourteen implementation tickets in
[`.scratch/wave-0-sandbox/issues/`](../../wave-0-sandbox/issues/), worked in this order, one per
session.** Each ticket links the decision of this map it builds. There is no `spec.md`: the
decision tickets are the specification.

| # | Ticket | Builds | Roadmap |
| --- | --- | --- | --- |
| 01 | [A security analyzer of workflows](../../wave-0-sandbox/issues/01-a-security-analyzer-of-workflows.md) | Ready to hand off | `zizmor` Blocker to Taken up |
| 02 | [The Agent record on `gh-aw`](../../wave-0-sandbox/issues/02-the-agent-record-on-gh-aw.md) | Ready to hand off, [03](03-spend-or-not.md) | Agent record Blocker to Taken up (its real run is the acceptance pass's) |
| 03 | [`max_turns` back to 200 and 100](../../wave-0-sandbox/issues/03-max-turns-back-to-200-and-100.md) | [09](09-max-turns.md) | none |
| 04 | [Refused shell forms in the instruction file](../../wave-0-sandbox/issues/04-refused-shell-forms-in-the-instruction-file.md) | DEP-I01 | none |
| 05 | ["Skipped", not "failed", in the red-draft comment](../../wave-0-sandbox/issues/05-skipped-not-failed-in-the-red-draft-comment.md) | DEP-I04 | none |
| 06 | [The app template under the scrub](../../wave-0-sandbox/issues/06-the-app-template-under-the-scrub.md) | [10](10-prettier-under-the-scrub.md), DEP-I05 | none |
| 07 | [Deployment overlays in a service's self-check](../../wave-0-sandbox/issues/07-deployment-overlays-in-a-services-self-check.md) | [11](11-deployment-overlays-in-the-self-check.md) | none |
| 08 | [A service's build on `gh-aw`](../../wave-0-sandbox/issues/08-a-services-build-on-gh-aw.md) | [16](16-a-services-build-on-gh-aw.md) | allow-list Blocker to Taken up, with its two limits |
| 09 | [The Preflight: core, catalog and command](../../wave-0-sandbox/issues/09-the-preflight-core-catalog-and-command.md) | [15](15-the-preflight.md) | none |
| 10 | [The Preflight: workflow, model request, Jira and proof](../../wave-0-sandbox/issues/10-the-preflight-workflow-model-request-jira-and-proof.md) | [15](15-the-preflight.md) | Early checks 2 and 7 leave; 10 keeps GitHub's refusal only |
| 11 | [Closing the review window](../../wave-0-sandbox/issues/11-closing-the-review-window.md) | [05](05-closing-the-review-window.md) | review window Blocker to Taken up |
| 12 | [Reads of private repositories](../../wave-0-sandbox/issues/12-reads-of-private-repositories.md) | [07](07-reads-of-private-repositories.md) | private reads Blocker to Taken up (corporate reads named) |
| 13 | [The Early checks as a procedure](../../wave-0-sandbox/issues/13-the-early-checks-as-a-procedure.md) | Ready to hand off, [06](06-a-dedicated-repository-for-the-call-from-jira.md), [16](16-a-services-build-on-gh-aw.md) | Relay Cut to Accepted risks, a new Early check, every corporate Wave 0 item says why once |
| 14 | [Run DEP grows to DEP-E02 and DEP-E05](../../wave-0-sandbox/issues/14-run-dep-grows-to-dep-e02-and-dep-e05.md) (`ready-for-human`) | [12](12-planted-cases-4-and-5.md) | reading-list Cut's trigger |

**Why this order**

- **`zizmor` first,** so every later workflow change is checked.
- **The Agent record next,** because ticket 73's artifacts expire on 2027-03-09.
- **Then everything that changes how Code runs (03 to 07),** because the grown Run of 14 is
  their proof.
- **03, 04, 07 and 08 regenerate the `gh-aw` locks,** so they run in series.
- **The Preflight before the review window,** because `gate.md` will say the Preflight verifies
  the parameter.
- **The private reads right before the grown Run,** for the proof below.
- **The Early checks' procedure after 08, 10 and 11,** whose texts it rewrites.

**How the decisions were grouped**

- One ticket per decision or "Ready to hand off" item, except where noted below.
- Prettier and DEP-I05 share one ticket: both touch the Devkit's app template, so one tag and
  one probe cover them.
- The Relay (06) has no code. Its Roadmap changes join the Early checks' procedure, which
  rewrites that list anyway.
- The Preflight is split in two because it is too big for one session. The first half is the
  core, the catalog, the command and the GitHub checks. The second is the workflow, the model
  request, Jira, the checklists and the proof.

**The proof of the private reads changes.** It no longer asks for a whole new Run that reaches
its Retrospective, which would cost windows.
- Ticket 12 proves `test` red, then green, with the Reference repository private.
- The Reference repository then stays private through the grown Run of 14, which proves
  `target-checks`, the Delivery checks and `coverage` at run time. 14 makes it public again.
- The reads that Run does not exercise rest on the static check and the same mechanism.

This narrows [Reads of private repositories](07-reads-of-private-repositories.md)'s proof.

**Not tickets.** The two reports to `gh-aw-firewall`
([drafts](../assets/16-reports-to-gh-aw-firewall.md)) are the developer's to file, and block
nothing.

**Portability:** the order is the sandbox's. Each ticket carries its own Portability through
the decision it builds, and what only the corporate environment can verify is said once, by
ticket 13.

## Comments

- From [The preflight](15-the-preflight.md): its implementation ticket also revises the
  Roadmap's Early checks. Checks 2 and 7 and the parameter of 10 become Preflight checks, so
  the "Early checks as a procedure" item of the map's Ready to hand off covers only 1, 3, 4, 5,
  6, 8, 9 and 11. It also removes the provisioning App's Secrets write before the Preflight's
  proof.
- From [A service's build on `gh-aw`](16-a-services-build-on-gh-aw.md): one implementation
  ticket for the three fixes of the Java build in the generator, with its two proofs. It
  revises the Roadmap (the allow-list Blocker to Taken up with its two limits, Early check 3's
  text), the register of cuts and ADR-0012 (one line). The "Early checks as a procedure" item
  gains Early check 3's content: the opening question on where the runners run, the two probed
  routes, the cost until the company chooses and the line on the runner's listeners. The two
  reports in [Reports to `gh-aw-firewall`](../assets/16-reports-to-gh-aw-firewall.md) are the
  developer's to file and block nothing.
