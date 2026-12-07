# 47: Start-run creates the Delivery repository

**What to build:** the operator starts a Run with one `workflow_dispatch` in the home repository naming the Bounded context, its short code and the path of its functional specification in the Reference repository. The dispatch refuses a specification that breaks the format contract (saying what does not conform) and a code equal to a prefix of the Standards' rules. Otherwise, with the provisioning App, it creates the Delivery repository: public, the delivery baseline (team access by Role, `functional-expert` with write, the generated CODEOWNERS and ruleset, stale approvals dismissed, merge commits only, Actions retention 90 days), the `agent` environment with its branch policy and secrets, and the delivery skeleton (stubs, no agent files) as the first commit, then the specification and its index committed together. The index-freshness check is a required check there. Running Planning at the end is the next ticket. See the spec, sections "Starting and scoping a Run" (stories 1–5), "Repositories, identities and environments", "Artifacts, identifiers and formats"; ADR-0008.

**Blocked by:** 43, 45, 46

**Status:** resolved

- [x] The start-run workflow runs in the home repository, environment `provisioning`, `main` only, and admits only the operator
- [x] A non-conforming specification and a code equal to a Standards rule prefix are each refused with a clear message, and nothing is created
- [x] The Delivery repository (`aidlc-sandbox/depreciation` for the slice) gets the baseline, generated CODEOWNERS and ruleset, team access and the `agent` environment with the Claude token and the agent App's credentials
- [x] The skeleton's stubs call the home repository's reusable workflow at `@main` with `secrets: inherit` and send the repository dispatches the spec lists (a placeholder reusable workflow is fine until later tickets fill it)
- [x] `docs/specification.md` and `docs/specification.index.md` are committed together; the index-freshness check is required
- [x] An existing repository name is an error, not an overwrite
- [x] Product documentation: the "repositories" page with the repositories flowchart (diagram 6), ending with Portability

## Comments

**2026-12-07, built in PR #17, merged as 5828fe6.** Verified live:

- The workflow `test` ran green on the pull request (155 unit tests, every static check `ok`).
  actionlint 1.7.12 does not know `job.workflow_repository` and `job.workflow_sha`, so
  `.github/actionlint.yaml` ignores exactly that message; both properties work live (below,
  and ticket 25).
- Refusals, each in `validate` with `create` skipped, and nothing created:
  - code `SEC`: "equals the prefix of a Standards file in standards/index.yaml";
  - code `DPR` on the depreciation specification: the format contract fails with one problem
    per rule heading, with its line ("uses the code DEP: the specification's code is DPR");
  - a second dispatch for `depreciation` once it existed: "aidlc-sandbox/depreciation already
    exists: start-run only creates a repository, it never overwrites one".
- Run 47830517727 created `aidlc-sandbox/depreciation` in one pass (`validate` and `create`
  green). Read back:
  - public, merge commits only, wiki, projects and discussions off, pull request creation
    `collaborators_only`;
  - two commits by `aidlc-sandbox-provisioning[bot]`: the skeleton with `.github/CODEOWNERS`,
    the two stubs and `README.md`, then `docs/specification.md` with its index;
  - `codeowners/errors` empty; write (`push`) for `architect`, `security`, `devops`,
    `product-manager`, `ui-ux` and `functional-expert`;
  - ruleset `main` active: code-owner review, stale approvals dismissed, `merge` only, five
    `required_reviewers` teams, required check `checks / specification-index`;
  - environment `agent` with custom branch policies `main` and `refs/pull/*/merge`, and the
    secrets `AGENT_CLIENT_ID`, `AGENT_PRIVATE_KEY`, `CLAUDE_CODE_OAUTH_TOKEN`;
  - Actions retention 90 days.
- The App's first push did trigger both stubs. `checks / specification-index` passed on
  `main`. `aidlc / guard` decided `jira-mirror` and `aidlc / dispatch` was skipped, because the
  provisioning App is not an admitted actor: events made by that App wake nothing.
