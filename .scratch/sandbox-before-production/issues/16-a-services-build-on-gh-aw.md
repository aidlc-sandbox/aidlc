# A service's build on `gh-aw`

Map: [Sandbox before production map](../map.md)
Type: grilling
Status: resolved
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

## Answer

**The Product gives the Code Agent no container engine on `gh-aw`. The generator fixes the
three faults of the Java build, and which engine route a service's build takes is the
company's choice, made in Early check 3 from a procedure that holds the two probed routes.**
Decided under the map's standing preference "Simple, agnostic, standard", added with this
ticket: the right route depends on facts only the company has (where its runners run, whether
their network already filters egress).

- **The container engine: neither route, in the Product.**
  - Not the socket route. Its pulls and its containers' traffic pass no allow-list and leave no
    log, so for a service the firewall would protect in appearance only. It also works only
    because the agent reaches the runner's listeners through `awf-net`'s gateway, which this
    answer reports upstream as a fault.
  - Not route A confined. It keeps the allow-list, but at the price of the runner's userns
    sysctl, seccomp and AppArmor unconfined on a peer container, Ryuk off and the `x-internal`
    `sandbox.agent.args`: more of one runner's setup than the Product should carry.
  - Both stay recorded as probed recipes in
    [What each route printed](../assets/14-what-each-route-printed.md).
- **Early check 3 stays a Corporate only step, as a procedure.** It opens with one question,
  "where do the runners run?" (GitHub-hosted, self-hosted, inside a cluster), then gives the two
  routes, what each costs and who decides (the company's Security with whoever owns the
  runners): the socket route where the runners' network already filters egress, route A
  confined where it does not. Either is probed again on the corporate runner. Done when a Code
  execution of a service on `gh-aw` runs `./mvnw verify` to the end.
- **Until the company chooses.** On `gh-aw` a service's Code Agent cannot run, in its own run,
  the tests that start containers, so it cannot verify its change before the draft: more red
  drafts and more Revisions. No check is lost: the Target's required check `devkit` runs
  `./mvnw verify` on Dev Services on every pull request, whatever the adapter. The Product adds
  no behaviour for this, neither a dedicated message nor a switch; the Roadmap and the procedure
  say it. The sandbox is not affected: on the Claude Code adapter the Agent runs all 49 tests,
  PostgreSQL and Kafka included
  ([ticket 79](../../release-1/issues/79-code-agent-builds-the-service-inside-the-sandbox.md)).
- **The three faults: fixed by the generator, for `target_kind: service` only, nothing in the
  Skill.**
  1. `~/.m2` enters the sandbox through `sandbox.agent.mounts`, read-write. `gh-aw` documents
     the field; that the pinned v1.2.2 writes it into the lock is seen by regenerating.
  2. `setup-java` gets `overwrite-settings: false`, so `awf` finds no `settings.xml` and writes
     its own, with its proxy.
  3. A step before the agent replaces Temurin's dangling `cacerts` link with a copy of the file
     it points to. `awf` intercepts no TLS without `--ssl-bump`
     ([`awf` without an engine](01-awf-without-an-engine.md)'s research), so its CA bundle is
     not needed. **Not probed in this form:** if it fails, the fallback is the probe's PKCS12
     truststore built from `awf`'s PEM bundle.

  No `sandbox.agent.args`: the schema marks it `x-internal`.
- **The runner's listeners: the Product does nothing.** The procedure of Early check 3 carries
  one line to check by hand on the corporate runner: no listener on a non-loopback address that
  the agent must not reach.
- **Upstream.** Two reports to `gh-aw-firewall`, drafted in
  [Reports to `gh-aw-firewall`](../assets/16-reports-to-gh-aw-firewall.md): a public issue for
  faults 2 and 3, with `~/.m2` among the home's tool folders as a request, and a private
  security report for the listeners. The developer files them; the implementation ticket waits
  for neither. A fault fixed upstream is removed from the generator at the next pin.
- **Proof at no cost,** once, by the implementation ticket:
  - a test of the generator's core (ADR-0017): the mount, the `setup-java` input and the
    `cacerts` step are written for a service and not for an app;
  - one run of the existing probe (`aidlc-sandbox/probe-awf`) with the regenerated lock's
    steps: inside `awf`, `./mvnw -DskipTests verify` ends in `BUILD SUCCESS` through Squid. The
    pull request links the run.

  No permanent check and no new workflow. The real path, with an engine credential, is the
  acceptance pass's.
- **What the implementation ticket revises,** in the same pull request:
  - the Roadmap: the Blocker "A network allow-list for the agent's Bash, on `gh-aw` its
    firewall, to verify" moves to Taken up, verified by
    [Probe `awf` without an engine](14-probe-awf-without-an-engine.md), with its two limits
    beside it (the runner's non-loopback listeners; `awf`'s API proxy opens `api.github.com`);
    Early check 3 says that two routes are probed, that the choice is the company's and what it
    costs until then;
  - the register of cuts, in the allow-list's row;
  - ADR-0012, one line amending "A build's containers": on `gh-aw` the Product gives the build
    no engine and the route is the company's (Early check 3). No new ADR: the choice is easy to
    reverse, and this answer explains it;
  - the pages of the Product documentation and of the Adoption guide that describe a service's
    build on `gh-aw`.

  No term enters `GLOSSARY.md`.

**Takes up a Cut:** the Blocker "A network allow-list for the agent's Bash, on `gh-aw` its
firewall, to verify", in its verification, which
[Probe `awf` without an engine](14-probe-awf-without-an-engine.md) made. Early check 3 is not
taken up: it stays with the corporate environment.

**Portability:** the three fixes concern `awf` and Java, not the engine, so they hold for
`engine: copilot`. On a runner that is not GitHub-hosted, the home the mount names and the
place of Java's `cacerts` are the runner's, and are checked with Early check 3. The Product
names no cloud and no cluster: where the runners run is the procedure's first question.
