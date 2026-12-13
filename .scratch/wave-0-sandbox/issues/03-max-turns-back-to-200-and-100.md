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

**Status:** resolved

- [x] The three Agent definitions and the regenerated `gh-aw` workflows carry the limits
- [x] `measuring.md` holds the rule, once, linking the generated reference page for the values
- [x] No page says 300 any more

## Comments

- **Verified off line.** `max_turns` is 200 in `code-service.md` and `code-app.md` and 100 in
  `architecture.md`; `npm run generate:gh-aw -- sandbox` with the pinned `gh-aw` v1.2.2 changed
  only the three workflows' `max-turns`, `GH_AW_MAX_TURNS` and hashes; `npm run generate`
  rewrote the reference page. No page under `docs/`, `product/` or `.github/` states 300 or 150
  as a turn limit; the Adoption guide's step 7 says the raise of aidlc#72 was put back.
  Typecheck, 751 tests and `npm run check` pass.
- **Verified live.** A stub tree probe
  ([aidlc-sandbox/probe-02](https://github.com/aidlc-sandbox/probe-02/actions/runs/49169124209))
  calls this branch's `aidlc.yml` with a skipped job and ends `skipped`, not `startup_failure`.
- **Not verified live:** no Agent has run under the restored limits; the next Run's records show
  them as "N of 200 turns" and "N of 100 turns".
- **The rule** is in `measuring.md`, "Tuning the limits", once; the Adoption guide's step 7 links
  it. Its Portability paragraph says the rule holds where the record counts requests, and that
  `engine: copilot` is unverified, as the runtime mapping table says.
