# 08: A service's build on `gh-aw`

**What to build:** the generator fixes the three faults that stop every Java build in the
generated `code-service` on `gh-aw`. It does so for `target_kind: service` only, with nothing in
the Skill.
1. `~/.m2` enters the sandbox read-write through `sandbox.agent.mounts`.
2. `setup-java` gets `overwrite-settings: false`.
3. A step before the agent replaces Temurin's dangling `cacerts` link with a copy of its
   target. If that fails, the fallback is the probe's PKCS12 truststore built from `awf`'s PEM
   bundle.

There is no `sandbox.agent.args`, and the Product gives the build no container engine.
Regenerate with `npm run generate:gh-aw -- sandbox` (ADR-0013). See
[A service's build on `gh-aw`](../../sandbox-before-production/issues/16-a-services-build-on-gh-aw.md)
and [What each route printed](../../sandbox-before-production/assets/14-what-each-route-printed.md).

**Proof, once.**
- A test of the generator's core shows the mount, the `setup-java` input and the `cacerts` step
  written for a service and not for an app.
- One run of `aidlc-sandbox/probe-awf` with the regenerated lock's steps ends inside `awf` in
  `./mvnw -DskipTests verify` with `BUILD SUCCESS` through Squid. The pull request links it.

**Takes up a Cut:** the Blocker "A network allow-list for the agent's Bash, on `gh-aw` its
firewall, to verify", in its verification. In the same pull request:
- the Roadmap moves it to Taken up, with its two limits beside it (the runner's non-loopback
  listeners; `awf`'s API proxy opens `api.github.com`);
- Early check 3's line says two routes are probed and the choice is the company's (its
  procedure is ticket 13's);
- the register of cuts changes the allow-list's row;
- ADR-0012 gets one line amending "A build's containers".

**Blocked by:** 07 (both change the generated agent steps)

**Status:** resolved

- [x] Generator core tests for a service and an app
- [x] The probe run is linked, `BUILD SUCCESS` inside `awf`
- [x] Product documentation and Adoption guide pages that describe a service's build on `gh-aw`; the Roadmap, the register of cuts, ADR-0012

## Comments

**2026-12-14, resolved.** The generator writes the three fixes into the workflow of a definition
that builds with Maven (`code-service`) and into no other; the Java steps and the app's `npm ci`
are no longer written, skipped by an `if` on `target_kind`, into all seven workflows.

- **Fault 2 deviates from this ticket.** `overwrite-settings: false` did not work: it spares only
  a `settings.xml` that exists, and with none there `setup-java` still wrote one in `~/.m2`, so
  `awf` skipped its proxy and Maven could not resolve the Quarkus plugin
  ([run 10](https://github.com/aidlc-sandbox/probe-awf/actions/runs/49177511282)). The generator
  writes `settings-path: ${{ runner.temp }}/setup-java` instead. The draft upstream report and
  the probe's record are corrected.
- **The mount names `/home/runner`.** `gh-aw` single-quotes a custom mount in the lock, so
  `${HOME}` would reach `awf` unexpanded (seen by compiling a scratch workflow). A corporate
  runner's home is checked with Early check 3, as the decision's Portability said.
- **The `cacerts` fallback was not needed.** The copy of the link's target is a file of 120
  entries inside `awf`, and Java trusts Maven Central with it. The step uses `sudo` only when the
  JDK's folder is not writable (on `ubuntu-latest` it is `/usr/lib/jvm`, root's).

**Verified live:** [run 11](https://github.com/aidlc-sandbox/probe-awf/actions/runs/49177821991)
of `aidlc-sandbox/probe-awf`'s new workflow `lock`, which reads the `setup-java` inputs, the
`cacerts` step and the `~/.m2` mount from the regenerated lock at this branch's commit and runs
them with the lock's `awf` invocation and `code-service`'s allow-list: `./mvnw -DskipTests verify`
ended in `BUILD SUCCESS` inside `awf`, with 28 requests to `repo.maven.apache.org` in Squid's log
and `example.com` refused. A test of the generator's core shows the mount, the `setup-java`
input and the `cacerts` step written for a service and not for an app. `aidlc-sandbox/probe-02`'s
`tree`, a skipped job calling this branch's `aidlc.yml`, ended `skipped`, not `startup_failure`
([run 49178185980](https://github.com/aidlc-sandbox/probe-02/actions/runs/49178185980)).

**Not verified:** a real `gh-aw` run of `code-service` with an engine (it needs a paid engine
credential: the acceptance pass's); the tests on Dev Services, which need the engine route of
Early check 3; a self-hosted runner.
