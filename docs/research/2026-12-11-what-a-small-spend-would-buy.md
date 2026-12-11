# Research: what a small spend would buy the sandbox (2026-12-11)

A research agent gathered these findings on 2026-12-11 for ticket
`.scratch/sandbox-before-production/issues/02-what-a-small-spend-would-buy.md`. Sources are GitHub
Docs (docs.github.com and its source, `github/docs`), the github.blog changelog, the `gh-aw`
documentation and its source at the pinned `v1.2.2`, `gh-aw` issues, Anthropic's docs and help
centre, and this repository's own records (tickets 73, 74, 80 and 81, the organization's billing
usage). Nothing was bought, signed up for, enabled or changed while gathering them.

Claims marked **Unverified** were not confirmed against a primary source. **Inference** marks a
conclusion drawn from cited facts, not a fact a source states. Issue reports by people outside
GitHub are labelled as such. Copilot plans and billing changed several times in 2026: re-check
before paying.

This note builds on `2026-11-30-copilot-in-the-sandbox-at-no-cost.md` (branch
`research/copilot-in-the-sandbox-at-no-cost`): Copilot Free does not work with `gh-aw`, because
the firewall's proxy always sends a concrete model. It does not repeat that.

## Answer

- **Anthropic API credit is the cheapest spend that settles the most.** About 3.2 USD buys a gate
  loop on `engine: claude`, about 4.2 to 5.5 USD a Code execution (before threat detection). The
  minimum purchase is 5 USD, credit is prepaid, and requests stop at a zero balance unless
  auto-reload is on. It settles the four Wave 0 items that need any `gh-aw` run, not a Copilot
  one: Early check 3 (as far as `gh-aw`'s own sandbox goes), the complete Agent record, the turn
  count and the firewall's allow-list. It settles neither Copilot check.
- **Copilot Pro (10 USD a month, 1,500 AI credits, about 15 USD) does not offer Opus.** GitHub's
  plan table gives Claude Opus 5.5 to Pro+, Max, Business and Enterprise, not to Pro. Planning,
  Architecture and the Retrospective name `opus`, so the gate loop of Early check 1 (a Planning
  loop) cannot run unchanged on Pro, and Early check 2 can prove only `sonnet`. **Copilot Pro+**
  (39 USD a month, 7,000 credits) has both models.
- **No personal plan settles Early check 2 for the corporate setup.** The check is about the
  organization's catalog. `gh-aw` recommends `copilot-requests: write`, and its job token sees
  fewer models than a member's token: only models whose organization policy is explicitly
  `enabled` (outside reports, `gh-aw` #80551 and #83441). A personal PAT's catalog proves only the
  alias mechanics.
- **`copilot-requests: write` does not work in `aidlc-sandbox`.** GitHub Docs: organization
  billing applies "if the organization has a Copilot plan", and `gh-aw` requires "a Copilot
  subscription with centralized billing enabled". The 2026-06-11 changelog's "all Copilot plans:
  Copilot Free, Copilot Pro, ..." is about the user's plan, and in an organization-owned
  repository usage is "billed directly to the organization", which has no plan here. **Inference:**
  the changelog's list covers personally owned repositories, where usage "is billed to the
  repository owner's Copilot seat". The earlier finding holds. In the sandbox's repositories only
  `COPILOT_GITHUB_TOKEN`, a fine-grained PAT of a paid account, can drive `engine: copilot`.
- **GitHub Team (4 USD per user per month; 2 members, so 8 USD a month) is what a Run in private
  repositories needs.** It gives private repositories environment secrets, deployment branch
  policies, rulesets and CODEOWNERS. The product's environments use only secrets and branch
  policies, not required reviewers, which stay public-only below Enterprise. It is the only
  option that could prove the Blocker on private reads, once that Blocker is built. Actions
  minutes in private repositories are then billed: Team includes 18 USD (about 3,000 Linux
  minutes), and December's slice and home repository used about 2,600 minutes in 11 days.
- **Every option can be capped at its included amount, and none starts a trial today.**
  - Copilot: say no to "additional usage" at checkout, set a "Bundled AI credits" budget of 0 USD
    with "Stop usage when budget limit is reached". `gh-aw`'s own default caps are already in the
    lock files: 1,000 credits a run, 400 for threat detection, 5,000 a workflow a day.
  - Anthropic: prepaid credit stops at zero; keep auto-reload off; a workspace spend limit caps a
    project.
  - Team: an Actions budget with "Stop usage".
  - Copilot Pro trials were paused on 2026-04-10, and no source shows them back.
- **Recommendation the facts support.** Buy Anthropic API credit first, 5 to 15 USD, for the four
  engine-independent items. First check whether ticket 73's purchase left a balance, since that
  would make the spend zero (**Unverified**). Spend on Copilot only for Early check 1, and then
  pick Pro+ for one month rather than Pro, or accept a Planning window on `sonnet`. Leave Early
  check 2 to the corporate environment. Buy GitHub Team for one month only after the private-reads
  Blocker is built.

## Options mapped to Wave 0 items

Items from [the Roadmap's Wave 0](../roadmap.md#wave-0-before-production). "Yes" means one or a
few runs in the sandbox would settle the item. "Partly" says what would stay open.

| Wave 0 item | Anthropic API credit (`engine: claude`) | Copilot Pro (PAT) | Copilot Pro+ (PAT) | GitHub Team |
| --- | --- | --- | --- | --- |
| Early check 1: gate loop on `gh-aw` with `engine: copilot` | No | Partly: only with Planning moved to `sonnet` for the windows; Pro has no Opus | Yes, on the PAT path; the organization-billed token path stays corporate | No |
| Early check 2: `opus` and `sonnet` aliases in the organization's catalog | No | Partly: `sonnet` resolves against a personal catalog; `opus` finds no model | Partly: both resolve against a personal catalog, not the organization's job-token catalog | No |
| Early check 3: container engine inside `gh-aw`'s sandbox (ticket 80) | Yes for the firewall container `awf`, which wraps every engine; Copilot's own setup steps stay open | Yes, on the corporate engine itself | Yes | No |
| Complete Agent record on `gh-aw` (duration, turns, tokens, denials) | Yes: build it and read a run | Yes | Yes | No |
| Turn count on `gh-aw` | Yes for `engine: claude`; `max_turns` on Copilot stays "unverified on Copilot" | Yes on Copilot | Yes | No |
| Firewall allow-list for the agent's Bash | Yes: a Code run shows what Maven and npm need and what the firewall denies | Yes | Yes | No |
| Reads of private repositories (`github.md`, step 9) | No | No | No | Yes, once the Blocker is built |

| Option | Price | Included | Estimated cost of the sandbox's needs | How to cap | Risks |
| --- | --- | --- | --- | --- | --- |
| Anthropic API credit | Pay as you go, minimum purchase 5 USD | None | Gate loop about 3.2 USD; Code execution about 4.2 to 5.5 USD plus detection; all four items in about 10 to 15 USD | Prepaid: requests stop at zero; auto-reload off; workspace spend limit; `gh-aw`'s 1,000-credit run cap | Credit expires one year after purchase and is non-refundable; the Max plan's monthly API credits do not cover Claude Code, which `engine: claude` runs |
| Copilot Pro | 10 USD a month | 1,500 credits (1,000 base, 500 flex) | About 2 Code executions a month (450 to 590 credits each); a gate loop only on `sonnet` | No additional usage at checkout; Bundled AI credits budget of 0 USD with stop; `gh-aw` caps | No Opus; Pro on `gh-aw` not seen working (**Unverified**); sign-ups were paused in 2026; upgrade prompts near the limit |
| Copilot Pro+ | 39 USD a month | 7,000 credits (3,900 base, 3,100 flex) | Gate loop about 320 credits; with several Code executions, well within | Same as Pro | 39 USD is not "a little"; same PAT-path caveats |
| GitHub Team | 4 USD per user per month, 2 members | 18 USD of Actions (about 3,000 Linux minutes) | 8 USD for one month, plus Actions minutes past 3,000 at 0.006 USD | Actions budget with "Stop usage when budget limit is reached" | A Run plus a private home repository is close to the included minutes; needs a payment method |

## 1. The cost of one run, from the sandbox's own records

**A gate loop**, from ticket 73 (`gh-aw` v1.2.2, `engine: claude`, model `opus`, which ran as
`claude-opus-5-5`, on the API):

- Proposal 1.81 USD plus threat detection 0.37 USD; Revision 0.65 USD plus detection 0.33 USD.
  The merge runs no Agent. **The loop: 3.16 USD.**
- The 5.17 USD in the ticket also holds a first start that published nothing (2.01 USD), a fault
  fixed since (#59).
- Detection "runs the engine once more, with the Agent's model" (ticket 73).

**A Code execution**, from the Agent records of the slice's two Code pull requests (ticket 74;
`code-service` and `code-app`, model `claude-sonnet-5-5`, effort `medium`, run on Claude Code with
the subscription):

| Execution | Duration | Model requests (ticket 81) | Tokens in (from cache) | Out |
| --- | --- | --- | --- | --- |
| `depreciation-service#3` | 17 min 38 s | 115 | 26,372,443 (26,045,766) | 161,191 |
| `depreciation-app#3` | 36 min 24 s | 130 | 24,759,055 (24,478,835) | 115,305 |

Priced at Sonnet 5.5's list prices: 2 USD/MTok in, 2.50 USD 5-minute cache write, 4 USD 1-hour
cache write, 0.10 USD cache hit, 10 USD out. The same rates on the Claude API and in Copilot's
AI credits (section 3).

- Cache reads: 2.60 USD (service), 2.45 USD (app).
- The input not read from cache (326,677 and 280,220 tokens): 0.65 to 1.31 USD and 0.56 to 1.12
  USD. The record does not split it between fresh input and cache writes, hence the range.
- Output: 1.61 USD and 1.15 USD.
- **A Code execution: about 4.9 to 5.5 USD (service) and 4.2 to 4.7 USD (app), before threat
  detection.** On Sonnet, detection should cost less than the 0.33 to 0.37 USD it cost on Opus
  (**Inference**).

What makes these estimates soft:

- They come from Claude Code's harness. Copilot CLI's system prompt, tools and caching differ, so
  the token counts on `engine: copilot` will differ (**Unverified**).
- AI credits are "best-effort estimates" in `gh aw audit` (GitHub Docs, "About GitHub Agentic
  Workflows").

Sources:

- `.scratch/release-1/issues/73-gh-aw-proof-loop-on-engine-claude.md`, "Cost".
- `.scratch/release-1/issues/74-run-the-vertical-slice.md`, and the Agent records in the bodies of
  `aidlc-sandbox/depreciation-service#3` and `aidlc-sandbox/depreciation-app#3`.
- https://platform.claude.com/docs/en/about-claude/pricing

## 2. Copilot Pro and Pro+ for `engine: copilot`

### Price, credits, models

- Pro "$10 USD per month", Pro+ "$39 USD per month", Max "$100 USD per month".
  https://docs.github.com/en/copilot/get-started/plans
- Included credits: Pro 1,500 (1,000 base, 500 flex), Pro+ 7,000 (3,900 base, 3,100 flex), Max
  20,000. 1 AI credit = 0.01 USD. The allowance resets at "00:00:00 UTC on the first day of each
  calendar month"; unused credits are forfeited.
  https://docs.github.com/en/copilot/concepts/billing-and-usage/individuals/billing
- "Copilot CLI" is billed in AI credits. "Each token is priced based on the model used."
  (same page)
- **Pro has no Opus.** `data/tables/copilot/model-supported-plans.yml` in `github/docs` (last
  changed 2026-12-01), which generates the "Supported AI models per Copilot plan" table:
  - Claude Opus 5.5: `pro: false`, `pro_plus: true`, `max: true`, `business: true`,
    `enterprise: true`.
  - Claude Opus 4.8: `pro: false`, `pro_plus: true`.
  - Claude Sonnet 5.5 and Sonnet 5: `pro: true` and every other plan true.
  - https://github.com/github/docs/blob/main/data/tables/copilot/model-supported-plans.yml
  - https://docs.github.com/en/copilot/reference/ai-models/supported-models
- The product's Agent definitions: `planning`, `architecture` and `retrospective` name `opus`;
  `stories`, `design`, `code-service` and `code-app` name `sonnet` (`product/agents/*.md`).

### Alias resolution in `gh-aw`

- `gh-aw` v1.2.2's built-in aliases (`pkg/workflow/data/model_aliases.json`):
  `"opus": ["copilot/*opus*", "anthropic/*opus*"]` and
  `"sonnet": ["copilot/*sonnet*", "anthropic/*sonnet*"]`. The firewall's proxy resolves an alias
  against the catalog the credential gets.
  https://github.com/github/gh-aw/blob/v1.2.2/pkg/workflow/model_aliases.go
- **Inference:** on a Pro PAT, `sonnet` matches a Sonnet model, and `opus` finds no `copilot/`
  model, so a Planning run fails before inference. On Pro+, both match.
- The organization's catalog is a different list:
  - "The Actions job token can see fewer Copilot models than an organization member's token, even
    when the missing model is enabled in your organization's Copilot settings."
    https://github.github.com/gh-aw/reference/auth/
  - Outside report, `gh-aw` #80551 (closed 2026-12-08): on Copilot Business, the job token's
    catalog had no Opus 5.5 while the organization's seats had it. The cause, per the reporter:
    the job token gets only models whose policy state is explicitly `enabled`, not
    `delegate_to_default`. It is followed in #83441 (open).
    https://github.com/github/gh-aw/issues/80551 , https://github.com/github/gh-aw/issues/83441
  - **Inference:** Early check 2 depends on the organization's model policies and the credential
    path, so it stays a corporate check whatever the sandbox buys. What the sandbox can prove is
    that the generated workflow's `engine.model: opus` and `sonnet` resolve on Copilot at all.

### The credential in `aidlc-sandbox`

- The 2026-06-11 changelog: agentic workflows can use the built-in `GITHUB_TOKEN`; "available for
  all Copilot plans: Copilot Free, Copilot Pro, Copilot Pro+, Copilot Business, and Copilot
  Enterprise"; in organization-owned repositories, "AI credits consumed by your agentic workflow
  are billed directly to the organization"; it needs the policy "Allow use of Copilot CLI billed
  to the organization".
  https://github.blog/changelog/2026-06-11-agentic-workflows-no-longer-need-a-personal-access-token
- GitHub Docs, "About GitHub Agentic Workflows", "Enabling organization billing": "if the
  organization has a Copilot plan, we strongly recommend using GitHub Actions' built-in
  `GITHUB_TOKEN`". "If the GitHub Actions token does not have Copilot access from the organization,
  the workflow fails when it sends Copilot requests, and you should configure
  `COPILOT_GITHUB_TOKEN` instead." The page also says the Copilot engine "requires a Copilot plan".
  https://github.com/github/docs/blob/main/content/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/about-github-agentic-workflows.md
- GitHub Docs: "In an organization-owned repository, usage is metered directly to the
  organization"; "In a personally-owned repository, usage is billed to the repository owner's
  Copilot seat."
  https://docs.github.com/en/copilot/concepts/agents/copilot-cli/copilot-cli-in-github-actions
- `gh-aw`: `copilot-requests: write` "requires an organization-owned repository, a Copilot
  subscription with centralized billing enabled", and "is not available in personal repositories"
  (this last part contradicts GitHub Docs on personal repositories; it does not matter here).
  https://github.github.com/gh-aw/reference/auth/
- **Settled:** `aidlc-sandbox` is on GitHub Free with no Copilot plan
  (`gh api orgs/aidlc-sandbox`: `"name": "free"`). Its repositories cannot use
  `copilot-requests: write`. The path is `COPILOT_GITHUB_TOKEN`: a fine-grained PAT whose resource
  owner is the user account, with "Copilot Requests" set to Read. Inference "is attributed to (and
  limited by) the PAT owner's Copilot entitlements".
  https://github.github.com/gh-aw/reference/billing/
- **Unverified:** that a Pro or Pro+ PAT works with `gh-aw` v1.2.2. No report of a Pro run was
  found. Free and Student fail, because they allow only automatic model selection (outside
  reports, `gh-aw` #74814 and #85187); Pro and Pro+ allow choosing a model, which is what the proxy
  needs (**Inference**). One more outside report, `gh-aw` #74240, saw PAT-backed catalog requests
  return 401 on `engine: claude` routed through Copilot, from 2026-11-02; it says the Copilot
  engine's path is different. A first probe run should read
  `sandbox/firewall/logs/api-proxy-logs/models.json` in the run's `agent` artifact.

### What happens past the included usage, and how to cap it

- When the credits are exhausted, a user can upgrade, "Stay on your existing plan and pay for
  more usage" by setting a budget for additional usage, or "wait until the next monthly cycle".
  https://docs.github.com/en/copilot/concepts/billing-and-usage/individuals/billing
- Checkout asks for it explicitly: "To enable usage beyond your included allowance, select **Yes,
  I want to enable additional usage for Copilot**. You can change this setting at any time."
  **Inference:** not selecting it leaves usage stopped at the allowance.
  https://docs.github.com/en/copilot/how-tos/manage-your-account/get-started-with-a-copilot-plan
- "To avoid charges beyond your plan, create or edit a Bundled AI credits budget, set it to $0
  USD."
  https://docs.github.com/en/copilot/reference/copilot-billing/models-and-pricing
- A personal budget can "stop any usage and further spending once the budget limit is reached"
  with **Stop usage when budget limit is reached**; without it, only an email is sent.
  https://docs.github.com/en/billing/how-tos/set-up-budgets
- **`gh-aw`'s own caps, already in this repository's lock files** (all seven
  `aidlc-agent-*.lock.yml`): `GH_AW_DEFAULT_MAX_AI_CREDITS || '1000'` per run,
  `GH_AW_DEFAULT_DETECTION_MAX_AI_CREDITS || '400'` for detection, and
  `GH_AW_DEFAULT_MAX_DAILY_AI_CREDITS || '5000'` per workflow a day. They hold "across all
  supported engines". A tighter cap is the organization variable `GH_AW_DEFAULT_MAX_AI_CREDITS`,
  read at run time, with no recompile.
  https://github.com/github/gh-aw/blob/v1.2.2/docs/src/content/docs/reference/compiler-enterprise-environment-controls.md ,
  https://github.com/github/gh-aw/blob/v1.2.2/docs/src/content/docs/reference/cost-management.md
- Charges after the fact: additional usage "is billed after it occurs"; "You must pay for usage
  you incurred before you canceled ... or reduced your additional usage budget to $0." Cancelling
  "will take effect at the end of your current billing cycle".
  https://docs.github.com/en/copilot/concepts/billing-and-usage/individuals/billing

### Trial, payment method, sign-up

- "Pausing new GitHub Copilot Pro trials" (2026-04-10): all Pro trials, existing ones included,
  were paused. No later source shows trials back; the current plan and checkout pages mention
  none.
  https://github.blog/changelog/2026-04-10-pausing-new-github-copilot-pro-trials/
- New sign-ups for Pro, Pro+ and Max were paused from 2026-04-20. The 2026-06-01 changelog still
  says "remain paused"; the June changelog index announces a gradual reopening. **Unverified:**
  that a new subscriber can buy Pro today.
  https://github.blog/changelog/2026-06-01-updates-to-github-copilot-billing-and-plans/
- Checkout asks for "billing information and payment details", and "GitHub may place a temporary
  authorization hold on your payment method to verify it. This hold is not the subscription
  charge."
  https://docs.github.com/en/copilot/how-tos/manage-your-account/get-started-with-a-copilot-plan
- "As you approach your usage limits, Copilot prompts you to upgrade to the next tier": an upgrade
  charges the price difference at once. This is the step to refuse.

### Terms

- Pro is "Designed for individuals"
  (https://docs.github.com/en/copilot/get-started/plans). GitHub documents a user's PAT driving
  Copilot CLI in Actions, and `gh-aw` documents it "when centralized org billing is not
  available". The earlier note found no clause against CI use in Section J of the Terms of
  Service.
- The PAT owner must not hold a Copilot seat from another organization: such an account bills that
  organization (earlier note, section 7). **Unverified** for Pro specifically.

## 3. Anthropic API credit for `engine: claude`

- Prices: Claude Opus 5.5 4 USD/MTok in, 5 USD 5-minute cache write, 0.20 USD cache hit, 20 USD
  out. Sonnet 5.5 2, 2.50, 0.10, 10 USD. GitHub's AI-credit price table carries the same rates for
  these two models.
  https://platform.claude.com/docs/en/about-claude/pricing ,
  https://docs.github.com/en/copilot/reference/copilot-billing/models-and-pricing
- "The Claude API has no free tier or self-serve trial, and new accounts don't include free
  credits." "The minimum purchase is $5 USD."
  https://platform.claude.com/docs/en/about-claude/pricing
- "Credits expire one year from the purchase date, and the expiration date can't be extended."
  "All credit purchases are non-refundable." "If you run out of credits, you can no longer call
  the API or use the playground until you add more."
  https://support.claude.com/en/articles/8977456-how-do-i-pay-for-my-claude-api-usage
- Caps: auto-reload is opt-in (the same article explains turning it on); a workspace has its own
  spend limit ("To cap spending on a project, give it its own workspace and set that workspace's
  spend limit").
  https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers
- **The Max plan's monthly API credits do not help here.** Max, Ultra and Team plans include
  monthly API credits (100 USD on Max) with no payment method. They cover "Claude API, Claude
  Managed Agents, the Claude Agent SDK, and playground" and do not cover "Claude Code".
  `engine: claude` runs the Claude Code CLI with `ANTHROPIC_API_KEY`. **Inference:** those runs
  are Claude Code sessions, which the credits refuse ("Credit balance too low"). Whether the
  sandbox's subscription is Max is not recorded here.
  https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers
- Ticket 73 ran "on already-bought API credit" and spent 5.17 USD. **Unverified:** whether that
  purchase left a balance in the Console. If it did, the next runs cost no new money.
- Terms: the API runs under Anthropic's Commercial Terms; automated use is the API's normal use.

## 4. GitHub Team for the organization

- Price: "$4 USD per user per month". The pricing page offers a 30-day trial only for the
  Enterprise bundle, and mentions none for Team.
  https://github.com/pricing
- `aidlc-sandbox` has 2 members and no outside collaborators (`gh api orgs/aidlc-sandbox`:
  `filled_seats: 2`). **Inference:** 8 USD a month.
- What private repositories gain on Team (Actions deployments and environments reference):
  - "If you are using GitHub Free, environment secrets are only available in public
    repositories." Team has them in private repositories.
  - "For users on GitHub Pro or GitHub Team plans, deployment branches and tags are also available
    for private repositories."
  - Required reviewers, wait timers and custom protection rules stay "only available for public
    repositories" on Free, Pro and Team.
  - https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments
- The product's environments (`agent`, `provisioning`, `jira`, `gate`) hold secrets and two of
  them a deployment branch `main`; none has required reviewers
  (`product/config/environments/setup-checklist.md`, item 13). Rulesets and CODEOWNERS in private
  repositories are Team features too (`2026-11-29-sandbox-github-free.md`). **Inference:** on
  Team, a Run in private repositories can work as in public ones, so the private-reads Blocker
  (`docs/adoption/github.md`, step 9) can be proven in the sandbox once built.
- Actions minutes in private repositories:
  - Included: 12 USD on Free, 18 USD on Team; a standard Linux runner costs 0.006 USD a minute
    (about 3,000 minutes on Team).
  - "Without a valid payment method on file, usage is blocked once the included compute usage is
    consumed"; with one, budgets can limit spending.
  - https://docs.github.com/en/billing/concepts/product-billing/github-actions
  - The organization's December usage (`/organizations/aidlc-sandbox/settings/billing/usage`),
    from 2026-12-01 to 2026-12-11: `depreciation` 980 minutes, `depreciation-service` 357,
    `depreciation-app` 314, `aidlc` 919, `reference` 161. **Inference:** the slice's Run alone
    used about 1,650 minutes; with a private home and Reference repository, a Run is close to
    Team's included 3,000. An Actions budget with "Stop usage" keeps it at 18 USD, at the price of
    jobs stopping.
- Early check 7 (reusable workflows across private repositories) is also within reach on Team.
  **Unverified:** that Team and GitHub Enterprise Cloud behave the same for it; the corporate setup
  may use internal repositories, which Team does not have.

## 5. Steps that ask for money

| Step | Payment method? | Trial? | Cap |
| --- | --- | --- | --- |
| Buy Anthropic API credit | Yes, a card in the Console | None exists | Prepaid; auto-reload off; workspace spend limit |
| Subscribe to Copilot Pro or Pro+ | Yes, with a possible authorization hold | Pro trials paused since 2026-04-10 | Answer no to additional usage; Bundled AI credits budget 0 USD with stop; `gh-aw` run caps |
| Accept a Copilot "upgrade" prompt near the limit | Charges the difference at once | No | Refuse it |
| Upgrade `aidlc-sandbox` to GitHub Team | Yes | None mentioned for Team | Actions budget with stop; downgrade after the month |
| Claim a Max plan's API credits | No | Not a trial | Do not count on them for `engine: claude` (section 3) |

## 6. Unverified

- That a Copilot Pro or Pro+ PAT drives `gh-aw` v1.2.2's `engine: copilot` end to end. A
  `workflow_dispatch` probe from a throwaway repository would settle it on the first run.
- That new subscribers can buy Copilot Pro today, and that checkout still offers the
  additional-usage choice as quoted.
- The token counts of a Code execution under Copilot CLI's harness, and so its credit cost.
- Whether ticket 73's API purchase left a balance.
- Whether the sandbox's Claude subscription is Max, and whether its API credits refuse a Claude
  Code CLI run started with an API key (the docs say Claude Code is not covered).
- Whether GitHub Team matches GitHub Enterprise Cloud for reusable workflows across private
  repositories.
