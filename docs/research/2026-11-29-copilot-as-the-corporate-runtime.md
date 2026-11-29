# Research: Copilot as the corporate runtime (2026-11-29)

A research agent gathered these findings on 2026-11-29 from GitHub Enterprise Cloud docs, the
GitHub REST reference, the github.blog changelog, and the `github/gh-aw` and
`anthropics/claude-code-action` repositories. Claims marked **unverified** were not confirmed
against a primary source. **Inference** marks a conclusion drawn from cited facts, not a fact
stated by a source. Copilot surfaces changed several times in 2026, so re-check before relying
on anything here.

This file builds on `2026-11-29-platform-and-tooling.md` (sections 2 and 3),
`2026-11-29-sandbox-claude-subscription.md` (sections 6 and 7) and the Copilot section of
`2026-11-29-sandbox-github-free.md`. It does not repeat them. Section 0 lists where they are now
wrong or incomplete.

## Verdict

- **Expected corporate runtime: GitHub Agentic Workflows (`gh-aw`) with the Copilot engine.
  Fall back to plain `copilot -p` in Actions if gh-aw's guardrails get in the way.** Both run
  the same Copilot CLI, so one set of agent files serves both. Reasons:
  - It is generally available, and GitHub recommends it over calling the CLI directly.
  - It is versioned in Git, as the product configuration must be.
  - It runs on any Actions trigger, including a merged pull request and a submitted review.
  - Pull requests can be opened by a GitHub App, so every role can approve them and code-owner
    reviews count.
  - Inference is billed to the organization through `GITHUB_TOKEN`, so no person's token is
    needed.
- **Copilot cloud agent ("Copilot in the cloud") with shared automations is the strongest
  option for audit**, but it has too many blockers for PR-only gates today:
  - Automations are stored outside Git.
  - An automation cannot select a custom agent.
  - Sessions on Actions are capped at 59 minutes.
  - The APIs that start or revise work are in public preview.
  - Unattributed pull requests need one extra approval by default.
  - Whoever starts a task cannot approve the resulting pull request.
- **For agent definitions written today**, the shared core is: skills in `.claude/skills/`,
  `AGENTS.md` as the only instruction file, plain-Markdown prompts and templates, and scripts.
  Custom agents, model IDs, hooks, MCP configuration and the whole workflow layer must be
  generated per runtime. See "What must stay portable" at the end.

## 0. Corrections to the earlier research files

- **`.claude/agents/` is read by Copilot CLI.** The sandbox research said "not documented". The
  CLI loads agents from `~/.copilot/agents/`, then `.github/agents/`, then `.claude/agents/`
  (from the working directory up to the Git root), then plugins and org/enterprise agents.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/reference/copilot-cli-reference/cli-command-reference
  - For the cloud agent, only `.github/agents/` and the org `.github` / `.github-private` repos
    are documented.
    https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/create-custom-agents
- **The CLI also reads `.claude/rules/**/*.md`, which can be scoped with `paths`, and repo-level
  `.mcp.json` ("workspace-sourced" servers).**
  https://docs.github.com/en/enterprise-cloud@latest/copilot/reference/copilot-cli-reference/cli-command-reference
- **Hooks are closer to Claude Code than the earlier research said.**
  - Copilot CLI accepts PascalCase Claude event names such as `PreToolUse` and applies Claude's
    matcher semantics to them.
  - Copilot CLI custom agents can declare a `hooks` block in their frontmatter. This works in
    the CLI only, and not for org-hosted agents.
  - The cloud agent still reads only `.github/hooks/*.json`.
  - https://docs.github.com/en/enterprise-cloud@latest/copilot/reference/hooks-reference
- **New CLI custom agent fields: `models`, `modelPolicy`, `reasoningEffort` and
  `include-custom-instructions`.** The same reference spells the option `model-policy:
  required` in the `--model` row, so the exact key name is **unverified**.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/reference/copilot-cli-reference/cli-command-reference
- **"It pushes only to `copilot/*` branches" is now incomplete.**
  - When triggered by `@copilot` on an existing pull request, the cloud agent pushes to that
    pull request's branch.
    https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/agents/cloud-agent/risks-and-mitigations
  - The tasks API takes a `head_ref` to commit to an existing branch.
    https://docs.github.com/en/enterprise-cloud@latest/rest/agent-tasks/agent-tasks
- **"Sessions are capped at 59 minutes" now applies only to sessions on GitHub Actions.** The
  cap "cannot be extended or bypassed". No cap is documented for cloud sandbox sessions
  (**unverified**).
  https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/copilot-surfaces/copilot-on-github
- **"User-to-server tokens only" is no longer the whole story.** It still holds for the tasks API
  and for issue assignment. But a GitHub App installation token can now create and run *shared
  automations* (section 1.1).
  https://docs.github.com/en/enterprise-cloud@latest/rest/agent-automations/agent-automations
- **Claude Fable 5.x is GA in Copilot, but disabled by default.**
  - It is listed as GA and included for Copilot Business and Enterprise.
  - It is excluded from default enablement because it is "not covered by GitHub's data retention
    agreement". Zero data retention is available through the end of 2026 under a time-bound
    exemption, after which Enterprise Frontier Safeguards are needed.
  - The cloud agent's own model list does not include Fable.
  - https://docs.github.com/en/enterprise-cloud@latest/copilot/reference/ai-models/supported-models
  - https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/use-copilot-agents/cloud-agent/changing-the-ai-model
