# 02: The Product steward owns the Retrospective

**What to build:** an eighth Role, the Product steward, approves the Retrospective at its Gate. The Product configuration gains the Role, each environment file maps it to a team (the sandbox to a new `product-steward` team held by the developer, the corporate file to null), and the Approval matrix of the delivery kind gains the rule "Retrospective" over `docs/retrospective.md` and `docs/retrospective/**`. A Delivery repository created from now on gets the rule in its CODEOWNERS and the team's access from start-run. A Delivery repository created earlier keeps what it has: there the Retrospective falls to the default owner, the operator. See the spec, user stories 39 and 51; section "The Product steward and the Gate"; ADR-0018.

**Blocked by:** None (can start immediately). By the order of work in the spec, after release 1's ticket 74.

**Status:** ready-for-agent

- [ ] The schemas admit the Role; the golden files of CODEOWNERS and of the generated reference page show the new rule
- [ ] The team `product-steward` exists in the sandbox organization with the developer as member, and the setup checklist's teams line is read back
- [ ] The repository plan of a new Delivery repository gives the team its access (tested at the core)
- [ ] Product documentation: the ownership page, the Gate page and the regenerated reference page
