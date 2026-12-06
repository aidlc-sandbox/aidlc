# 44: Product configuration, schemas and the generated reference page

**What to build:** the single source of what runs and who approves what (ADR-0010). `product.yaml` holds the Approval matrix per kind of repository, the baseline per kind, the protected paths, `revision_limit: 5` and the Jira mirror settings. `sandbox.yaml` and `corporate.yaml` share one schema and are selected by the home repository's `AIDLC_ENVIRONMENT` variable; `corporate.yaml` has every key with unknown values `null`. JSON Schemas exist for `product.yaml`, the environment files, the Agent definitions' front matter and the repository manifest, and `test` checks them on every push. A TypeScript generator writes `docs/how-it-works/reference.md` from `product/`, and `test` keeps it equal. See the spec, section "Product configuration (ADR-0010)" and "Agent definitions and Skills" (front matter table).

**Blocked by:** 42

**Status:** ready-for-agent

- [ ] `product.yaml` (under `product/config/`) holds the Approval matrix with Role names only, the baseline, the protected paths (including agent configuration at any depth), `revision_limit` and the mirror settings, exactly as the spec lists them
- [ ] `sandbox.yaml` filled with the sandbox's real values (runtime `claude-code`, pinned CLI and `gh-aw` versions, organization, Reference repository and its tag, Role-to-team mapping, operator login, Jira site, `cloudId`, project key, issue type ids, required-field defaults, per-Role Jira account ids and Proxy reviewer login)
- [ ] `corporate.yaml` has every key, unknown values `null`, and validates against the same schema
- [ ] The Agent definition schema enforces `model` in `opus`/`sonnet`, `effort` in `low`/`medium`/`high`, abstract `tools`, and the presence of `timeout` and `max_turns`
- [ ] The manifest schema: per Target, identifier, kind (`service`/`app`), repository name, scaffolder, consumed Contracts, motivating decision, and nothing about permissions, teams or rulesets
- [ ] `test` runs the schema checks and fails on an invalid file (tested on fixtures)
- [ ] `reference.md` shows the Approval matrix, every Agent definition field, the `product.yaml` settings and the Role mappings of both environments; one command regenerates it; `test` fails when it differs
- [ ] The organization-level setup checklist sits next to `sandbox.yaml`
