# 10: The Preflight: workflow, model request, Jira and proof

**What to build:** the second half of
[The preflight](../../sandbox-before-production/issues/15-the-preflight.md), over ticket 09's
core.

- **A `preflight` workflow** in the home repository, started by hand, behind the usual actor
  guard (the operator). It has one job per environment (`agent`, `provisioning`, `jira`,
  `gate`), so each secret is proven where it is used. It runs one check, one owner's or all,
  and writes the report to the job summary. A check its Apps cannot read answers
  `check by hand: run the command with an owner's token`.
- **The engine credential is proven by a model request.** In the `agent` job, through the
  runtime's CLI, it makes one minimal request (one line, one turn) per model alias the Agents'
  configuration uses. This is Early check 2.
- **The Jira checks** reuse `jira-site`'s core: `ok` on "Nothing to change", otherwise a `fail`
  listing the differences. What the token cannot read without `manage:jira-configuration` is
  `check by hand`, and so are the Automation rule and the subscription's usage credits.
- **The checklists.** Each "Check:" line of `setup-checklist.md` and `jira-checklist.md` becomes
  "Check: preflight `<id>`". The manual command stays only where a check is `check by hand`.
- **The provisioning App's Secrets write** is removed (setup checklist, line 11) before the
  proof.

**Proof in the sandbox, at no cost:**
1. the workflow on the sandbox is green, and its only `check by hand` lines are the settings
   with no API;
2. `dismiss_stale_reviews_on_push` turned off on one Run repository of `depreciation` gives the
   `fail`, and the parameter is restored;
3. the model request answers on the subscription.

The Copilot path (`engine: copilot`) is proven by the first corporate Run, said once.

**Pages:**
- the Roadmap: Early checks 2 and 7 leave the list, and Early check 10 keeps only GitHub's
  refusal;
- the Adoption guide: run the Preflight before the first Run and after any change, and its
  place in the acceptance checklist;
- `docs/how-it-works/gate.md`: the parameter is verified by the Preflight.

**Blocked by:** 09

**Status:** ready-for-agent

- [ ] The workflow, with one job per environment, passes the invariants script and `zizmor`
- [ ] The three proofs are recorded below, with the runs' links
- [ ] The two checklists, the Adoption guide, `gate.md` and the Roadmap
