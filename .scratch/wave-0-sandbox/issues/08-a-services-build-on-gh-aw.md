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

**Status:** ready-for-agent

- [ ] Generator core tests for a service and an app
- [ ] The probe run is linked, `BUILD SUCCESS` inside `awf`
- [ ] Product documentation and Adoption guide pages that describe a service's build on `gh-aw`; the Roadmap, the register of cuts, ADR-0012
