# Research: safe agent triggering in a public repository (2026-11-29)

A research agent gathered these findings on 2026-11-29 from GitHub Docs, the GitHub changelog,
GitHub Security Lab, `anthropics/claude-code-action` at tag `v1.0.290`
(commit `4411a9e9b0283becf4b924f7bce360fd7756c78c`) and code.claude.com. Claims marked
**unverified** were not confirmed against a primary source. Claims marked **inference** are this
agent's reading of the sources, not something a source states. Several controls below are new in
2026 and some are in preview, so re-check them before relying on them.

It builds on `2026-11-29-sandbox-github-free.md` (plan gating, `GITHUB_TOKEN` trigger rules,
environment reviewers on public repos) and section 7 of `2026-11-29-sandbox-claude-subscription.md`
(identity options, the action's triggers). Those facts are not repeated here.

## 0. Verdict

- **A public repo can be made safe enough for a one-person sandbox on synthetic inputs.** Four
  layers stop strangers:
  - GitHub settings stop strangers from opening issues and PRs.
  - Temporary interaction limits stop their comments.
  - Fork PR runs get no secrets.
  - Every agent workflow gates on the actor, and so does the action itself.
- **What cannot be configured away:**
  - Everything the agents write is public.
  - Run logs are readable by any signed-in user until retention deletes them.
  - The interaction limit expires after at most 6 months.
  - The App token sits in the model's shell environment.
  - The subscription token is a one-year credential that the model's process holds.
- **The settings that matter most**, in order:
  - Pull requests and issues set to "Collaborators only".
  - An org-wide "Limit to repository collaborators" interaction limit.
  - An `if:` guard on the developer's login in every agent workflow.
  - `CLAUDE_CODE_OAUTH_TOKEN` stored only as an environment secret.
  - A custom GitHub App without the Workflows permission.
  - `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1`.
  - `WebFetch` and `WebSearch` denied.
  - `show_full_output` off, and no debug re-runs.
  - Log retention set to a few days.

## 1. Which events run with secrets

Source for the ref and fork rules: https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows

| Event | Workflow file and `GITHUB_REF` | Stranger can fire it? | Secrets and token when a stranger fires it |
| --- | --- | --- | --- |
| `pull_request` (and `_review`, `_review_comment`) from a fork | PR merge commit, `refs/pull/N/merge` | Yes, by opening a fork PR (unless PR creation is restricted) | No secrets except `GITHUB_TOKEN`, which is read-only. Approval rules apply |
| `pull_request_target` | Default branch | Yes, any fork PR | Base repo secrets and a read/write `GITHUB_TOKEN`. No approval gate |
| `issue_comment` | Default branch, and the file must be on the default branch | Yes, any comment on a public issue or PR | Full secrets, with default-branch code |
| `issues` | Default branch | Yes, opening or editing an issue | Full secrets |
| `workflow_dispatch` | Chosen branch or tag, and the file must be on the default branch | No: "Write access to the repository is required" | n/a |
| `repository_dispatch` | Default branch | No: needs a token with Contents write | n/a, but see 4.2 |
| `workflow_run` | Default branch | Indirectly: a fork PR's `pull_request` run completing triggers it | Secrets and write token "even if the previous workflow was not" |

- Fork rule: "With the exception of `GITHUB_TOKEN`, secrets are not passed to the runner when a
  workflow is triggered from a forked repository", and "The `GITHUB_TOKEN` has read-only
  permissions in pull requests from forked repositories" (events-that-trigger-workflows).
- `pull_request_target` "receives the base repository's `GITHUB_TOKEN` and access to repository
  and organization secrets". The workflow and any `actions/checkout` without `ref` come from the
  default branch.
  https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target
- Since 2025-12-08, `pull_request_target` always uses the default branch as its workflow source
  and as `GITHUB_REF`/`GITHUB_SHA`. Environment branch rules now evaluate the execution ref:
  `refs/pull/N/merge` for `pull_request*`, and the default branch for `pull_request_target`.
  https://github.blog/changelog/2025-11-07-actions-pull_request_target-and-environment-branch-protections-changes/
- `pull_request_target` runs "always run, regardless of approval settings".
  https://docs.github.com/en/organizations/managing-organization-settings/disabling-or-limiting-github-actions-for-your-organization
- Manual dispatch needs write access.
  https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow
- `POST /repos/{owner}/{repo}/dispatches` needs Contents write.
  https://docs.github.com/en/rest/authentication/permissions-required-for-github-apps

### Pwn request patterns
- A pwn request is a privileged event that checks out fork code and then runs it. Shapes:
  - `ref: ${{ github.event.pull_request.head.sha }}` or `refs/pull/N/merge` followed by a
    build, test or install step.
  - `repository:` set to the fork.
  - Fetching the PR with `git fetch`, `gh pr checkout` or a downloaded artifact.
  - Source: securely-using-pull_request_target (above).
- "Pwn requests are also not unique to `pull_request_target`." An `issue_comment` or
  `workflow_run` workflow that fetches and runs fork code is vulnerable in the same way.
  Artifacts read by `workflow_run` are untrusted data (same page).
- Security Lab: "Combining `pull_request_target` workflow trigger with an explicit checkout of an
  untrusted PR is a dangerous practice". Artifacts from untrusted PRs "are themselves untrusted".
  https://securitylab.github.com/resources/github-actions-preventing-pwn-requests/
- Script injection is the second classic pattern: `${{ github.event.issue.body }}` inside `run:`.
  GHSL-2025-093 is exactly this in a `claude-code-action` wrapper on the `issues` event, with
  `ANTHROPIC_API_KEY` exposed. The fix is an intermediate environment variable.
  - https://securitylab.github.com/advisories/GHSL-2025-093_PraisonAI/
  - https://docs.github.com/en/actions/reference/security/secure-use

### Platform defaults that changed in 2026
- `actions/checkout` v7 (GA 2026-06-18) refuses to fetch fork PR code in `pull_request_target`, and
  in `workflow_run` after `pull_request*`. The opt-out is `allow-unsafe-pr-checkout`.
  - The refusal was backported to floating major tags (`@v4` and newer) on 2026-07-20.
  - SHA-pinned versions do not get it until you upgrade them.
  - It does not cover `run:` blocks or `issue_comment`.
  - https://github.blog/changelog/2026-06-18-safer-pull_request_target-defaults-for-github-actions-checkout/
- "For public repositories without an applicable event policy, GitHub adds a default rule that
  disables `pull_request_target`." It is enforced on **2026-12-02**, after starting in evaluate
  mode.
  - https://github.blog/changelog/2026-09-17-workflow-execution-protections-in-github-actions-generally-available/
  - https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target

## 2. Repository and organization settings

### Fork PR workflow approval (public repos)
- Setting: **"Approval for running fork pull request workflows from contributors"**, under
  Settings → Actions → General, at repo or org level. Options:
  - "Require approval for first-time contributors who are new to GitHub"
  - "Require approval for first-time contributors"
  - "Require approval for all external contributors" ("All users that are not a member or owner
    of this repository and not a member of the organization")
  - Default: "all first-time contributors require approval".
- Warning: with the first two options, anyone who has had any commit or PR merged no longer needs
  approval. Both the PR author and the event's actor are checked.
  - https://docs.github.com/en/organizations/managing-organization-settings/disabling-or-limiting-github-actions-for-your-organization
  - https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository
- Approval happens under Files changed → "Awaiting approval" → "Approve workflows to run".
  Pending runs expire after 30 days.
  https://docs.github.com/en/actions/how-tos/manage-workflow-runs/approve-runs-from-forks
- Can fork PR workflows get secrets on a public repo? **No.** The "Send secrets to workflows from
  pull requests" and "Send write tokens…" options exist "only for private repositories"
  (managing-github-actions-settings-for-a-repository).

### Default `GITHUB_TOKEN` permissions
- New orgs default to "read access for the `contents` and `packages` scopes".
- New orgs default to "workflows are not allowed to create or approve pull requests".
- Org repos inherit both settings.
- Source: disabling-or-limiting-github-actions-for-your-organization (above).

### Restricting which actions run
- Under "Policies":
  - Disable Actions, allow all, or "Allow *OWNER*, and select non-*OWNER*, actions and reusable
    workflows".
  - The last option has sub-options "Allow actions created by GitHub", "Allow actions by
    Marketplace verified creators", and an allow/block list (up to 1,000 entries, `!` blocks a
    pattern).
  - **"Require actions to be pinned to a full-length commit SHA"** applies to every action,
    GitHub's own included.
  - Source: the org and repo Actions settings pages above.
- Workflow dependency lockfiles (`.github/workflows/actions.lock`, generated by `gh actions-lock`)
  pin transitive dependencies too. GitHub calls this "the strongest protection available".
  - https://docs.github.com/en/actions/concepts/security/workflow-dependency-lockfiles
  - https://docs.github.com/en/actions/reference/security/secure-use

### Actions policies: workflow execution protections (new, GA 2026-09-17)
- Settings → Actions → **Policies**, at repo, org or enterprise level. A policy has a status of
  Evaluate or Active.
  - **Actor rules**: "Only the allowed actors will be able to run the specified workflows". Actors
    are users, repo roles, Apps, Copilot and Dependabot.
  - **Event rules**: the allowed events.
  - Policies can target specific workflow files. Blocked runs "fail with an error".
  - https://docs.github.com/en/actions/how-tos/administer/control-workflow-execution
  - https://docs.github.com/en/actions/concepts/about-actions-policies
- **Unverified:** whether Actions policies are available to a free org. The docs show no plan box
  and no "Who can use this feature" statement. Check that Settings → Actions → Policies exists.
- **Unverified:** whether an actor rule judges the commenter on `issue_comment` and the PR author
  on fork PRs. Run it in Evaluate mode first and read Policy insights.

### Can forking a public repo be disabled?
- **No.** The forking policy covers only private repos: "You can allow or prevent the forking of a
  specific private repository owned by an organization."
  https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/managing-the-forking-policy-for-your-repository

### Who can open PRs and issues (permanent settings)
- **Pull requests:** Settings → General → Features → Pull requests → **"Collaborators only"**, or
  untick Pull requests to disable them.
  - In org repos, a collaborator has the write, maintain or admin role.
  - https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/disabling-pull-requests
  - Available on "all public and private repositories" since 2026-02-13.
  - "All pull requests can be seen and commented on", so this restricts creation, not comments.
  - https://github.blog/changelog/2026-02-13-new-repository-settings-for-configuring-pull-request-access/
- **Issues:** Features → Issues → **"Collaborators only"**, which in org repos also admits the
  triage role. It covers creating issues "from entry points" including Comments, Discussions,
  Projects and Copilot.
  - https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/disabling-issues
  - https://github.blog/changelog/2026-06-29-restrict-issue-creation-to-collaborators-only/
  - **Unverified:** whether non-collaborators can still comment on existing issues. The changelog
    covers only creation.
- **Commit comments:** "Allow comments on individual commits" (Settings → General → Commits) can
  be turned off.
  https://github.blog/changelog/2026-03-25-disable-comments-on-individual-commits/
- **Discussions:** off by default. Leave them off (Settings → General → Features).
  https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/enabling-or-disabling-github-discussions-for-a-repository

### Who can comment (temporary settings only)
- No permanent "collaborators-only comments" setting exists. No 2026 changelog entry adds one, so
  this is a negative finding.
- **Interaction limits** restrict "commenting, opening issues, creating pull requests, reacting
  with emojis, editing existing comments, and editing titles". There are three types:
  - "Limit to existing users"
  - "Limit to prior contributors"
  - **"Limit to repository collaborators"**, meaning users without write access
- Durations are **24 hours, 3 days, 1 week, 1 month or 6 months**, after which the limit lapses.
- Org level: Settings → Moderation → Interaction limits applies to all public repos in the org.
  - "Members of the organization are not affected."
  - While an org-wide limit is on, per-repo limits cannot be set.
  - https://docs.github.com/en/communities/moderating-comments-and-conversations/limiting-interactions-in-your-organization
- Repo level: Settings → Moderation options → Interaction limits.
  https://docs.github.com/en/communities/moderating-comments-and-conversations/limiting-interactions-in-your-repository
- **Pull request limits** (same page) cap concurrent open PRs per user without write access.
- **Locking a conversation** is permanent per thread: "only people with moderate or write access
  and repository owners and collaborators can add, hide, and delete comments".
  https://docs.github.com/en/communities/moderating-comments-and-conversations/locking-conversations
  - **Unverified:** whether a GitHub App installation token can comment on a locked thread, or
    under an interaction limit. Test this before relying on locking agent PRs.

## 3. The action's own protections (`claude-code-action` v1.0.290)

Source unless noted: https://github.com/anthropics/claude-code-action/blob/v1.0.290/docs/security.md

### Actor checks
- "The action can only be triggered by users with write access to the repository."
  - The check runs for issue, PR, comment and review events.
  - For `workflow_run`, both the workflow actor and the upstream run's actor are checked.
  - `workflow_dispatch`, `repository_dispatch` and `schedule` are **not** checked by the action.
- Bots are rejected unless they are listed in `allowed_bots`.
  - "Allowed bots are not checked for repository permissions." On a public repo with `'*'`,
    "any such App can invoke this action with a prompt it controls".
  - Prefer an explicit list.
- `allowed_non_write_users` bypasses the write check and is labelled "RISKY". It works only with
  `github_token`. It turns on the subprocess env scrub automatically. Never use it here.
- The official docs confirm both checks ("Write access", "Human actor").
  https://code.claude.com/docs/en/github-actions#who-can-trigger-runs

### Fork PRs
- `allow_fork_prs` defaults to `"false"`. The action "skips a pull request whose branch is in
  another repository". This covers every event that names the PR, including conversation
  comments, and `workflow_run` for a fork's run.
- It does not cover:
  - Other steps in the job.
  - Events that don't name a PR (`issues`, dispatch, schedule).
  - Commands Claude runs in a session.
  - Fork commits already pushed to your branches.
  - "**Text.** Issues and comments from outside contributors still reach Claude."
- `restrict_untrusted_prs` defaults to `"true"`. On PRs whose author lacks write access:
  - Package managers, test runners, interpreters and shells are denied.
  - Claude config (`.claude/`, `.mcp.json`, `CLAUDE.md`, `AGENTS.md`, …) is restored from the
    default branch.
  - "This is a list of common commands, not a sandbox."

### Content from non-collaborators in a thread
- The triggering user's write access "does not make someone else's text a request". Slash
  commands in another person's body do not run, but "Claude still reads the body".
- Comments and reviews that were created or edited after the trigger time are dropped. This blocks
  edit-after-trigger injection (`filterCommentsToTriggerTime`).
  https://github.com/anthropics/claude-code-action/blob/v1.0.290/src/github/data/fetcher.ts
- **`include_comments_by_actor`** allowlists whose comments reach the prompt. The source applies it
  to conversation comments, review bodies and inline review comments (fetcher.ts).
  `exclude_comments_by_actor` takes priority. Both default to empty, which includes everyone.
  https://github.com/anthropics/claude-code-action/blob/v1.0.290/action.yml
- The issue or PR body is not filtered by actor (**inference** from fetcher.ts). That is
  acceptable here only because strangers cannot create issues or PRs (section 2).
- Sanitizing: the action strips "HTML comments, invisible characters, markdown image alt text,
  hidden HTML attributes, and HTML entities, but new bypass techniques may emerge". It recommends
  reviewing raw external input before tagging Claude.

### Tool control
- Auto mode is the default and is "a review, not a boundary". "For a strict list of what Claude
  may run, use `--permission-mode acceptEdits` or `default`."
  https://github.com/anthropics/claude-code-action/blob/v1.0.290/docs/usage.md
- With a `prompt`, "Claude has no shell or GitHub API access until you grant the tools".
  https://code.claude.com/docs/en/github-actions
- `Bash(git:*)` and `Write` are flagged as broad rules that "weaken the protections" (security.md).
- `--disallowedTools "Bash(git push:*)"` in `claude_args` also covers the action's own push
  wrapper. "A deny rule in a settings file doesn't" (security.md).

### Are the tokens visible to the model's shell?
- **App or GitHub token: yes.**
  - "The token is still in Claude's environment" (security.md).
  - The env scrub "leaves `GITHUB_TOKEN`, `GH_TOKEN` … in place".
    https://code.claude.com/docs/en/env-vars
  - Without `allowed_bots`, the token is also written to `.git/config` (**inference** from the
    security.md note that it "stays out of `.git/config`" only when `allowed_bots` is set).
- **OAuth token: yes by default.**
  - The action passes `CLAUDE_CODE_OAUTH_TOKEN` in the step env.
    https://github.com/anthropics/claude-code-action/blob/v1.0.290/action.yml
  - Sandboxed and unsandboxed subprocesses inherit "any secrets in its environment".
    https://code.claude.com/docs/en/sandboxing
  - `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1` strips credentials from Bash, hooks and stdio MCP
    subprocesses by name or value shape. "The Claude Code process keeps the credentials for its own
    API calls." On Linux it also isolates the PID namespace, so `/proc` of host processes is not
    readable.
    https://code.claude.com/docs/en/env-vars
  - The action enables it only when `allowed_non_write_users` is set. Otherwise set it yourself in
    `env:` (action.yml line 318).
  - **Inference:** the scrub removes `CLAUDE_CODE_OAUTH_TOKEN`, because its name "looks like a
    credential". The docs do not list it. Verify with a test run (checklist step F2).
- The action revokes the token it minted itself at job end (`Revoke app token` step, action.yml).
  - A custom App token from `actions/create-github-app-token` "is revoked in the `post` step"
    unless `skip-token-revoke` is set.
  - It "expires after 1 hour".
  - Its scope can be narrowed with `permission-<name>` inputs.
  - https://github.com/actions/create-github-app-token

## 4. Prompt injection surface

### 4.1 What an injected instruction can reach (developer-triggered run, stranger text in the thread)
- **Anything the model's tools can do with the tokens in the job**, because text "can still steer
  Claude" (security.md).
- **App token (≤1 h, scope = App permissions):**
  - Push to branches. The push wrapper "can't update any other branch" than the PR's or the new
    branch.
  - Comment, open PRs, edit issues.
  - **Fire `repository_dispatch`** (Contents write) and so start any dispatch-triggered workflow,
    which the action does not actor-check (sections 1 and 3).
- **Workflow files: blocked** if the App lacks the **Workflows** permission. Editing
  `.github/workflows` requires it.
  - https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/choosing-permissions-for-a-github-app
  - https://docs.github.com/en/rest/authentication/permissions-required-for-github-apps
  - The official Claude App has Workflows read/write, plus Actions write, Administration read,
    Repository hooks write and more. It is all-or-nothing.
    https://code.claude.com/docs/en/github-actions#github-app-permissions
  - So use a custom App with Contents, Issues and Pull requests only.
- **Merging into `main`: blocked** by a ruleset that requires an approving review from the code
  owner. The developer is then the only possible approver
  (https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets).
- **Token exfiltration:**
  - GitHub-hosted runners have open egress. Only crypto-mining hosts are blocked in `/etc/hosts`
    (secure-use).
  - Claude Code's sandbox gives Bash "No direct route out" except allowed domains. But WebFetch,
    WebSearch, hooks and local MCP servers run outside it, and "`allowedDomains` doesn't limit
    WebFetch".
    https://code.claude.com/docs/en/sandboxing
  - Any posting tool, such as a PR comment, is itself an exfiltration channel. Masking applies to
    logs, not to comments.
- **CI secrets via agent-written code:**
  - A push by the App to a same-repo branch runs `pull_request` and `push` workflows with repo
    secrets. Forks get no secrets, but same-repo branches do.
  - So any repo-level secret is reachable by code the agent writes. Keep the OAuth token in an
    environment that only agent jobs reference (4.2).
  - security.md makes the same point about bot branches: "Runs there usually need no approval and
    can get secrets".

### 4.2 Documented mitigations and their availability
- **Restrict egress:**
  - Sandbox `network.allowedDomains` (empty by default).
  - `allowUnsandboxedCommands: false` closes the `dangerouslyDisableSandbox` retry.
  - `failIfUnavailable: true`.
  - `sandbox.credentials.envVars` with `deny` for `GH_TOKEN`/`GITHUB_TOKEN`.
  - On Linux it needs `bubblewrap` and `socat`. Ubuntu's AppArmor userns restriction can stop
    bubblewrap.
  - https://code.claude.com/docs/en/sandboxing
  - **Unverified:** that the sandbox starts on `ubuntu-latest` hosted runners, and that the
    action's git wrappers still push with `GH_TOKEN` denied. Test it.
- **Deny tools:** `--disallowedTools WebFetch,WebSearch`, plus deny rules for `curl`/`wget`
  ("To stop Claude from running them, add them to `permissions.deny`").
  https://code.claude.com/docs/en/security
- **Deny workflow edits:**
  - App without Workflows permission (above).
  - CODEOWNERS on `/.github/`: "add this directory to the code owners list, so that any proposed
    changes to these files will first require approval" (secure-use).
  - CODEOWNERS is enforced on Free public repos (sandbox-github-free research, section 1).
- **Environment-scoped secrets:**
  - Environments, environment secrets, required reviewers, wait timers, deployment branch rules
    and admin bypass are all available on **public repos in a free org**.
    - https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments
    - https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments
  - Environment secrets are "only available to workflow jobs that reference the environment", and
    only "after any configured rules … pass".
  - Required reviewers: up to 6. **"Prevent self-review"** is optional. Leave it off, because the
    developer is the only reviewer.
  - Deployment branch rules match `GITHUB_REF`:
    - `issue_comment` gives `main`.
    - `pull_request_review` gives `refs/pull/N/merge` (2025-11-07 changelog).
    - **Unverified:** that a `refs/pull/*/merge` pattern is accepted.
- **Short-lived tokens:**
  - Installation tokens last 1 h and are revoked in the post step (section 3).
  - `GITHUB_TOKEN` "expires when the job finishes" (6 h max on hosted runners).
    https://docs.github.com/en/actions/concepts/security/github_token
  - The Claude OAuth token cannot be short-lived. It is a "one-year OAuth token".
    https://code.claude.com/docs/en/authentication#generate-a-long-lived-token
- **Dispatch hygiene (inference):** don't use `repository_dispatch` as an agent trigger, or treat
  `client_payload` as untrusted data. Chain stages on the developer's merge (`pull_request`
  `closed`), where `github.actor` is the developer.
