# The Preflight

The [Preflight](../../GLOSSARY.md) is the Product's only check of an environment. It reads the
live settings that the environment file and `product.yaml` require, and reports each one. Someone
starts it: an owner after a change, or the operator before the first Run. A Run never starts it,
and `start-run` does not run it. It does not repeat what [`test` and `npm run check`](testing.md)
already check in the home repository's content: the configuration's schemas, the `gh-aw` locks,
the Reference pin.

Run it before the first Run and after any change to the organization, the Apps, the home
repository's environments, Jira or the subscription. It has one core and two executors: a
command each owner runs with their own token, and the `preflight` workflow the operator starts,
which proves the secrets of the home environments where they are used.

```mermaid
flowchart LR
  files[/environment file and product.yaml/] --> core[Preflight core: the catalog]
  core -- "the reads it needs" --> command[command: the caller's token]
  core -- "the reads it needs" --> workflow[workflow: one job per home environment]
  command -- "GitHub's answers" --> core
  workflow -- "GitHub's, Jira's and the model's answers" --> core
  core --> report[report: Markdown table or JSON]
```

## The check

The unit is a check, in the one catalog of
[`core/preflight.ts`](../../product/scripts/core/preflight.ts). There is no list per environment.
Each check has:

- **a stable id**, such as `github.workflow-token` or `gate.ruleset-stale-dismissal`;
- **one owner**, the person who fixes it: `organization-owner`, `operator`, `security` or
  `jira-administrator`;
- **what it verifies**: a step of the [Adoption guide](../adoption/README.md) or a line of the
  sandbox's [setup checklist](../../product/config/environments/setup-checklist.md);
- **when it applies**, from the environment file. The interaction limit and the fork approval
  apply only where `github.new_repository_visibility` is `public`. The Proxy reviewers' checks and the `gate` environment
  apply only where a Role has holders in Jira, and the usage credits only on the subscription
  (`runtime: claude-code`). A check that does not apply is left out of the run;
- **where it runs**, for a check that reads with a secret of a home environment: that
  environment's job of the workflow. From the command it is `check by hand`.

A check has one of four outcomes:

| Outcome | When |
| --- | --- |
| `ok` | GitHub answered, and the setting is what the Product requires. |
| `fail` | GitHub answered, and the setting differs. A credential or setting that has expired, or expires within 30 days, is a `fail` too, with its date and its renewal command. |
| `check by hand` | The caller's token was refused (a 403, or a 404 that means one), or the setting has no API. The detail gives the command or the place to look. It is never `ok`. GitHub answers 404 for a private repository the token cannot see, so a repository is read before anything under it, and only then does a 404 mean "absent". |
| `not configured` | A value the check needs is `null` in the environment file. Nothing is read. |

The Preflight is red when any check is `fail` or `not configured`, and green otherwise. A
`check by hand` does not make it red, but the report lists those checks before the `ok`s.

## What it reads

Every value it compares comes from the environment file and `product.yaml`
([reference](reference.md)). The rest is the Product's own requirement, written once in the
catalog.

- **The organization:** that it exists, and that its plan enforces rulesets where new
  repositories are private; a team for each Role; each Proxy reviewer an active member of its
  Role's team; the Actions policy, the workflow token, the fork approval, the interaction limit
  and its expiry, Actions retention at least the baseline's, and no organization secret.
- **The Apps:** each App's installation, on all repositories, with exactly its permissions.
  An extra permission is a `fail`, for least privilege. The provisioning App's slug is
  `github.provisioning_app`.
