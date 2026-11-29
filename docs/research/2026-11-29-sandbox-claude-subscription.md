# Research: running the agents on a Claude subscription in the sandbox (2026-11-29)

These findings were gathered on 2026-11-29 from official Anthropic and GitHub docs and from the
`anthropics/claude-code-action` repository (tag `v1.0.290`). Claims marked **unverified** were not
confirmed against a primary source. Claims marked **inference** are my reading of the sources, not
something a source states. This area changed several times in 2026. Re-check the policy and limits
pages before relying on them.

## 0. Verdict

- **Technically possible:** yes. Subscription auth for GitHub Actions is a documented, first-class
  path: `claude setup-token`, then the `claude_code_oauth_token` input (section 1).
- **Allowed for a solo private sandbox:** permitted with limits. Anthropic's own docs document this
  path for CI. The limits are "ordinary, individual usage", no sharing of the token, and one open
  question in the consumer terms: the "non-commercial use only" clause in the EEA version
  (section 2).
- **Allowed for company production:** not permitted. Use the API, a Team or Enterprise plan, or
  Bedrock (section 2).
- **Switching to Bedrock:** clean at the agent level. Agents, skills and `CLAUDE.md` stay the same.
  The workflow changes: auth inputs, an AWS OIDC step and model pinning (section 4).
- **Copilot portability:** `.claude/skills/*/SKILL.md` and `AGENTS.md` are shared as-is. Custom
  agents, hooks and MCP config must be translated (section 6).

## 1. Mechanism

### The action (`anthropics/claude-code-action@v1`, latest tag `v1.0.290`)
- Inputs: `claude_code_oauth_token` ("Claude Code OAuth token (alternative to anthropic_api_key)")
  and `anthropic_api_key`. The action maps the input, or a job-level `CLAUDE_CODE_OAUTH_TOKEN` env
  var, to `CLAUDE_CODE_OAUTH_TOKEN`.
  https://github.com/anthropics/claude-code-action/blob/main/action.yml
- Setup guide: "`CLAUDE_CODE_OAUTH_TOKEN` for OAuth token authentication (Pro and Max users can
  generate this by running `claude setup-token` locally)".
  https://github.com/anthropics/claude-code-action/blob/main/docs/setup.md
- Official docs: the secret is "an OAuth token that authenticates with your Claude subscription,
  available on Pro, Max, Ultra, Team, and Enterprise plans". In the workflow, pass
  `claude_code_oauth_token: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}`.
  https://code.claude.com/docs/en/github-actions
- The action refuses to start without `ANTHROPIC_API_KEY`, `CLAUDE_CODE_OAUTH_TOKEN` or workload
  identity federation (`base-action/src/validate-env.ts`).
  https://github.com/anthropics/claude-code-action/blob/main/base-action/src/validate-env.ts

### The token
- `claude setup-token` generates "a one-year OAuth token". It "does not save the token anywhere";
  you copy it into `CLAUDE_CODE_OAUTH_TOKEN`.
  https://code.claude.com/docs/en/authentication#generate-a-long-lived-token
- Renewal: no auto-refresh is documented for this token. When it expires or is revoked, `-p` and
  the SDK fail with `Failed to authenticate ... OAuth token has expired` (code
  `authentication_failed`). The fix is to "Generate a fresh token with `claude setup-token`" and
  update the secret. https://code.claude.com/docs/en/errors#oauth-token-revoked-or-expired
- Restrictions: the token "can't establish Remote Control sessions or fetch claude.ai connectors.
  MCP servers you configure locally still work."
  https://code.claude.com/docs/en/authentication#generate-a-long-lived-token
- Org-wide use: the docs advise an API key over an OAuth token "since an OAuth token is tied to the
  subscription of the person who ran `claude setup-token`".
  https://code.claude.com/docs/en/github-actions#set-up-for-an-organization