- **Revocation:** remove the token at claude.ai **Settings → Claude Code** (trash icon). "Log out of
  all sessions" also kills setup-tokens.
  https://support.claude.com/en/articles/10310342-how-do-i-log-out-of-all-active-sessions

## 5. Public exposure

- **Run logs, job summaries, artifacts:**
  - "You must be logged in to a GitHub account to view workflow run information, including for
    public repositories".
  - Viewing and downloading logs and artifacts needs read access, which every signed-in user has on
    a public repo.
  - Deleting logs needs write access.
  - https://docs.github.com/en/actions/how-tos/monitor-workflows/use-workflow-run-logs
- **The action's output:**
  - With `show_full_output: false` (the default), the log shows "Claude Code initialized", the
    model name, the SDK options without `env`, and a result summary: turns, duration, cost,
    `permission_denials_count` and `modelUsage`.
    https://github.com/anthropics/claude-code-action/blob/v1.0.290/base-action/src/run-claude-sdk.ts
  - Full output "is **automatically enabled** when … `ACTIONS_STEP_DEBUG` … is `true`". "These
    logs are publicly visible in GitHub Actions for public repositories!" (security.md).
  - `ACTIONS_STEP_DEBUG === "true"` turns it on.
    https://github.com/anthropics/claude-code-action/blob/v1.0.290/base-action/src/parse-sdk-options.ts
  - "anyone who has access to run a workflow can enable … step debug logging for a workflow
    re-run".
    https://docs.github.com/en/actions/how-tos/monitor-workflows/enable-debug-logging
  - **Unverified:** whether the re-run checkbox sets `ACTIONS_STEP_DEBUG` in the action's process
    env. Treat it as yes.
  - `display_report` (default `false`) would put Claude-authored text in the Step Summary (action.yml).
  - A session's writes to `GITHUB_STEP_SUMMARY` "are kept" (security.md).
