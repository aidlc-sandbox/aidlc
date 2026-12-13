# 07: Deployment overlays in a service's self-check

**What to build:** on a `service` Target, `target-checks.ts self-check` builds every overlay
under `deploy/overlays/` with `kustomize build`.
- It names each overlay that fails with the first line of its error
  (`deploy/overlays/<environment>: <first line>`), and otherwise prints a line starting with
  `ok`.
- A service with no overlay fails with the CI's message.
- A missing binary is a failure that names it.
- An app is unchanged.

A pure core turns the overlays and their results into problems (ADR-0017). A script
`product/scripts/deploy-tools.ts install <dir>` holds the versions, checksums and URLs of
`kustomize` and `kubeconform`. `checks / deployment` calls it, so the pins leave
`target-checks.yml`'s `env`. Both agent jobs call it too (`agent.yml` and the generated
`gh-aw` steps), for a service only, into `<view>/tools/kustomize` before the lock. The
self-check finds the binary relative to the view, never on `PATH`. `kubeconform` stays with
`checks / deployment`. The `code-service` Skill's self-check line says what the command builds.
Regenerate with `npm run generate:gh-aw -- sandbox` (ADR-0013). See
[Deployment overlays in the self-check](../../sandbox-before-production/issues/11-deployment-overlays-in-the-self-check.md).

**The probe, before the merge.** It runs from a draft pull request of the home repository,
never merged, on the pinned CLI under the scrub. The Target is `aidlc-sandbox/probe-79`, branch
`service-target`, holding the service template.
- The self-check passes on the template untouched.
- With a line glued in `deploy/base/kustomization.yaml`, it names all three overlays.
- The binary runs from the locked view inside the CLI's sandbox.

The confirmation on `gh-aw` is the acceptance pass's.

**Blocked by:** none. By the order of work, after 06.

**Status:** ready-for-agent

- [ ] Core tests: every overlay built, several failing, none present, the binary missing
- [ ] One script holds the tools' pins; `checks / deployment` and both agent jobs call it
- [ ] The probe run is recorded below, with what it ran and what it printed
- [ ] Product documentation: `agents-and-runtimes.md`, the page that lists the checks, the Adoption guide's prerequisite 8
