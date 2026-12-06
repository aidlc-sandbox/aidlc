# 61: Product checks in the CI overlay

**What to build:** the checks the Standards cannot say, required on every code pull request in a Target repository through the product's CI overlay: contract copies equal the approved Contracts (both kinds); OpenAPI match (service, the Devkit test); a test per covered `DEP-BR-nnn` and per `EX-nn` of a covered section, found by the identifier in the test name (service); no REST client or topic matching a Catalog entry outside the Target's approved `reuses`, reading every entry's `integration.md` that the Agent never sees (service); `kustomize build` and `kubeconform` on every overlay (service). The last CI job marks a draft ready when every check is green. See the spec, user stories 82, 106–107; section "Code stage quality bar"; "Testing Decisions" module 8.

**Blocked by:** 46, 57

**Status:** ready-for-agent

- [ ] Each check is a pure core with tests on fixtures (equal and differing copies; missing rule test; missing example test; a client to an entry inside and outside `reuses`)
- [ ] The overlay pushed by provisioning runs the checks; the Target ruleset requires them
- [ ] A draft pull request with all checks green is marked ready by the last job; a red one stays draft
- [ ] Product documentation: the code quality part of the "agents and runtimes" page
