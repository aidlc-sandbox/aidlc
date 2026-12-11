# Deployment overlays in the self-check

Map: [Sandbox before production map](../map.md)
Type: grilling
Status: open

## Question

Does a service's self-check build its deployment overlays (DEP-I03 of the merged Retrospective
of `depreciation`, Finding DEP-F04), and with what? The rule proposed: `target-checks.ts
self-check` runs what `checks / deployment` runs, every overlay under `deploy/overlays/`
builds with `kustomize build` and validates, and a failing one is named with the first line of
its error. Decide how `kustomize` reaches the agent job on both adapters, and what is left to
the CI overlay.
