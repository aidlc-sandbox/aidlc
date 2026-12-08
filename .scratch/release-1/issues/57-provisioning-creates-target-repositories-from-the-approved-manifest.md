# 57: Provisioning creates Target repositories from the approved manifest

**What to build:** when a merge changes the repository manifest, the delivery stub dispatches to the home repository, and provisioning (environment `provisioning`, `main` only, no Agent) reads the manifest again from the Delivery repository's protected `main`, validates it against its schema and creates each new Target repository. The first commit holds the Devkit template copied and renamed by its rename script, the Target's own approved Contract in `src/main/contracts/`, the Contracts it consumes in `contracts/<provider>/`, and the product's overlay (the stub naming the Delivery repository, CI). It applies the service or app baseline, CODEOWNERS (everything to `tech-lead`, `.github/` to the operator), the ruleset, team access, the `agent` environment and its secrets. Nothing starts when it finishes; the Tech Lead never reviews a skeleton. See the spec, user stories 38, 41; sections "Orchestration" (Provisioning), "Repositories, identities and environments"; ADR-0008.

**Blocked by:** 47, 54, 55, 56

**Status:** resolved

- [x] Merging an Architecture pull request with a manifest creates one repository per new Target, with no pull request to review
- [x] An existing repository name is an error; the dispatch payload is never trusted
- [x] The Target's CI runs the Devkit template's checks green on the first commit
- [x] Contract copies sit where the spec says and are protected paths
- [x] Product documentation: the "repositories" page updated (provisioning, Target repositories)

## Comments

