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

**Status:** resolved

- [x] Core tests cover every outcome, the applicability rule, the exact comparison of permissions and of the baseline, and the expiry window
- [x] Live on the sandbox: the command with the developer's token; with a token that cannot read the organization, `check by hand`, never `ok`; on `corporate.yaml`, `not configured` throughout without breaking
- [x] Product documentation: a page on the Preflight under `docs/how-it-works/`, linking the generated reference page

## Comments

- **Built:** `product/scripts/core/preflight.ts` (the catalog of 24 checks, evaluated over a
  snapshot of GitHub's GET answers, asking for the paths it still needs), its 58 tests, the
  command `product/scripts/preflight.ts`, and `docs/how-it-works/preflight.md`. The environment
  file gained `github.provisioning_app`, the slug the provisioning App's check reads.
- **Verified live on 2026-12-14, with the command:**
  1. With the developer's token on `sandbox`: red, with 2 `fail`, 1 `check by hand` (the Proxy
     reviewer's token, which needs the workflow) and 21 `ok`. Both fails are real:
     - `github.provisioning-app`: the extra `secrets: write`, which ticket 10 removes;
     - `runs.settings`: `depreciation` gives no write access to `product-steward`. The team
       was added on 2026-12-11, after the repository was created on 2026-12-10, so its Role is
       a code owner there without access. This is left for the developer to fix: it is an
       action on a Run repository.
  2. With the Proxy reviewer's dispatch token, which cannot read the organization: 0 `fail`,
     20 `check by hand`, 4 `ok`. Each `ok` is a public read the token really made: that the
     organization exists, the public home repository, the Reference tag and its ruleset, and
     the public rulesets' stale-review dismissal. A non-admin token sees no bypass actors, so
     `runs.ruleset` is `check by hand` there.
  3. On `corporate.yaml`: 22 `not configured`, no read made, red, no error.
- **Not verified live:** the expiry of the Proxy reviewer's token. Its evaluation is tested in
  the core, but only the workflow of ticket 10 reads with that secret. A 404 that hides a
  private repository is tested in the core only: every sandbox repository is public.
- **Review:** the two-axis review found that a 404 under a private repository was a false
  `fail`. Every check now reads the repository first, where a 404 is `check by hand`, and Early
  check 7's check follows the home repository's own visibility.
