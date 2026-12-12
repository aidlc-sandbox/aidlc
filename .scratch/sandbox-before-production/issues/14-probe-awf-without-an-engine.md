# Probe `awf` without an engine

Map: [Sandbox before production map](../map.md)
Type: task
Status: resolved

## Question

What does `awf`, run on its own at no cost, show about the allow-list and about a container
engine for a service's build? AFK. Run the probe that
[`awf` without an engine](01-awf-without-an-engine.md) shaped, from a throwaway public
repository of the sandbox with `contents: read` and no secret, on the Target `probe-79`
(branch `target`): install `awf` and its images as the pinned lock file does; an allow-list run
with the lock's network settings (Maven Central passes; npm, `ghcr.io` and `example.com` are
refused); the socket route; route A (`--topology-attach`, rootless Podman in an unprivileged
container, with an egress test from a container it starts). Upload the firewall logs. Record
what each route printed; delete the throwaway repository afterwards unless the answer links its
runs.

## Answer

**The allow-list holds, two engine routes build the service, and the generated `code-service`
cannot build a service inside `awf` today, engine or not.** Run from the throwaway public
repository `aidlc-sandbox/probe-awf` with `awf` and its images installed as the lock does, no
engine key, no secret: nine runs, the last
[48962698868](https://github.com/aidlc-sandbox/probe-awf/actions/runs/48962698868) with the
firewall logs as artifacts. What each route printed is in
[What each route printed](../assets/14-what-each-route-printed.md).

- **`awf` alone, at no cost: yes.** `gh-aw`'s setup action works outside a compiled workflow;
  `awf` starts with only a warning when no engine key exists.
- **Allow-list: holds.** With `code-service`'s list, Maven Central passes and npm, `ghcr.io`,
  `example.com` and Anthropic are refused (an SNI-guard certificate, `TCP_DENIED` in Squid's
  log); with `code-app`'s, npm passes and Maven Central is refused. Two holes beside it:
  **the agent reaches every non-loopback listener of the runner** through `awf-net`'s gateway
  172.30.0.1 (the runner's `sshd` connects), and `awf`'s API proxy opens `api.github.com`.
- **Three faults stop every Java build in the generated `code-service`:** `~/.m2` is not mounted
  (the Devkit libraries are invisible, the wrapper cannot write), `setup-java`'s `settings.xml`
  keeps `awf`'s Maven proxy out, and Temurin's `cacerts` link dangles under `awf`'s CA overlay
  (Java trusts nothing). Fixed in the probe by a mount, removing that file, and a truststore
  from `awf`'s PEM bundle; with them `./mvnw verify` passes through Squid.
- **Socket route: works.** The rootless Podman of `agent.yml`, its socket mounted into the
  sandbox and `TESTCONTAINERS_HOST_OVERRIDE=172.30.0.1`: `./mvnw verify` passes, 49 tests, the five
  `*IT` classes included, Ryuk on. The engine's pulls and its containers' traffic pass no
  allow-list and leave no log (`example.com` answers 200).
- **Route A: works, at a price.** Rootless Podman in an unprivileged peer container needs the
  runner's userns sysctl at 0 and `seccomp=unconfined`, `apparmor=unconfined`, `/dev/fuse` and
  `/dev/net/tun` on the runner's Docker, and Podman's bridge network for published ports.
  `./mvnw verify` passes, 49 tests, with Ryuk off (it asks for a privileged container). Open, the
  engine bypasses the allow-list as the socket route does. **Confined** to an internal network,
  its pulls go through Squid with the `containers` ecosystem and are logged, and its containers
  have no egress at all.
- **Route B** (the legacy profile) was not run: route A works.

Which route the Product takes, and how it carries the three fixes and the runner's listeners,
is [A service's build on `gh-aw`](16-a-services-build-on-gh-aw.md). The repository
`aidlc-sandbox/probe-awf` is kept, because this answer links its runs; it holds no secret and is
safe to delete.

**Portability:** the firewall, its home and CA overlays and its network are `awf`'s and do not
depend on the engine, so all of this holds for `engine: copilot`. On a self-hosted corporate
runner the Docker, AppArmor and seccomp settings and the runner's listeners are the company's:
the route's flags and the listener hole must be checked there again.
