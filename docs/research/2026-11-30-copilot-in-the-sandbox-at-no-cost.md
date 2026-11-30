# Research: Copilot in the sandbox at no cost (2026-11-30)

A research agent gathered these findings on 2026-11-30 for ticket
`.scratch/release-1/issues/21-copilot-in-the-sandbox-at-no-cost.md`. Sources are GitHub Docs
(docs.github.com), the github.blog changelog, github.com/features, the GitHub Terms of Service,
and the `github/gh-aw`, `github/gh-aw-firewall` and `github/copilot-cli` repositories. Nothing was
signed up for, enabled or changed while gathering them.

Claims marked **unverified** were not confirmed against a primary source. **Inference** marks a
conclusion drawn from cited facts, not a fact a source states. Issue reports from people outside
GitHub are labelled as such: they are evidence, not documentation. Copilot billing and plans
changed several times in 2026, so re-check before relying on anything here.

This file builds on `2026-11-29-copilot-as-the-corporate-runtime.md` (on the branch
`research/copilot-as-the-corporate-runtime`, sections 2 and 3) and on sections 2 and 5 of
`2026-11-29-sandbox-github-free.md`. It does not repeat them.

## Verdict

- **gh-aw on the Copilot engine: not possible at no cost.**
  - The organization-billed path (`copilot-requests: write`) needs a Copilot subscription with
    centralized billing on the organization. That means Copilot Business or Copilot access, both
    paid (section 2).
  - The PAT path (`COPILOT_GITHUB_TOKEN`) from a Copilot Free account fails on every request with
    `400 model_not_supported`. A gh-aw maintainer confirmed on 2026-11-17: "Copilot Free doesn't
    work with the Copilot engine today, and there's no workaround on Free" (section 3).
- **Plain `copilot -p` in Actions with a Copilot Free PAT: probably works, with tight limits.**
  - This is the cheapest candidate setup, and the only zero-cost one found.
  - GitHub documents this path for "all plans". Copilot Free includes Copilot CLI.
  - The CLI must not pin a model: no `--model` and no `COPILOT_MODEL`. Copilot Free accepts only
    native auto model selection.
  - Whether it works in Actions is **unverified**. The only evidence is an outside report that the
    same CLI and the same Free PAT worked outside Actions without `--model` (section 4).
- **What the sandbox could test this way:** the adapter's mechanics, meaning install, auth,
  headless run, tool allowlists, and the pull request opened by the workflow.
  - It could not test model choice (Sonnet, Opus, Fable).
  - It could not test gh-aw's guardrails and safe outputs.
  - The monthly allowance is small and its size is not published. When it runs out, usage stops
    until the 1st of the next month.
- **No payment method is needed for Copilot Free.** Every other Copilot path in the sandbox needs
  a paid plan or a payment method (section 6).
- **Terms:** nothing found forbids CI use of Copilot Free, and GitHub documents the PAT-in-Actions
  path itself. Two points need care, though (section 7):
  - Copilot Free is described as "intended for individual use only (not suitable for
    organizations or enterprises)".
  - The PAT owner must not already get Copilot through an organization. Copilot Free is not
    available to such an account, and usage would bill that organization.

### Cheapest working setup (candidate, untested)

1. Use a personal account that is eligible for Copilot Free and activate Copilot Free on it. The
   account must have no organization Copilot seat. Either the sandbox owner's account or a
   dedicated machine account (section 7).
2. On that account, create a fine-grained PAT with the account permission "Copilot Requests". The
   resource owner must be the personal account. Store it as the repository secret
   `COPILOT_GITHUB_TOKEN` in `aidlc-sandbox/aidlc`.
3. In the workflow:
   - Install `@github/copilot`.
   - Run `copilot -p "<prompt>" --no-ask-user` plus explicit `--allow-tool` flags.
   - Pass no `--model` and do not set `COPILOT_MODEL`.
   - Do **not** declare `permissions: copilot-requests: write`.
4. Run it on standard GitHub-hosted runners. They are free in public repositories.
5. Expect it to stop when the Free allowance runs out. There is no way to keep going without
   upgrading.

A single manual `workflow_dispatch` run would settle the open question in section 4.

## 1. What Copilot Free includes