**2026-12-08, resolved (home PR #29, merged as `2ad8ff0`; reference PR #5, merged as `90d9d95`,
tagged `v0.5.0`; reference PR #6, merged as `94dc80f`, tagged `v0.6.0`).** Verified live.

- **`test` was green on PR #29:** 368 tests (22 new for provisioning, 1 for the manifest check),
  typecheck, actionlint and all seven static checks.
- **The Reference repository first, because the template's checks could not pass on a Target's
  first commit:**
  - The OpenAPI match asked the service to serve exactly its Contract. That fails with the 48
    operations of `depreciation-service`, and on every code pull request until the last story.
  - The application's example client needed `contracts/service-template/`. That folder is a
    protected path, so Code could never remove it.
  - With the developer's choice (dialog), Targets start without the example. Both `rename.ts`
    take `--without-example`. The OpenAPI match checks that every served operation is in the
    Contract, as the Contract declares it.
  - The error mapper no longer knows the Example (`NotFoundException` → 404,
    `InvalidValueException` → 400), and a layer may be empty.
  - The application's client types are generated into `src/app/api/` before build, lint, test and
    start, and are not committed. This replaces `client:check`.
  - The `devkit` workflow got a `skeleton` case per template. All 15 jobs were green on reference
    #5. The service skeleton first failed JaCoCo at 0.72, because `toResponse` had been covered
    only by the Example's IT. It passed after a unit test was added: 8 tests, "All coverage
    checks have been met".
  - A dry run of `provisioning.ts plan` on the branch of `depreciation#2`, with read-only calls,
    produced the first commit of `depreciation-app`. Built locally, its `npm run lint` failed:
    Prettier flagged the two Contract copies, which the Agent did not format. Reference #6 leaves
    `contracts/` out of Prettier, and its skeleton case now copies a Contract that Prettier would
    change. All 15 jobs were green. `sandbox.yaml` pins `v0.6.0`.
- **Two probe dispatches as the operator**, with the developer's go-ahead (dialog). Both runs
  ended in `validate`, `create` was skipped, and nothing was created:
  - run 48110449478 named `aidlc-sandbox/reference`. It printed three refusals: "is not a
    Delivery repository of aidlc-sandbox/aidlc", "the main branch … does not require code-owner
    review" and "docs/repositories.yaml: is missing at main";
  - run 48110453315 named `aidlc-sandbox/depreciation`, before the merge. It printed one
    refusal: "docs/repositories.yaml: is missing at main".
- **`depreciation#2` merged** (`21de1d4`, approved and merged as `fabio-vitali` with the
  developer's go-ahead):
  - the `aidlc` push run (48110688616) sent `provisioning` and `jira-mirror`. Its evaluation said
    "Nothing can start", because `depreciation` has no `docs/run.yaml`;
  - provisioning run 48110780783 (`repository_dispatch`, sent by the agent App) passed `validate`
    and `create`. It created `aidlc-sandbox/depreciation-service` (27 files) and
    `aidlc-sandbox/depreciation-app` (62 files).
- **Read back, both repositories:**
  - public, merge commits only, no wiki, pull request creation `collaborators_only`;
  - one commit by `aidlc-sandbox-provisioning[bot]`, "Create the service|app … of
    aidlc-sandbox/depreciation", and no pull request;
  - CODEOWNERS `* @aidlc-sandbox/tech-lead` and `/.github/ @fabio-vitali`, and `tech-lead` with
    push;
  - ruleset `main` active, with code-owner review, merge only and the required check
    `checks / devkit`;
  - environment `agent` admitting `main` and `refs/pull/*/merge`, with the three secrets, and
    retention 90 days.
  - `mvnw` has mode `100755`.
  - The stubs call `aidlc.yml@main` with `delivery: aidlc-sandbox/depreciation` and
    `target-checks.yml@main` with the kind.
  - `src/main/contracts/openapi.yaml` of the service and
    `contracts/depreciation-service/asyncapi.yaml` of the app are byte-identical to
    `docs/contracts/depreciation-service/` of `depreciation`.
- **The Targets' CI on the first commit was green:**
  - `depreciation-service` (48110953762): both libraries installed, 8 tests, "All coverage checks
    have been met", BUILD SUCCESS;
  - `depreciation-app` (48110972856): one typed client generated, build, Prettier clean, 23
    tests, 95.26 % of lines.
  - Their `aidlc` runs ran `guard` and the evaluation's `guard`, then skipped `advance`, because
    the provisioning App is not an admitted actor. Nothing started.
- **A third operator dispatch for `depreciation`** (48111566486) ended in `validate` with
  "already a Target of `aidlc-sandbox/depreciation`, left alone" for both Targets and "Nothing to
  create". `create` was skipped.

**Decisions taken here:**

- **Two cores, as start-run has:**
  - `deliveryOfDispatch` admits the agent App (`<agent_app>[bot]`) or the operator, from `main`,
    naming `<organization>/<kebab-case>`.
  - `targetsToCreate` and `planProvisioning` work on a snapshot of the Delivery repository's
    `main`.
  - "Never trusted" means three things. The named repository's stub must call the home
    repository's `aidlc.yml@main` with no `delivery:`. Its `main` rules must require code-owner
    review. And the manifest must pass `checkManifest` again, plus "the scaffolder is a
    `scaffolder` row" and "its path is a folder of the Reference repository".
- **An existing name is an error,** unless that repository's stub names the same Delivery
  repository. That Target was provisioned before and is left alone, so a second dispatch, or a
  later manifest change, creates only what is new.
- **What start-run and provisioning share** moved to `core/repository-plan.ts`
  (`planRepository`, `codeownersFile`, `renderSkeleton`) and `repository.ts` (create, push,
  baseline). A pushed file keeps its executable bit.
- **The first commit:**
  - the scaffold that `rename.ts --without-example` writes;
  - the service's own Contract files in `src/main/contracts/`;
  - every file of each consumed Target in `contracts/<provider>/`, `asyncapi.yaml` included;
  - the overlay and the derived CODEOWNERS.
  A scaffold that writes `.github/`, a Contract copy or agent configuration is refused.
- **An app has no Contract of its own.** `checkManifest` now says so, so the Architecture pull
  request fails early rather than provisioning.
- **`src/main/contracts/**` joined the protected paths.**
- **The CI overlay is a `checks` stub** calling `target-checks.yml@main` with `kind`. Its one
  job, `devkit`, is required as `checks / devkit` on service and app. For a service it installs
  the libraries that `node product/scripts/devkit.ts libraries <reference>` lists, with
  `./mvnw install -DskipTests`, then runs `./mvnw verify`. For an app it runs `npm ci`, build,
  lint and test.
- **`create` runs only when `validate` found something to create,** and mints one repository
  token for all the new names.

**Not done, and known limits:**

- **The provisioning tokens are still not narrowed with `permission-*` inputs,** and the App's
  Secrets permission is not dropped. Writing environment secrets worked with the App as
  installed.
- **`kustomize build` is not in `checks / devkit`.** The Reference CI runs it. Ticket 61 adds it
  with `kubeconform`.
- **The manifest of `depreciation` still carries the Agent's comment** "the Devkit index lists no
  scaffolder", which tickets 55–56 made stale. It is a comment and changes nothing.
- **For ticket 61:** the template's OpenAPI match no longer finds an operation the service fails
  to serve. "The operations of a covered story's Tasks are served" belongs to the Product's
  checks.
- **For tickets 62–63:** the Example is not in the Targets. The Agents read it from the Devkit
  at the pinned tag. The app's client types are generated, never committed.