- Probe pull request #1 on `aidlc/probe/start-run`, opened by the operator, appended a line to
  the specification without its index:
  - `checks / specification-index` failed, naming both hashes, and the pull request was
    `BLOCKED`; so GitHub names the called check `<stub job> / <check job>`, as configured;
  - `aidlc / dispatch` ran in the caller's `agent` environment on `refs/pull/1/merge` (so the
    `refs/pull/*/merge` branch policy admits it), minted the agent App token for the home
    repository and sent `review` with `{"repository":"aidlc-sandbox/depreciation","pull_request":1}`.
  It was closed without merging and its branch deleted.
- `aidlc-sandbox/depreciation` was then **deleted**, so that ticket 50's start-run creates it
  again and ends with the Plan pull request.

Decisions made while building:

- Core `product/scripts/core/start-run.ts` (`planStartRun()`: refusals or a plan), executor
  `product/scripts/start-run.ts` (`environment`, `plan`, `create`, `configure`); secrets are
  written by the workflow with `gh secret set`, because environment secrets need a sealed box.
  The workflow `start-run` has `validate` (no secret, refuses) and `create` (`provisioning`,
  job guard on the operator from `validate`'s output). `create` plans again with the
  provisioning App's token, then mints a second token scoped to the new repository, as the
  prototype of ticket 25 did.
- Inputs: `context` (kebab-case, the repository's name), `code`, `specification` (a relative
  `.md` path in the Reference repository). The specification is indexed only under an accepted
  code, since under a refused one every rule fails too.
- The delivery skeleton has **two** stubs, not one: `aidlc` (every event of the Run, to the
  reusable `aidlc.yml`) and `checks` (to the reusable `delivery-checks.yml`), because a
  required check needs a context of its own. Both call `@main` with `secrets: inherit`;
  placeholders `__NAME__` are filled by start-run and an unfilled one is an error. The `aidlc`
  stub listens to `push` to `main`, `workflow_dispatch`, `pull_request` (opened,
  ready_for_review, synchronize, closed), `pull_request_review` submitted and `issue_comment`
  created, with read-only permissions for every scope later jobs may read.
- The stubs' dispatches are decided in the home repository (`core/stub-dispatches.ts`), not in
  the stubs, so they can change without migrating stubs. Types: `provisioning` (push to `main`
  of a Delivery repository changing `docs/repositories.yaml`, read from the compare API),
  `jira-mirror` (every such push; a merged `aidlc/code/*` pull request of a Target, naming the
  Delivery repository), `review` (pull request events, reviews and a Bot comment whose first
  line starts "Work item stopped", on `aidlc/**` branches). Tickets 57, 64, 68 and 70 build the
  receivers and may rename the types or the comment's first line.
- The `dispatch` job holds the `agent` environment, so it carries an actor guard: the
  operator, every Proxy reviewer and `<agent_app>[bot]`. The environment files gained
  `github.agent_app` for it (sandbox `aidlc-sandbox-agent`, corporate `null`). In the corporate
  environment every Role holder who reviews would need admitting too (ticket 68).
- A called workflow sees the caller's variables, not `AIDLC_ENVIRONMENT`, so it takes the one
  environment file whose `github.organization` is the caller's owner.
- `baseline.delivery` is no longer the shared anchor: it requires
  `checks / specification-index` (no `integration_id`); service and app share their own.
- `docs/specification.index.md`, `**/.agents/**` and `**/CLAUDE.local.md` joined the protected
  paths, so that they cover what `core/agent-configuration.ts` (`isAgentConfiguration()`, for
  ticket 48 to reuse) treats as agent configuration.
- `ajv` and `yaml` became runtime dependencies: workflows run `npm ci --omit=dev`.
- If `create` fails after the repository exists, the recovery is to delete it and dispatch
  again; the Gates hold only once the ruleset exists, after both commits.
- The provisioning tokens are not narrowed with `permission-*` inputs; narrowing them is left
  to ticket 57, together with dropping Secrets write.
