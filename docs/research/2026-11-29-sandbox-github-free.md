# Research: a private single-person sandbox on GitHub Free (2026-11-29)

A research agent gathered these findings on 2026-11-29 from official GitHub and Anthropic docs.
Claims marked **unverified** were not confirmed against a primary source. GitHub plans and
Copilot features change fast, so re-check them before relying on them.

## Verdict

- **A GitHub Free personal account with a private repo cannot exercise the PR-review gate.**
  - On Free (personal or org), these are available only in **public** repos: CODEOWNERS,
    protected branches and rulesets.
  - On a Free private repo, nothing blocks a merge.
- **The cheapest setup that enforces CODEOWNERS and rulesets on a private repo is GitHub Pro**
  (personal account).
  - It has no teams, no team-based reviewer rule, no bypass lists and no push restrictions.
  - Its price is **unverified**, because github.com/pricing no longer lists Pro.
- **The cheapest setup that mirrors the GHEC model is a free org upgraded to GitHub Team**, at
  $4 per user per month (one seat).
  - It has teams, team CODEOWNERS, the "required reviewers" ruleset rule, bypass lists and push
    restrictions.
  - A merge queue on a private repo still requires GHEC.
- **A free org with a public repo has the full gate mechanics at $0**, merge queue included, but
  the content is public.

## 1. Gate enforcement on private repos, by plan

Primary sources:
- https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners
- https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches
- https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets
- https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets
- https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue

| Private repo feature | Free personal | Free org | Pro (personal) | Team (org) | GHEC |
| --- | --- | --- | --- | --- | --- |
| CODEOWNERS and "require review from code owners" | No | No | Yes (users only) | Yes | Yes |
| Classic branch protection | No | No | Yes | Yes | Yes |
| Repository rulesets | No | No | Yes | Yes | Yes |
| Required approval count (1–10) | No | No | Yes | Yes | Yes |
| Ruleset "required reviewers" (specific teams) | No | No | No (user-owned repos have no teams) | Yes | Yes |
| Push restriction (classic "restrict who can push") | No | No | No (org repos only) | Yes | Yes |
| Push rulesets | No | No | No | Yes | Yes |
| Ruleset bypass list (actors) | No | No | No (org repos only) | Yes | Yes |
| Org-level rulesets | n/a | No | n/a | Yes (see note) | Yes |
| Merge queue | No | No | No | No | Yes |
| Environment required reviewers | No | No | No | No | Yes |

### Code owners
- "You can define code owners in public repositories with GitHub Free and GitHub Free for
  organizations, and in public and private repositories with GitHub Pro, GitHub Team, GitHub
  Enterprise Cloud" (about-code-owners).

### Protected branches and push restrictions
- Protected branches have the same availability statement as code owners
  (about-protected-branches).
- Branch push restrictions apply only in public repos of a Free org, "and in all repositories owned
  by an organization using GitHub Team or GitHub Enterprise Cloud". There are none on personal
  repos.
- "Actors may only be added to bypass lists when the repository belongs to an organization."

### Rulesets
- "Rulesets are available in public repositories with GitHub Free and GitHub Free for
  organizations, and in public and private repositories with GitHub Pro, GitHub Team, and GitHub
  Enterprise Cloud" (about-rulesets).
- "Push rulesets are available for the GitHub Team plan in internal and private repositories".
- Required approvals: "You can require approving reviews from people with write permissions in the
  repository or from a designated code owner" (available-rules-for-rulesets).

### Required reviewers rule
- Requires review "from specific teams when a pull request changes certain files or directories".
  You can name up to 15 teams, with 0–10 approvals each.
- "This rule is not available on user-owned repositories as they do not contain teams"
  (available-rules-for-rulesets).
- It is GA since 2026-02-17:
  https://github.blog/changelog/2026-02-17-required-reviewer-rule-is-now-generally-available/

### Org-level rulesets
- They have been available on Team since 2025-06-16:
  https://github.blog/changelog/2025-06-16-organization-rulesets-now-available-for-github-team-plans/
- The about-rulesets page still says "For organizations on the GitHub Enterprise plan". The docs
  conflict, so treat Team support as **unverified** until tested.

### Merge queue
- "Pull request merge queues are available in any public repository owned by an organization, or
  in private repositories owned by organizations using GitHub Enterprise Cloud"
  (managing-a-merge-queue).

