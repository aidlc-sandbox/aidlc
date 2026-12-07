# 44: Product configuration, schemas and the generated reference page

**What to build:** the single source of what runs and who approves what (ADR-0010). `product.yaml` holds the Approval matrix per kind of repository, the baseline per kind, the protected paths, `revision_limit: 5` and the Jira mirror settings. `sandbox.yaml` and `corporate.yaml` share one schema and are selected by the home repository's `AIDLC_ENVIRONMENT` variable; `corporate.yaml` has every key with unknown values `null`. JSON Schemas exist for `product.yaml`, the environment files, the Agent definitions' front matter and the repository manifest, and `test` checks them on every push. A TypeScript generator writes `docs/how-it-works/reference.md` from `product/`, and `test` keeps it equal. See the spec, section "Product configuration (ADR-0010)" and "Agent definitions and Skills" (front matter table).

**Blocked by:** 42

**Status:** resolved

- [x] `product.yaml` (under `product/config/`) holds the Approval matrix with Role names only, the baseline, the protected paths (including agent configuration at any depth), `revision_limit` and the mirror settings, exactly as the spec lists them
- [x] `sandbox.yaml` filled with the sandbox's real values (runtime `claude-code`, pinned CLI and `gh-aw` versions, organization, Reference repository and its tag, Role-to-team mapping, operator login, Jira site, `cloudId`, project key, issue type ids, required-field defaults, per-Role Jira account ids and Proxy reviewer login)
- [x] `corporate.yaml` has every key, unknown values `null`, and validates against the same schema
- [x] The Agent definition schema enforces `model` in `opus`/`sonnet`, `effort` in `low`/`medium`/`high`, abstract `tools`, and the presence of `timeout` and `max_turns`
- [x] The manifest schema: per Target, identifier, kind (`service`/`app`), repository name, scaffolder, consumed Contracts, motivating decision, and nothing about permissions, teams or rulesets
- [x] `test` runs the schema checks and fails on an invalid file (tested on fixtures)
- [x] `reference.md` shows the Approval matrix, every Agent definition field, the `product.yaml` settings and the Role mappings of both environments; one command regenerates it; `test` fails when it differs
- [x] The organization-level setup checklist sits next to `sandbox.yaml`

## Comments

**2026-12-07, from ticket 43.** Pin the Reference repository `aidlc-sandbox/reference` at tag
`v0.1.0`. Its index files are `catalog/index.yaml`, `standards/index.yaml` and
`devkit/index.yaml`, each with one key, `entries`. For the organization-level setup checklist,
these settings were verified live on 2026-12-07:

- Actions retention is 90 days, for the organization and for each repository.
- The interaction limit is `collaborators_only` and expires on 2027-06-07. It lasts six months
  at most and has to be renewed.
- The agent App has organization Members read.
- `ANTHROPIC_API_KEY` is in no environment.
- Usage credits are off on the subscription. This is checked by hand.

**2026-12-07, built in PR #14, merged as 802fb38.** Verified live:

- The workflow `test` ran green on the pull request and again on the push of the merge to
  `main`. 60 `node:test` tests passed, 29 of them new. `checks/run.ts` reported `ok` for
  `configuration schemas` and `reference page` next to the three earlier checks.
- The repository variable `AIDLC_ENVIRONMENT` did not exist on the home repository. It is now
  `sandbox`.
- These values of `sandbox.yaml` were read back from GitHub:
  - the seven team slugs;
  - `aidlc-proxy-reviewer` as the only member of `functional-expert`;
  - the tag `v0.1.0` of `aidlc-sandbox/reference`, on commit 0e17f51.
  The Jira values come from tickets 06, 15, 29 and 32: the site, the `cloudId`, `AIDLC`, the
  issue types epic `10000`, story `10002`, task `10001` (Sub-task) and Review `10005`, and
  `customfield_10042` = Asset Accounting `10020`. The CLI 2.1.332 and `gh-aw` v1.2.2 are the
  versions the prototypes used.
- Every line of the setup checklist (`product/config/environments/setup-checklist.md`) was read
  back with `gh api`, except usage credits, which are checked by hand (ticket 43). Two lines
  record what was found:
  - the Actions allow-list still has the unused pattern `anthropics/claude-code-action@*`;
  - the provisioning App still has Secrets write (left to ticket 57).

Decisions made while building:

- The schemas and the checks:
  - The schemas use JSON Schema 2020-12, validated with Ajv in strict mode, and live in
    `product/schemas/`.
  - The check cores are `checks/configuration.ts` and `checks/reference-page.ts`.
    `npm run generate` (`checks/generate.ts`) writes `docs/how-it-works/reference.md`.
  - The repository manifest's schema has no file to check in the home repository, so it is
    tested on fixtures.
- In the Approval matrix:
  - An owner is a Role or `operator`.
  - `required_reviewers: true` on a row means that each owner Role gets its own rule.
  - The default owner is `operator` for delivery and `tech-lead` for service and app.
  - The Specification row also covers `docs/specification.index.md`.
  - Paths are globs with `**` (ticket 45 turns them into CODEOWNERS patterns).
- In the baseline:
  - It is one YAML anchor shared by the three kinds.
  - `required_checks` is empty until the tickets that build the checks fill it (46, 49, 54,
    61).
  - The collaborator-only settings are those of ticket 05 C1: pull request creation
    `collaborators_only`, and wiki, projects and discussions off.
- In the protected paths:
  - The CI overlay is assumed to live under `.github/`, and contract copies under
    `contracts/`.
  - Agent configuration "at any depth" is written `**/CLAUDE.md` and the like. Ticket 48's
    matcher must let `**/` match the root too, and should test it.
- In the environment files:
  - The roles are explicit keys, so every Role is required and no other is allowed.
  - `proxy_reviewer: null` means none when the Role has no Jira holders (empty
    `jira_account_ids`), and unknown otherwise.
  - In `corporate.yaml`, `runtime: gh-aw`, `engine: copilot` and
    `new_repository_visibility: private` are filled because ADR-0013 and ticket 16 decide
    them. `threat_detection` is `null`, as ADR-0013 says.
- The Agent definition check also refuses a `name` that differs from its file name and a
  Skill that does not exist. Two checks that the spec's "Static checks" asks for are left to
  the tickets of the definitions and ticket 48:
  - `reads` against the index files at the pinned tag;
  - `writes` agreeing with the path check.
- The Jira error email of the setup checklist is left to the Jira tickets (67, 69).
