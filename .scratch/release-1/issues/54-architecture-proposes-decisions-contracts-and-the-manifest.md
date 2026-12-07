# 54: Architecture proposes decisions, Contracts and the manifest

**What to build:** once the Plan is on `main`, the Architecture Agent proposes, in one pull request, the architecture decisions (Context, Decision, Considered options, Consequences; front matter with `status`, `reuses`, `standards`, `deviates-from`, and in exactly one decision the `consultation` list), each microservice's Contract (OpenAPI 3.1, AsyncAPI 3.0) and the repository manifest. It reads the whole specification, the Catalog capabilities, the Devkit index and the Standards it needs. The Catalog consultation check and the manifest schema validation are required on Architecture pull requests, and the Gate needs `architect`, `security` and `devops` (the manifest `devops` alone). See the spec, user stories 13, 37–38, 68, 72–75; sections "Agent definitions and Skills", "Artifacts, identifiers and formats", "Specification ingestion and Reference material"; ADR-0009, ADR-0010.

**Blocked by:** 49, 53

**Status:** resolved

- [x] `architecture` definition (`opus`, `high`) and Skills `architecture-decision` and `contract`, each with steps, template and self-check delegating to the scripts
- [x] The Architecture pull request carries decisions `DEP-AD-nnn`, Contracts under `docs/contracts/<target>/` and `docs/repositories.yaml`
- [x] Consultation check and manifest validation are required checks there
- [x] Decisions cite the Standards they apply and those they deviate from
- [x] The manifest names Targets, kinds, scaffolders from the Devkit index, consumed Contracts and the motivating decision, and never permissions or teams
- [x] Planning and Stories still never see the Catalog

## Comments

**2026-12-07, from ticket 53.** The Plan pull request `depreciation#1` is merged (`9959078`).
The branch `aidlc/architecture/DEP` is claimed, and its adapter job failed in `guard` because
the adapter knows only Planning (`workItemOf` in `core/agent-work.ts`). Once the Architecture
Work item exists there, delete the branch and dispatch the `aidlc` stub of `depreciation` with
no inputs: the evaluation claims it again and runs the Agent. The adapter receives `stage: architecture` and
`subject: DEP`. Settle here that the Agent runs from a `push` to `main`, and that its commit
lands on the claim.

