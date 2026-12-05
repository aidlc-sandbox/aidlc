# PROTOTYPE: cross-repository gate loop

Throwaway spike for "Cross-repository gate loop" (`.scratch/release-1/issues/25-*`). Delete me.

- `.github/workflows/proto-x-gate.yml`: the CLI adapter as a reusable workflow, called by the
  stubs of a delivery and a target repository.
- `.github/workflows/proto-x-aw-revise.md`: the same revision as a `gh-aw` `workflow_call`
  callee.
- `.github/workflows/proto-x-provision.yml` and `provision.sh`: creates a repository from an
  overlay, with team access, ruleset, `agent` environment and secrets, minting a narrowed
  provisioning App token per step and logging which permissions each call needed.
- `overlay/<kind>/`: the first commit of each kind. `__DELIVERY__` and `__REPO__` are replaced.
- `prompts/`: the dummy agents' prompts, read from the home repository at the callee's commit.