- **`CLAUDE.md` that only imports `@AGENTS.md` (the earlier inference) would load the text twice
  in Copilot CLI.** **Inference:** the CLI merges `CLAUDE.md` and `AGENTS.md` from the same
  directory and resolves `@path` imports in both, so the imported file is read twice. Keep
  `AGENTS.md` only.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/reference/copilot-cli-reference/cli-command-reference

## 1. Copilot cloud agent ("Copilot in the cloud")

### Status
- Since 2026-10-28, the new Copilot in the cloud experience is available to paid plans.
  Sessions run in a cloud sandbox, on GitHub Actions, or in a remote environment.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/copilot-surfaces/copilot-on-github
- The page carries no preview label. The separate cloud agent and chat policies were merged into
  one policy, which is "enabled by default after launch".
  https://github.blog/changelog/2026-08-28-upcoming-changes-to-github-copilot-policies-and-billing/

### 1.1 Starting it with no human present

**Agent tasks REST API** (public preview).
https://docs.github.com/en/enterprise-cloud@latest/rest/agent-tasks/agent-tasks
- Endpoint: `POST /agents/repos/{owner}/{repo}/tasks`.
- Body: `prompt`, `model`, `custom_agent` (the agent's filename without its extension),
  `create_pull_request` (default `false`), `base_ref`, and `head_ref` for an existing branch or
  pull request.
- "Only available to users with a Copilot Business or Copilot Enterprise subscription."
- Accepts GitHub App user access tokens and fine-grained PATs. "GitHub App installation access
  tokens are not supported."
- `GITHUB_TOKEN` is not mentioned. **Inference:** it is not accepted, because it is an
  installation token.
- Whether it works for the new $0 "Copilot access" seats on Enterprise Cloud is **unverified**.

**Issue assignment** (public preview).
https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/use-copilot-agents/cloud-agent/use-cloud-agent-via-the-api
- REST: assign `copilot-swe-agent[bot]`, with `agent_assignment` fields `target_repo`,
  `base_branch`, `custom_instructions`, `custom_agent` and `model`.
- GraphQL uses the header `GraphQL-Features: coding_agent_model_selection`.
- Needs "a user token, for example a personal access token or a GitHub App user-to-server
  token".

**Automations** (new, and the only path that takes an app token).
- They run "on a schedule, in response to events in a repository, or programmatically via the
  API".
  https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/about-automations
- The REST reference (public preview, API version `2026-03-10`) lists these triggers:
  https://docs.github.com/en/enterprise-cloud@latest/rest/agent-automations/agent-automations
  - `pull_request_merged`, `pull_request_closed`, `pull_request_opened` and `pull_request_synchronize`.
  - `pull_request_review_submitted` with `states` `approved`, `changes_requested` or `commented`.
  - `pull_request_comment`, with `comment_types` `timeline_comment` or `review_comment` and a
    `body_substring` filter.
  - `issue_opened`, `issue_labeled`, `workflow_run`, `automation_completed` and
    `automation_failed`.
  - Discussion and security-alert triggers.
- The concepts page still lists only five triggers. The changelog of 2026-10-28 adds 24 events
  and chaining.
  https://github.blog/changelog/2026-10-28-new-tools-triggers-and-cost-controls-for-copilot-automations/
- **Run an automation:** `POST /agents/repos/{owner}/{repo}/automations/{automation_id}/tasks`
  with `event: manual` and up to 10,000 characters of `context`.
  - "GitHub App installation access tokens can run shared automations", with the "Agent tasks"
    repository permission (write).
  - The response is asynchronous and "does not confirm execution or task creation".
  - https://docs.github.com/en/enterprise-cloud@latest/rest/agent-automations/agent-automations
- **Creating an automation:** an installation token can create shared automations, and
  `created_by` is then the App's bot account.
  - Body: `prompt`, `model`, `reasoning_effort`, `tools`, `type` (`personal` / `shared`),
    `require_actor_write_permission` and `continuous_history`.
  - There is **no custom agent field**.
  - https://docs.github.com/en/enterprise-cloud@latest/rest/agent-automations/agent-automations
- **Inference:** whether a prompt can name a custom agent is **unverified**.
- Repository requirements:
  - Automations exist only in **private or internal** repositories.
  - Plans: Pro, Pro+, Max, Business and Enterprise.
  - An org-owned repo needs the policy "Allow use of Copilot cloud agent billed to the
    organization" for shared automations.
  - https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/about-automations
- Automations "are not committed to Git, so they are not versioned alongside your code or
  managed through pull requests". The REST API keeps a revision history ("List revisions for an
  automation").
  https://docs.github.com/en/enterprise-cloud@latest/rest/agent-automations/agent-automations
- **Inference:** to keep them in the versioned product configuration, a workflow would have to
  sync automation definitions from repo files through the REST API with an app token.

### 1.2 Identity, branches, approvals, rulesets

**Attribution.**
- Commits are "authored by Copilot", the person who started the task is co-author, commits are
  signed, and each commit message links to the session log.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/copilot-on-github/use-copilot-agents/manage-and-track-agents
- Personal automations act as their creator. Shared automations act as Copilot.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/about-automations

**Branches.**
- A new `copilot/` branch is created, or the existing PR branch is used when triggered by
  `@copilot` on that pull request.
- It can only make "simple push operations", and it is "subject to any branch protections and
  required checks".
- https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/agents/cloud-agent/risks-and-mitigations
- There is one branch and one pull request per task.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/copilot-surfaces/copilot-on-github

**Who can approve.**
- The requester cannot approve the pull request: "your approval of a Copilot pull request won't
  count". Another reviewer must approve.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/copilot-on-github/use-copilot-agents/review-copilot-output
- The same holds for personal automations: their creator "can't approve those pull requests".
  https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/about-automations
- **Inference for PR-only gates:** if a code owner (for example the Product Manager) starts a
  task, that person can no longer pass the gate. A task should be started by a bot or a shared
  automation.

**Unattributed pull requests** (shared automation, or a prompt from a shared context).
- The ruleset "requires one more approval than the number you configured".
- It is "enabled by default, for both new and existing rulesets", in public preview, can be
  turned off in rulesets, and always applies under branch protection.
- It has no effect when zero approvals are required.
- https://docs.github.com/en/enterprise-cloud@latest/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets
- Whether the extra approval interacts with code-owner reviews is not stated (**unverified**).
  **Inference:** a code owner's approval still satisfies the code-owner rule, because the pull
  request author is not a person.

**Drafts and merging.**
- Pull requests are drafts. Copilot "cannot mark its pull requests as 'Ready for review' and
  cannot approve or merge a pull request".
  https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/agents/cloud-agent/risks-and-mitigations
- Automations, however, gained a tool for "merging pull requests".
  https://github.blog/changelog/2026-10-28-new-tools-triggers-and-cost-controls-for-copilot-automations/
- **Inference:** rulesets still require code-owner approval unless Copilot is on the bypass list,
  so that tool must be left out of every automation's tools list.

**Rulesets and CI.**
- Rulesets can block Copilot from creating pull requests. A bypass can be configured for
  Copilot.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/copilot-surfaces/copilot-on-github
- Actions workflows do not run on Copilot pushes until someone clicks **Approve and run
  workflows**. This can be configured to run without a human.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/copilot-on-github/use-copilot-agents/review-copilot-output

### 1.3 Review comments and "changes requested"

- **On mention:** "mention `@copilot` in a comment". Copilot pushes to the PR branch by default
  and keeps using the custom agent that created the pull request.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/use-copilot-agents/cloud-agent/make-changes-to-an-existing-pr
- **Review comments:** use "Fix with Copilot" or "Add to batch" in **Files changed**, which is a
  human UI action.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/use-copilot-agents/cloud-agent/make-changes-to-an-existing-pr
- **Who can trigger:** Copilot "only responds to comments from people who have write access".
  Whether a bot's `@copilot` comment triggers a revision is **unverified**.
- **Automatic:** a shared automation on `pull_request_review_submitted` with `states:
  [changes_requested]`, or on `pull_request_comment`.
  https://docs.github.com/en/enterprise-cloud@latest/rest/agent-automations/agent-automations
  - Whether such a run pushes to the triggering pull request's branch, rather than opening a
    new pull request, is **unverified**. `write_scope: trigger` suggests it may update the
    triggering resource.
- **API:** the tasks API with `head_ref` and `base_ref` commits to an existing pull request,
  with a user token.
  https://docs.github.com/en/enterprise-cloud@latest/rest/agent-tasks/agent-tasks

### 1.4 Merge starts the next stage

- A shared automation with a `pull_request_merged` trigger and `paths` filters.
  https://docs.github.com/en/enterprise-cloud@latest/rest/agent-automations/agent-automations
- Or an Actions workflow on `pull_request: closed` that calls "Run an automation" with an
  app installation token.
- **Inference:** the merge is made by a person, so its event starts workflows normally. The
  `GITHUB_TOKEN` rule only matters for follow-on events that the workflow itself creates.
  https://docs.github.com/en/enterprise-cloud@latest/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow
- Chaining between automations, or reacting to events Copilot created, needs
  `allow_copilot_triggers: true`. It defaults to `false`, and "the Copilot coding agent app
  cannot turn it on".
  https://docs.github.com/en/enterprise-cloud@latest/rest/agent-automations/agent-automations

### 1.5 Models, limits, concurrency

**Model selection.**
- Custom agent profiles have a `model` field ("If unset, inherits the default model"). Accepted
  values are not listed.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/reference/custom-agents-configuration
- The cloud agent picker lists display names such as "Claude Opus 5.5", "Claude Sonnet 5.5" and
  "GPT-6.2 Sol", plus Auto.
  - The picker exists only for issue assignment, `@copilot` comments, the agents tab or panel,
    Mobile, Raycast, Slack and Teams.
  - "Where a model picker is not available, Auto will be used automatically."
  - https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/use-copilot-agents/cloud-agent/changing-the-ai-model
- The tasks API `model` field lists stale slugs (`claude-opus-4.6`, `gpt-5.4` and others).
  Whether it accepts current models is **unverified**.
  https://docs.github.com/en/enterprise-cloud@latest/rest/agent-tasks/agent-tasks
- Automations take `model` and `reasoning_effort`.
  https://docs.github.com/en/enterprise-cloud@latest/rest/agent-automations/agent-automations
- Whether a custom agent's `model` wins over Auto in an API-started task is **unverified**.

**Admin policies.**
- Models are enabled per org or enterprise.
- A "Default availability" policy covers GA models that have not been configured.
- Fable 5.x and pre-GA models stay disabled until an admin enables them.
- https://docs.github.com/en/enterprise-cloud@latest/copilot/reference/ai-models/supported-models

**Limits.**
- 59 minutes per session on Actions; `timeout-minutes` in `copilot-setup-steps.yml` is capped at
  59.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/customize-the-agent-environment
- An automation can cap AI credits per run (minimum 30), per day, per week and per month.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/about-automations

**Concurrency.**
- With `continuous_history: true`, "runs of the same automation are serialized".
  https://docs.github.com/en/enterprise-cloud@latest/rest/agent-automations/agent-automations
- No other concurrency limit is documented (**unverified**).

### 1.6 What it loads

**Instructions.**
- The nearest `AGENTS.md` takes precedence. Alternatively, "a single `CLAUDE.md` or `GEMINI.md`
  file stored in the root".
  https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/copilot-on-github/customize-copilot/add-custom-instructions/add-repository-instructions

**Skills.**
- Read from `.github/skills`, `.claude/skills` or `.agents/skills`.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills
- Automations inherit the repository's custom instructions, skills, firewall rules, secrets and
  variables.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/about-automations

**Custom agents.**
- Files: `.github/agents/NAME.agent.md`, or org and enterprise `.github-private` repos.
- The prompt is limited to 30,000 characters.
- `target: github-copilot` limits an agent to the cloud.
- `handoffs` and `argument-hint` are ignored.
- An unknown tool name "is ignored". Claude tool names are accepted as aliases.
- `web` and `todo` are "not applicable for Copilot in the cloud".
- Versioning follows the Git commit SHA of the profile file.
- https://docs.github.com/en/enterprise-cloud@latest/copilot/reference/custom-agents-configuration

**Hooks.**
- Only `.github/hooks/*.json` is read, and only the `bash` or `command` fields.
- `notification` does not fire, `permissionRequest` has no effect, and an "ask" from
  `preToolUse` counts as "deny".
- `GITHUB_TOKEN` is not set inside the sandbox.
- The filesystem is ephemeral: "To retain hook output, send it via an `http` hook entry."
- https://docs.github.com/en/enterprise-cloud@latest/copilot/reference/hooks-reference

**MCP.**
- "Only support MCP tools", with no resources or prompts.
- No remote servers that use OAuth.
- Secrets must be Agents secrets prefixed `COPILOT_MCP_`.
- The built-in GitHub MCP server is read-only and scoped to the repository.
- Servers are configured in repo settings or in a custom agent's `mcp-servers`.
- https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/copilot-on-github/customize-copilot/configure-mcp-servers

### 1.7 Audit record

**Session logs.**
- Logs show "internal reasoning and the tools it used", and each commit links to its log.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/copilot-on-github/use-copilot-agents/manage-and-track-agents
- Chat data of sessions on Actions is kept for 28 days, and that of cloud sandbox sessions for
  the life of the account.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/copilot-surfaces/copilot-on-github
- No REST endpoint for session logs is documented. The tasks API returns only `state`
  (**unverified** that no export exists).
  https://docs.github.com/en/enterprise-cloud@latest/rest/agent-tasks/agent-tasks
- Automation sessions are visible to everyone with read access, including the prompt and logs.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/about-automations

**Audit log.**
- The filter `actor:Copilot` shows 180 days of agent activity.
- Fields: `actor_is_agent`, `agent_session_id` and `user` (the person who started the event).
- Streaming of Copilot request and response bodies is in public preview, and only for EMU or
  data-residency enterprises.
- https://docs.github.com/en/enterprise-cloud@latest/copilot/reference/agentic-audit-log-events

### 1.8 Billing on Enterprise Cloud

**AI credits.**
- 1 AI credit = $0.01. Copilot Business includes 1,900 and Copilot Enterprise 3,900 credits per
  user per month, pooled.
- Overage needs "Additional usage allowed".
- The cloud agent is listed as consuming credits.
- https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/billing-and-usage/organizations-and-enterprises/billing

**Copilot access seats.**
- A $0 seat for GHEC-licensed users, with no included credits ("metered usage is billed from the
  first use").
- From 2026-10-28 for customers with an account team.
- https://docs.github.com/en/enterprise-cloud@latest/copilot/get-started/whats-changing-with-github-enterprise-and-copilot

**Who pays for automations.**
- Shared automations: AI credits go to the owning organization. Actions minutes are "billed
  separately to the repository owner".
  https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/about-automations
- Cloud and Actions compute "draw on the same monthly GitHub account allowance, separate from AI
  credits".
  https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/copilot-surfaces/copilot-on-github
- Sandbox compute costs $0.000024 per vCPU-second and $0.000003 per GiB-second.
  https://docs.github.com/en/enterprise-cloud@latest/billing/concepts/product-billing/cloud-and-local-sandboxes

**Tasks API and issue assignment.**
- These are billed to the token's user.
- **Inference:** a machine-user PAT would need its own Copilot seat. Whether that is allowed
  under the corporate account terms is **unverified**.

### 1.9 Maturity
- Copilot in the cloud: no preview label.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/copilot-surfaces/copilot-on-github
- In public preview:
  - The tasks API and the automations REST API.
    https://docs.github.com/en/enterprise-cloud@latest/rest/agent-tasks/agent-tasks
  - Issue-assignment APIs.
    https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/use-copilot-agents/cloud-agent/use-cloud-agent-via-the-api
  - The extra-approval ruleset rule.
    https://docs.github.com/en/enterprise-cloud@latest/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets

## 2. Copilot CLI headless in GitHub Actions (`copilot -p`)

### 2.1 Starting it
- It runs in any job, so any Actions trigger works, including `workflow_dispatch`.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/copilot-cli/automate-copilot-cli/automate-with-actions
- **`GITHUB_TOKEN`:**
  - Needs `permissions: copilot-requests: write` and the org policy "Allow use of Copilot CLI
    billed to the organization", which is on by default when the CLI is enabled.
    https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/copilot-cli/use-copilot-cli-in-actions
  - The run "authenticates as an installation, with no individual user". It is "the recommended
    approach for automations".
    https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/copilot-cli-in-github-actions
- **Fine-grained PAT** with "Copilot Requests" in `COPILOT_GITHUB_TOKEN`. Classic PATs are not
  supported.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/copilot-cli/set-up-copilot-cli/authenticate-copilot-cli
- **GitHub App installation token:**
  - An org-installed App with "Copilot Requests" (read-only) can make Copilot requests billed to
    the org. This is in public preview.
    https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/administer-copilot/manage-for-organization/manage-app-copilot-access
  - Whether the CLI accepts such a token is **unverified**: the CLI auth page lists only `gho_`,
    `github_pat_` and `ghu_` tokens.

### 2.2 Identity and approvals
- The CLI does not open pull requests itself. The workflow does, with whatever token it gives to
  `git` and `gh`. This is the same pattern as `claude-code-action` (sandbox research, section 7).
- With a GitHub App token, the App bot is the author, so any role can approve and code-owner
  reviews count. **Inference:** a bot is never the requester.
- With `GITHUB_TOKEN`, the resulting `pull_request` runs wait for approval, and other events do
  not start workflows.
  https://docs.github.com/en/enterprise-cloud@latest/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow
- Branch names are free.

### 2.3 Review comments
- Only by a new run: a workflow on `pull_request_review` (with a check on `changes_requested`)
  or on review comments runs `copilot -p` on the PR branch. Bots are filtered by the workflow
  itself.
- `--resume=SESSION-ID` and `--continue` exist, but the session state lives in
  `~/.copilot/session-state/` (`events.jsonl`).
  https://docs.github.com/en/enterprise-cloud@latest/copilot/reference/copilot-cli-reference/cli-config-dir-reference
  **Inference:** resuming across runs means saving that directory as an artifact or cache.
  A fresh run from the pull request's state is simpler and portable.

### 2.4 Merge
- A plain Actions trigger on `pull_request: closed` with `merged == true`. A hand-off made with
  `GITHUB_TOKEN` must use `workflow_dispatch` or `repository_dispatch`.
  https://docs.github.com/en/enterprise-cloud@latest/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow

### 2.5 Models, limits, concurrency
- Set the model with `--model` or `COPILOT_MODEL`. Slugs include `claude-opus-5.5`,
  `claude-sonnet-5.5` (the default), `claude-haiku-5.5`, `gpt-6.2-sol` and `auto`.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/reference/copilot-cli-reference/cli-command-reference
- An explicit `--model` "takes precedence over a custom agent's `model` unless the agent sets
  `model-policy: required`".
- Agents can also list fallbacks in `models`.
- Reasoning effort is set with `--effort` (`low` … `max`).
- Claude Fable 5.x is marked as included for the CLI, but it is missing from the CLI model table
  and disabled by default.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/reference/ai-models/supported-models
- Headless flags:
  - `-p` exits non-zero if the run is interrupted.
  - `--no-ask-user`, `--allow-tool`, `--deny-tool`, `--available-tools` and `--allow-all-tools`.
  - `--autopilot` and `--max-autopilot-continues` (default 5).
  - `--secret-env-vars`. `GITHUB_TOKEN` and `COPILOT_GITHUB_TOKEN` are redacted by default.
  - https://docs.github.com/en/enterprise-cloud@latest/copilot/reference/copilot-cli-reference/cli-command-reference
- The time limit is the Actions job limit of 6 hours on GitHub-hosted runners.
  https://docs.github.com/en/enterprise-cloud@latest/actions/reference/limits
- Subagent concurrency defaults to 16 for Business and 32 for Enterprise or usage-based billing.
  Depth defaults to 6.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/reference/copilot-cli-reference/cli-command-reference

### 2.6 What it loads
https://docs.github.com/en/enterprise-cloud@latest/copilot/reference/copilot-cli-reference/cli-command-reference
- **Instructions:** "all are merged", from:
  - `CLAUDE.md`, `GEMINI.md` and `AGENTS.md` (Git root and working directory).
  - `.github/instructions/**/*.instructions.md` and `.claude/rules/**/*.md`.
  - `.github/copilot-instructions.md`.
  - `@path` imports are resolved in `AGENTS.md`, `CLAUDE.md` and `copilot-instructions.md`.
  - `--no-custom-instructions` turns them off.
- **Subagents:** a custom agent run as a subagent gets no repository instructions unless it sets
  `include-custom-instructions: true`.
- **Skills:**
  - Read from `.github/skills/`, `.agents/skills/` and `.claude/skills/` (first found wins), plus
    personal, plugin and org/enterprise remote skills.
  - Limits: `name` up to 64 characters, `description` up to 1024.
  - Frontmatter fields: `allowed-tools`, `user-invocable` and `disable-model-invocation`.
- **Custom agents:** see section 0.
- **Hooks:**
  - Read from `.github/hooks/*.json`, `.github/copilot/settings.json`, `.claude/settings.json`,
    user and policy directories, and plugins.
  - `strictPluginOnlyCustomization` and `allowManagedHooksOnly` can block repository hooks.
  - https://docs.github.com/en/enterprise-cloud@latest/copilot/reference/hooks-reference
- **MCP:**
  - Read from `~/.copilot/mcp-config.json`, `--additional-mcp-config` and the repo `.mcp.json`.
  - An enterprise MCP allowlist applies.

### 2.7 Audit record
- `--share=PATH` writes a Markdown transcript, and `--share-gist` writes a secret gist.
- `--output-format=json` writes JSONL, and `--log-dir` sets the log directory.
- OpenTelemetry starts when `COPILOT_OTEL_ENABLED=true` or an OTLP endpoint is set.
- https://docs.github.com/en/enterprise-cloud@latest/copilot/reference/copilot-cli-reference/cli-command-reference
- **Inference:** upload these files as Actions artifacts. Their retention follows the repository
  or org Actions settings.
- Whether CLI runs on `GITHUB_TOKEN` show up as agentic audit-log events (`actor_is_agent`) is
  **unverified**.

### 2.8 Billing
- With `GITHUB_TOKEN` in an org repo, usage is "metered directly to the organization" and
  "user-level Copilot budgets are not considered". Use cost centers instead.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/copilot-cli-in-github-actions
- With a PAT, usage is billed to that user's seat.
- Actions minutes are billed to the repository owner.

### 2.9 Maturity
- The CLI is GA since 2026-02-25.
  https://github.blog/changelog/2026-02-25-github-copilot-cli-is-now-generally-available/
- `GITHUB_TOKEN` authentication carries no preview label.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/copilot-cli/use-copilot-cli-in-actions
- App installation tokens are in public preview.

## 3. GitHub Agentic Workflows (`github/gh-aw`)

### 3.1 Starting it
- Workflows are Markdown with frontmatter, compiled to `.lock.yml`. Copilot is the default engine.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/about-github-agentic-workflows
- Triggers:
  - Any Actions trigger, including `workflow_dispatch`, `workflow_run`, `repository_dispatch` and
    `pull_request_review`.
  - Plus `slash_command` and `label_command`.
  - `on.roles` defaults to `[admin, maintainer, write]`, and `on.bots` allowlists bots.
  - https://github.github.com/gh-aw/reference/triggers/
- Inference authentication:
  - The recommended path is `permissions: copilot-requests: write`, which needs an org-owned
    repository and centralized billing.
  - Otherwise, a fine-grained PAT in `COPILOT_GITHUB_TOKEN`.
  - "This does not apply to `COPILOT_GITHUB_TOKEN`, which must currently be a PAT": a GitHub App
    cannot be used for inference.
  - https://github.github.com/gh-aw/reference/auth/

### 3.2 Identity and approvals
- The agent cannot write. A separate `safe_outputs` job opens the pull request.
  - By default it uses `GITHUB_TOKEN`, so `github-actions[bot]` is the author.
  - With `safe-outputs.github-app`, it uses an App installation token minted per operation.
  - https://github.github.com/gh-aw/reference/auth/
- Defaults of `create-pull-request`:
  - `draft: true`, "enforced as policy".
  - `max: 1` per run.
  - A random hex suffix on the branch name, unless `preserve-branch-name: true`.
  - `allowed-branches` globs restrict branch names.
  - Signed commits.
  - Falls back to opening an issue if pull request creation is blocked.
  - https://github.github.com/gh-aw/reference/safe-outputs-pull-requests/
- **Protected files.** These need a review issue (`fallback-to-issue`) or an explicit exclusion:
  - `.github/`, `.agents/`, every top-level dot-folder (for example `.claude/`), `AGENTS.md` and
    `CODEOWNERS`.
  - Manifests, including Maven `pom.xml`.
  - https://github.github.com/gh-aw/reference/safe-outputs-pull-requests/
  - **Inference:** the code stage, which generates Maven projects, must exclude `pom.xml`.
    Agents must not edit their own configuration.
- **CI.** Pull requests opened with `GITHUB_TOKEN` do not trigger CI. The fix is
  `github-token-for-extra-empty-commit`, a `GH_AW_CI_TRIGGER_TOKEN` PAT, or an App.
  https://github.github.com/gh-aw/reference/triggering-ci/
- **Approvals.** No requester restriction exists. **Inference:** the bot is the author, so any
  code owner can approve, including the person who triggered the run.

### 3.3 Review comments
- Only by a new run: `pull_request_review`, `pull_request_review_comment` or `slash_command`
  triggers.
  https://github.github.com/gh-aw/reference/command-triggers/
- `push-to-pull-request-branch` pushes to the triggering PR's head ref. It can be gated with
  `required-author: app/<slug>`.
- The safe outputs `reply-to-pull-request-review-comment` and
  `resolve-pull-request-review-thread` also exist.
  https://github.github.com/gh-aw/reference/safe-outputs-pull-requests/

### 3.4 Merge
- A `pull_request` trigger with `types: [closed]` and a merged check, or the
  `dispatch-workflow` safe output, which uses `workflow_dispatch` and so is allowed with
  `GITHUB_TOKEN`.
  https://github.github.com/gh-aw/reference/auth/
- `merge-pull-request` is a safe output, but it checks the GitHub review decision and
  protected files.
  https://github.github.com/gh-aw/reference/safe-outputs-pull-requests/

### 3.5 Models, limits, concurrency
https://github.github.com/gh-aw/reference/engines/
- `engine.model` takes an exact ID or an alias (`opus`, `sonnet`). It is resolved against the
  org's live catalog and fails with `model_unavailable` if the model is missing.
  `?effort=` is mapped to `--reasoning-effort`.
- `engine.agent` (native custom agent) is supported for Copilot only.
- `timeout-minutes` defaults to 20, `max-turns` to 500 and `max-ai-credits` to 1,000.
- Concurrency:
  - Per workflow and per issue or pull request.
  - Per engine by default: "only one agent job runs per engine across all workflows". This can be
    changed with `engine.concurrency`.
  - https://github.github.com/gh-aw/reference/concurrency/

### 3.6 What it loads
- **Custom agents:** imported with `imports:`, from `.github/agents/` only.
  - "A workflow may import only one agent file."
    https://github.github.com/gh-aw/reference/imports/
  - Other engines receive the Markdown body as prompt text.
    https://github.github.com/gh-aw/reference/copilot-custom-agents/
- **Skills:** frontmatter `skills:` with local paths or pinned references.
  https://github.github.com/gh-aw/reference/faq/
- **Instructions:** `engine.bare: true` suppresses custom instructions for Copilot.
  **Inference:** by default they are loaded as in the CLI.
  https://github.github.com/gh-aw/reference/engines/
- **MCP:** frontmatter `mcp-servers:`, behind gh-aw's MCP gateway.
  https://github.github.com/gh-aw/reference/tools/
- **Hooks:** whether repository `.github/hooks/*.json` fire inside the gh-aw sandbox is
  **unverified**.

### 3.7 Audit record
- `gh aw logs` and `gh aw audit <run>` download run artifacts and logs and build reports: tool
  use, network, token usage and cost.
  https://github.github.com/gh-aw/reference/audit/
- Merge decisions are kept in `merge-pull-request-decisions.jsonl`.
  https://github.github.com/gh-aw/reference/safe-outputs-pull-requests/

### 3.8 Billing
- Actions minutes plus AI credits on the org through `copilot-requests: write`.
  https://github.github.com/gh-aw/reference/billing/
- Using the default Copilot engine "requires a Copilot license".
  https://github.blog/changelog/2026-10-28-github-agentic-workflows-generally-available
- Threat detection also uses AI credits.
  https://github.blog/changelog/2026-10-28-github-agentic-workflows-generally-available

### 3.9 Maturity and fit with the sandbox
- GA since 2026-10-28, for Free, Team and Enterprise.
  https://github.blog/changelog/2026-10-28-github-agentic-workflows-generally-available
- Weekly prerelease cadence. On 2026-11-29 the stable release was v1.2.2 and the latest
  prerelease v1.4.1.
  https://github.com/github/gh-aw/releases
- Agent Plugins are still experimental.
  https://github.github.com/gh-aw/reference/engines/
- **It cannot run in the sandbox as built.** "`CLAUDE_CODE_OAUTH_TOKEN` is not supported", so
  the Claude engine needs an API key.
  https://github.github.com/gh-aw/reference/auth/
  **Inference:** the sandbox cannot preview gh-aw workflows on the Max subscription, so the
  workflow layer stays runtime-specific.

## 4. Parity table

| Point | Cloud agent / Copilot in the cloud | Copilot CLI in Actions | gh-aw (Copilot engine) | `anthropics/claude-code-action` |
| --- | --- | --- | --- | --- |
| 1. Start unattended | Shared automation: event trigger, or the "Run" API with an **App installation token**. Tasks API and issue assignment: **user tokens only**. `GITHUB_TOKEN`: no (inference) | Any Actions trigger. `GITHUB_TOKEN` with `copilot-requests: write`, a PAT, or an App token (preview, **unverified** for the CLI) | Any Actions trigger. `GITHUB_TOKEN` with `copilot-requests: write`, or a PAT. No App token for inference | Any Actions trigger. Claude App, custom App or `GITHUB_TOKEN` (sandbox research §7) |
| 2. Identity and approval | Copilot authors the commits. The requester cannot approve. Unattributed pull requests need **+1 approval** (preview, on by default). `copilot/` branch. Drafts | Whatever token the workflow uses. With an App, any code owner can approve. Free branch names | `github-actions[bot]` or an App through safe outputs. Draft by policy. Random branch suffix. Protected files | App or `GITHUB_TOKEN`. `claude/…` branch. Opens no pull request by default |
| 3. Review comments | `@copilot` from people with write access (bots **unverified**). Shared automation on `changes_requested` (push target **unverified**). Tasks API `head_ref` | New run on `pull_request_review`. Resume needs saved session state | New run on review triggers or a `slash_command`. `push-to-pull-request-branch` | `@claude` mentions. Bots need `allowed_bots` |
| 4. Merge to next stage | `pull_request_merged` automation trigger, or an Actions job calling "Run" with an App token | Actions `pull_request: closed` | Actions trigger, or the `dispatch-workflow` safe output | Actions `pull_request: closed` or dispatch |
| 5. Model, limits | Display names. The picker exists only on some entry points, otherwise Auto. Automation `model`. **59 min** on Actions | `--model` slugs, agent `model`/`models`/`modelPolicy`. 6 h job. Subagents up to 16 or 32 | `engine.model` or alias. 20 min default. One agent job per engine by default | `--model` in `claude_args`, `--max-turns`. 6 h job |
| 6. Loads | `AGENTS.md`, root `CLAUDE.md`. Skills in `.github`, `.claude` or `.agents`. Agents in `.github/agents` only. `.github/hooks` only. MCP from repo settings, tools only, no OAuth | Merged `CLAUDE.md` + `AGENTS.md`, `.claude/rules`. All three skill dirs. `.github/agents` and `.claude/agents`. `.github/hooks` and `.claude/settings.json`. `.mcp.json` | One imported `.github/agents` file. `skills:`. `mcp-servers:` frontmatter. Hooks **unverified** | `CLAUDE.md`/`AGENTS.md`, `.claude/skills`, `.claude/agents`, settings hooks, `.mcp.json`, `plugins` input (sandbox research §6) |
| 7. Audit record | Session logs (28 days on Actions). Signed commits link to the log. Audit log `actor:Copilot` with `agent_session_id`, 180 days | `--share` Markdown, JSONL, `--log-dir`, OTel. Uploaded as artifacts | Run artifacts. `gh aw logs` and `gh aw audit`. Decision JSONL | `execution_file` and `session_id` outputs ([action.yml](https://github.com/anthropics/claude-code-action/blob/main/action.yml)) |
| 8. Billing on Enterprise Cloud | AI credits to the org (shared) or the creator (personal), plus Actions or sandbox compute | AI credits metered to the org (`GITHUB_TOKEN`) or the PAT user, plus Actions minutes | Same as the CLI, plus threat-detection credits. Capped by `max-ai-credits` | Personal Max subscription plus Actions minutes. Not for company use (ADR-0004) |
| 9. Maturity | Product GA-like with no label. **APIs, automations REST and the +1 rule in public preview** | CLI GA. App tokens in preview | GA (2026-10-28). Weekly releases | Not re-checked here |

## 5. What must stay portable

### Shared as-is
- **Skills** in `.claude/skills/<name>/SKILL.md`, using only `name` (64 characters or fewer),
  `description` (1024 or fewer) and the body. All four runtimes read this directory or can be
  pointed at it.
  - Claude Code, the Copilot CLI and the cloud agent read it natively (sections 1.6 and 2.6).
  - gh-aw gets it through `skills:` paths (section 3.6).
- **`AGENTS.md` as the only instruction file, with no `CLAUDE.md`.** Claude Code reads
  `AGENTS.md` when no `CLAUDE.md` exists (sandbox research §6). The cloud agent uses the nearest
  `AGENTS.md`. The CLI merges every instruction file it finds.
- **Stage prompts, artifact templates, checklists and schemas** as plain Markdown or JSON files
  that agent bodies reference by path, rather than inlining them in runtime-specific files.
- **Deterministic scripts** (validation, traceability checks, formatting) that skills or hooks
  call. All runtimes run bash.

### Generated or translated from one canonical spec in the product configuration
- **Custom agents.**
  - Generate `.claude/agents/<id>.md` for Claude Code and `.github/agents/<id>.agent.md` for the
    cloud agent and gh-aw. The CLI reads both, so generate only one of them per environment to
    avoid ID clashes.
  - Shared fields: `name`, `description`, `tools` (Claude names work as aliases), `model` and
    the body (30,000 characters or fewer).
  - Fields that are dropped or translated:
    - Claude: `skills`, `permissionMode`, `maxTurns` and `effort`.
    - Copilot: `target`, `mcp-servers`, `models`, `modelPolicy` and `reasoningEffort`.
- **Model per role.**
  - The canonical role-to-model table in the product configuration is mapped to three
    vocabularies:
    - Claude model IDs.
    - Copilot CLI and gh-aw slugs or aliases (`claude-opus-5.5`, `opus`).
    - Cloud agent display names.
  - In the corporate environment, check each model against the org's enabled models. Fable needs
    an admin to enable it.
- **Hooks.** Write one canonical hook set and generate `.claude/settings.json` (PascalCase) and
  `.github/hooks/*.json`. Only the second reaches the cloud agent. Keep hooks to `bash` and
  `command` entries, and send output over HTTP if it must survive the run.
- **MCP.** Generate `.mcp.json` (Claude Code and the CLI), the cloud repo settings JSON, and the
  gh-aw `mcp-servers:` frontmatter from one list.
  - Use tools only, with no OAuth remote servers.
  - Secret names must fit the `COPILOT_MCP_` prefix.
- **Workflow layer.** It is runtime-specific by construction:
  - The `claude-code-action` step, a `copilot -p` step, or a gh-aw `.md` with its `.lock.yml`.
  - Tokens and permissions (`copilot-requests: write`).
  - Tool allowlist syntax (`--allowedTools` versus `--allow-tool='shell(git:*)'`).
  - Turn and time limits, and transcript capture (`execution_file` versus `--share` versus
    `gh aw audit`).

### Constraints to respect today so that the Copilot runtimes stay possible
- **Leave commits, pushes and pull request creation to the workflow.** The agent leaves changes in
  the working tree plus a PR-body file, and the workflow opens the pull request. This matches
  gh-aw safe outputs and the CLI pattern, and does not fight the cloud agent's own pull request
  handling.
- **Implement a revision as a fresh run** from the PR branch, the review comments and the
  artifact. Do not resume a session: resume is not portable across the runtimes.
- **Fit a stage into 20 minutes, or raise the gh-aw timeout, and keep it under 59 minutes** if
  the cloud agent is ever used.
- **Agents never edit their own configuration.** That covers `.github/`, `.claude/`, `AGENTS.md`
  and `CODEOWNERS`, which gh-aw protects anyway. Plan a `pom.xml` exclusion for the code stage.
- **Open every pull request as a bot, and never start a task with a code owner's identity.** If
  the cloud agent is used, prefer shared automations and decide whether to turn off the +1
  approval rule.
- **Avoid Claude-only behaviour in agent bodies:** plugins, `permissionMode`, Claude-specific
  subagent fields, and web and todo tools, which do not apply in the cloud.
