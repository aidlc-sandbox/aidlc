# GitHub

The organization's settings, the teams, the Apps' installation, the home and Reference
repositories with their environments, and what private repositories need. Delivery and Target
repositories are never made by hand: start-run and provisioning create them
([The repositories of a Run](../how-it-works/repositories.md)). Every value these steps write
comes from the corporate environment file and is shown on the
[reference page](../how-it-works/reference.md#environments).

Do [Prerequisites](prerequisites.md) first. The marks are explained in the
[guide's README](README.md#the-three-marks).

## Procedure

### 1. The organization's Actions policy

In the organization's Actions settings:

- allow GitHub-owned actions and `actions/create-github-app-token`, and require every action to
  be pinned to a full commit SHA. The `gh-aw` workflows use GitHub-owned actions and containers
  only, pinned in the committed `actions-lock.json`;
- make the workflow token read-only by default, and unable to create or approve pull requests;
- keep Actions logs and artifacts at least as long as a Run lasts plus its Retrospective, which
  reads the transcripts of the Run's executions while they are kept
  ([The Retrospective](../how-it-works/retrospective.md#transcripts)).

- **Done when:** `gh api orgs/<organization>/actions/permissions`, `.../permissions/selected-actions`
  and `.../permissions/workflow` show these values.
- **Verified** ([slice][slice], [proof loop][proof]): every workflow of the Run, the `gh-aw`
  ones included, ran under this policy.

### 2. The Actions actor policy

Set the organization's optional policy on which actors may trigger workflows, as the company's
Actions policy requires. The Product's workflows are started by the operator, the Proxy
reviewers, the agent App and the holders' reviews, and each workflow's login guard checks the
actor again ([Guardrails and audit](../how-it-works/guardrails-and-audit.md)).

- **Done when:** the policy is set and a review by a Role holder still starts a Revision.
- **Corporate only.** The sandbox left it unset (step A5 of its provisioning); the
  [Roadmap](../roadmap.md#adoption-guide-steps) lists it among the steps before production.

### 3. A team per Role

Create one closed team per Role, with the slug the corporate environment file names in
`roles.<role>.team`, the Product steward's included. Members are the Role's holders who have a
GitHub account and, for a Role decided from Jira, its Proxy reviewer. Synchronise the teams
from the company's identity groups where the organization does so.

- **Done when:** `gh api orgs/<organization>/teams -q '.[].slug'` lists every team the
  environment file names, and each team's members are its holders.
- **Verified** ([slice][slice], [Retrospective of the slice][retro]): every Gate of the slice
  asked the teams for their review, and the Product steward's team owned the Retrospective's
  Gate.

### 4. The home repository

Create the home repository in the organization, private or internal, and push the Product to
`main` from the released tag. Then:

- set the repository variable `AIDLC_ENVIRONMENT` to `corporate`;
- give `main` a ruleset that requires a pull request and the `test` check, with its bypass held
  by a named release role only ([Testing](../how-it-works/testing.md#portability));
- give the operator, and each Proxy reviewer, write access: a workflow dispatch needs it.

- **Done when:** `gh api repos/<organization>/<home>/actions/variables` shows `corporate`, a pull
  request that changes `product/` cannot merge until `test` passes, and the operator's dispatch
  of `start-run` is accepted by its guard.
- **Corporate only.** The sandbox's home repository is public, and its bypass is the
  developer's.

### 5. The reusable workflows reachable from private repositories

Every Run repository calls the home repository's reusable workflows through its stubs. With
private repositories, set the home repository's Actions access to "Accessible from repositories
in the organization".

- **Done when:** a private repository's workflow that calls the home repository's `aidlc`
  workflow with every job skipped (`if: false`) starts without a startup failure.
- **Unverified.** The [Preflight](../how-it-works/preflight.md)'s `home.reusable-workflows-access`
  reads the setting; only the call above shows that it suffices. A private home repository
  must also be readable by the token with which the reusable workflows check out the Product's
  scripts (step 9).

### 6. The home repository's environments

Create four environments in the home repository, each with its secrets
([Tokens](prerequisites.md#tokens)):

| Environment | Secrets | Deployment branches |
| --- | --- | --- |
| `agent` | the agent App's credentials, the Copilot token | `main` |
| `provisioning` | the agent App's and the provisioning App's credentials, the Copilot token | `main` |
| `jira` | the scripts' Jira token and its account's email | `main` |
| `gate` | the Proxy reviewer's review token, the scripts' Jira token and its email | `main` |

Nothing of the Product runs in the home repository on a pull request but `test`, whose
`reference` job reads the Reference repository with the agent App's read-only token (step 9). So
`agent` also admits the pull requests' merge refs, and the other three environments admit `main`
alone. Anyone with write access to the home repository can then open a pull request whose
workflow reads the agent App's key: it is listed with the
[Accepted risks](../roadmap.md#accepted-risks) of the Roadmap, for Security, next to the Run
repositories' (step 7).

`provisioning` holds the agent App's credentials and the Copilot token only to write them into
each new Run repository's `agent` environment: a token the environment file's Runtime needs and
`provisioning` lacks fails start-run and provisioning
([Starting a Run](../how-it-works/repositories.md#starting-a-run)).

- **Done when:** `gh api repos/<organization>/<home>/environments/<name>/secrets -q '.secrets[].name'`
  lists exactly these secrets in each environment, no organization or repository secret exists
  (`gh api orgs/<organization>/actions/secrets -q .total_count` gives `0`), and `test` passes on a
  pull request.
- **Verified** ([slice][slice]): start-run, provisioning, the evaluations, `review` and its
  `record` job ran from these four environments, with the Claude token where the corporate
  environment has the Copilot token.

### 7. The `agent` environment of the Run repositories

Start-run and provisioning create each Run repository's `agent` environment with the branch
policy of the baseline ([reference](../how-it-works/reference.md#baseline-per-kind-of-repository)).
It admits the pull requests' merge refs, which a Revision needs, since a review event runs on
its pull request's merge ref. So any workflow file in a pull request from the same repository
runs with the agent App's key. Only someone with push access can open one, which already allows
much more; still, decide one of:

- narrow the baseline's branch policy in `product.yaml` to what the Product's events need, and
  prove that a Revision still starts;
- or keep it, and accept the exposure with the other
  [Accepted risks](../roadmap.md#accepted-risks) of the Roadmap, where it is listed for Security.

- **Done when:** the decision is written down by Security, and, if the policy changed, a
  "Request changes" on a pull request of a new Run starts its Revision.
- **Unverified.** The exposure was found and used once in the sandbox, by a probe's fixture
  ([ticket 64](../../.scratch/release-1/issues/64-stopped-work-items-and-the-work-item-stopped-comment.md#comments)).

### 8. The Reference repository

Create the Reference repository in the organization from the company's material, written to the
rules of [Writing the inputs](writing-the-inputs.md): the functional specifications waiting for
their Run, the Standards, the Catalog and the Devkit, each family with its index file. Then:

- require its own index check (`npm run check`) and the Devkit's checks on `main`;
- tag the first release; a tag is never moved or deleted, because the environment file pins it;
- write the repository's name and its tag into the corporate environment file
  (`github.reference_repository`, `github.reference_tag`).

- **Done when:** `npm run check` passes on the tag, and the home repository's `test`, which checks
  the Agent definitions' `reads` against the index files at that tag, passes.
- **Verified** ([slice][slice]): the slice read the Reference repository at its pinned tag in
  every Agent's view, and the pin moved from tag to tag during the build with a pull request
  each time.

### 9. The reads that private repositories need

Nothing to do by hand. The workflow's own token reads no private repository but its own, so every
job that reads another one mints a read-only token of the agent App, narrowed to what it reads,
and takes the `agent` environment, which holds the App's key. A job that builds a Target runs
the Run's code and holds no secret: a job before it reads what it builds and hands it over as an
artifact ([ADR-0012](../adr/0012-guardrails-limit-what-an-agent-can-reach-not-what-it-can-run.md)).
A static check of `npm run check` refuses a read with no such token
([Testing](../how-it-works/testing.md)). The jobs:

- start-run's `validate`, which checks out the Reference repository and asks whether the Delivery
  repository exists;
- provisioning's `validate`, which checks out the Delivery and the Reference repositories and
  reads the Targets the manifest names;
- `scope` and `retrospective`'s `validate`, which read the Delivery repository;
- `advance`, which reads the Run's repositories, now named in its token;
- the Claude Code adapter's jobs, which check out the working, the Delivery and the Reference
  repositories;
- the Delivery repository's checks, which check out the Reference repository, and the
  `target-checks` workflow, which checks out the Delivery repository, the Catalog and, for
  `devkit`'s build, the Devkit;
- the run report's `read`, `coverage` and `evidence`, which check out the Catalog, the Devkit and
  each Target ([Measuring](../how-it-works/measuring.md#portability));
- the Retrospective's checkout of the Reference repository's history
  ([The Retrospective](../how-it-works/retrospective.md#portability));
- the home repository's own `test`, which reads the Reference pin of the environment it checks.

Two reads are not built:

- **The `gh-aw` adapter's.** Its generated workflows check out the working, the Delivery and the
  Reference repositories with the workflow's own token. A token in each of them pushed the
  `aidlc` stub's workflow tree past the size GitHub starts, so they wait for room in that tree:
  a Blocker of the [Roadmap](../roadmap.md#blockers-to-build).
- **A private home repository's.** The reusable workflows that run in a Run repository check
  out the Product's scripts from the home repository with the workflow's own token (step 5).

- **Done when:** a Run started in private repositories reaches its Retrospective with no job
  failing on a checkout or a read.
- **Verified for the Reference repository** ([ticket 12][private]): with it private, `test` on
  the `main` before the change failed at its checkout and passed with the change. The Run of
  ticket 14 reads it, private, in `target-checks`, the Delivery checks and `coverage`. **Corporate
  only** for the reads of a private Delivery
  repository, of private Targets and of a private home repository: the first corporate Run
  exercises them, with the same mechanism. Listed on the
  [acceptance checklist](README.md#acceptance-checklist).

### 10. Delivery and Target repositories

Nothing to do by hand. Start-run creates the Delivery repository, and provisioning creates each
Target repository from the approved repository manifest, each with its derived CODEOWNERS and
ruleset, its team access, its `agent` environment and its stubs
([Who approves what](../how-it-works/ownership.md)). The repositories' visibility is the
environment file's. An organization ruleset targeted by a custom property may add what the
company enforces on every repository, on top of the derived one
([Repositories](../how-it-works/repositories.md#portability)).

- **Done when:** the acceptance pass's Run creates its Delivery repository and its Targets, and
  each shows the Approval matrix's owners in CODEOWNERS and the baseline's required checks in its
  ruleset.
- **Verified** ([slice][slice]): `depreciation`, `depreciation-service` and `depreciation-app`
  were created this way, and every Gate of the Run waited for their derived owners.

## Portability

This page is about the corporate environment only; the sandbox's organization is described,
line by line, in its [setup checklist](../../product/config/environments/setup-checklist.md).

[slice]: ../../.scratch/release-1/issues/74-run-the-vertical-slice.md
[proof]: ../../.scratch/release-1/issues/73-gh-aw-proof-loop-on-engine-claude.md
[retro]: ../../.scratch/evaluation-stage/issues/08-the-retrospective-of-the-vertical-slice.md
[private]: ../../.scratch/wave-0-sandbox/issues/12-reads-of-private-repositories.md