**2026-12-07, resolved (PR #26, merged as `be6cbd2`).** Verified live on
`aidlc-sandbox/depreciation`, with every gesture made as `fabio-vitali`, the operator.

- **`test` was green** on the pull request: 345 tests passed, `checks/run.ts` reported `ok` for
  all seven checks, and typecheck passed.
- **The claim, deleted and claimed again** (run 47888846475, a stub dispatch with no inputs):
  - `DELETE aidlc/architecture/DEP`, then the dispatch.
  - `advance` claimed the branch again at `9959078`, the `main` commit it read.
  - The matrix job called the adapter with `stage: architecture` and `subject: DEP`.
  - `guard` and `read` passed. `agent` built the view with the Reference material of
    `standards`, `catalog.capabilities` and `devkit.index`: every Standards file, every
    `capabilities.md`, the three index files, and no `integration.md`.
- **The Agent ran** from 18:18:56 to about 18:39 UTC:
  - `claude-opus-5-5` at effort `high`, 19 min 57 s, 87 of 100 turns, ended `success`;
  - 7.9 M tokens in (7.7 M from cache) and 124 k out;
  - five-hour window at 38 %;
  - two denials, both compound command lines, as the Product instructions predict.
- **`publish` opened `depreciation#2`**, "DEP Architecture: 2 Targets, 12 decisions":
  - **The Agent's commit lands on the claim.** `563637f`, by `aidlc-sandbox-agent[bot]`, has
    the parent `9959078`, the commit the claim was created at, so its push fast-forwarded the
    claim.
  - The pull request holds 12 decisions `DEP-AD-001` to `DEP-AD-012`, and
    `docs/contracts/depreciation-service/openapi.yaml` with 48 operations.
  - It also holds `asyncapi.yaml` with 13 events published on 3 topics, and
    `docs/repositories.yaml` with `depreciation-service` (service) and `depreciation-app` (app,
    consumes the service).
  - The manifest names no permission or team.
  - Review was requested from the teams `architect`, `security` and `devops`.
  - The body has 1 Gap upstream and 7 Open questions, each linked to its marked line, and
    the Agent record lists every input with its origin.
- **The checks on `depreciation#2`:**
  - `architecture-decisions` passed: every decision is well formed and cites only Standards
    rules that exist.
  - `catalog-consultation` passed: 3 entries reused, 3 rejected, 0 not relevant.
  - `plan-coverage` and `specification-index` passed.
  - `repository-manifest` failed as expected: "the scaffolder service-template is not in the
    Devkit index at the pinned tag", and the same for `app-template`. The Devkit index is
    empty at `reference@v0.1.0`. The Agent reported this as the Gap
    "devkit/index.yaml: the Devkit index lists no scaffolder for `service` or `app`".
- **"An Agent job started by `push` to `main`" is still unverified for an Agent.** This run was
  a dispatch, as asked. The push run of the Plan merge (ticket 53) already ran the adapter in
  the `agent` environment. Only an Agent that runs after a push is still unseen. The next
  chance is merging `depreciation#2`, if a later Stage's Agent exists by then.

**Decisions taken here:**

- **`status` of a decision is `accepted` or `superseded`.** Approving the pull request accepts
  the decision as written, and nothing rewrites the file at merge. `superseded` is for an
  Amendment.
- **A new kind of Reference material, `<family>.index`**, reads only that index file. It is
  defined even when the index has no entry. Architecture reads `devkit.index`, the Devkit's
  list, not the templates. A Devkit entry may not have the `id` `index`.
- **One script, `architecture.ts`, with `decisions` and `manifest`.** It sits next to
  `catalog-consultation.ts`.
  - `decisions` checks identifiers against the code and the file names, `status`, the four
    sections in order, and the rules of `standards` and `deviates-from` against the
    `### PREFIX-nnn` headings of the Standards. Every deviation must be named in the body.
  - `manifest` checks the schema, unique identifiers and repository names, scaffolders from
    the Devkit index, `decision`, and `consumes` that reach a Contract. It also checks that a
    Contract exists for every `service`, that a Contract folder holds only `openapi.yaml`
    (3.1) and `asyncapi.yaml` (3.0), and that operation identifiers are unique in a Target.
- **Three required checks of the delivery kind:** `checks / architecture-decisions`,
  `checks / catalog-consultation` and `checks / repository-manifest`.
  - Each checks out the Reference repository at the tag that
    `product/scripts/reference-pin.ts` reads from the environment file of the organization.
  - Each passes when its files do not exist yet, except on an `aidlc/architecture/*` branch.
- **"Planning and Stories never see the Catalog" is a static check.** A `planning` or
  `stories` definition that reads any `catalog` kind is refused (`agent-catalog`).
- **The manifest lives in the Skill `architecture-decision`**, which also holds the pull
  request body template. The Skill `contract` holds the OpenAPI and AsyncAPI templates.

**Not done, and known limits:**

- **The ruleset of `depreciation` still requires only the two older checks.** Changing the
  matrix does not reach existing repositories (a Cut). Adding the three by hand was blocked
  by the auto-mode classifier. The checks run and show on the pull request, but GitHub does
  not require them there. Repositories created by start-run from now on get all five.
- **`depreciation#2` cannot merge yet:** `repository-manifest` stays red until tickets 55–56
  add `service-template` and `app-template` to the Devkit index and the pinned tag moves. The
  Agent's Gap names exactly that.
- **Q1 of `depreciation#2`:** the Agent inferred the message fields of the reused entries,
  because Architecture reads `capabilities.md` and never `integration.md`. That follows
  ADR-0009, and the Architect answers it.