### `/install-github-app`
- Yes, it sets the token up. Setup asks you to choose "between creating a long-lived token with your
  Claude subscription and pasting in an API key". It saves the choice as the repository secret
  `CLAUDE_CODE_OAUTH_TOKEN` and opens a PR with the workflow files. Setup needs repo admin access
  and works only with github.com remotes. https://code.claude.com/docs/en/github-actions#quick-setup

### Plain `claude -p` without the action
- Supported. `CLAUDE_CODE_OAUTH_TOKEN` is described as: "Use this for CI pipelines and scripts where
  browser login isn't available." https://code.claude.com/docs/en/authentication#authentication-precedence
- Caveat: `--bare` "does not read `CLAUDE_CODE_OAUTH_TOKEN`". Bare mode also skips skills,
  subagents, hooks, MCP and `CLAUDE.md`, and "will become the default for `-p` in a future release".
  A subscription-based `-p` pipeline may therefore need an explicit opt-out later
  (**inference**; no opt-out flag is documented yet).
  https://code.claude.com/docs/en/headless#start-faster-with-bare-mode
- Credential precedence: `CLAUDE_CODE_USE_BEDROCK` beats `ANTHROPIC_AUTH_TOKEN`, which beats
  `ANTHROPIC_API_KEY`, which beats `CLAUDE_CODE_OAUTH_TOKEN`. A stray API key in the environment
  silently wins. https://code.claude.com/docs/en/authentication#authentication-precedence

### Agent SDK
- The action itself runs on `@anthropic-ai/claude-agent-sdk` (`query()` in
  `base-action/src/run-claude-sdk.ts`) and passes the OAuth token through the environment. So the
  SDK accepts the token when it runs the bundled Claude Code (**inference from source**).
  https://github.com/anthropics/claude-code-action/blob/main/base-action/src/run-claude-sdk.ts
- Help center: "the Claude Agent SDK and `claude -p` still draw from your subscription limits" when
  you are signed in with your plan.
  https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan
- SDK docs: "Unless previously approved, Anthropic does not allow third party developers to offer
  claude.ai login or rate limits for their products, including agents built on the Claude Agent
  SDK." https://code.claude.com/docs/en/agent-sdk/overview

## 2. Is it allowed

### What is written
- Claude Code's legal page: Claude Code use is governed by the "Consumer Terms of Service - for
  Free, Pro, Max, and Ultra users" and the "Commercial Terms of Service - for Team, Enterprise, and
  Claude API users". https://code.claude.com/docs/en/legal-and-compliance
- Same page: "Advertised usage limits for Pro, Max, and Ultra plans assume ordinary, individual
  usage of Claude Code and the Agent SDK."
- Same page: "OAuth authentication is intended exclusively for purchasers of Claude Free, Pro, Max,
  Ultra, Team, and Enterprise subscription plans and is designed to support ordinary use of Claude
  Code and other native Anthropic applications."
- Same page: "Anthropic does not permit third-party developers to offer Claude.ai login into their
  own applications, or to route requests through Free, Pro, Max, or Ultra plan credentials on
  behalf of their users." Also: "Each end user must authenticate with their own Anthropic API key,
  Claude subscription plan credentials, or 3P inference provider credential".
- Consumer Terms, as served on 2026-11-29 (Effective Oct 8, 2025; contracting party Anthropic
  Ireland; applies to "a consumer who is resident in the European Economic Area or Switzerland"):
  - Section 3 prohibits: "Except when you are accessing our Services via an Anthropic API Key or
    where we otherwise explicitly permit it, to access the Services through automated or non-human
    means, whether through a bot, script, or otherwise."
  - Section 2: "You may not share your Account login information, Anthropic API key, or Account
    credentials with anyone else".
  - Section 11: "Non-commercial use only. You agree that you will not use our Services for any
    commercial or business purposes".
  - https://www.anthropic.com/legal/consumer-terms
  - **Unverified:** the wording of the non-EEA (US) consumer terms. Both fetches returned the EEA
    version.
