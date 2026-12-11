# Sandbox setup checklist

The settings of the sandbox that no product script applies: they belong to the organization,
to the home repository, to the Apps or to the subscription. Start-run and provisioning apply
the baseline of each new repository from `product.yaml`; everything here is set once, by hand
or with `gh`, and checked again after any change to the organization. The values that scripts
read are in `sandbox.yaml`, next to this file.

Each line gives the setting, its value and how to read it back. All of them were read back on
2026-12-07, except where a line says otherwise.

## Organization `aidlc-sandbox`

1. **Plan:** GitHub Free. Every Run repository is public, because Free enforces CODEOWNERS and
   rulesets only there. Check: `gh api orgs/aidlc-sandbox -q .plan.name` gives `free`.
2. **Teams:** one closed team per Role, with the slugs that `roles.<role>.team` in
   `sandbox.yaml` names; the developer is a member of each, except `functional-expert`.
   `product-steward` was added on 2026-12-11 and read back then. Check:
   `gh api orgs/aidlc-sandbox/teams -q '.[].slug'`, and per team
   `gh api orgs/aidlc-sandbox/teams/<slug>/members -q '.[].login'`.
3. **Proxy reviewer:** `aidlc-proxy-reviewer` is a member of the organization and the only
   member of `functional-expert`. Check:
   `gh api orgs/aidlc-sandbox/teams/functional-expert/members -q '.[].login'`.
4. **Actions policy:** Actions enabled for all repositories; allowed actions are GitHub-owned
   actions plus the patterns `anthropics/claude-code-action@*` and
   `actions/create-github-app-token@*`; actions must be pinned to a full SHA. Check:
   `gh api orgs/aidlc-sandbox/actions/permissions` and `.../permissions/selected-actions`.
   The Product does not use `anthropics/claude-code-action`; the pattern is left from the
   walking skeleton and can go.
5. **Workflow token:** read-only by default, and unable to approve pull requests. Check:
   `gh api orgs/aidlc-sandbox/actions/permissions/workflow` gives `read` and `false`.
6. **Fork pull requests:** workflows from every external contributor need approval. Check:
   `gh api orgs/aidlc-sandbox/actions/permissions/fork-pr-contributor-approval` gives
   `all_external_contributors`.
7. **Actions retention:** 90 days, the maximum for public repositories. Check:
   `gh api orgs/aidlc-sandbox/actions/permissions/artifact-and-log-retention`.
8. **Interaction limit:** `collaborators_only`, set on the organization. It lasts six months at
   most: it now expires on **2027-06-07** and has to be renewed before then with
   `gh api -X PUT orgs/aidlc-sandbox/interaction-limits -f limit=collaborators_only -f expiry=six_months`.
   It also covers the two per-repository settings that have no API: "Issues: collaborators
   only" and comments on individual commits. Check:
   `gh api orgs/aidlc-sandbox/interaction-limits`.
9. **Secrets:** no organization secret and no repository secret; every credential is an
   environment secret. Check: `gh api orgs/aidlc-sandbox/actions/secrets -q .total_count`
   gives `0`.

## GitHub Apps

10. **Agent App** `aidlc-sandbox-agent`, installed on all repositories: Contents, Issues and
    Pull requests write, Actions and Metadata read, organization Members read; never Workflows
    or Administration. Actions read is for the Retrospective's transcripts, accepted on
    2026-12-11. Check:
    `gh api orgs/aidlc-sandbox/installations -q '.installations[] | {app_slug, permissions}'`.
    A new permission is accepted on the organization's installation, which needs sudo mode.
11. **Provisioning App** `aidlc-sandbox-provisioning`, installed on all repositories:
    Repository creation, Administration, Contents, Environments and Workflows write, Members
    read. Same check. Its installation still has Secrets write, which it should not need;
    it is removed once provisioning has run without it.

## Home repository `aidlc-sandbox/aidlc`

12. **Environment selection:** the repository variable `AIDLC_ENVIRONMENT` is `sandbox`. Check:
    `gh api repos/aidlc-sandbox/aidlc/actions/variables`. Set on 2026-12-07.
13. **Environments:** `agent` (the Claude token and the agent App's credentials),
    `provisioning` (the same, plus the provisioning App's credentials) and `jira` (the scripts'
    Jira token `JIRA_API_TOKEN` and its account's email `JIRA_EMAIL`, deployment branch `main`
    only; added on 2026-12-09 for the `review` workflow) and `gate` (the Proxy reviewer's
    token `PROXY_REVIEWER_TOKEN`, from the [Jira checklist](jira-checklist.md), and the same
    `JIRA_API_TOKEN` and `JIRA_EMAIL`, deployment branch `main` only; added on 2026-12-09 for
    the `record` job of `review`). `ANTHROPIC_API_KEY` is in no environment until
    the `gh-aw` proof run. Check:
    `gh api repos/aidlc-sandbox/aidlc/environments/<name>/secrets -q '.secrets[].name'`.

## Claude subscription

14. **Usage credits:** off, so that a Run that reaches the usage limit fails instead of
    spending. There is no API: check by hand in claude.ai, Settings, Usage. Last checked and
    turned off on 2026-12-07.

## Portability

In the corporate environment the organization already exists under GitHub Enterprise Cloud
and its repositories are private: the plan, the interaction limit and the fork approval lines
fall away, and retention follows company policy. The Actions policy, the read-only workflow
token, the two Apps and environment-only secrets carry over. The corporate environment file
gets its own checklist next to it, written when its values are known.
