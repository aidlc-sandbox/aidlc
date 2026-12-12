# A service's build on `gh-aw`

Map: [Sandbox before production map](../map.md)
Type: grilling
Status: open
Blocked by: 14

## Question

How does the generated `code-service` workflow build a service inside `awf`, now that
[Probe `awf` without an engine](14-probe-awf-without-an-engine.md) has shown what works
([What each route printed](../assets/14-what-each-route-printed.md))? Decide:

- **The container engine:** the socket route (the rootless Podman of `agent.yml`, mounted into
  the sandbox; simple, but its pulls and its containers' traffic pass no allow-list and leave no
  log), route A confined (a peer container with seccomp and AppArmor unconfined on the runner's
  Docker and the runner's userns sysctl at 0; pulls through Squid, no egress for its
  containers, Ryuk off), or neither (Early check 3 stays a Corporate only step). Weigh it
  against ADR-0012's guarantees and the Blocker "A network allow-list for the agent's Bash, on
  `gh-aw` its firewall, to verify", which this takes up with Early check 3.
- **The three faults of the Java build:** how the Product mounts `~/.m2`, keeps `setup-java`'s
  `settings.xml` from hiding `awf`'s Maven proxy, and gives Java a truststore under `awf`'s CA
  overlay; through which `gh-aw` frontmatter (`sandbox.agent.mounts`, the `x-internal`
  `sandbox.agent.args`, steps before the agent) or the generator; and whether any of it goes
  upstream to `gh-aw-firewall` as an issue.
- **The runner's listeners:** whether the Product does anything about the agent reaching every
  non-loopback listener of the runner through `awf-net`'s gateway, or records it for the
  corporate runner.
- **How the sandbox proves it at no cost**, given that the real path needs an engine
  credential (the acceptance pass confirms it): a probe like ticket 14's against the generated
  lock's steps, or a check in `test`.