- **Transcript:** `execution_file` (`$RUNNER_TEMP/claude-execution-output.json`) stays on the
  runner unless a step uploads it (subscription research, section 5). Do not upload it as an
  artifact on a public repo.
- **Everything the agent posts:** PR bodies, comments, commits and branch names are public. So are
  `claude/*` branches pushed to the repo.
- **Retention:**
  - Default 90 days.
  - "For public repositories: you can change this retention period to anywhere between 1 day or 90
    days", at repo or org level.
  - From 2026-10-01 the policy also applies to checks, runs and commit statuses.
  - Per artifact: `retention-days`.
  - https://docs.github.com/en/organizations/managing-organization-settings/configuring-the-retention-period-for-github-actions-artifacts-and-logs-in-your-organization
  - https://docs.github.com/en/actions/tutorials/store-and-share-data
- **Masking:**
  - "GitHub Actions automatically redacts the contents of all GitHub secrets that are printed to
    workflow logs", so a `CLAUDE_CODE_OAUTH_TOKEN` secret used in the job is masked in logs.
    https://docs.github.com/en/actions/concepts/security/secrets
  - "redaction is not guaranteed". Transformed values and structured data escape it, and only
    secrets "used within a job" are redacted. "If an unredacted secret is sent to a workflow run
    log, you should delete the log and rotate the secret" (secure-use).
  - Masking does not touch comments, PR bodies or commits (**inference**: redaction is described
    only for logs).
