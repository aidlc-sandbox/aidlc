# Prerequisites

What must exist before anything is configured: the accounts and licences, the machine accounts,
the two GitHub Apps, the runners, and every token with its scope and its keeper. The marks are
explained in the [guide's README](README.md#the-three-marks).

## Who provides what

| Who | Provides |
| --- | --- |
| IT, licensing | The GitHub Enterprise Cloud organization and its seats, the Copilot licences, the Jira plan |
| Identity management | The machine accounts, and the company's groups for each Role, synchronised to GitHub teams and Jira groups |
| GitHub organization owners | The organization's settings, the teams, the two GitHub Apps and their installation ([GitHub](github.md)) |
| DevOps | The home and Reference repositories, their environments and secrets, the runners and their network ([GitHub](github.md), [Runtime](runtime.md)) |
| A Jira administrator (Administer Jira) | The project, the configuration script's run, the Automation rule and its token ([Jira](jira.md)) |
| The owners of the Standards, the Catalog and the Devkit | The Reference material, written to the rules of [Writing the inputs](writing-the-inputs.md) |
| The Product steward | The Product itself once installed: its Skills, Agent definitions and configuration ([Roles](roles.md#product-steward)) |

## Procedure

### 1. An organization on GitHub Enterprise Cloud

The Product, the Reference material and every Run live in one organization: the environment
file names it, and the called workflows choose their environment file by it
([Repositories](../how-it-works/repositories.md#portability)). Decide whether new repositories
are private or internal; the corporate environment file already asks for private ones
([reference](../how-it-works/reference.md#environments)).

- **Done when:** the organization exists on GitHub Enterprise Cloud, its owners are named, and
  it is known whether its members are Enterprise Managed Users.
- **Corporate only.**

### 2. Seats and Copilot licences

- An Enterprise seat for every person who holds a Role on GitHub, for the operator, and for
  every machine account of step 5.
- A Copilot licence for the account that owns the Copilot token ([Runtime](runtime.md),
  step 2), and a Copilot policy that admits the models the `opus` and `sonnet` aliases resolve
  to in the organization's catalog
  ([ADR-0013](../adr/0013-release-1-builds-both-runtime-adapters.md), Models).
- A premium-request budget for the organization: it is the usage limit of every Agent on
  Copilot.

- **Done when:** the seats are assigned, the Copilot token's account shows an active Copilot
  licence, and the organization's Copilot model policy lists models for both aliases.
- **Corporate only.** Whether both aliases resolve is the
  [Preflight](../how-it-works/preflight.md)'s `engine.model-request`, once
  `versions.copilot_cli` is set.

### 3. A Jira Cloud site with Automation

A Jira Cloud site on Standard or Premium, with a project for Northwind AI-SDLC and Automation
on. The Automation rule calls GitHub's API with "Send web request" and spends two steps of the
plan's monthly quota per decision ([Jira checklist](../../product/config/environments/jira-checklist.md),
step 8).

- **Done when:** the plan is Standard or Premium, a Jira administrator with Administer Jira is
  named for [Jira](jira.md), and the company's Jira policy allows a rule to call
  `https://api.github.com`.
- **Corporate only.** That the call is allowed, and the quota of the company's plan, are
  [Early check 6](early-checks.md#6-jiras-call-to-github-and-its-quota).

### 4. Machine accounts and fine-grained tokens allowed

The Product needs GitHub accounts that are not people: one Proxy reviewer per Role decided from
Jira, and the Copilot token's account. Each holds fine-grained personal access tokens owned by
the organization ([Tokens](#tokens)).

- **Done when:** the company's identity policy allows these accounts, the organization allows
  fine-grained tokens with its approval, and an owner knows where pending token requests are
  approved.
- **Unverified.** Under Enterprise Managed Users a machine account must come from the identity
  provider. If the policy forbids such accounts, ADR-0014 names the fallback, a gate App; this
  is [Early check 4](early-checks.md#4-machine-accounts-and-fine-grained-tokens).

### 5. The accounts of the Product

- **One Proxy reviewer per Role whose holders decide from Jira**: a GitHub account, member of
  the organization and of that Role's team, with write on the home repository. It records the
  holders' decisions as reviews and decides nothing itself
  ([ADR-0014](../adr/0014-a-gate-decided-in-jira-is-recorded-as-a-review-by-a-proxy-reviewer.md)).
- **The product's Jira account**: the account the scripts act as in Jira. A service account with
  bearer authentication fits, if the company prefers one ([Jira](../how-it-works/jira.md#portability)).
- **The operator's login**: the person, or the account, that starts Runs and dispatches the
  Run scope and the ways on ([Roles](roles.md#the-operator)).

- **Done when:** each account exists, the Proxy reviewers are members of the organization, and
  their logins and the product's Jira account id are written into the corporate environment
  file (`roles.<role>.proxy_reviewer`, `jira.product_account_id`, `github.operator`).
- **Verified** ([slice][slice]): the Proxy reviewer recorded the Functional Expert's Jira
  decision at the Planning Gate (Review issue AIDLC-46, `review` run
  [48524655801](https://github.com/aidlc-sandbox/aidlc/actions/runs/48524655801)), and the
  product's Jira account made and moved every Review issue of the Run.

### 6. Two GitHub Apps

Register two GitHub Apps owned by the organization. Neither ever has the Workflows permission
on the Run's code nor Administration on the home repository.

- **The agent App** opens every pull request, comments, claims branches and reads the Run:
  Contents, Issues and Pull requests write; Actions and Metadata read; organization Members
  read, so that it can request a team's review. Actions read is for the Retrospective's
  transcripts and nothing else ([Guardrails and audit](../how-it-works/guardrails-and-audit.md#the-transcripts-the-retrospective-reads)).
- **The provisioning App** creates the Delivery and Target repositories: Administration,
  Contents, Environments and Workflows write, Members read, and the organization's permission
  to create repositories. It should need no Secrets permission.

- **Done when:** both Apps are installed on all repositories of the organization, every
  permission is accepted on the installation, their slugs are written into the corporate
  environment file (`github.agent_app`, `github.provisioning_app`), and the
  [Preflight](../how-it-works/preflight.md)'s `github.agent-app` and `github.provisioning-app`
  are `ok`: each installation has exactly the permissions above.
- **Verified** ([slice][slice], [Retrospective of the slice][retro]): the slice created and
  provisioned its three repositories and opened every pull request with these permissions, and
  the Retrospective read 14 transcripts with Actions read. Provisioning writes environment
  secrets, which GitHub grants with Environments write; the sandbox's installation lost Secrets
  write before the Preflight's proof
  ([setup checklist](../../product/config/environments/setup-checklist.md), line 11), and no
  provisioning has run without it yet.

### 7. Runners

Every job runs on a GitHub-hosted Ubuntu runner, which has what the Agents and checks need: a
headless Chrome for the Design images and the Review issues' PDFs, systemd and a rootless Podman
for a service's build in the Agent's run, Node.js and Java through their setup actions
([Agents and Runtimes](../how-it-works/agents-and-runtimes.md#portability)).

- **Done when:** the organization allows GitHub-hosted runners for the home repository and the
  Run repositories, and the Actions minutes cover them.
- **Verified** ([slice][slice]): every job of the Run, the service's `./mvnw verify` with Dev
  Services inside the Agent's run included, ran on GitHub-hosted Ubuntu runners.

### 8. The network of the runners

The builds download from Maven Central and the npm registry; the `deployment` check downloads
`kustomize` and `kubeconform` from their GitHub releases and the Kubernetes schemas from GitHub,
and a service's agent job downloads `kustomize` the same way, before the Agent; on `gh-aw` the
Agent runs behind `gh-aw`'s firewall, which admits its defaults and the `java` and `node`
ecosystems ([Agents and Runtimes](../how-it-works/agents-and-runtimes.md#portability)).

- **Done when:** a runner of the organization reaches each of those, or the company's mirrors
  stand in for them: the npm mirror in the runner's npm configuration, the Maven mirror in its
  Maven settings, the two tools mirrored at the URLs of
  [`deploy-tools.ts`](../../product/scripts/deploy-tools.ts), the one script that pins them for
  the `deployment` check and the agent jobs, and the schemas mirrored. A self-hosted runner, if
  the company requires one, has Chrome (or `CHROME` naming it), systemd and a rootless Podman, or
  another container engine that is no more than an unprivileged user, named in `DOCKER_HOST`.
  On `gh-aw` the Product gives a service's build no container engine, and the route is
  [Early check 3](early-checks.md#3-a-container-engine-for-a-services-build); a self-hosted
  runner's home and the place of its Java's `cacerts` are checked there too, since the generated
  workflow names GitHub's
  ([Agents and Runtimes](../how-it-works/agents-and-runtimes.md#a-services-build-on-gh-aw)).
- **Unverified.** The acceptance pass proves it: a Code Agent on a service and one on an app
  each build green in their own run on `gh-aw`, behind the firewall.

## Tokens

Every credential is an environment secret of the home repository, or lives outside GitHub; none
is an organization or repository secret. Start-run and provisioning copy the agent App's
credentials and the model token into the `agent` environment of every Run repository they
create ([Repositories](../how-it-works/repositories.md#starting-a-run)).

| Credential | Belongs to | Scope | Where it lives | Kept by |
| --- | --- | --- | --- | --- |
| `AGENT_CLIENT_ID`, `AGENT_PRIVATE_KEY` | the agent App | its installation's permissions | home `agent` and `provisioning`; each Run repository's `agent` | GitHub organization owners |
| `PROVISIONING_CLIENT_ID`, `PROVISIONING_PRIVATE_KEY` | the provisioning App | its installation's permissions | home `provisioning` | GitHub organization owners |
| `COPILOT_GITHUB_TOKEN` | the Copilot token's account | a fine-grained token owned by the user account, with the account permission Copilot Requests read and nothing else | home `agent` and `provisioning`; each Run repository's `agent` | DevOps |
| `JIRA_API_TOKEN`, `JIRA_EMAIL` | the product's Jira account | a scoped API token with `read:jira-work` and `write:jira-work` | home `jira` and `gate` | the Jira administrator |
| The administrator's Jira token | a Jira administrator | `manage:jira-configuration`, `manage:jira-project`, `read:jira-user`, `read:jira-work` | the administrator's machine, only while the configuration script runs; never in GitHub | the Jira administrator |
| The Proxy reviewer's dispatch token | each Proxy reviewer | fine-grained, owned by the organization, the home repository only, Actions read and write | the Automation rule's hidden header, and nowhere else | the rule's owner, the operator |
| `PROXY_REVIEWER_TOKEN` | each Proxy reviewer | fine-grained, owned by the organization, all repositories, Pull requests read and write | home `gate` | Security |

Each token's expiry is the longest the organization allows, and its renewal date is written
down by its keeper. A company with holders in Jira for several Roles needs one review token per
Proxy reviewer, which `record` would have to pick by Role: release 1 reads one
([Jira](../how-it-works/jira.md#portability)).

## Portability

This page is about the corporate environment only. The sandbox's own settings, read back line by
line, are in its [setup checklist](../../product/config/environments/setup-checklist.md); the
corporate environment file gets a checklist of its own when its values are known.

[slice]: ../../.scratch/release-1/issues/74-run-the-vertical-slice.md
[retro]: ../../.scratch/evaluation-stage/issues/08-the-retrospective-of-the-vertical-slice.md
