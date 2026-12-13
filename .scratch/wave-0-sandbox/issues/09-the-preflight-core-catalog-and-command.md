# 09: The Preflight: core, catalog and command

**What to build:** the first half of the Preflight, as
[The preflight](../../sandbox-before-production/issues/15-the-preflight.md) decides it: one core
(ADR-0017), its catalog, the command executor and the GitHub checks a caller's token can make.

- **The unit is a check.** Each check has a stable id (`github.workflow-token`,
  `gate.ruleset-stale-dismissal`, …), one owner, and the Adoption guide step or checklist line
  it verifies. It declares when it applies, from the environment file (`jira`, `runtime`,
  `engine`, `proxy_reviewer`, `new_repository_visibility`, …), and has one of four outcomes:
  `ok`, `fail`, `check by hand` or `not configured`. There is one catalog and no
  per-environment list.
- **Outcomes.**
  - A refusal caused by permissions (403, or a 404 that means one) and a setting with no API
    are `check by hand`, with the manual instruction. They are never `ok`.
  - An expiry within 30 days is `fail`, with its date and renewal command.
  - The run is red on any `fail` or `not configured`.
- **The GitHub checks:**
  - the organization;
  - the Apps' permissions, compared exactly, where an extra one is a `fail`;
  - the home repository's environments and secrets, and the reusable workflows' access setting
    (Early check 7);
  - the Reference repository;
  - every existing Run repository (Delivery repositories found by their Stub, and their
    Targets): its live `main` ruleset and environments against the whole baseline of
    `product.yaml`, with `dismiss_stale_reviews_on_push` named as the one that carries the
    Gate;
  - the Proxy reviewer's tokens and team membership, and the interaction limit and fork
    approval where they apply.
- **The command** runs one check by id, the checks of one owner, or all of them, with the
  caller's token. A check that needs an environment's secret answers
  `check by hand: run the preflight workflow with <id>`. The command never makes a model
  request.
- **The report** is a Markdown table on stdout, ordered `fail` and `not configured`, then
  `check by hand`, then `ok`. `--json` gives the same result.

It does not repeat what `test` and `npm run check` already check. `start-run` does not run it.

**Blocked by:** none. By the order of work, after 08.

**Status:** ready-for-agent

- [ ] Core tests cover every outcome, the applicability rule, the exact comparison of permissions and of the baseline, and the expiry window
- [ ] Live on the sandbox: the command with the developer's token; with a token that cannot read the organization, `check by hand`, never `ok`; on `corporate.yaml`, `not configured` throughout without breaking
- [ ] Product documentation: a page on the Preflight under `docs/how-it-works/`, linking the generated reference page
