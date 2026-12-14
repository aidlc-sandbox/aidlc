# Sandbox setup checklist

The settings of the sandbox that no product script applies: they belong to the organization,
to the home repository, to the Apps or to the subscription. Start-run and provisioning apply
the baseline of each new repository from `product.yaml`; everything here is set once, by hand
or with `gh`, and checked again after any change to the organization. The values that scripts
read are in `sandbox.yaml`, next to this file.

Each line gives the setting and its value, and names the check of the Preflight
([`preflight.ts`](../../scripts/preflight.ts)) that reads it back:
`node product/scripts/preflight.ts --check <id>` with an owner's token,
or the `preflight` workflow for a check that reads with a home environment's secret. A manual
command is left only where the check is `check by hand`.

## Organization `aidlc-sandbox`

1. **Plan:** GitHub Free. Every Run repository is public, because Free enforces CODEOWNERS and
   rulesets only there. Check: preflight `github.organization`.
   **Visibility:** a sandbox repository is public when the Product needs its rulesets or its
   environments, which Free gives only to public repositories; one that needs neither may be
   private. The Reference repository is private from 2026-12-14, for the proof of the private
   reads (wave-0 tickets 12 and 14), with its two rulesets kept, and public again after ticket
   14. Check by hand: `gh repo view aidlc-sandbox/reference --json visibility`.
2. **Teams:** one closed team per Role, with the slugs that `roles.<role>.team` in
   `sandbox.yaml` names; the developer is a member of each, except `functional-expert`.
   `product-steward` was added on 2026-12-11. Check: preflight `github.teams`; the
   developer's membership, which only the sandbox needs, by hand:
   `gh api orgs/aidlc-sandbox/teams/<slug>/members -q '.[].login'`.
3. **Proxy reviewer:** `aidlc-proxy-reviewer` is a member of the organization and the only
   member of `functional-expert`. Check: preflight `github.proxy-reviewers`.
4. **Actions policy:** Actions enabled for all repositories; allowed actions are GitHub-owned
   actions plus the patterns `anthropics/claude-code-action@*` and
   `actions/create-github-app-token@*`; actions must be pinned to a full SHA. Check: preflight
   `github.actions-policy`.
   The Product does not use `anthropics/claude-code-action`; the pattern is left from the
   walking skeleton and can go.
5. **Workflow token:** read-only by default, and unable to approve pull requests. Check:
   preflight `github.workflow-token`.
6. **Fork pull requests:** workflows from every external contributor need approval. Check:
   preflight `github.fork-approval`.
7. **Actions retention:** 90 days, the maximum for public repositories. Check: preflight
   `github.actions-retention`.
8. **Interaction limit:** `collaborators_only`, set on the organization. It lasts six months at
   most: it now expires on **2027-06-07** and has to be renewed before then with
   `gh api -X PUT orgs/aidlc-sandbox/interaction-limits -f limit=collaborators_only -f expiry=six_months`.
   It also covers the two per-repository settings that have no API: "Issues: collaborators
   only" and comments on individual commits. Check: preflight `github.interaction-limit`,
   which fails 30 days before the expiry.
9. **Secrets:** no organization secret and no repository secret; every credential is an
   environment secret. Check: preflight `github.organization-secrets` and
   `home.repository-secrets`.

## GitHub Apps

10. **Agent App** `aidlc-sandbox-agent`, installed on all repositories: Contents, Issues and
    Pull requests write, Actions and Metadata read, organization Members read; never Workflows
    or Administration. Actions read is for the Retrospective's transcripts, accepted on
    2026-12-11. Check: preflight `github.agent-app`, which compares the permissions exactly.
    A new permission is accepted on the organization's installation, which needs sudo mode.
11. **Provisioning App** `aidlc-sandbox-provisioning`, installed on all repositories:
    Repository creation, Administration, Contents, Environments and Workflows write, Members
    read. Check: preflight `github.provisioning-app`. Secrets write was removed on
    2026-12-14: provisioning writes environment secrets, which Environments write grants.

## Home repository `aidlc-sandbox/aidlc`

12. **Environment selection:** the repository variable `AIDLC_ENVIRONMENT` is `sandbox`. Check:
    preflight `home.environment-variable`. Set on 2026-12-07.
13. **Environments:** `agent` (the Claude token and the agent App's credentials, deployment
    branches `main` and `refs/pull/*/merge`, the latter for `test`'s read of the Reference
    repository and for a draft pull request's probe),
    `provisioning` (the same, plus the provisioning App's credentials) and `jira` (the scripts'
    Jira token `JIRA_API_TOKEN` and its account's email `JIRA_EMAIL`, deployment branch `main`
    only; added on 2026-12-09 for the `review` workflow) and `gate` (the Proxy reviewer's
    token `PROXY_REVIEWER_TOKEN`, from the [Jira checklist](jira-checklist.md), and the same
    `JIRA_API_TOKEN` and `JIRA_EMAIL`, deployment branch `main` only; added on 2026-12-09 for
    the `record` job of `review`). `ANTHROPIC_API_KEY` is in no environment until
    the `gh-aw` proof run. Check: preflight `home.<name>-environment` (the names of the
    secrets and the branches), and with the workflow `home.agent-keys`,
    `home.provisioning-keys`, `engine.model-request` (one request per model alias),
    `gate.proxy-reviewer-token` and `gate.jira-token` (the secrets themselves).

## Claude subscription

14. **Usage credits:** off, so that a Run that reaches the usage limit fails instead of
    spending. Check: preflight `engine.usage-credits`, by hand, since there is no API:
    claude.ai, Settings, Usage. Turned off on 2026-12-07.

## Portability

In the corporate environment the organization already exists under GitHub Enterprise Cloud
and its repositories are private: the plan, the interaction limit and the fork approval lines
fall away, and retention follows company policy. The Actions policy, the read-only workflow
token, the two Apps and environment-only secrets carry over. The corporate environment file
gets its own checklist next to it, written when its values are known.
