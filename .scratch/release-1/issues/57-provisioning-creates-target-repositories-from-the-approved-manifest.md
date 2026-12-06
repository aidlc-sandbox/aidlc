# 57: Provisioning creates Target repositories from the approved manifest

**What to build:** when a merge changes the repository manifest, the delivery stub dispatches to the home repository, and provisioning (environment `provisioning`, `main` only, no Agent) reads the manifest again from the Delivery repository's protected `main`, validates it against its schema and creates each new Target repository. The first commit holds the Devkit template copied and renamed by its rename script, the Target's own approved Contract in `src/main/contracts/`, the Contracts it consumes in `contracts/<provider>/`, and the product's overlay (the stub naming the Delivery repository, CI). It applies the service or app baseline, CODEOWNERS (everything to `tech-lead`, `.github/` to the operator), the ruleset, team access, the `agent` environment and its secrets. Nothing starts when it finishes; the Tech Lead never reviews a skeleton. See the spec, user stories 38, 41; sections "Orchestration" (Provisioning), "Repositories, identities and environments"; ADR-0008.

**Blocked by:** 47, 54, 55, 56

**Status:** ready-for-agent

- [ ] Merging an Architecture pull request with a manifest creates one repository per new Target, with no pull request to review
- [ ] An existing repository name is an error; the dispatch payload is never trusted
- [ ] The Target's CI runs the Devkit template's checks green on the first commit
- [ ] Contract copies sit where the spec says and are protected paths
- [ ] Product documentation: the "repositories" page updated (provisioning, Target repositories)
