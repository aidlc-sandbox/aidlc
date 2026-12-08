# 61: Product checks in the CI overlay

**What to build:** the checks the Standards cannot say, required on every code pull request in a Target repository through the product's CI overlay: contract copies equal the approved Contracts (both kinds); OpenAPI match (service, the Devkit test); a test per covered `DEP-BR-nnn` and per `EX-nn` of a covered section, found by the identifier in the test name (service); no REST client or topic matching a Catalog entry outside the Target's approved `reuses`, reading every entry's `integration.md` that the Agent never sees (service); `kustomize build` and `kubeconform` on every overlay (service). The last CI job marks a draft ready when every check is green. See the spec, user stories 82, 106–107; section "Code stage quality bar"; "Testing Decisions" module 8.

**Blocked by:** 46, 57

**Status:** resolved

- [x] Each check is a pure core with tests on fixtures (equal and differing copies; missing rule test; missing example test; a client to an entry inside and outside `reuses`)
- [x] The overlay pushed by provisioning runs the checks; the Target ruleset requires them
- [x] A draft pull request with all checks green is marked ready by the last job; a red one stays draft
- [x] Product documentation: the code quality part of the "agents and runtimes" page

## Comments

**2026-12-08, resolved (PR #34, merged as `68668f6`; PR #35, merged as `afd3f05`).** Verified
live on `aidlc-sandbox/depreciation-service` and `aidlc-sandbox/depreciation-app`.

- **`test` was green on both pull requests:** typecheck, 420 tests (18 new in
  `core/target-checks.test.ts`, one changed in provisioning), actionlint and all seven static
  checks.
- **The rulesets of both Targets now require six checks** (`checks / devkit`, `contracts`,
  `rule-tests`, `operations`, `catalog-reuse`, `deployment`), set through the rulesets API
  (29034885, 29034891). The other rules were read back unchanged. `product.yaml` requires the
  same six for both kinds, so provisioning writes them into new Targets.
- **`depreciation-service#1`, a draft on `probe/target-checks-61`** (run 48137882685). It
  changed the copy `src/main/contracts/openapi.yaml`, added
  `quarkus.rest-client.document-archive.url`, set `replicas: one` in the `dev` overlay, and had
  a `Refs: DEP-E01-S01` trailer. `context` and `devkit` passed, and each product check failed on
  what was planted:
  - `contracts`: "differs from docs/contracts/depreciation-service/openapi.yaml approved in
    aidlc-sandbox/depreciation";
  - `rule-tests`: one error for each of the seven rules of DEP-E01-S01, DEP-BR-001 to
    DEP-BR-122;
  - `operations`: "depreciation-service#listFiscalPeriods, an operation of DEP-E01-S01-T1, is
    not served". The `served-openapi` artifact held the document the build stored, with
    `paths: {}`;
  - `catalog-reuse`: "the REST client "document-archive http://document-archive.prod.svc/v1"
    matches the Catalog entry document-archive, which no accepted decision for
    depreciation-service reuses". Its `reuses` were read as `asset-register`,
    `fiscal-calendar` and `ledger-postings`, from 6 entries;
  - `deployment`: kubeconform "at '/spec/replicas': got string, want null or integer" on
    `deploy/overlays/dev`;
  - `ready` was skipped.
- **The same pull request after the three files were restored and a test class was added**
  (run 48138340157). It held five `@DisplayName`s and one method name,
  `shouldCoverTheYearWhenPeriodsAreListed_DEP_BR_036`.
  - `contracts`, `catalog-reuse` and `deployment` passed (three overlays "build and
    validates").
  - `rule-tests` passed: "7 rules and examples of DEP-E01-S01 each have a test that names them".
  - `operations` stayed red, as it should, because nothing serves `listFiscalPeriods`.
- **`depreciation-app#1`, a draft on `aidlc/code/PROBE-61`, opened as the operator:**
  - first a changed Contract copy (run 48137916242): only `contracts` failed, the four
    service checks passed with "an app: nothing to check", `ready` was skipped, and the pull
    request stayed a draft;
  - then the change was reverted (run 48138346476): every check passed and `ready` ran, but
    `gh pr ready` failed with "Resource not accessible by integration
    (markPullRequestReadyForReview)". The App token had only `pull-requests: write`, and PR #35
    adds `contents: write`;
  - an empty commit started run 48139026727: all eight jobs passed, the timeline shows
    `ready_for_review` by `aidlc-sandbox-agent[bot]`, and the pull request is no longer a
    draft.
- **Clean-up:** both probes were closed without merging and their branches deleted.
  `aidlc/code/DEP-E01-S01` in `depreciation-service` and `depreciation#5` were left as they
  were. The `aidlc` runs of the probes ran `guard`, and `dispatch` for the operator's app
  events, and started no Agent.

**Decisions taken here:**

- **The Delivery repository comes from the Target's `aidlc` stub at the pull request's base**
  (`base.sha`, or the pushed commit). A pull request that edits the stub cannot point the checks
  at another repository. A `context` job reads it once, with the admitted logins and whether to
  mark ready.
- **The code stories:**
  - they are the story of the branch (`aidlc/code/<story>`) plus every story that a `Refs:`
    trailer in the checked history names, kept only when it has a Task on this Target;
  - so `rule-tests` and `operations` also run on `main` and on any other pull request, and an
    earlier story's tests cannot be dropped later;
  - a trailer or branch that names an unknown story fails, and values that are not story
    identifiers (a Jira key) are ignored.
- **A test carries an identifier** in its method name, the `name` of a `@ParameterizedTest` or
  `@RepeatedTest`, or any `@DisplayName` (of a class or a method):
  - `-` or `_` between the parts, the code optional, the number compared as a number;
  - the comment that COD-015 also allows does not count, as ticket 14 decided;
  - the examples are those named in `covers` and those of a covered section or any of its
    subsections, from the index's Examples table.
- **`operations` is the product's half of the OpenAPI match**, the half ticket 57 left over:
  - `devkit` builds with
    `-Dquarkus.smallrye-openapi.store-schema-directory=$RUNNER_TEMP/served-openapi` and uploads
    `openapi.yaml`, and the check looks for the `operationId` of every OpenAPI operation of the
    code stories' Tasks;
  - AsyncAPI operations are not checked.
- **Catalog matching:**
  - an entry is its service name (the Overview's "Service name" row, else its id) and the topics
    it owns: the rows that say "published" or "Command topic", not those it only consumes;
  - a client is a `quarkus.rest-client.<key>.url|uri` or `<interface>/mp-rest/url|uri` key in
    any `application*.properties` (profiles stripped), or the `configKey` or `baseUri` of a
    `@RegisterRestClient`. It matches when its key or URL holds the service name as a whole
    word, camelCase and `_` included;
  - a topic is a configured `topic`/`topics`, or the channel's name when the channel has none
    (`@Incoming`, `@Outgoing`, `@Channel`). It matches only exactly;
  - the allowed entries are the `reuses` of the `accepted` decisions whose `targets` name the
    Target.
- **Both kinds run all six checks.** An app's four service checks pass with nothing to check.
  `ready` then needs every job with no status function, as the workflow invariants require of
  a job in the `agent` environment. Its login guard admits the agent App and the operator.
- **`deployment`** downloads `kustomize` v5.8.3 and `kubeconform` v0.8.0 and checks their
  published SHA-256. It runs `kubeconform -strict` on every `deploy/overlays/*/`, and a service
  with no overlay fails.
- **`contractCopies`** moved into `core/provisioning.ts`, so that provisioning and the check
  share it.

**Not done, and known limits:**

- **No review was requested when the probe was marked ready.** The team `tech-lead` has one
  member, the probe's author, and GitHub does not ask the author. A Code pull request authored by
  the App will ask the team: ticket 62 sees it.
- **`rule-tests` checks names, not assertions.** The probe's tests asserted `true`. Whether a
  test really reproduces a rule or an example is the self-review's and the Tech Lead's.
- **Catalog matching is by name.** A client whose key and URL do not name the entry's service
  (a bare IP, say) is not found.
- **The checks depend on the `Refs:` trailers** that ticket 62's adapter writes. A commit
  without one takes its story out of the checks once its branch is merged.
- **Private repositories:** the checks read the Delivery and Reference repositories with the
  workflow's own token. `kubeconform` fetches its schemas from GitHub at run time.
- **Local actionlint 1.7.12** reports `job.workflow_repository` on every home workflow. The CI
  run does not, and the new workflow adds nothing else.