- **Secret scanning:**
  - It "runs automatically for free" on public repos.
    https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning
  - Push protection is available on public repos without Secret Protection. Custom patterns are
    not.
    https://docs.github.com/en/get-started/learning-about-github/about-github-advanced-security
  - Repo push protection "is disabled by default". User push protection is on by default.
    https://docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection
  - Anthropic patterns listed: Admin API Key, API Key, Service Account API Key, Session ID, User
    API Key. **Unverified:** whether any of them matches a `claude setup-token` OAuth token.
    https://docs.github.com/en/code-security/reference/secret-security/supported-secret-scanning-patterns

## 6. Hardening

- **`permissions:`:**
  - "If you specify the access for any of these permissions, all of those that are not specified
    are set to `none`".
  - `permissions: {}` disables all.
  - https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
  - Set `{}` at the top, then per job only what it uses. With a custom App token, the job's
    `GITHUB_TOKEN` needs little, typically `contents: read`.
  - `id-token: write` is needed only for the official-App OIDC path (subscription research,
    section 7).
- **Pin to SHAs:**
  - Pin to a full-length commit SHA, and verify it is "from the action's repository and not a
    repository fork" (secure-use).
  - The action pins its own nested `oven-sh/setup-bun` by SHA (action.yml line 203).
  - `v1.0.290` = `4411a9e9b0283becf4b924f7bce360fd7756c78c` (GitHub tags API, 2026-11-29).
  - SHA pinning forgoes the floating-tag backports (such as checkout v7 and the action's fork
    defaults), so pair it with Dependabot.
