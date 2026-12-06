# 47: Start-run creates the Delivery repository

**What to build:** the operator starts a Run with one `workflow_dispatch` in the home repository naming the Bounded context, its short code and the path of its functional specification in the Reference repository. The dispatch refuses a specification that breaks the format contract (saying what does not conform) and a code equal to a prefix of the Standards' rules. Otherwise, with the provisioning App, it creates the Delivery repository: public, the delivery baseline (team access by Role, `functional-expert` with write, the generated CODEOWNERS and ruleset, stale approvals dismissed, merge commits only, Actions retention 90 days), the `agent` environment with its branch policy and secrets, and the delivery skeleton (stubs, no agent files) as the first commit, then the specification and its index committed together. The index-freshness check is a required check there. Running Planning at the end is the next ticket. See the spec, sections "Starting and scoping a Run" (stories 1–5), "Repositories, identities and environments", "Artifacts, identifiers and formats"; ADR-0008.

**Blocked by:** 43, 45, 46

**Status:** ready-for-agent

- [ ] The start-run workflow runs in the home repository, environment `provisioning`, `main` only, and admits only the operator
- [ ] A non-conforming specification and a code equal to a Standards rule prefix are each refused with a clear message, and nothing is created
- [ ] The Delivery repository (`aidlc-sandbox/depreciation` for the slice) gets the baseline, generated CODEOWNERS and ruleset, team access and the `agent` environment with the Claude token and the agent App's credentials
- [ ] The skeleton's stubs call the home repository's reusable workflow at `@main` with `secrets: inherit` and send the repository dispatches the spec lists (a placeholder reusable workflow is fine until later tickets fill it)
- [ ] `docs/specification.md` and `docs/specification.index.md` are committed together; the index-freshness check is required
- [ ] An existing repository name is an error, not an overwrite
- [ ] Product documentation: the "repositories" page with the repositories flowchart (diagram 6), ending with Portability