- Usage Policy (Effective Nov 12, 2026) prohibits: "Resell, proxy, or otherwise provide access to
  Claude through unauthorized means, including services that route requests through consumer
  subscriptions or misrepresent the product or client being used".
  https://www.anthropic.com/legal/aup
- Anthropic's own docs present subscription auth for Actions as a normal option. Quick setup offers
  "a long-lived token with your Claude subscription", and the docs say: "If you authenticate with
  an OAuth token, runs use your Claude subscription instead of API billing."
  https://code.claude.com/docs/en/github-actions

### 2026 changes
- 2026-05-13, @ClaudeDevs on X: "Starting June 15, paid Claude plans can claim a dedicated monthly
  credit for programmatic usage", covering the Agent SDK, `claude -p`, Claude Code GitHub Actions
  and third-party SDK apps. https://x.com/ClaudeDevs/status/2054610152817619388
- Help center, "Update June 15, 2026": "We've paused the previously-announced changes to Claude
  Agent SDK usage. For now, nothing has changed". Claude Agent SDK, `claude -p` and third-party
  app usage "still draw from your subscription limits".
  https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan
- Help center, "Update October 7, 2026": Max, Ultra and Team now include monthly API credits ($100
  Max, $200 Ultra) for a linked Console organization. They apply only with an API key. The credits
  article adds: "Runs started by the Claude Code GitHub Action, an IDE extension or the Claude
  desktop app count as Claude Code usage", so those credits don't cover the action, even with `-p`.
  - https://support.claude.com/en/articles/17154008-monthly-api-credits-for-max-ultra-and-team-plans
  - https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers

### Verdict
- **(a) Solo developer's own private sandbox: permitted with limits.**
  - Written: Anthropic documents and ships subscription-token auth for the GitHub Action and for
    "CI pipelines and scripts". Usage counts against the subscription.
  - **Inference:** that documentation is the "where we otherwise explicitly permit it" exception to
    the automated-access ban.
  - Limits: keep the token in one person's own repo, never shared ("credentials ... with anyone
    else"); keep to "ordinary, individual usage"; never serve other users from it.
  - **Open question (inference):** the EEA Consumer Terms say "Non-commercial use only". Building a
    prototype that is explicitly meant for an employer's corporate deployment can reasonably be
    read as a "business purpose". Whether it is one is a legal question this research cannot
    settle. If the sandbox is company work, the safe routes are the developer's own API key, the
    $100/month Max API credits through the Agent SDK with an API key (not the action), or the
    company's Bedrock.
- **(b) Company production: not permitted** on a personal Pro/Max/Ultra subscription.
  - Written: Team, Enterprise and API use falls under the Commercial Terms. The legal page forbids
    routing requests through consumer plan credentials on behalf of users, and the docs steer shared
    and org secrets to API keys.
  - Production should use Bedrock, as already decided, or the Claude API / Team plan.

## 3. Limits

### Plans (current names)
- "Ultra is the new name for the Max 20x plan, and Max is the new name for Max 5x."
  https://code.claude.com/docs/en/feature-availability#ultra-plan
- Pricing page:
  - Max: $100/month, 5x Pro usage per 5 hours and per week.
  - Ultra: $200/month, "No 5-hour limit for verified accounts", 10x Pro weekly.
  - Both: "Opus, Sonnet, Haiku. Fable up to 50% of weekly limits."
  - Anthropic publishes no absolute token or message numbers. "Usage limits apply. How fast you
    reach a limit depends on the model you use, how long your chats are".
  - https://claude.com/pricing

### Windows and model limits
- The session limit is a rolling five-hour window that "starts when you send your first message,
  and your limit resets in full five hours later".
  https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work
- "Weekly limits apply across all models, and some plans also have a separate weekly limit for
  Fable." https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work
- Fable on Max and Ultra: "up to 50% of your weekly usage limits on Fable models". Fable uses
  limits "faster than other Claude models".
  https://support.claude.com/en/articles/15424964-claude-fable-models-on-your-plan