- **Dependabot for actions:**
  - `.github/dependabot.yml` with `package-ecosystem: "github-actions"`, `directory: "/"` and
    `schedule.interval`.
    https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/secure-your-dependencies/keeping-your-actions-up-to-date-with-dependabot
  - Dependabot PRs run as if from a fork (events-that-trigger-workflows), and the action rejects
    bots by default.
- **`concurrency`:** a group per issue or PR with `cancel-in-progress` stops stacked runs (workflow-syntax).
- **`if:` guards and pitfalls:**
  - `github.actor` is "the user that triggered the initial workflow run". On a re-run "this value
    may differ from `github.triggering_actor`", and re-runs "use the privileges of
    `github.actor`".
    https://docs.github.com/en/actions/reference/workflows-and-actions/contexts
  - Guard on both `github.actor` and `github.triggering_actor`.
  - `author_association` values include `CONTRIBUTOR`, meaning "previously committed", which says
    nothing about write access. `MEMBER` means org membership, also without write.
    https://docs.github.com/en/graphql/reference/issues
  - So compare exact logins, not associations.
  - Security Lab: for IssueOps, "Relying solely on actor checks … is ineffective" because of
    TOCTOU between comment and run. Pin the reviewed `head.sha`.
    https://securitylab.github.com/resources/github-actions-new-patterns-and-mitigations/
  - The TOCTOU attack needs a stranger-controlled head. Here that is excluded, because fork PRs are
    skipped and PR creation is collaborators-only.
  - Never interpolate `${{ github.event.* }}` text into `run:` (section 1).
