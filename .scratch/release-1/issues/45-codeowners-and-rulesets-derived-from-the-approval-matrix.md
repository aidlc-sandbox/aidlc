# 45: CODEOWNERS and rulesets derived from the Approval matrix

**What to build:** the generators that turn the Approval matrix and the Role-to-team mapping into a repository's CODEOWNERS and its ruleset (code-owner review, the kind's required checks, stale approvals dismissed, merge commits only, no bypass, one `required_reviewers` rule per Role where the matrix asks for one). They are pure functions with golden files made from the real `product.yaml`, so a pull request that changes the matrix shows the derived CODEOWNERS and rulesets in its diff. Nothing derived is committed to a Run repository by hand: start-run and provisioning will call these generators. See the spec, sections "Product configuration" (Derived, never committed) and "Testing Decisions" (module 10).

**Blocked by:** 44

**Status:** resolved

- [x] Delivery kind: Plan and stories to `product-manager`; epics to `product-manager` and `functional-expert` each with `required_reviewers`; architecture decisions and Contracts to `architect`, `security`, `devops` each with `required_reviewers`; the manifest to `devops` with its own rule; designs to `ui-ux`; the specification, `docs/run.yaml`, `.github/` and the default owner to the operator
- [x] Service and app kinds: everything to `tech-lead`, `.github/` to the operator
- [x] Teams are resolved through the environment file's Role-to-team mapping; no team handle appears in `product.yaml`
- [x] Golden files for every kind; one command regenerates them; `test` fails on drift
- [x] Tests per rule of the matrix, at the pure core

## Comments

**2026-12-07, built in PR #15, merged as 41d8a0a.** Verified live:

- The workflow `test` ran green on the pull request and again on the push of the merge to
  `main`. `checks/run.ts` reported `ok` for the new check `derived ownership` next to the five
  earlier checks.
- On a throwaway public repository of `aidlc-sandbox`, with write for the six Role teams of
  the delivery kind, since deleted:
  - the derived delivery CODEOWNERS, pushed to `.github/CODEOWNERS`, gave no error from
    `GET /repos/{owner}/{repo}/codeowners/errors`;
  - the first derived ruleset was refused with HTTP 422, "Required reviewers must be unique":
    GitHub takes a team only once among the `required_reviewers` of a ruleset;
  - after the fix, the ruleset was accepted and read back with the same rules, the team ids in
    place of the slugs and the `file_patterns` as globs without a leading `/`;
  - a pull request adding `docs/adr/0001-probe.md` requested `architect`, `security` and
    `devops`, and was `BLOCKED`.

Decisions made while building:

- The core is `product/scripts/core/ownership.ts`: `deriveCodeowners()`, `deriveRuleset()`,
  `withTeamIds()` and `ownershipInputs()`, which reads the parsed `product.yaml` and
  environment file, already validated against their schemas.
- One `required_reviewers` entry per Role, holding the paths of every row that asks for it,
  because of the 422 above. `devops` gets one entry for `docs/adr/**`, `docs/contracts/**` and
  `docs/repositories.yaml`. The manifest keeps its own CODEOWNERS line. `minimum_approvals`
  is 1.
- The ruleset names teams by slug. The executor reads the ids (`GET /orgs/{org}/teams/{slug}`)
  and calls `withTeamIds()` just before it creates the ruleset. A Role with no team, or with a
  `null` team, stops the derivation, and so does `operator` in a `required_reviewers` row.
- Fixed values that are not in `product.yaml`, as in the prototype of ticket 25:
  - the ruleset is named `main`, targets `~DEFAULT_BRANCH` and is `active`;
  - it forbids deletion and force-push;
  - `required_approving_review_count: 1`, and neither last-push approval nor thread
    resolution is required;
  - the status-check rule exists only when the kind has required checks, with
    `do_not_enforce_on_create: true` and no strict policy. It names checks by `context` only.
    The tickets that fill `required_checks` decide whether an `integration_id` is needed.
- Globs become CODEOWNERS patterns anchored at the root: `dir/**` becomes `dir/`, and a
  leading `**/` is kept. A glob with `!`, `[ ]`, `#`, `\` or a space is refused.
- The golden files live under `checks/golden/sandbox/`, one CODEOWNERS and one
  `ruleset.json` per kind, made from `product.yaml` and `sandbox.yaml`. `npm run generate`
  writes them with the reference page. The check also refuses a missing file and a stray one.
- Team access per Role is left to start-run and provisioning (47, 57). Every Role that owns a
  path of the kind gets `role_team_access`, and `operator` is a login, not a team.
- The admin bypass was used to merge, as for PR #14: the `main` ruleset of the home repository
  asks for a code owner's review, and the code owner is the author.