### Environment required reviewers
- On Free, Pro and Team, "required reviewers are only available for public repositories".
- https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments

### Ruleset enforcement and admins
- Rulesets have the statuses Active and Disabled. Classic protection exempts admins unless you set
  "Do not allow bypassing the above settings" (about-protected-branches).
- Ruleset bypass is granted only to actors in the bypass list (creating-rulesets-for-a-repository).
- **Unverified:** whether a personal-repo owner on Pro can bypass a ruleset that has an empty bypass
  list. Test it.

### Copilot pull requests
- Rulesets now default to "Require an additional approval for unattributed Copilot pull requests"
  (public preview). This adds +1 approval when Copilot opens a PR under its own app identity
  (available-rules-for-rulesets).

### Prices (https://github.com/pricing)
- Free: $0.
- Team: $4 per user per month.
- Enterprise: $21 per user per month.
- The pricing page lists Code owners and Repository rules as "Public repositories" for Free.
- **Unverified:** the GitHub Pro price. The pricing page no longer shows it, and docs say only that
  it is a fixed monthly cost
  (https://docs.github.com/en/billing/managing-the-plan-for-your-github-account/about-billing-for-plans).

### Does a public repo change the answer on Free?
- Yes. On a public repo, Free personal accounts and Free orgs get protected branches, rulesets and
  CODEOWNERS (statements above).
- A Free org also gets a merge queue and environment required reviewers.
- Standard runners are free in public repos:
  https://docs.github.com/en/billing/concepts/product-billing/github-actions

## 2. Enterprise Cloud trial

Source: https://docs.github.com/en/enterprise-cloud@latest/admin/overview/setting-up-a-trial-of-github-enterprise-cloud

### Terms and what is included
- 30 days, with no payment method required.
- Includes "Access to **most** GitHub Enterprise Cloud features" and an enterprise account.
- Up to 50 licenses, and up to three new orgs (or transfer existing ones).
- Secret Protection and Code Security on GitHub.com trials.
- Up to 3,000 minutes of standard hosted runners. The paid plan's 50,000 minutes do not apply.

### Not included
- The list: Codespaces, **GitHub Copilot**, Sponsors, paid Marketplace apps, GitHub Connect, Git
  LFS, and increased Actions concurrency and larger runners.
- For a Copilot trial, contact Sales.

### Conflict on Copilot
- github.com/pricing advertises a "single risk-free trial that includes GitHub Enterprise, Copilot,
  and Advanced Security".
- The docs say Copilot is excluded. **Unverified** which one applies today.

### Rulesets and CODEOWNERS during the trial
- Covered by "most features" but not listed explicitly. **Unverified**, though expected.

### Restrictions on transferring orgs in
- Not possible for an EMU trial.
- Not possible for orgs that have Marketplace apps.
- Orgs created in the trial cannot leave the enterprise until purchase.

### At expiry
- Orgs that were transferred in revert to their previous plans and settings.
- Orgs created during the trial stay accessible "in a downgraded state" so you can upgrade or move
  assets.
- Trial accounts are deleted 90 days after the trial ends if not converted.
- Cancelling removes access to the orgs created in the trial.

## 3. One human playing several roles

### Teams in CODEOWNERS
- Teams use the `@org/team-name` form, so they need an org. A team "must be visible and it must
  have write permissions" (about-code-owners).
- Teams exist on a Free org, but code owners on a Free org are definable only in public repos
  (section 1).
- For a private repo with team CODEOWNERS, the cheapest option is Team.

### One approval, many owners
- "When reviews from code owners are required, an approval from *any* of the owners is sufficient"
  (about-code-owners).
- So one person who is an owner of, or a member of an owning team for, every touched path
  satisfies the code-owner requirement with one approval.
- **Unverified:** the docs do not spell out the multi-file, multi-team case. Test it.

### One approval, several required teams
- **Unverified:** whether one approval from a person who is in several teams named by the ruleset
  "required reviewers" rule counts for each team. The docs say only that the approval must come
  from a member of a team with write access. Test it.

### Self-approval
- "Pull request authors cannot approve their own pull requests."
- Nor can you approve a Copilot PR "if it was you who assigned Copilot to the issue"
  (https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/approving-a-pull-request-with-required-reviews).
- Consequences for a single-human sandbox:
  - The agent must author PRs under its own identity: `github-actions[bot]` via `GITHUB_TOKEN`, or
    a GitHub App installation token. Then the owner is not the author and can approve.
  - If the agent opens PRs or pushes with the owner's PAT, the owner is the author or last pusher
    and cannot satisfy the gate. "Require approval of the most recent reviewable push" requires
    someone other than the last pusher.
  - Copilot cloud agent tasks assigned by the only human cannot be approved by that human.

### Whose approval counts
- Approvals count only from "reviewers with write permissions" (about-protected-branches).
- On a personal repo, collaborators always have write access in a private repo
  (https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/repository-access-and-collaboration/permission-levels-for-a-personal-account-repository).

### "Allow GitHub Actions to create and approve pull requests"
- It controls "whether `GITHUB_TOKEN` can create and approve pull requests".
- It is off by default for new personal repos and new orgs; org repos inherit it.
- https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository
- https://docs.github.com/en/organizations/managing-organization-settings/disabling-or-limiting-github-actions-for-your-organization
- Turn it on if the agent opens PRs with `GITHUB_TOKEN`. Approving stays human.
- The 2022 changelog says Actions reviews count toward required approvals unless disabled, which
  is why the setting exists:
  https://github.blog/changelog/2022-01-14-github-actions-prevent-github-actions-from-approving-pull-requests
- **Unverified:** whether a GitHub App's or `github-actions[bot]`'s approval counts today.
  Community reports conflict.

### Simulating distinct role identities
- GitHub ToS:
  - A person "may not have more than one free Account".
  - A person may keep "no more than one free machine account in addition to your free Personal
    Account". It "is used exclusively for performing automated tasks"
    (https://docs.github.com/en/site-policy/github-terms/github-terms-of-service).
- So extra free accounts posing as human reviewers are not allowed. A machine account may be the
  agent identity, not a reviewer.
- Compliant options:
  - Real colleagues' own accounts as collaborators or org members.
  - A GitHub App as the agent identity, free to create.
- **Unverified:** whether a second *paid* personal account is allowed. The ToS limits only *free*
  accounts.

## 4. Orchestration triggers on Free

Source: https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows

### Events
- The events page has no plan gating. Actions runs in private repos on every plan within the
  included compute (see the billing page in "Minutes, storage and limits" below).
- `pull_request` with `closed` and `if: github.event.pull_request.merged == true` is the documented
  "run when merged" pattern.
  - Workflows do not run on `pull_request` if the PR has a merge conflict.
- `pull_request_review` has the types `submitted`, `edited` and `dismissed`. Approval is detected
  with `github.event.review.state`.
- `pull_request_review_comment` has the types `created`, `edited` and `deleted`. These are diff
  comments.
- `issue_comment` covers issue and PR conversation comments. It runs only from a workflow on the
  default branch.
- `workflow_dispatch` and `repository_dispatch` run only if the workflow file is on the default
  branch.

### The `GITHUB_TOKEN` rule
- Source: https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow
- "events triggered by the `GITHUB_TOKEN` will not create a new workflow run". The exceptions:
  - "`workflow_dispatch` and `repository_dispatch` events always create workflow runs."
  - `pull_request` `opened`, `synchronize` and `reopened` caused by `GITHUB_TOKEN` create runs in an
    **approval-required** state. A user with write access clicks "Approve workflows to run".
  - Other types, such as `labeled`, `edited` and `closed`, create no runs.
- Workaround: "use a GitHub App installation access token or a personal access token instead of
  `GITHUB_TOKEN`". This also removes the approval prompt.
- Practical effect: a human's merge, review or comment triggers workflows normally. Only actions
  the agent takes with `GITHUB_TOKEN` are suppressed.

### Minutes, storage and limits
- Included compute is now dollars, not minutes:
  https://docs.github.com/en/billing/concepts/product-billing/github-actions

| Plan | Included compute (private repos) | Artifact storage |
| --- | --- | --- |
| Free | $12 per month (about 2,000 Linux 2-core minutes at $0.006 per minute) | 500 MB |
| Pro | $18 per month (about 3,000 minutes) | 1 GB |
| Free org | $12 per month | 500 MB |
| Team | $18 per month | 2 GB |
| GHEC | $300 per month ("covers 50,000 minutes") | 50 GB |

- Cache storage is 10 GB per repo on every plan.
- The minutes in brackets are this agent's arithmetic, apart from the GHEC figure. github.com/pricing
  still says 2,000 and 3,000 minutes.
- Concurrent jobs on standard hosted runners: Free 20, Pro 40, Team 60, Enterprise 500.
- Time limits:
  - Hosted job: 6 hours.
  - Self-hosted job: 5 days.
  - Workflow run: 35 days.
  - Queue: 24 hours.
- `GITHUB_TOKEN` API limit: 1,000 requests per hour per repo, or 15,000 on GHEC.
- https://docs.github.com/en/actions/reference/limits

## 5. Copilot on a personal account

Source: https://docs.github.com/en/copilot/get-started/plans

### Individual plans
| Plan | Price | Monthly AI credits | Notes |
| --- | --- | --- | --- |
| Copilot Free | $0 | An allowance | "Auto model selection only" |
| Copilot Student | $0 | An allowance | Verified students |
| Copilot Pro | $10 | 1,000 base + 500 flex | |
| Copilot Pro+ | $39 | 3,900 base + 3,100 flex | |
| Copilot Max | $100 | 10,000 base + 10,000 flex | |

- Org plans: Business $19, Enterprise $39.
- New "Copilot access": $0 seat for GHEC-licensed users, or $10 as Standalone, with metered usage.
  - https://docs.github.com/en/enterprise-cloud@latest/copilot/get-started/whats-changing-with-github-enterprise-and-copilot

### Copilot CLI and headless mode
- "All plans include Copilot CLI." Run headless with `copilot -p PROMPT ... --no-ask-user`:
  https://docs.github.com/en/copilot/how-tos/copilot-cli/automate-copilot-cli/automate-with-actions
- In Actions, authenticate in one of two ways:
  - A fine-grained PAT with "Copilot Requests". Classic PATs are not supported.
  - `GITHUB_TOKEN` with `permissions: copilot-requests: write`. In a **personally-owned repository
    usage is billed to the repository owner's Copilot seat**.
- https://docs.github.com/en/copilot/how-tos/copilot-cli/set-up-copilot-cli/authenticate-copilot-cli
- https://docs.github.com/en/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/copilot-cli-in-github-actions
- GitHub recommends GitHub Agentic Workflows (`github/gh-aw`) over calling `copilot` directly.

### Custom agents
- Supported in the CLI, the cloud agent and IDEs. Profiles exist at repo, org and enterprise level,
  plus personal profiles in the CLI.
  - https://docs.github.com/en/copilot/concepts/customizations/custom-agents
- **Unverified:** whether they are plan-gated on Copilot Free. No gate is documented.

### Agent Skills
- Supported in the CLI and in the cloud agent and code review.
  - https://docs.github.com/en/copilot/concepts/customizations/agent-skills
- In the cloud agent they need a paid plan, as the cloud agent does.

### Cloud agent
- "Copilot cloud agent is available for all paid Copilot plans … in all repositories stored on
  GitHub, except repositories owned by managed user accounts".
  - https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/create-custom-agents
- Copilot Free has no "Copilot in the cloud". Since 2026-10-28, a new "Copilot in the cloud"
  experience is replacing cloud agent plus chat for paid plans:
  https://docs.github.com/en/copilot/concepts/copilot-surfaces/copilot-on-github

### BYOK in the CLI
- Provider types: `openai` (the default, which also covers OpenAI-compatible services such as
  Ollama, vLLM and Foundry Local), `azure` and `anthropic`.
  - https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-llm-models
- Credentials: an API key, or `bearerToken` "to authenticate with a bearer token instead of an API
  key".
- "GitHub authentication is not required if you use your own LLM provider API keys (BYOK)", so BYOK
  is not tied to a Copilot plan.
  - Without GitHub auth you lose `/delegate`, the GitHub MCP server and code search
    (authenticate-copilot-cli).

### Claude Pro/Max OAuth token
- **Not usable.** Anthropic says OAuth for Free, Pro, Max and Ultra "is designed to support ordinary
  use of Claude Code and other native Anthropic applications".
- Anthropic does not permit third parties "to route requests through Free, Pro, Max, or Ultra plan
  credentials".
- Developers should use API keys from Claude Console or a cloud provider:
  https://code.claude.com/docs/en/legal-and-compliance
- The `bearerToken` field technically accepts a token, but using a subscription OAuth token there
  would breach those terms.

## 6. Portability to Enterprise Cloud

### Repository transfer
- Supported from a personal account to an org.
- What travels: issues, PRs, wiki and stars move. "webhooks, services, secrets, or deploy keys …
  remain associated".
- The org's default permissions then apply.
- Transferring a private repo to a Free account loses protected branches.
- https://docs.github.com/en/repositories/creating-and-managing-repositories/transferring-a-repository
- **Unverified:** whether repo rulesets and Actions settings carry over on transfer. The doc does
  not list them. Rulesets can be exported and imported as JSON:
  https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/managing-rulesets-for-a-repository

### GitHub Enterprise Importer (GEI)
- GEI is needed for EMU or cross-enterprise moves.
- Not migrated:
  - "Repositories owned by user accounts".
  - "Rulesets".
  - Actions secrets, variables and environments.
  - Teams and repo access.
  - GitHub Apps.
- Branch protections are migrated, but their bypass and exception lists are not.
- Team references in `CODEOWNERS` are not rewritten.
- https://docs.github.com/en/migrations/using-github-enterprise-importer/migrating-between-github-products/about-migrations-between-github-products

### Enterprise Managed Users
- Managed users cannot collaborate outside the enterprise.
- They cannot use Copilot Free or Pro.
- The cloud agent is not available in their personal repos.
- https://docs.github.com/en/enterprise-cloud@latest/admin/managing-iam/understanding-iam-for-enterprises/abilities-and-restrictions-of-managed-user-accounts
- So the realistic path is to stage in an org, then use GEI or a fresh push. Recreate rulesets,
  teams, secrets and the App.

### Team CODEOWNERS
- `@org/team` contains the org slug, so the CODEOWNERS file must be edited when the org changes.
- Required-reviewer rules must be re-pointed at the new teams.

### Org- and enterprise-level rulesets
- These do not exist on a personal account. Design them as JSON and import them.
- Enterprise rulesets are GHEC only:
  https://github.blog/changelog/2025-03-24-enterprise-custom-properties-enterprise-rulesets-and-pull-request-merge-method-rule-are-all-now-generally-available

### Org-level custom agents
- Org agents go in the org's `.github` or `.github-private` repo. Enterprise agents go in
  `.github-private` of a designated org.
- Repo-level agents override org-level ones, which override enterprise-level ones.
  - https://docs.github.com/en/copilot/reference/custom-agents-configuration
- A personal account can only test repo-level agents.
- **Unverified:** the plan requirement for org-level agents.

### Audit log
- Free and Team orgs have an audit log. The audit log API is GHEC only (github.com/pricing).
- Personal accounts have only a security log.
- **Unverified:** the detail of the security log.

### Actions policies
- Org repos inherit `GITHUB_TOKEN` defaults and the "create and approve PRs" setting from the org.
  An enterprise can restrict both (managing-github-actions-settings-for-a-repository).

### OIDC
- The `sub` claim contains `OWNER/REPO`.
- Repos created after 2026-07-15 use an immutable format that also embeds owner and repo IDs, for
  example `repo:octo-org@123456/octo-repo@456789:...`.
- Cloud trust policies, such as AWS IAM roles, must be updated after any move.
- https://docs.github.com/en/actions/reference/security/oidc

### Copilot CLI billing
- With `GITHUB_TOKEN` in an org repo, usage is billed to the org. This needs the policy "Allow use
  of Copilot CLI billed to the organization".
- In a personal repo it is billed to the owner's seat (copilot-cli-in-github-actions).

### Top portability risks
- Rulesets, secrets, teams and Apps must be recreated.
- `CODEOWNERS` team slugs must be rewritten.
- OIDC trust must be rebound.
- Merge queue and environment reviewers are untestable before GHEC.
- The "+1 approval for unattributed Copilot PRs" default may change approval counts.

## Options for the sandbox

| Setup | Cost | Fidelity |
| --- | --- | --- |
| Free personal, private repo | $0 | None. Nothing is enforced. |
| Free org, public repo | $0 | Full gate mechanics including merge queue, but the content is public |
| Pro personal, private repo | Pro price (**unverified**) | CODEOWNERS (users), rulesets, approvals. No teams, bypass or push restrictions |
| Free org + Team (1 seat), private repo | $4 per month | Teams, team CODEOWNERS, required-reviewers rule, bypass and push restrictions. No merge queue |
| GHEC trial | $0 for 30 days | Close to production. Copilot is excluded per the docs. 3,000 minutes |

- In every option, the agent must act as a GitHub App (or `github-actions[bot]`) so that the single
  human can approve.
