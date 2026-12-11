# Deployment overlays in the self-check

Map: [Sandbox before production map](../map.md)
Type: grilling
Status: resolved

## Question

Does a service's self-check build its deployment overlays (DEP-I03 of the merged Retrospective
of `depreciation`, Finding DEP-F04), and with what? The rule proposed: `target-checks.ts
self-check` runs what `checks / deployment` runs, every overlay under `deploy/overlays/`
builds with `kustomize build` and validates, and a failing one is named with the first line of
its error. Decide how `kustomize` reaches the agent job on both adapters, and what is left to
the CI overlay.

## Answer

**Decided on 2026-12-11: yes, a service's self-check builds every overlay with `kustomize build`;
validation with `kubeconform` stays with the CI overlay.**

**The facts.** `checks / deployment` (`.github/workflows/target-checks.yml`) downloads `kustomize`
and `kubeconform` from their GitHub releases at a pinned version and checksum, then builds and
validates every overlay under `deploy/overlays/`, stopping at the first failure. `kubeconform`
fetches the Kubernetes schemas from GitHub, at the `master` of its schema repository, per kind.
`target-checks.ts self-check` runs only the Contract and rule-test checks on a service: nothing in
the Agent's run builds `deploy/`. On both adapters the Agent sees its locked view (`/tmp/aidlc/view`
on `gh-aw`) and what the setup steps installed before the lock. `gh-aw`'s firewall admits its
defaults and the `java` and `node` ecosystems; whether it admits the schemas is unknown. The
service template's overlays are `dev`, `test` and `prod`, over a Deployment, a Service, an HPA and
a generated ConfigMap. DEP-I03 takes up no Cut.

**Why it is worth doing.** One Finding (DEP-F04) cost a red draft and a Revision: an Edit glued two
lines of `deploy/base/kustomization.yaml`, and the Agent had no way to see it. The fix is one
install step per adapter and a few lines of the self-check.

**Why `kustomize build` only, not `kubeconform` (a departure from the rule proposed).** The build
catches the class DEP-F04 found (a malformed file, a missing resource) and needs no network.
Validation needs the schemas: on `gh-aw` they would have to be cached before the lock from
`main`'s overlays, and a kind the Agent adds would miss the cache and hit the firewall, a
confusing failure and one more mechanism to keep, for schema errors the CI catches anyway.

**The rule.**

- On a `service` Target, `node <product_scripts>/target-checks.ts self-check <work.json>` builds
  every overlay under `deploy/overlays/` with `kustomize build`. Unlike the CI, it builds them
  all, then names each one that fails with the first line of its error
  (`deploy/overlays/<environment>: <first line>`); otherwise it prints a line starting with `ok`.
  A service with no overlay fails with the CI's own message. An app is unchanged.
- A pure core turns the overlays and their results into problems, and is what the tests call; the
  executor only spawns `kustomize` (ADR-0017).
- A missing binary is a failure that names it, never a skipped check.

**How `kustomize` reaches the Agent.** Each agent job (the Claude Code adapter's `agent.yml` and
`gh-aw`'s generated agent steps) installs it before the lock, for a `service` Target only, into
`<view>/tools/kustomize`; the self-check finds it there, relative to the view, never on `PATH`
(which `awf`'s container may not carry). The view is locked read-only, so the Agent cannot
replace the binary. No firewall change: the build reads local files only.

**One source for the pins.** A script `product/scripts/deploy-tools.ts install <dir>` holds the
versions, checksums and URLs of `kustomize` and `kubeconform` and installs them into `<dir>`;
`checks / deployment` and both agent jobs call it, and the pins leave `target-checks.yml`'s `env`.
A company that mirrors the tools (prerequisite 8 of the Adoption guide) edits one file.

**What stays with the CI overlay.** `checks / deployment` is unchanged in what it checks: the
required, authoritative check, with `kustomize` and `kubeconform`. The self-check is the Agent's
early copy of half of it.

**The probe, before the merge.** As in tickets 79 and 10: a draft pull request of the home
repository, never merged, runs the pinned CLI under the scrub. Its Target is
`aidlc-sandbox/probe-79`, on a new branch `service-target` holding the service template. In the
Agent's shell:

- the self-check passes on the template untouched;
- with a line glued in `deploy/base/kustomization.yaml`, it names all three overlays, each with
  the first line of its error;
- the binary runs from the locked view inside the CLI's Bash sandbox.

The confirmation on `gh-aw` is the acceptance pass's.

**Documentation, in the same pull request.**

- The `code-service` Skill's self-check line says the command also builds every deployment
  overlay (and the generated `gh-aw` workflows are regenerated, ADR-0013).
- `docs/how-it-works/agents-and-runtimes.md` and the page that lists the checks say what the
  self-check builds and that validation stays with `checks / deployment`.
- The Adoption guide's prerequisite 8 points at the one script for the tools' pins.

No Cut is taken up, no new term enters `GLOSSARY.md`, and no ADR: the choice is easy to reverse.
`depreciation-service` is not touched: the Run DEP is closed.

**Portability.** The rule lives in the product's own script and runs the same on both adapters;
`gh-aw` needs no firewall change because the build reads local files. A Copilot port needs
nothing more than the same install step before the lock. A company with its own mirror changes
the one script's URLs.
