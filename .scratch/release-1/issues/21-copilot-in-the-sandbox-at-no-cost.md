# Copilot in the sandbox at no cost

Map: [Release 1 map](../map.md)
Type: research
Status: open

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
