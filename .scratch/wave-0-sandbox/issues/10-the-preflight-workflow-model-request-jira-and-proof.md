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

**Status:** resolved

- [x] The workflow, with one job per environment, passes the invariants script and `zizmor`
- [x] The three proofs are recorded below, with the runs' links
- [x] The two checklists, the Adoption guide, `gate.md` and the Roadmap

## Comments

Resolved on 2026-12-14 by aidlc#105 and aidlc#107.

- **Verified live:**
  1. The workflow on `main`
     ([run 49259169920](https://github.com/aidlc-sandbox/aidlc/actions/runs/49259169920)) is
     green with 0 `fail`, 15 `check by hand` and 18 `ok`. Its `check by hand` lines are the
     organization's settings and the home repository's secrets and variable, which the
     provisioning App's read-only token is refused, plus the two settings with no API. The
     command with the owner's token gives 0 `fail`, 9 `check by hand` and 24 `ok`; its
     `check by hand` lines are the checks that read with the environments' secrets, plus the
     same two. Together every check is `ok`, except `jira.automation-rule` and
     `engine.usage-credits`, which have no API, and `jira.site`, which the scripts' token cannot
     read: with the administrator's token, `jira-site.ts plan` prints "Nothing to change."
     The first run
     ([49257496821](https://github.com/aidlc-sandbox/aidlc/actions/runs/49257496821)) showed
     two defects. The read-only token sees no merge settings; aidlc#107 made that `check by
     hand`. `product-steward` had no push on `depreciation`, which predates the Retrospective;
     it was granted.
  2. With `dismiss_stale_reviews_on_push` turned off on `depreciation`'s `main` ruleset, the
     workflow with `gate.ruleset-stale-dismissal`
     ([run 49259016535](https://github.com/aidlc-sandbox/aidlc/actions/runs/49259016535)) gave
     the `fail`. The setting was then restored and read back as true.
  3. The model request answered on the subscription: `opus` as claude-opus-5-5 and `sonnet` as
     claude-sonnet-5-5. It first ran from a never-merged draft probe (aidlc#106), then in both
     runs on `main`.
- **Removed:** the provisioning App's Secrets permission, set to No access and accepted on the
  installation. `github.provisioning-app` is `ok` with exactly 7 permissions. No provisioning
  has run without it yet: the next Run's provisioning proves environment secrets need no more.
- **Not verified live:** the Copilot path (`engine: copilot`, `versions.copilot_cli`), which
  the first corporate Preflight proves. A Jira token without access, a token near its expiry and
  a missing job's result are tested in the core only.
- **Review:** the two-axis review moved the guard's plan and the report's merge into the core,
  made a missing model token a failed answer, and redacted every secret's value from the
  details.