- Claude Code can also report "You've hit your Opus limit" or "Sonnet limit". These family limits
  apply only to that model family. https://code.claude.com/docs/en/errors#youve-hit-your-session-limit

### Shared allowance
- CI and interactive use draw on the same pool.
  - All surfaces count "towards the same usage limit".
    https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work
  - Signed-in `claude -p` and SDK usage draws from subscription limits.
    https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan
  - Action runs "count as Claude Code usage".
    https://support.claude.com/en/articles/17154008-monthly-api-credits-for-max-ultra-and-team-plans
- Consequence: a CI fan-out can lock the developer out of interactive work until the reset. "A
  single burst of heavy activity, such as a large workflow fanout, can exhaust the weekly allowance
  before the session window resets." https://code.claude.com/docs/en/errors#youve-hit-your-session-limit

### Hitting the limit mid-run
- Messages: `You've hit your session limit · resets 3:45pm` and its weekly, Opus and Sonnet
  variants. "Claude Code blocks further requests until the reset time."
  https://code.claude.com/docs/en/errors#youve-hit-your-session-limit
- Auto-continue after the reset exists only for interactive sessions ("In an interactive session
  signed in with a claude.ai subscription...").
  https://code.claude.com/docs/en/errors#youve-hit-your-session-limit
- Wrap-up allowance: Claude "may keep working briefly so it can finish the step in progress". The
  allowance "is small and capped" and can recur on Max.
  https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-or-max-plan
- What the SDK and stream-json emit:
  - A `rate_limit_event` with `status: "rejected"`, `resetsAt` and `utilization`, and
    `errorCode: "credits_required"` when included usage is exhausted.
  - Assistant error `'rate_limit'` ("A 429 against your quota is `'rate_limit'`").
  - https://code.claude.com/docs/en/agent-sdk/typescript#sdkratelimitevent
- `claude -p` "exits with code 0 on success and a non-zero code when the run fails". In-run
  failures are printed "as the result on stdout". https://code.claude.com/docs/en/headless#basic-usage
- The action sets `conclusion` to `failure` unless the result is `subtype: "success"` with
  `is_error: false` (`base-action/src/run-claude-sdk.ts`).
- **Unverified:** the exact result subtype, `terminal_reason` and exit code for a plan-limit stop in
  `-p`.

### Overflow
- Usage credits (pay-as-you-go) can be turned on for Pro, Max and Ultra under claude.ai **Settings >
  Usage**, with an optional monthly spend limit. With credits on, work "continues on usage credits
  instead of stopping".
  - https://code.claude.com/docs/en/costs#add-usage-credits-to-your-subscription
  - https://support.claude.com/en/articles/12429409-extra-usage-for-paid-claude-plans
- Gotcha: "In non-interactive mode with the `-p` flag ... When a Fable request there would bill to
  usage credits, Claude Code bills it without asking."
  https://code.claude.com/docs/en/model-config#fable-and-usage-credits
- Bound each CI run with `--max-turns` and the job's `timeout-minutes` (GitHub-hosted jobs cap at 6
  hours).
  - https://code.claude.com/docs/en/cli-reference
  - https://docs.github.com/en/actions/reference/limits
- `--max-budget-usd` caps estimated API spend. **Unverified:** whether it means anything on a
  subscription.

### Models and IDs
- Plan default (`default` alias): Opus 5.5 on Pro, Max and Ultra.
  https://code.claude.com/docs/en/model-config#default-model-setting
- Anthropic API IDs: `claude-fable-5-2`, `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`.
  Older models are still listed, for example `claude-opus-5`, `claude-sonnet-5` and
  `claude-fable-5-1`. https://platform.claude.com/docs/en/about-claude/models/overview
