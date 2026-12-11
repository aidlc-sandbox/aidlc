# What a small spend would buy

Map: [Sandbox before production map](../map.md)
Type: research
Status: resolved

## Question

Which Wave 0 items could the sandbox settle if the developer spent a little, and at what real
cost? For each option, what it unlocks, how much one run costs, and how spending is capped at
the included amount:

- **Copilot Pro** on the developer's personal account, for `gh-aw` with `engine: copilot`
  in the organization `aidlc-sandbox` (GitHub Free, public repositories): the credential
  (`COPILOT_GITHUB_TOKEN` from a Pro account, or `copilot-requests: write` with the
  workflow's token, which ticket 21 found needs a paid organization plan); the models and
  aliases (`opus`, `sonnet`) Pro offers; billing in AI credits since 2026-06-01 and the cost
  of a gate loop and of a Code execution, estimated from the token counts of tickets 73 and 74;
  what happens past the included usage; trials and payment methods; the terms (individual use,
  CI).
- **Anthropic API credit** for `engine: claude`: cost per run from ticket 73 (5.17 USD for a
  Planning gate loop), minimum purchase, expiry.
- **GitHub Team** for the organization: price, and whether environments in private
  repositories would let a Run in private repositories prove the Blocker on private reads.

Map each option to the items it would bring into the sandbox: Early checks 1 and 3, the
Agent record on `gh-aw`, ticket 80, the turn count on `gh-aw`, the firewall's allow-list, the
reads of private repositories.

## Answer

Anthropic API credit buys the most for the least; Copilot only for Early check 1; nothing
settles Early check 2 in the sandbox. Nothing was bought or signed up for.

Findings on the branch `research/what-a-small-spend-would-buy`, commit `3e6b9b2`, never merged:

    git show research/what-a-small-spend-would-buy:docs/research/2026-12-11-what-a-small-spend-would-buy.md

| Option | What it settles | Cost for the sandbox's needs | Cap | Risks |
| --- | --- | --- | --- | --- |
| Anthropic API credit (`engine: claude`) | Early check 3 on `gh-aw`'s real path, the complete Agent record, the turn count on `gh-aw`, the firewall's allow-list | Gate loop about 3.2 USD; a Code execution about 4.2–5.5 USD plus threat detection; 10–15 USD covers the four | Prepaid, stops at zero; auto-reload off; workspace spend limit; the lock files' AI-credit caps per run and per day | Minimum 5 USD, expires after a year, no refund |
| Copilot Pro (PAT) | The same four on the corporate engine; Early check 1 only with Planning on `sonnet` | 10 USD/month, 1,500 AI credits: about 2 Code executions | No additional usage at checkout; a 0 USD budget with "Stop usage" | **Pro has no Opus**, which Planning, Architecture and the Retrospective name; Pro on `gh-aw` never seen working; Pro sign-ups paused since 2026-04-20 |
| Copilot Pro+ (PAT) | Early check 1 on the PAT path, both aliases against a personal catalog | 39 USD/month, 7,000 AI credits | As Pro | Not a small spend |
| GitHub Team | Reads of private repositories, once built; probably Early check 7 | 4 USD per member, 2 members: 8 USD/month; private Actions past about 3,000 min are billed, and the slice used about 1,650 | Actions budget with "Stop usage" | Needs a payment method |

- **`copilot-requests: write` does not work in `aidlc-sandbox`:** it bills the organization only
  if the organization has a Copilot plan. Only `COPILOT_GITHUB_TOKEN`, a PAT from a paid account,
  works there.
- **No personal plan settles Early check 2:** the organization's catalog and policies decide
  which models the job sees.
- **No trial runs today** for Copilot Pro or GitHub Team. The Max subscription's API credits do
  not cover Claude Code, which `engine: claude` runs.
- **Recommendation of the research:** API credit first (check the Console for a balance left by
  ticket 73); Copilot only for Early check 1, as Pro+ for a month or Pro with Planning on
  `sonnet`; Team for a month only after the private reads are built.
- **Unverified:** a Pro or Pro+ PAT driving `gh-aw` v1.2.2 end to end; a Code execution's cost
  under Copilot CLI; ticket 73's remaining balance; Team behaving like Enterprise Cloud for
  reusable workflows across private repositories.

**Portability:** none of the spending carries over; in the corporate environment Copilot is paid
by the organization and `copilot-requests: write` applies.
