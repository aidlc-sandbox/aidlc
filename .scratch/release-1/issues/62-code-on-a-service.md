# 62: Code on a service

**What to build:** when a story's Target is a `service` and the Target's queue is free, the `code-service` Agent works test-first on `aidlc/code/<story>` in the Target repository. Before the Agent the adapter builds and installs the Devkit libraries locally and brings the Target's contract copies in line with the approved Contracts; the Agent reads the index and the story's `covers` plus one hop, the Standards and Devkit for its kind, and the `integration.md` of only the entries in the approved `reuses`. It runs build, lint and tests in its own run and self-reviews against the Standards and the story before writing the body. After it the adapter runs the product's checks, commits with Conventional Commits footers `Refs: <story>` and `Implements: <tasks>`, and opens a draft. A red draft names the failed check and the rules it touches, and the App requests the owning team's review; "Request changes" on a red draft starts a Revision that receives the failed checks' output. A Catalog entry needed outside `reuses` is reported as a Gap. See the spec, user stories 16–17, 40, 80–82, 91–92, 95–96; sections "Code stage quality bar", "Links from code", "The Claude Code adapter".

**Blocked by:** 59, 61

**Status:** ready-for-agent

- [ ] `code-service` definition (`sonnet`, `medium`, 60 minutes, 200 turns) and Skills `code-service` and `test-first`
- [ ] Once the Stories pull request merges, the evaluation starts the service code Work item in the Target repository (the "evaluation at the end of a publishing run starting work in another repository" unverified item is settled here)
- [ ] Business-rule tests carry the rule's identifier; unit tests without the framework for rules, `@QuarkusTest` for operations, topics and repositories; Catalog services as WireMock stubs and in-memory connectors
- [ ] The pull request opens as a draft with the footers on its commits
- [ ] On a red draft the App requests the `tech-lead` team's review (the "App requesting a team's review with Members read" unverified item is settled here); a Revision on it receives `checks.md`
- [ ] The "Docker under the scrub" unverified item is settled on the first run and recorded here

## Comments

**2026-12-07, from ticket 53.** The evaluation calls the adapter with `stage: code` and
`subject: <story>`. The Target is not in the branch, so this ticket adds it as an input (the
evaluation knows it from `start.item.target` in `core/advance.ts`). The adapter's checkout of a
Target repository from a run of another repository uses that run's `github.token`. That works
for public sandbox repositories, but not for private ones.

**2026-12-08, from ticket 59.** The push run of `depreciation#4` (merge `87135e6`) claimed
`aidlc/code/DEP-E01-S01` in `aidlc-sandbox/depreciation-service` at its `main` (`dbdf4d1`). The
adapter's `guard` failed with "the Stage "code" has no Work item in the adapter yet". DEP-E01-S01
has one Task, `DEP-E01-S01-T1` on `depreciation-service`, with the operations
`listFiscalPeriods` and `onFiscalPeriodStatusChanged`. To run it, delete
that branch in `depreciation-service` and dispatch the `aidlc` stub of `depreciation` with no
inputs.

**2026-12-08, from ticket 61.** The CI overlay of every Target now requires `checks / devkit`,
`contracts`, `rule-tests`, `operations`, `catalog-reuse` and `deployment`, and its last job,
`ready`, marks a draft ready once they pass. It does that only on an `aidlc/code/…` branch of
the Target, and only for the agent App's and the operator's events.

- The code stories are the branch's story plus the stories that the `Refs:` trailers name. Each
  commit the adapter makes must carry `Refs: <story>`.
- `operations` needs every OpenAPI operation of the story's Tasks served with its
  `operationId` (`@Operation(operationId = …)`).
- `rule-tests` needs every rule of `covers`, and every example of a covered section, in a test's
  method name or `@DisplayName`.
- A red draft stays a draft. Asking the team's review on it is this ticket's.
- On the probe, marking ready requested nobody, because the author was the team's only member.
  Check that a pull request authored by the App asks `tech-lead`.

