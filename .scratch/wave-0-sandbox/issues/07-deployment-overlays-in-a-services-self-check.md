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

**Status:** resolved

- [x] Core tests: every overlay built, several failing, none present, the binary missing
- [x] One script holds the tools' pins; `checks / deployment` and both agent jobs call it
- [x] The probe run is recorded below, with what it ran and what it printed
- [x] Product documentation: `agents-and-runtimes.md`, the page that lists the checks, the Adoption guide's prerequisite 8

## Comments

**2026-12-14, resolved.** The core is `checkDeploymentOverlays` in
`product/scripts/core/target-checks.ts`; the self-check's executor lists the folders under
`deploy/overlays/`, runs `<view>/tools/kustomize build` on each from the working tree, and passes
the error output of each failure to it. A missing binary and a missing overlay are each reported,
both when both hold. `product/scripts/deploy-tools.ts install <dir> [<tool>...]` holds the pins
(kustomize v5.8.3, kubeconform v0.8.0, Linux x64); the choice of tools and the checksum check are
its core, `core/deploy-tools.ts`, after the review asked for one (ADR-0017). `viewPaths` gains
`kustomize`. The page that lists the checks is `agents-and-runtimes.md` itself ("The code quality
bar").

**The probe.** Draft aidlc#101 (closed, never merged), run 49176152727, with the pinned CLI
2.1.337 under the scrub and the real invocation of `code-service`. Its Target was
`aidlc-sandbox/probe-79`, branch `service-target` at `0d1ac56`: the service template of the
Reference repository at `a9646ec` (`v0.7.0`), plus the `.github/CODEOWNERS` of `app-target`. A
cut-down prepare built the view with a Delivery folder made from the template's own Contract
copies (a manifest naming the Target, no story) and the branch `aidlc/code/probe-service`. Then
it ran `deploy-tools.ts install "$VIEW/tools" kustomize` and `agent-job.ts lock`, as `agent.yml`
does. 7 turns, no denial. In the Agent's shell:

- the self-check on the template untouched: exit 0, `ok   3 deployment overlays build with
  kustomize (dev, prod, test)`, after the Contract and rule-test `ok` lines;
- the view's binary: mode 555, write `EACCES`, execute allowed, `kustomize version` v5.8.3. The
  hosted runner image also carries a `kustomize` on `PATH` (`/usr/local/bin/kustomize`), which the
  self-check does not use: its version is the image's, not the pin;
- with lines 3 and 4 of `deploy/base/kustomization.yaml` glued (`kind: Kustomizationlabels:`): exit
  1, all three overlays named, each with `Error: accumulating resources: accumulation
  err='accumulating resources from '../../base': … invalid Kustomization: yaml: line 3: mapping
  values are not allowed in this context`. The Agent ran this command and the next one (the
  restore) in one step, but the result is the expected one;
- restored with `git checkout`: exit 0, the same three `ok` lines.

The same run's second job repeated `checks / deployment` on the same Target, with
`deploy-tools.ts install "$RUNNER_TEMP"`: both archives matched their pins; `dev`, `prod` and
`test` built and validated (4 resources each, Valid: 4).

**The startup trial.** `aidlc-sandbox/probe-02`'s `tree.yml` and `checks.yml`, pointed at the
branch, ran 49176342613 and 49176347530: `skipped`, not `startup_failure`.

**Verified live:** the probe above, the startup trial, and the home `test` on the pull request.
**Not verified live:**
- the `gh-aw` adapter: the binary at `/tmp/aidlc/view/tools/kustomize` inside `awf`'s container
  (the acceptance pass's);
- a code-service Agent's real Work item, since no Run is open;
- `checks / deployment` through a Target's real `checks` stub (its copy ran in the probe).
