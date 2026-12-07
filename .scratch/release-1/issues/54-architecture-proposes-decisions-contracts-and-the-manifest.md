# 54: Architecture proposes decisions, Contracts and the manifest

**What to build:** once the Plan is on `main`, the Architecture Agent proposes, in one pull request, the architecture decisions (Context, Decision, Considered options, Consequences; front matter with `status`, `reuses`, `standards`, `deviates-from`, and in exactly one decision the `consultation` list), each microservice's Contract (OpenAPI 3.1, AsyncAPI 3.0) and the repository manifest. It reads the whole specification, the Catalog capabilities, the Devkit index and the Standards it needs. The Catalog consultation check and the manifest schema validation are required on Architecture pull requests, and the Gate needs `architect`, `security` and `devops` (the manifest `devops` alone). See the spec, user stories 13, 37–38, 68, 72–75; sections "Agent definitions and Skills", "Artifacts, identifiers and formats", "Specification ingestion and Reference material"; ADR-0009, ADR-0010.

**Blocked by:** 49, 53

**Status:** ready-for-agent

- [ ] `architecture` definition (`opus`, `high`) and Skills `architecture-decision` and `contract`, each with steps, template and self-check delegating to the scripts
- [ ] The Architecture pull request carries decisions `DEP-AD-nnn`, Contracts under `docs/contracts/<target>/` and `docs/repositories.yaml`
- [ ] Consultation check and manifest validation are required checks there
- [ ] Decisions cite the Standards they apply and those they deviate from
- [ ] The manifest names Targets, kinds, scaffolders from the Devkit index, consumed Contracts and the motivating decision, and never permissions or teams
- [ ] Planning and Stories still never see the Catalog

## Comments

**2026-12-07, from ticket 53.** The Plan pull request `depreciation#1` is merged (`9959078`).
The branch `aidlc/architecture/DEP` is claimed, and its adapter job failed in `guard` because
the adapter knows only Planning (`workItemOf` in `core/agent-work.ts`). Once the Architecture
Work item exists there, delete the branch and dispatch the `aidlc` stub of `depreciation` with
no inputs: the evaluation claims it again and runs the Agent. The adapter receives `stage: architecture` and
`subject: DEP`. Settle here that the Agent runs from a `push` to `main`, and that its commit
lands on the claim.