- **The home repository:** `AIDLC_ENVIRONMENT` names the environment file being checked. Its
  four environments each admit `main` and hold exactly their secrets, with the model token
  following `runtime` and `engine`, as provisioning writes it
  ([Starting a Run](repositories.md#starting-a-run)). It has no repository secret. Its reusable workflows are reachable
  from the Run repositories (formerly the Roadmap's Early check 7): a public home repository serves
  every repository, a private or internal one opens its access to the organization, and serves
  no public Run repository.
- **The Reference repository:** the pinned tag exists, and an active tag ruleset forbids
  moving or deleting it.
- **Every Run repository.** The Preflight finds a Delivery repository by its stub, which calls
  the home repository and names no Delivery repository. It finds a Target by its stub, which
  names one, and reads the Target's kind from its checks overlay. Each repository is compared
  with the whole baseline of its kind, as [start-run and provisioning](ownership.md) apply it:
  - `runs.ruleset`: the live `main` ruleset against the derived one. A parameter that GitHub
    adds and the baseline does not set is not compared.
  - `gate.ruleset-stale-dismissal`: `dismiss_stale_reviews_on_push`, a check of its own. It
    carries the Gate's integrity: an approval must not cover a commit its reviewer has not
    seen ([What happens at a Gate](gate.md)).
  - `runs.agent-environment`: the `agent` environment, with exactly the baseline's branches
    and secrets.
  - `runs.settings`: visibility, merge methods, the collaborator-only settings, exactly the
    Role teams' access, and Actions retention.

A token that does not administer a Run repository does not see its rulesets' bypass actors
or its merge settings: `runs.ruleset` and `runs.settings` are then `check by hand`, as they are
from the workflow, whose provisioning token is read-only.

The workflow alone reads with the secrets of the home environments:

- **The Apps' keys** (`home.agent-keys`, `home.provisioning-keys`): each key mints a token its
  installation accepts, the `provisioning` environment's copy of the agent App's key included.
- **The model token** (`engine.model-request`): one minimal request, one line and one turn, per
  model alias the [Agent definitions](reference.md) name, through the runtime's pinned CLI:
  Claude Code's, or Copilot's on `engine: copilot` (`versions.copilot_cli`). The CLI runs in an
  empty folder, with no tool, no instruction file and no MCP server. A token that only exists
  would let an expired one pass. On Copilot an alias the organization's catalog lacks is the
  CLI's own error: formerly the Roadmap's Early check 2. The Copilot CLI has no turn limit; the
  prompt asks for one word, so the request costs one premium request per alias. The `provisioning`
  environment's copy of the model token, which provisioning writes into the Run repositories,
  is not requested: a job that runs the CLI belongs in the `agent` environment.
- **Jira** (`jira.project`): the scripts' token reads the project, which has the issue types the
  environment file names and the Review statuses under their names. `jira.site` reuses
  `jira-site.ts`'s own reads and plan: `ok` when the plan is "Nothing to change" and the
  environment file records the site's ids, otherwise a `fail` that lists the differences. The
  scripts' token is refused the configuration (the schemes, groups, screens and workflows need
  `manage:jira-configuration`), so in the sandbox `jira.site` is `check by hand`: the
  administrator runs `jira-site.ts plan` ([Jira checklist](../../product/config/environments/jira-checklist.md),
  line 2). A Jira token's expiry is not readable.
- **The Gate's credentials** (`gate.proxy-reviewer-token`, `gate.jira-token`): the Proxy
  reviewer's token answers `GET /user` with its owner and its expiry, and the `gate`
  environment's copy of the Jira token reads the project.

The command reads, besides, that each Proxy reviewer has `write` on the home repository, which
the dispatch of `review` from Jira needs (`home.proxy-reviewer-write`).

## The command

```sh
node product/scripts/preflight.ts [--check <id> | --owner <owner>] [--json] \
  [--environment <name>] [--home <owner/name>]
```

It runs one check by id, the checks of one owner, or all of them, with the caller's token:
`GH_TOKEN`, then `GITHUB_TOKEN`, then `gh auth token`. The environment file is the one
`--environment` or `AIDLC_ENVIRONMENT` names. The home repository is `--home`, then
`GITHUB_REPOSITORY`, then the checkout's `origin`. The command only reads, and never makes a
model request. A check that reads with a secret of a home environment answers
`check by hand: run the preflight workflow with <id>`.

The core asks for the GET paths it needs, and the command reads them and asks it again. A
check can therefore discover what to read, such as the Run repositories, and still run alone.
The setup assistant needs that: it checks a guided step right after it is done. The report is a
Markdown table on stdout, and `--json` gives the same result. The command exits 1 when the
Preflight is red.

## The workflow

The operator starts [`preflight`](../../.github/workflows/preflight.yml) by hand, with a check
id, an owner, or neither for all of them. It has one job per home environment, so that each
secret is proven where it is used, and each job runs only the selected checks that belong to it:

| Job | Environment | Its checks |
| --- | --- | --- |
| `guard` | none | names the operator, the jobs that have checks, and the CLI of the model request |
| `agent` | `agent` | the agent App's key and the model request |
| `provisioning` | `provisioning` | its keys, and every GitHub check, read with the provisioning App's token minted read-only |
| `jira` | `jira` | `jira.project` and `jira.site` |
| `gate` | `gate` | the Proxy reviewer's token and the environment's Jira token, with reads only |
| `report` | none | merges the jobs' results into the job summary; red on any `fail` or `not configured` |

Every job but `guard` carries the actor guard: the operator alone. A job that fails leaves its
checks as `fail` in the report. The provisioning App reads the Run repositories, the home
repository's environments and the teams, but not the organization's settings or the Apps'
installations. Those checks answer `check by hand: run the command with an owner's token`, with
the command for that check. The `gate` job is the one job besides `review`'s `record` that holds
the `gate` environment ([ADR-0015](../adr/0015-what-comes-from-jira-only-wakes-the-workflow.md)),
which the workflow invariants enforce. It only reads with it.

The Preflight is complete only with both executors: the workflow for what needs a home
environment's secret, the command for what needs an owner's token. In the sandbox the two
together leave `check by hand` only where there is no API, and `jira.site`, which the
administrator's `plan` covers.

## Testing

The core is tested on hand-written GitHub answers that follow the shapes the sandbox returned.
There is a case for every outcome, the applicability rule, the exact comparison of the Apps'
permissions and of the baseline, the expiry window, the model request on each runtime, the Jira
site over the same hand-written site as `jira-site`'s own tests, and the job each check runs in
([ADR-0017](../adr/0017-the-product-is-tested-at-its-deterministic-core.md)). The workflow
invariants admit the `gate` job and no other. The command and the workflow are proven live, by
hand: with an owner's token on the sandbox, with a token that cannot read the organization
(`check by hand`, never `ok`), on `corporate.yaml` (`not configured` throughout), and the
workflow on the sandbox, with the model request answered on the subscription.

## Portability

The catalog reads only the environment file and GitHub's API, so the corporate environment needs
no new check. A profile without Proxy reviewers, or with private repositories, runs only the
checks that concern it. On GitHub Enterprise Cloud the command reads `GITHUB_API_URL` like
every executor. The organization's plan check matters there, since private repositories need a
plan that enforces rulesets. Another runtime or engine changes only the model token the
environments must hold, which follows the same mapping as provisioning, and the CLI of the
model request. The Copilot path (`engine: copilot`) has never run: the first corporate Preflight
proves it, once `versions.copilot_cli` is set. A Jira token that may read the site's
configuration, such as a corporate service account's, turns `jira.site` into `ok` or `fail`.