- Claude Code aliases: `default`, `best`, `fable`, `opus`, `sonnet`, `haiku`, `sonnet[1m]`,
  `opus[1m]`, `opusplan`. Fable 5.2 needs Claude Code ≥ 2.1.321.
  https://code.claude.com/docs/en/model-config#model-aliases

## 4. Switching to Bedrock

### What changes in the workflow
- Replace `claude_code_oauth_token` with `use_bedrock: "true"`.
- Add `permissions: id-token: write`.
- Add an `aws-actions/configure-aws-credentials@v4` step with `role-to-assume` and `aws-region`.
  That step exports `AWS_REGION`.
- Choose the GitHub identity: the official app, a custom app with Contents, Issues and Pull
  requests, or `GITHUB_TOKEN`.
- https://code.claude.com/docs/en/github-actions-cloud-providers

### AWS side
- Create a GitHub OIDC provider (`https://token.actions.githubusercontent.com`, audience
  `sts.amazonaws.com`).
- Create an IAM role trusted for `repo:org/repo:*` with `bedrock:InvokeModel`,
  `InvokeModelWithResponseStream`, `ListInferenceProfiles`, `GetInferenceProfile` and two
  `aws-marketplace` actions.
- https://code.claude.com/docs/en/amazon-bedrock#iam-configuration

### Env vars
- The action sets `CLAUDE_CODE_USE_BEDROCK=1` from `use_bedrock`.
- It passes through the `AWS_*` vars, `AWS_BEARER_TOKEN_BEDROCK`, `ANTHROPIC_BEDROCK_BASE_URL` and
  `ANTHROPIC_DEFAULT_{OPUS,SONNET,HAIKU}_MODEL`.
- It does not list `ANTHROPIC_MODEL` or `ANTHROPIC_DEFAULT_FABLE_MODEL` (action.yml). Pass the model
  through `claude_args: --model ...` or the `settings` JSON.
- **Unverified:** whether job-level `ANTHROPIC_MODEL` still reaches the CLI. The action.yml comment
  says the step's `env:` "shadows the calling workflow's job-level env vars".
- https://github.com/anthropics/claude-code-action/blob/main/action.yml

### Model IDs and region
- Bedrock IDs carry a cross-region inference-profile prefix chosen from the AWS region: `us.`,
  `eu.`, `apac.`, `us-gov.` or `global.`. Example: `eu.anthropic.claude-opus-5-5`.
- `ANTHROPIC_BEDROCK_REGION_PREFIX` overrides the prefix. Models need access granted "in every
  region of their region group".
- https://code.claude.com/docs/en/amazon-bedrock#cross-region-inference-profile-prefixes

### Portability gotcha: aliases resolve differently on Bedrock
- On Bedrock, Claude Code resolves `sonnet` → Sonnet 4.5 and `haiku` → Haiku 4.5. On the Anthropic
  API they resolve to 5.5. https://code.claude.com/docs/en/model-config#model-aliases
- Fix: pin full Anthropic IDs (`claude-sonnet-5-5`) in agent definitions. On Bedrock, "an Anthropic
  model ID with no `modelOverrides` entry resolves to the same provider-specific ID as the `/model`
  picker row for that version" (v2.1.200+).
- Alternatively, keep a provider-specific settings file with `modelOverrides` (Anthropic ID →
  inference profile ARN) or `ANTHROPIC_DEFAULT_*_MODEL` pins.
- https://code.claude.com/docs/en/model-config#override-model-ids-per-version

### Missing or different on Bedrock
- Not available:
  - all subscription-only features: claude.ai connectors, Remote Control and `/schedule`
  - web search
  - fast mode
  - Advisor
  - Channels
  - the analytics dashboard
  - server-managed settings
  - https://code.claude.com/docs/en/feature-availability
- Auto mode, the action's default permission mode, works only with "Sonnet 5 or later, Opus 4.7 or
  later, Haiku 5.5, and Fable models". The account may also need access to the classifier's model.
  - https://code.claude.com/docs/en/feature-availability
  - https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md#permission-mode
