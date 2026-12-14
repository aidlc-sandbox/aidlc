# The Preflight

The [Preflight](../../GLOSSARY.md) is the Product's only check of an environment. It reads the
live settings that the environment file and `product.yaml` require, and reports each one. Someone
starts it: an owner after a change, or the operator before the first Run. A Run never starts it,
and `start-run` does not run it. It does not repeat what [`test` and `npm run check`](testing.md)
already check in the home repository's content: the configuration's schemas, the `gh-aw` locks,
the Reference pin.

This page describes its core, its catalog and its command. The `preflight` workflow, the
Proxy reviewer token's own check, the model request and the Jira checks come with
[ticket 10](../../.scratch/wave-0-sandbox/issues/10-the-preflight-workflow-model-request-jira-and-proof.md).

```mermaid
flowchart LR
  files[/environment file and product.yaml/] --> core[Preflight core: the catalog]
  core -- "the GET paths it needs" --> command[command, caller's token]
  command -- "GitHub's answers" --> core
  core --> report[report: Markdown table or JSON]
```

## The check

The unit is a check, in the one catalog of
[`core/preflight.ts`](../../product/scripts/core/preflight.ts). There is no list per environment.
Each check has:

- **a stable id**, such as `github.workflow-token` or `gate.ruleset-stale-dismissal`;
- **one owner**, the person who fixes it: `organization-owner`, `operator` or `security`;
- **what it verifies**: a step of the [Adoption guide](../adoption/README.md) or a line of the
  sandbox's [setup checklist](../../product/config/environments/setup-checklist.md);
- **when it applies**, from the environment file. The interaction limit and the fork approval
  apply only where `github.new_repository_visibility` is `public`. The Proxy reviewers' checks and the `gate` environment
  apply only where a Role has holders in Jira. A check that does not apply is left out of the
  run.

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
  from the Run repositories (the Roadmap's Early check 7): a public home repository serves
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

A ruleset read without administration of the repository has no bypass actors, so
`runs.ruleset` is then `check by hand`.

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

## Testing

The core is tested on hand-written GitHub answers that follow the shapes the sandbox returned.
There is a case for every outcome, the applicability rule, the exact comparison of the Apps'
permissions and of the baseline, and the expiry window
([ADR-0017](../adr/0017-the-product-is-tested-at-its-deterministic-core.md)). The command is
proven live, by hand: with an owner's token on the sandbox, with a token that cannot read the
organization (`check by hand`, never `ok`), and on `corporate.yaml` (`not configured`
throughout).

## Portability

The catalog reads only the environment file and GitHub's API, so the corporate environment needs
no new check. A profile without Proxy reviewers, or with private repositories, runs only the
checks that concern it. On GitHub Enterprise Cloud the command reads `GITHUB_API_URL` like
every executor. The organization's plan check matters there, since private repositories need a
plan that enforces rulesets. Another runtime or engine changes only the model token the
environments must hold, which follows the same mapping as provisioning.