- Price $0. Free "provides limited access to a selection of Copilot features allowing you to try
  AI-powered coding assistance at no cost".
  https://docs.github.com/en/copilot/get-started/plans
- **Copilot CLI is included.**
  - "All plans include Copilot CLI and the Copilot app."
  - The feature table lists Copilot CLI as "Included" for Free.
  - https://docs.github.com/en/copilot/get-started/plans
- **Agents.** The Free column reads as follows
  (https://docs.github.com/en/copilot/get-started/plans):
  - Agent mode and MCP: "Included".
  - Copilot in the cloud: "Not included".
  - Third-party agents: "Not included".
  - Copilot code review: only "Review selection" in VS Code.
- **Models.**
  - "On Copilot Free and Copilot Student plans, access to models is available through auto model
    selection only."
    https://docs.github.com/en/copilot/get-started/plans
  - Since 2026-06-24, auto is "the default and only model selection experience" for Free and
    Student.
    https://github.blog/changelog/2026-06-24-changes-to-model-selection-for-free-and-student-plans/
- **Allowance.**
  - "Copilot Free and Copilot Student both have an allowance of AI credits."
  - Free "includes 2000 code completions per month".
  - The docs give **no number** for the Free AI credit allowance. Paid plans list theirs: Pro has
    1,500 in total, Pro+ 7,000 and Max 20,000.
  - https://docs.github.com/en/copilot/concepts/billing-and-usage/individuals/billing
  - The marketing page describes Free as "Limited chat and agent usage" and "access to entry level
    models per month".
    https://github.com/features/copilot/plans
  - The size of the Free allowance is **unverified**.
- **Copilot CLI consumes AI credits.** At 1 AI credit = $0.01, the cost depends on model and
  tokens.
  https://docs.github.com/en/copilot/concepts/billing-and-usage/individuals/billing
- **Reset.** The allowance resets at "00:00:00 UTC on the first day of each calendar month".
  Unused credits are forfeited.
  https://docs.github.com/en/copilot/concepts/billing-and-usage/individuals/billing
- **Eligibility.** Copilot Free is not available if you have a managed user account or "are
  assigned a Copilot seat through an organization". It is also not available with an existing
  Pro, Pro+ or Max plan, Copilot Student, or free Pro as a teacher or maintainer.
  https://docs.github.com/en/copilot/how-tos/manage-your-account/get-started-with-a-copilot-plan
- **Premium requests are legacy.** The premium-request page now applies only to "Copilot Pro and
  Copilot Pro+ subscribers on an existing annual plan". Under usage-based billing, everything is
  measured in AI credits.
  https://docs.github.com/en/copilot/concepts/billing/copilot-requests

## 2. `permissions: copilot-requests: write` needs a paid organization plan

- gh-aw: this path "requires an organization-owned repository, a Copilot subscription with
  centralized billing enabled". "It is not available in personal repositories."
  https://github.github.com/gh-aw/reference/auth/
- gh-aw billing: "Inference is charged as AI Credits (AIC) against the organization's Copilot
  tenant". The organization must have centralized billing enabled for Copilot requests.
  https://github.github.com/gh-aw/reference/billing/
- Copilot docs: in an organization-owned repository, usage "is metered directly to the
  organization".
  - It needs the policy "Allow use of Copilot CLI billed to the organization".
  - That policy "is enabled by default for organizations with Copilot CLI turned on".
  - https://docs.github.com/en/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/copilot-cli-in-github-actions
  - https://docs.github.com/en/copilot/how-tos/copilot-cli/use-copilot-cli-in-actions
- Organization Copilot plans are all paid:
  - Copilot Business costs $19 per user per month and Enterprise $39.
  - Copilot access has no included allowance: "Metered usage is billed from the first use".
  - https://docs.github.com/en/copilot/concepts/billing-and-usage/organizations-and-enterprises/billing
  - Subscribing an organization goes through the Copilot purchase page.
    https://docs.github.com/en/copilot/how-tos/administer-copilot/manage-for-organization/manage-plan/subscribe
- The same applies to the GitHub App installation-token path: "The organization that owns the
  installation pays for the usage".
  https://docs.github.com/en/copilot/concepts/billing-and-usage/organizations-and-enterprises/billing
- **Inference:** `aidlc-sandbox` has no Copilot plan, so a workflow that declares
  `copilot-requests: write` gets the documented error "The GitHub Actions token does not have
  Copilot inference access for this organization".
  https://github.github.com/gh-aw/reference/auth/
- Pitfall: when `copilot-requests: write` is declared, "Any value set for `COPILOT_GITHUB_TOKEN`
  or `GH_AW_GITHUB_TOKEN` is **ignored** for inference". Declare `copilot-requests: none` in
  gh-aw, or leave the permission out of a plain workflow.
  https://github.github.com/gh-aw/reference/auth/ ,
  https://github.github.com/gh-aw/reference/billing/

## 3. gh-aw on the Copilot engine with a Copilot Free PAT: does not work

- The PAT path itself is documented:
  - It needs a fine-grained PAT whose resource owner is "your **user account**, not an
    organization", with "Copilot Requests" set to Read.
  - It is meant "for example, in personal repositories or when centralized org billing is not
    available".
  - Inference is "attributed to (and limited by) the PAT owner's Copilot entitlements".
  - https://github.github.com/gh-aw/reference/auth/
  - https://github.github.com/gh-aw/reference/billing/
- The GA changelog: "Using the default GitHub Copilot CLI engine to power a workflow requires a
  Copilot license". It says nothing about Free specifically.
  https://github.blog/changelog/2026-10-28-github-agentic-workflows-generally-available
- **Copilot Free is rejected in practice.**
  - Issue #46531 (2026-07, outside reporter): on a Copilot Free account with a valid Free PAT,
    the Copilot engine "fails with `400 The requested model is not supported` in every
    configuration", including a pinned `gpt-5-mini` and `model: auto`.
    https://github.com/github/gh-aw/issues/46531
  - Issue #74814 (2026-11, outside reporter, gh-aw v1.0.1): reports the same `400
    model_not_supported`. The run was a personal public repository with a Free PAT.
    https://github.com/github/gh-aw/issues/74814
  - On 2026-11-17 a repository collaborator replied: "Copilot Free doesn't work with the Copilot
    engine today, and there's no workaround on Free." The options offered were "a paid Copilot
    plan" or another engine with an API key.
  - The issue was closed as not planned on 2026-11-24.
  - https://github.com/github/gh-aw/issues/74814
- **The cause.**
  - gh-aw runs the Copilot CLI behind the gh-aw firewall (AWF) proxy in offline/BYOK mode, so
    every request carries a concrete model. Copilot Free "rejects every concrete model", and it
    rejects the literal `auto` too.
  - AWF documents it: "Native CLI Auto is not currently supported through AWF's
    credential-isolating proxy launch."
  - https://github.com/github/gh-aw-firewall/blob/main/docs/api-proxy-sidecar.md#copilot-cli-native-auto-routing-not-supported
- **Other gh-aw engines are not free either.**
  - Claude needs `ANTHROPIC_API_KEY`, Codex `OPENAI_API_KEY` and Gemini `GEMINI_API_KEY`.
    https://github.com/github/gh-aw/issues/74814
  - The earlier research found that gh-aw's Claude engine does not accept
    `CLAUDE_CODE_OAUTH_TOKEN`.

## 4. `copilot -p` in Actions with a Copilot Free PAT: probably works

What the docs say:

- Copilot CLI is included in all plans, Copilot Free among them (section 1).
- GitHub's Actions guide shows `COPILOT_GITHUB_TOKEN: ${{ secrets.PERSONAL_ACCESS_TOKEN }}` and
  `copilot -p "..." --allow-tool=... --no-ask-user`.
  - The PAT path is offered "if your organization has not enabled the policy, or if you want usage
    billed to a specific user's Copilot seat".
  - No plan restriction is stated.
  - https://docs.github.com/en/copilot/how-tos/copilot-cli/automate-copilot-cli/automate-with-actions
- **Authentication.**
  - "With a PAT, the workflow authenticates as the user who created the PAT", and "AI credits are
    drawn from that user's Copilot seat entitlements".
    https://docs.github.com/en/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/copilot-cli-in-github-actions
  - Supported tokens are fine-grained PATs (`github_pat_`), OAuth (`gho_`) and App user-to-server
    (`ghu_`). Classic PATs (`ghp_`) are not supported.
  - Precedence: `COPILOT_GITHUB_TOKEN`, then `GH_TOKEN`, then `GITHUB_TOKEN`.
  - "The Copilot Requests permission is only available on user-owned fine-grained personal access
    tokens."
  - https://docs.github.com/en/copilot/how-tos/copilot-cli/set-up-copilot-cli/authenticate-copilot-cli
- **Model choice.** "The models available to you depend on your Copilot plan."
  https://docs.github.com/en/copilot/how-tos/copilot-cli/use-copilot-cli/choose-a-model

What has been observed:

- Issue #46531, outside reporter: "The identical CLI version with the identical PAT works outside
  Actions: with no `--model` flag it auto-routes to `gpt-5-mini` and completes normally (0.33 AI
  credits)."
- The same reporter: "the CLI rejects explicit `--model` values for this plan even locally, while
  auto-routing works."
- https://github.com/github/gh-aw/issues/46531

Conclusion and caveats:

- **Inference:** plain `copilot -p` in Actions does not go through the AWF proxy. With no model
  pinned, it should use native auto just as it does on a laptop.
- That it works in a GitHub Actions job is **unverified**: no primary source and no observed run
  confirms it.
- `GITHUB_TOKEN` must not be used for inference here. In an organization-owned repository it is
  billed to the organization (section 2).
- Outside reports show confusing errors on Free when the allowance is exhausted or the CLI is old,
  for example "No model available. Check policy enablement". Treat that message as a possible
  quota signal and keep the CLI current.
  https://github.com/github/copilot-cli/issues/4405

## 5. Limits on Copilot Free

- **Requests.**
  - The monthly AI credit allowance exists, but its size is not published (**unverified**).
  - Completions are capped at 2,000 per month. They are irrelevant to `copilot -p`.
  - https://docs.github.com/en/copilot/concepts/billing-and-usage/individuals/billing
- **Premium requests.** These no longer apply under usage-based billing (section 1).
- **Models: no Sonnet, Opus or Fable aliases.**
  - Free gets auto selection only. An explicit `--model` is rejected (outside report, section 4).
  - The auto table includes Claude Haiku 4.5, Sonnet 5, Sonnet 5.5 and Opus 5.5, but no Fable
    model. Available models "may be limited by model policies".
    https://docs.github.com/en/copilot/reference/ai-models/supported-models
  - The marketing page names "Haiku 4.5, GPT-5 mini, and more" and "entry level models" for Free.
    https://github.com/features/copilot/plans
  - **Inference:** on Free, auto routes to entry-level models, and the agent cannot ask for a
    stronger one.
- **When the limit is hit.**
  - Copilot Free: "For usage beyond the free plan limits, upgrade to Copilot Pro."
    https://docs.github.com/en/billing/concepts/product-billing/github-copilot-licenses
  - Free users who reach the limit see "a message with your reset date and a link to upgrade". In
    other clients they see "an error message".
    https://docs.github.com/en/copilot/how-tos/manage-your-account/get-started-with-a-copilot-plan
  - The individual billing page also mentions budgets for "additional usage", but it does not say
    Free users can use them.
    https://docs.github.com/en/copilot/concepts/billing-and-usage/individuals/billing
  - **Inference:** on Free, the workflow fails until 00:00 UTC on the 1st, and nothing is charged.
- **Actions minutes.** Standard GitHub-hosted runners in public repositories "remain free". Larger
  runners are billed.
  https://docs.github.com/en/billing/concepts/product-billing/github-actions

## 6. Steps that ask for money

| Step | Payment method or trial? | Source |
| --- | --- | --- |
| Activate Copilot Free on a personal account ("Start using Copilot Free") | No. "No credit card required." | https://github.com/features/copilot/plans , https://docs.github.com/en/copilot/how-tos/manage-your-account/get-started-with-a-copilot-plan |
| Install Copilot CLI (`npm install -g @github/copilot`) | No. It is a package install. | https://docs.github.com/en/copilot/how-tos/copilot-cli/set-up-copilot-cli/install-copilot-cli |
| Install gh-aw (`gh extension install github/gh-aw`) and compile | No. **Inference:** a CLI extension, with no account change. | https://github.github.com/gh-aw/ |
| Create a fine-grained PAT with Copilot Requests | No. | https://docs.github.com/en/copilot/how-tos/copilot-cli/set-up-copilot-cli/authenticate-copilot-cli |
| Upgrade to Copilot Pro, Pro+ or Max (offered when the Free limit is hit) | **Yes.** Checkout asks for "billing information and payment details" and may place an authorization hold. | https://docs.github.com/en/copilot/how-tos/manage-your-account/get-started-with-a-copilot-plan |
| Enable Copilot for the `aidlc-sandbox` organization (Business) | **Yes.** It is a purchase. **Inference:** it needs a payment method. | https://docs.github.com/en/copilot/how-tos/administer-copilot/manage-for-organization/manage-plan/subscribe |
| Org policy "Allow use of Copilot CLI billed to the organization" | **Inference:** it exists only once the organization has Copilot, so it needs the purchase above. | https://docs.github.com/en/copilot/how-tos/copilot-cli/use-copilot-cli-in-actions |
| Enterprise Cloud trial as a route to Copilot | No payment method is needed for the trial, but Copilot is not included. The docs say: "To arrange a separate Copilot trial, contact GitHub's Sales team." | https://docs.github.com/en/get-started/signing-up-for-github/setting-up-a-trial-of-github-enterprise-cloud |

- Avoid any "Upgrade" prompt that appears when the Free allowance runs out. It is the only point in
  the zero-cost setup where a payment flow is offered.

## 7. Terms: is Copilot Free allowed in CI?

- Copilot use outside Business, Enterprise and Microsoft purchases "is governed by Section J (AI
  Features) of the GitHub Terms of Service".
  https://docs.github.com/en/site-policy/github-terms/github-terms-for-additional-products-and-features#github-copilot
- Section J covers ownership, use of Input and Output for training (with an opt-out), disclaimers
  and indemnity. It has **no clause on automated or CI use**.
  https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#j-ai-features-training-and-your-data
- GitHub documents PAT-in-Actions for the CLI with no plan restriction. GitHub Docs even call the
  token environment variable "Recommended for CI/CD pipelines".
  https://docs.github.com/en/copilot/how-tos/copilot-cli/automate-copilot-cli/automate-with-actions ,
  https://docs.github.com/en/copilot/how-tos/copilot-cli/set-up-copilot-cli/authenticate-copilot-cli
- Points that constrain it:
  - **Individual use.** Copilot Free is "Intended for **individual use only** (not suitable for
    organizations or enterprises)".
    https://docs.github.com/en/billing/concepts/product-billing/github-copilot-licenses
    **Inference:** a solo owner's experiments in their own sandbox fit that. Using a Free account
    to serve a company's workflow does not.
  - **Machine accounts.** One person "may maintain no more than one free machine account in
    addition to your free Personal Account". It must be set up by a human who is responsible for
    it.
    https://docs.github.com/en/site-policy/github-terms/github-terms-of-service
    Whether a machine account may hold Copilot Free is **unverified**, because no source addresses
    it.
  - **No token sharing to beat limits.** "You may not share API tokens to exceed GitHub's rate
    limitations."
    https://docs.github.com/en/site-policy/github-terms/github-terms-of-service
    **Inference:** this rules out rotating several Free accounts' PATs to stretch the allowance.
  - **No excessive automated activity.** The Acceptable Use Policies forbid "excessive automated
    bulk activity".
    https://docs.github.com/en/site-policy/acceptable-use-policies/github-acceptable-use-policies
- **Training opt-out.** On Free, Inputs and Outputs may be used for model training unless the
  account opts out. The sandbox repository is public, and the product is Northwind Lending's, so
  the opt-out is worth setting on the PAT owner's account.
  https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#j-ai-features-training-and-your-data
- **Corporate seat.** A personal account that holds a Copilot seat from an organization is not
  eligible for Copilot Free (section 1). **Inference:** a PAT from such an account would bill that
  organization. Never use it in the sandbox.

## 8. Open questions

- Does `copilot -p` with no `--model` and a Copilot Free PAT complete in a GitHub Actions job? One
  manual run would settle it (section 4).
- How large is the Copilot Free AI credit allowance, and how many adapter runs does it cover? The
  number is not published. The run's usage summary or the account's usage page would show it.
- Which models does auto pick for Free in the CLI? It can be read from the CLI's output during the
  test run.
- May a machine account hold Copilot Free? No source addresses it.
