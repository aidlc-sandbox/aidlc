# Copilot in the sandbox at no cost

Map: [Release 1 map](../map.md)
Type: research
Status: resolved

## Question

Can the sandbox run the Copilot runtime without spending anything, so that a Copilot adapter
could be tested there and not only in the corporate environment?

The sandbox is the free organization `aidlc-sandbox` with the public repository
`aidlc-sandbox/aidlc`, on GitHub Free. Find out:

- whether GitHub Agentic Workflows (`gh-aw`) on the Copilot engine can run there, and with
  which credential. Check whether a fine-grained PAT in `COPILOT_GITHUB_TOKEN` from an account
  on Copilot Free is accepted, and whether `permissions: copilot-requests: write` needs
  centralized billing or a paid plan;
- whether `copilot -p` in GitHub Actions works on Copilot Free with such a token;
- the limits that would apply on Copilot Free: requests per month, premium requests, which
  models (Sonnet, Opus, Fable aliases), and what happens when a limit is hit;
- whether any step (enabling Copilot, the Copilot CLI, `gh-aw`, an org-level Copilot setting)
  starts a paid trial or asks for a payment method;
- whether Copilot Free is allowed for automated use in CI under its terms.

Answer with the cheapest working setup, or a clear "not possible at no cost" with the reason.
The corporate environment is paid and out of this question.

## Answer

`gh-aw` on the Copilot engine cannot run in the sandbox at no cost. Plain `copilot -p` in
Actions on Copilot Free probably can, but no run has confirmed it yet.

Full findings are on the branch `research/copilot-in-the-sandbox-at-no-cost`, commit
`864a910`, never merged:

    git show research/copilot-in-the-sandbox-at-no-cost:docs/research/2026-11-30-copilot-in-the-sandbox-at-no-cost.md

**Findings**

- **`gh-aw` does not work on Copilot Free.** A `gh-aw` collaborator wrote: "Copilot Free
  doesn't work with the Copilot engine today, and there's no workaround on Free" (issue
  closed as not planned, 2026-11-24). The cause is that `gh-aw`'s firewall proxy always sends
  a concrete model, and Free accepts only automatic model selection.
- **`copilot-requests: write` needs a paid organization plan:** Copilot Business, or metered
  Copilot access with centralized billing.
  - If a workflow declares it, `COPILOT_GITHUB_TOKEN` is ignored.
- **The cheapest candidate at no cost** is `copilot -p ... --no-ask-user` in a standard Actions
  job:
  - authenticated by a fine-grained PAT with "Copilot Requests" from the developer's own
    account on Copilot Free, stored as `COPILOT_GITHUB_TOKEN`;
  - with no `--model` and no `copilot-requests: write`;
  - Copilot Free includes Copilot CLI ("All plans include Copilot CLI").
  
  **Unverified** inside Actions: a single dispatched run settles it.
- **Models on Free:** automatic selection of "entry level models" only, with no Sonnet, Opus
  or Fable alias. Model mapping cannot be tested at no cost.
- **Limits.** Free has a monthly allowance of AI credits whose size is not published. It resets
  on the 1st at 00:00 UTC. Past the limit the only offer is to upgrade.
  - **Inference:** runs fail until the reset and nothing is charged.
- **Payment.** Activating Copilot Free needs no card. Upgrading or buying Copilot for the
  organization does, so neither is ever done.
- **Terms.**
  - Copilot Free is "intended for individual use only". The developer's own experiments fit;
    a company workflow would not.
  - No clause forbids CI use, but "excessive automated bulk activity" and sharing tokens to
    get around limits are forbidden.
- **The PAT owner matters.** An account that holds an organization's Copilot seat is not
  eligible for Free, and its PAT would bill that organization. Never use such an account in
  the sandbox.

**Consequences for the map**

- "gh-aw spike" runs on `engine: claude` with the developer's Anthropic API credit. `copilot`
  is not free.
- "Copilot adapter in release 1" can test `copilot -p` on Copilot Free, but not `gh-aw` on
  Copilot or the model mapping.

**Portability:** none of this applies to the corporate environment, where Copilot is paid
through the organization and `gh-aw` uses `copilot-requests: write` with the models the
organization enables.