- Prompt caching "support varies by model" on Bedrock.
  https://code.claude.com/docs/en/feature-availability

### Assessment: is the provider a single switch?
- Almost. The agent layer (`.claude/agents`, skills, `CLAUDE.md`/`AGENTS.md`, `.mcp.json`) needs no
  change, provided models are pinned by full Anthropic ID.
- The workflow layer differs by one input, one permission, one AWS credentials step and possibly a
  `settings` file for model mapping.
- **Inference:** wrap this in a reusable workflow with a `provider` input and conditional steps. Two
  `settings` files (subscription and Bedrock) then make the provider a one-value switch.
- Avoid the WebSearch tool in agent definitions; it does not exist on Bedrock.

## 5. Claude Code as the agent runtime

### Subagents (`.claude/agents/*.md`)
- Frontmatter fields:
  - `name` and `description` are required.
  - Optional: `tools`, `disallowedTools`, `model` (alias, full ID or `inherit`), `permissionMode`,
    `maxTurns`, `skills` (preloaded, full content), `mcpServers`, `hooks`, `memory`, `effort`,
    `isolation: worktree`, `omitClaudeMd` and `initialPrompt`.
- Unknown fields are silently ignored.
- https://code.claude.com/docs/en/sub-agents#frontmatter-reference

### Running one agent per stage
- `claude --agent <name>` runs an agent as the main session, and `--agents` takes JSON.
  https://code.claude.com/docs/en/cli-reference
- **Inference:** in the action, pass `claude_args: --agent <stage-agent>` per job.
- Model precedence: per-invocation parameter, then the definition's `model`, then
  `CLAUDE_CODE_SUBAGENT_MODEL`, then the parent model.
  https://code.claude.com/docs/en/sub-agents#choose-a-model

### Skills
- `.claude/skills/<name>/SKILL.md` follows the Agent Skills open standard. Outside Claude Code, only
  `name`, `description`, `license`, `compatibility`, `metadata` and `allowed-tools` are portable.
  https://code.claude.com/docs/en/skills
- The action runs a skill by passing `/skill-name` as `prompt`, after `actions/checkout`.
  https://code.claude.com/docs/en/github-actions#run-a-skill

### Permissions in headless runs
- The action defaults to **auto mode**, where a classifier reviews tool calls outside your allow
  rules. "Opt out if your workflow relies on `--allowedTools` as a strict list"
  (`--permission-mode acceptEdits` or `default`).
  https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md#permission-mode
- For plain `-p`: `--allowedTools`, `--disallowedTools`, `--permission-mode` and
  `--permission-prompts none`. https://code.claude.com/docs/en/headless

### MCP in CI
- A repo `.mcp.json` is auto-detected by the action, but its tools must still be allowed.
  https://github.com/anthropics/claude-code-action/blob/main/docs/configuration.md
- The action always sets `enableAllProjectMcpServers: true`.
- `--mcp-config` and `--strict-mcp-config` are also available.
  https://code.claude.com/docs/en/cli-reference
- Built-in MCP servers: the GitHub MCP server and a file-operations server.
  https://github.com/anthropics/claude-code-action/blob/main/docs/faq.md

