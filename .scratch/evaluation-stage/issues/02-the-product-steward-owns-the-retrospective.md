# 02: The Product steward owns the Retrospective

**What to build:** an eighth Role, the Product steward, approves the Retrospective at its Gate. The Product configuration gains the Role, each environment file maps it to a team (the sandbox to a new `product-steward` team held by the developer, the corporate file to null), and the Approval matrix of the delivery kind gains the rule "Retrospective" over `docs/retrospective.md` and `docs/retrospective/**`. A Delivery repository created from now on gets the rule in its CODEOWNERS and the team's access from start-run. A Delivery repository created earlier keeps what it has: there the Retrospective falls to the default owner, the operator. See the spec, user stories 39 and 51; section "The Product steward and the Gate"; ADR-0018.

**Blocked by:** None (can start immediately). By the order of work in the spec, after release 1's ticket 74.

**Status:** resolved

- [x] The schemas admit the Role; the golden files of CODEOWNERS and of the generated reference page show the new rule
- [x] The team `product-steward` exists in the sandbox organization with the developer as member, and the setup checklist's teams line is read back
- [x] The repository plan of a new Delivery repository gives the team its access (tested at the core)
- [x] Product documentation: the ownership page, the Gate page and the regenerated reference page

## Comments

**2026-12-11, resolved in pull request #74 (merged as `9f73452`).**

- The rule "Retrospective" sits after "Design proposals", with the other Role rows and before the
  operator's, so `.github/` stays the last CODEOWNERS line. It has no `required_reviewers`: one
  owner Role.
- `roleName` names the Role "Product steward", as `GLOSSARY.md` writes it.
- Nothing under `.github/` changed, so no stub-tree probe was run.

**Verified live on 2026-12-11:**

- The closed team `aidlc-sandbox/product-steward` was created with `fabio-vitali` as member;
  `gh api orgs/aidlc-sandbox/teams` lists it with the seven others, and its members read back
  as `fabio-vitali`. The setup checklist's teams line now says how to read members back.
- `aidlc-sandbox/depreciation` was not migrated: its teams are still the six it was created
  with, without `product-steward`, so its Retrospective falls to the operator, as the spec
  accepts.
- `test` passed on the pull request. A `retrospective` dispatch on `main` after the merge, meant
  to show the home workflows reading the new configuration, was blocked by the session's
  permission classifier and not run: the next workflow run of the home repository is the first
  to read it.
