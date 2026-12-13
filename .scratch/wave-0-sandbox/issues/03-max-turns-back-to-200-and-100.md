# 03: `max_turns` back to 200 and 100

**What to build:** `max_turns` goes back to 200 in `product/agents/code-service.md` and
`code-app.md`, and to 100 in `architecture.md`. The other limits stay. Regenerate with
`npm run generate:gh-aw -- sandbox` (ADR-0013). `measuring.md` gains the tuning rule, applied
after the first corporate Run and after each Run since:
- an Agent's `max_turns` is twice its largest count of model requests, rounded up to the next
  50;
- its `timeout` is 1.5 times its longest execution, rounded up to the next 10 minutes;
- `max_turns` stays below the requests the `timeout` would allow at the fastest pace seen for
  that Agent.

The pages that state the raise of aidlc#72 are corrected. No new warning. See
[`max_turns`](../../sandbox-before-production/issues/09-max-turns.md) and its
[table](../../sandbox-before-production/assets/08-model-requests-of-the-slice.md).

**Blocked by:** none. By the order of work, after 02.

**Status:** ready-for-agent

- [ ] The three Agent definitions and the regenerated `gh-aw` workflows carry the limits
- [ ] `measuring.md` holds the rule, once, linking the generated reference page for the values
- [ ] No page says 300 any more