### Hooks
- Configure hooks in settings `hooks` or in subagent frontmatter. Events include `SessionStart`,
  `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `SubagentStart`, `SubagentStop`, `Stop` and
  `SessionEnd`, among others. https://code.claude.com/docs/en/hooks
- A `-p` run executes the project `.claude/settings.json` hooks without a trust dialog.
  https://code.claude.com/docs/en/headless

### Structured output
- `--json-schema` gives the action output `structured_output`, a JSON string.
  https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md#structured-outputs

### Audit artifacts
- The action writes every SDK message to `$RUNNER_TEMP/claude-execution-output.json`. Its
  `execution_file` output gives the path (`base-action/src/execution-file.ts`), so it can be kept
  with `actions/upload-artifact`.
- `session_id` is also an output and works with `--resume`.
  https://github.com/anthropics/claude-code-action/blob/main/action.yml
- The CLI also keeps JSONL transcripts under `~/.claude/projects/`. These are ephemeral on hosted
  runners. https://code.claude.com/docs/en/data-usage
- Artifact storage on GitHub Free is 500 MB.
  https://docs.github.com/en/billing/concepts/product-billing/github-actions

### Cost and token reporting
- The action's sanitized log shows `num_turns`, `duration_ms`, `total_cost_usd`,
  `permission_denials_count` and `modelUsage`.
  https://github.com/anthropics/claude-code-action/blob/main/base-action/src/run-claude-sdk.ts
- On a subscription, the cost figure "isn't relevant for billing purposes".
  https://code.claude.com/docs/en/costs

### Turns and timeouts
- `--max-turns`. The action fails the run if a "successful" result exceeds it.
- Turn limits per subagent: `maxTurns`.
- Combine both with the job's `timeout-minutes`.

## 6. Cross-compatibility with GitHub Copilot

| Artifact | Claude Code | Copilot CLI | Copilot cloud agent | Portable? |
| --- | --- | --- | --- | --- |
| `.claude/skills/*/SKILL.md` | yes | yes | yes | Yes (spec fields only) |
| `.github/skills`, `.agents/skills` | no | yes | yes | Use `.claude/skills` |
| `AGENTS.md` | yes, if no `CLAUDE.md` (v2.1.277+) | yes | yes (nearest wins) | Yes |
| `CLAUDE.md` | yes | yes (also `.claude/CLAUDE.md`) | root only | Yes, but beware duplication |
| `.claude/agents/*.md` | yes | not documented | not documented | Translate |
| `.github/agents/*.agent.md` | no | yes | yes | Translate |
| Hooks `.claude/settings.json` | yes | yes ("cross-tool") | no | Partial |
| Hooks `.github/hooks/*.json` | no | yes | yes | Translate |
| `.mcp.json` | yes | yes | no (repo settings UI) | Partial |

Sources:
- Copilot skills dirs: https://docs.github.com/en/copilot/concepts/agents/about-agent-skills
- Claude Code skills dirs: https://code.claude.com/docs/en/skills
- AGENTS.md in Claude Code: https://code.claude.com/docs/en/memory#agents-md
- Copilot CLI instruction files:
  https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-custom-instructions
- Cloud agent instruction files:
  https://docs.github.com/en/copilot/how-tos/configure-custom-instructions/add-repository-instructions
- Copilot CLI agents dirs (`.github/agents/`, `~/.copilot/agents/`):
  https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/create-custom-agents-for-cli
- Copilot hooks: https://docs.github.com/en/copilot/reference/hooks-reference
- Copilot CLI MCP: https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-mcp-servers
- Cloud agent MCP: https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/configure-mcp-servers

### What must be translated
- **Agents.**
  - Fields shared by both formats: `name`, `description`, `tools`, `model`.
  - Copilot `tools` accepts Claude tool names as aliases: `Read` → `read`, `Edit`/`Write` → `edit`,
    `Bash` → `execute`, `Grep`/`Glob` → `search`, `Task` → `agent`.
    https://docs.github.com/en/copilot/reference/custom-agents-configuration
  - Claude-only fields: `skills`, `permissionMode`, `maxTurns`, `hooks`, `effort`, `isolation`.
  - Copilot-only fields: `target`, `mcp-servers`, `disable-model-invocation`, `user-invocable`.
  - `model` values differ between products. **Unverified:** Copilot's accepted model strings.
  - **Inference:** keep one canonical agent spec in the product config and generate both formats.
- **Instructions.**
  - Claude Code reads `AGENTS.md` only when no `CLAUDE.md` is present, by default.
  - Copilot CLI "does not define a general precedence order" and combines every file it reads, so
    the same text in both files gets loaded twice.
  - **Inference:** use `AGENTS.md` as canonical, with no `CLAUDE.md` or one that only imports
    `@AGENTS.md`.
- **Hooks.**
  - The schemas differ: Copilot uses `version: 1`, camelCase events and a `bash` field.
  - The cloud agent honors only the `bash` field and ignores `.claude/settings.json`.
- **MCP.**
  - The cloud agent takes JSON in repo settings, needs a `tools` array, and can only read secrets
    prefixed `COPILOT_MCP_`.
  - OAuth remote servers are not supported in the cloud agent.

## 7. GitHub side of the action

### Identity
- Option 1, the official Claude GitHub App. Its full permission set includes Contents, Issues, Pull
  requests, Actions and Workflows (read and write).
  https://code.claude.com/docs/en/github-actions#github-app-permissions
- Option 2, a custom app with Contents, Issues and Pull requests read/write. It can be made for a
  personal account with the action's manifest tool.
  https://github.com/anthropics/claude-code-action/blob/main/docs/setup.md
- Option 3, `GITHUB_TOKEN`.
- The default app path needs `id-token: write`.
  https://github.com/anthropics/claude-code-action/blob/main/docs/faq.md

### Triggers
- Interactive mode (no `prompt`): `@claude` in `issue_comment`, `pull_request_review_comment`,
  `pull_request_review` and `issues` bodies or titles, plus the `assignee_trigger` and
  `label_trigger` inputs. https://code.claude.com/docs/en/github-actions#interactive-and-automation-modes
- Automation mode (with `prompt`): "runs automatically" on any event, including `schedule`,
  `pull_request`, `repository_dispatch` and `workflow_dispatch`. The official example is
  `examples/manual-code-analysis.yml`. One doc page still says `workflow_dispatch` is "coming soon",
  which is stale.
  - https://github.com/anthropics/claude-code-action/blob/main/docs/custom-automations.md
  - https://github.com/anthropics/claude-code-action/blob/main/docs/security.md
- Actor checks:
  - The triggering user needs write access.
  - Bots are rejected unless listed in `allowed_bots`.
  - Dispatch and schedule events skip the write check.
  - https://code.claude.com/docs/en/github-actions#who-can-trigger-runs
- **Inference:** a merged-PR → next-stage chain triggered by a bot will need `allowed_bots`, or a
  `workflow_dispatch` hand-off.

### PRs and chaining
- Claude "doesn't create PRs by default". It pushes to a `claude/...` branch and links a prefilled
  PR page. It cannot approve PRs or submit formal reviews, and it won't rebase or force-push.
  - https://github.com/anthropics/claude-code-action/blob/main/docs/faq.md
  - https://github.com/anthropics/claude-code-action/blob/main/docs/capabilities-and-limitations.md
- **Inference:** to open PRs automatically, allow `Bash(gh pr create:*)` or add a later workflow
  step that runs `gh pr create` with the app token.
- Pushes made with the Claude App or a custom app token do trigger CI.
  https://code.claude.com/docs/en/github-actions#ci-not-running-on-claudes-commits
- `GITHUB_TOKEN` events "will not create a new workflow run". The exceptions are
  `workflow_dispatch` and `repository_dispatch`, plus `pull_request` events, which wait for
  approval. https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow
- The FAQ says the app "doesn't have workflow write access", but the docs' permission table lists
  Workflows read/write. **Unverified** which is current in practice.

### Private repo on GitHub Free
- Nothing in the docs restricts the action to public repos or paid plans (**inference**; no explicit
  statement found).
- GitHub Free private repos get "$12 USD of included compute usage per month", about 2,000 Linux
  2-core minutes at $0.006/min. https://docs.github.com/en/billing/concepts/product-billing/github-actions
- **Limit for the workflow design:** protected branches, required reviewers and CODEOWNERS are
  **not** available in private repos on GitHub Free; they need Pro.
  https://docs.github.com/en/get-started/learning-about-github/githubs-plans
