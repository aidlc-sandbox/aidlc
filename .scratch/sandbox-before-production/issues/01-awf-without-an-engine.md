# `awf` without an engine

Map: [Sandbox before production map](../map.md)
Type: research
Status: resolved

## Question

Can the firewall of GitHub Agentic Workflows (`awf`, the agent sandbox the pinned `gh-aw`
generates around an Agent) run on its own in a standard Actions job of the sandbox, with no
engine credential, the way `aidlc-agent-code-service.lock.yml` runs it? If it can, two
Blockers become checkable at no cost:

- **the allow-list:** with the domains the generated workflows allow, a build's traffic
  (Maven, npm, the container registry) passes and other traffic is refused;
- **Early check 3:** a rootless container engine (Podman, as `agent.yml` starts it for the
  Claude Code adapter since ticket 79) can be reached from inside the firewall's container, so
  that `./mvnw verify` with Testcontainers and Dev Services runs. Ticket 80 read that `awf`
  takes `--docker-host` only for a `tcp://` daemon and that the workflow mounts no socket.

Find how the pinned version invokes `awf` (flags, mounts, image), whether it is published for
use on its own, what it does to image pulls, and what a probe run would look like. Reading
only: a probe is for a later ticket.

## Answer

**Partly.** `awf` runs on its own with no engine credential, so the allow-list can be checked at
no cost. Early check 3 can be probed at no cost too, but by reading, the generated workflow gives
the Agent no route to a container engine. Nothing was run.

Findings on the branch `research/awf-without-an-engine`, commit `471fc48`, never merged:

    git show research/awf-without-an-engine:docs/research/2026-12-11-awf-without-an-engine.md

- **`awf` stands alone** (v0.29.11 under `gh-aw` v1.2.2): its own releases, public `ghcr.io`
  images and setup action. Its API proxy cannot be turned off; with no key it only warns
  (unverified by a run).
- **The generated workflow uses the strict profile:** the Agent sits on an internal network
  whose only exit is the Squid proxy; the Docker socket is masked; `--enable-dind` and host ports
  are ignored.
- **Correction to ticket 80:** `--docker-host` chooses the daemon for `awf`'s own containers and
  gives the Agent nothing. A job-wide `DOCKER_HOST` on a non-loopback `tcp://` makes `awf` refuse
  to start, so a `gh-aw` port of `agent.yml`'s engine step must not write `DOCKER_HOST` to
  `GITHUB_ENV`.
- **A host engine is reachable only as HTTP through Squid,** while Dev Services needs raw TCP to
  PostgreSQL and Kafka. An engine outside the firewall pulls images and lets its containers
  connect with no allow-list and no log. Neither generated allow-list names a container
  registry (`gh-aw` has a `containers` ecosystem).
- **Two candidate routes:** A, an engine container attached to the Agent's network
  (`--topology-attach`), which needs rootless Podman in an unprivileged container and confining
  its egress; B, the legacy profile `docker-sudo-iptables`, which gives up the secure default
  and cannot list Testcontainers' random ports.
- **A probe is possible at no cost:** a public sandbox repository, `contents: read`, no secret,
  the Target `probe-79` branch `target`; an allow-list run, a socket route and route A, with the
  firewall logs uploaded. It became [Probe `awf` without an engine](14-probe-awf-without-an-engine.md).

**Portability:** the corporate runtime is `gh-aw` with `engine: copilot`; the firewall and its
profiles are the same there, so what the probe finds holds, except Copilot's own setup steps.
