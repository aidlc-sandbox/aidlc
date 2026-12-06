# 45: CODEOWNERS and rulesets derived from the Approval matrix

**What to build:** the generators that turn the Approval matrix and the Role-to-team mapping into a repository's CODEOWNERS and its ruleset (code-owner review, the kind's required checks, stale approvals dismissed, merge commits only, no bypass, one `required_reviewers` rule per Role where the matrix asks for one). They are pure functions with golden files made from the real `product.yaml`, so a pull request that changes the matrix shows the derived CODEOWNERS and rulesets in its diff. Nothing derived is committed to a Run repository by hand: start-run and provisioning will call these generators. See the spec, sections "Product configuration" (Derived, never committed) and "Testing Decisions" (module 10).

**Blocked by:** 44

**Status:** ready-for-agent

- [ ] Delivery kind: Plan and stories to `product-manager`; epics to `product-manager` and `functional-expert` each with `required_reviewers`; architecture decisions and Contracts to `architect`, `security`, `devops` each with `required_reviewers`; the manifest to `devops` with its own rule; designs to `ui-ux`; the specification, `docs/run.yaml`, `.github/` and the default owner to the operator
- [ ] Service and app kinds: everything to `tech-lead`, `.github/` to the operator
- [ ] Teams are resolved through the environment file's Role-to-team mapping; no team handle appears in `product.yaml`
- [ ] Golden files for every kind; one command regenerates them; `test` fails on drift
- [ ] Tests per rule of the matrix, at the pure core