- **Rulesets:**
  - On `main`: require a PR, require code owner review, block force pushes, restrict deletions.
  - On tags: restrict creations, updates and deletions.
  - https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets
  - Push rulesets with "Restrict file paths" are for "private or internal" repos only, so they
    can't block `.github/` pushes here. Use the App permission and CODEOWNERS instead.
- **Self-hosted runners:** never. They "should almost never be used for public repositories"
  (secure-use).

## 7. Not verified

- Whether Actions policies (actor and event rules) can be configured on a free org, and how actor
  rules treat `issue_comment` and fork PRs.
- Whether a GitHub App can comment on locked threads or under an interaction limit.
- Whether non-collaborators can comment on existing issues when issue creation is "Collaborators
  only". Interaction limits cover comments in any case.
- Whether `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1` removes `CLAUDE_CODE_OAUTH_TOKEN` (inference: yes).
- Whether the built-in Read tool can read `/proc/<pid>/environ` of the Claude process. It runs
  outside the sandbox. Mitigate with a `Read` deny rule for `/proc/**` and test.
- Whether the Bash sandbox runs on hosted Ubuntu runners alongside the action's git wrappers.
- Whether a debug re-run sets `ACTIONS_STEP_DEBUG` and so enables full output.
- Whether secret scanning detects Claude OAuth tokens.
- Whether environment deployment-branch patterns accept `refs/pull/*/merge`.

## 8. Provisioning checklist

Do the steps in order. `DEV` = the developer's login; `AGENT` = the custom App's slug (its bot is
`AGENT[bot]`).

### A. Organization (github.com → Your organizations → org → Settings)
1. **People:** keep the developer as the only owner and member, and invite no outside
   collaborators. Interaction limits and the "Require approval for all external contributors"
   option both exempt org members.
2. **Moderation → Interaction limits:** enable **"Limit to repository collaborators"** for **6
   months**. Put a renewal reminder in the calendar. Org members, including `DEV`, are not affected.
3. **Actions → General:**
   - Policies = **"Allow *ORG*, and select non-*ORG*, actions and reusable workflows"**. Tick "Allow
     actions created by GitHub". List `anthropics/claude-code-action@*` and
     `actions/create-github-app-token@*`.
   - Tick **"Require actions to be pinned to a full-length commit SHA"**.
   - Fork PR approval = **"Require approval for all external contributors"**.
   - Workflow permissions = **read `contents` and `packages`**. Untick **"Allow GitHub Actions to
     create and approve pull requests"**.
   - Save.
4. **Actions → General → artifact and log retention:** set it to a few days. The minimum is 1.
5. **Actions → Policies:** keep the default `pull_request_target` block (enforced 2026-12-02).
   - Optionally add a policy with an actor rule allowing only `DEV` (and `AGENT[bot]` if a chain
     needs it), targeting `.github/workflows/agent-*.yml`.
   - Start in **Evaluate** and read Policy insights before switching to **Active**.
   - Availability on a free org is unverified.

### B. Custom GitHub App (org → Settings → Developer settings → GitHub Apps → New)
1. Use the manifest flow in the action's `docs/setup.md`, or create the App by hand.
2. Repository permissions: **Contents RW, Issues RW, Pull requests RW, Metadata R**. Do **not**
   grant Workflows, Actions, Administration or Repository hooks.
3. Webhook: inactive. Installable "Only on this account". Install on this one repo only.
4. Generate a private key and note the Client ID.

### C. Repository (repo → Settings)
1. **General → Features:**
   - Issues → **Collaborators only**.
   - Pull requests → **Collaborators only**.
   - Discussions unticked.
   - Under **Commits**, untick **"Allow comments on individual commits"**.
2. **Moderation options → Interaction limits:** nothing to set here, because the org-wide limit
   (A2) blocks per-repo limits. If you ever turn A2 off, set the repo-level "Limit to repository
   collaborators" instead.
3. **Actions → General:** confirm the repo inherits A3. Set retention as in A4.
4. **Rules → Rulesets → New branch ruleset** "main":
   - Target the default branch. Status Active. Empty bypass list.
   - Require a pull request: 1 approval, **require review from Code Owners**, dismiss stale
     approvals, require approval of the most recent reviewable push.
   - Block force pushes. Restrict deletions.
5. **Rules → Rulesets → New tag ruleset** "all tags": target `*`. Restrict creations, updates and
   deletions. Empty bypass list.
6. **`CODEOWNERS`** (commit to `main` in `.github/CODEOWNERS`):
   - `* @DEV`
   - `/.github/ @DEV`
   - `/.claude/ @DEV`
   - `/CLAUDE.md @DEV`
   - `/AGENTS.md @DEV`
7. **Environments → New environment** `agent`:
   - Deployment branches = **Selected branches and tags**: `main`, plus `refs/pull/*/merge` if
     review-triggered revisions need the token (unverified).
   - Optionally add required reviewer `DEV`, with Prevent self-review unticked.
   - Add **environment secrets** `CLAUDE_CODE_OAUTH_TOKEN`, `AGENT_PRIVATE_KEY` and
     `AGENT_CLIENT_ID`.
8. **Secrets and variables → Actions:** make sure **no repository-level** copy of these secrets
   exists. Never create `ACTIONS_STEP_DEBUG` or `ACTIONS_RUNNER_DEBUG`.
9. **Advanced Security:** confirm secret scanning is on and enable **Push protection**.
10. Commit `.github/dependabot.yml` with the `github-actions` ecosystem and a weekly interval.

### D. The subscription token
1. Run `claude setup-token` locally. It is not saved anywhere. Paste it only into the `agent`
   environment secret (C7).
2. Add a calendar reminder to rotate it before its one-year expiry.
3. On any suspicion:
   - Revoke it at claude.ai **Settings → Claude Code** (trash icon).
   - Delete the affected run logs (Actions → run → ⋯ → Delete all logs).
   - Generate a new token and replace the secret.

### E. Every agent workflow (`.github/workflows/agent-*.yml`)
1. **Triggers:**
   - Only `issue_comment`, `pull_request_review`, `pull_request: types: [closed]` and
     `workflow_dispatch`.
   - Never `pull_request_target`.
   - No `workflow_run` downstream of PR CI.
   - No `repository_dispatch` carrying prompts.
2. **Top-level `permissions: {}`.** In the job, set only what it needs, such as `contents: read`.
3. **Job guard:**
   `if: github.actor == 'DEV' && github.triggering_actor == 'DEV'`. Add
   `&& github.event.pull_request.merged == true` for stage chaining.
   - Guard on login, not on `author_association`.
4. **`environment: agent`**, `timeout-minutes`, and
   `concurrency: { group: agent-${{ github.event.issue.number || github.event.pull_request.number }}, cancel-in-progress: false }`.
5. **`env: CLAUDE_CODE_SUBPROCESS_ENV_SCRUB: "1"`** at job level.
6. **Steps, all pinned by full SHA with a version comment:**
   - `actions/create-github-app-token@<sha>` with `client-id`, `private-key`,
     `permission-contents: write`, `permission-issues: write` and
     `permission-pull-requests: write`. Leave `skip-token-revoke` unset.
   - `actions/checkout@<sha>` with no `ref:` and `persist-credentials: false`. This is Security
     Lab's advice. **Unverified:** that the action still pushes without it, since it configures
     its own git auth. Test it.
   - `anthropics/claude-code-action@4411a9e9b0283becf4b924f7bce360fd7756c78c # v1.0.290` with:
     - `claude_code_oauth_token: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}`
     - `github_token: ${{ steps.app-token.outputs.token }}`
     - `include_comments_by_actor: "DEV,AGENT[bot]"`
     - `allowed_bots: ""` (default). Add only `AGENT[bot]` by exact name if a chain needs it.
     - `allow_fork_prs` and `restrict_untrusted_prs` left at their defaults
     - `show_full_output: "false"` and `display_report: "false"`
     - `claude_args`:
       - `--permission-mode default` (with `prompt`) or `acceptEdits` (mentions).
       - `--allowedTools` with the narrowest list the stage needs.
       - `--disallowedTools "WebFetch,WebSearch,Bash(curl:*),Bash(wget:*),Bash(gh api:*)"`.
       - A `Read(//proc/**)` deny (unverified syntax, so test it).
     - Optionally a `settings` input that turns on the sandbox: `enabled: true`,
       `allowUnsandboxedCommands: false`, `failIfUnavailable: true`, and `network.allowedDomains`
       limited to what the stage needs. Test it first (section 4.2).
7. **Never:**
   - `${{ github.event.* }}` text inside `run:`.
   - Uploading `execution_file` as an artifact.
   - Re-running an agent job with "Enable debug logging".
   - `allowed_non_write_users`.

### F. Verify before first real use
1. Open the repo in a signed-out browser. Check that the Actions logs are not visible, and look at
   what an anonymous visitor sees.
2. Run one throwaway agent job with the allowlisted command
   `Bash(test -n "$CLAUDE_CODE_OAUTH_TOKEN" && echo present || echo absent)`. It must print
   `absent` (section 3).
3. Ask a trusted second person to try three things. Separate free accounts for yourself are against
   the ToS (sandbox-github-free research, section 3).
   - Comment `@claude` on an issue: the run must be skipped or fail.
   - Open a fork PR: it must be blocked by the collaborators-only setting.
   - Comment while the interaction limit is on: it must be blocked.
4. If the Actions policy exists, read Policy insights after these tests.
