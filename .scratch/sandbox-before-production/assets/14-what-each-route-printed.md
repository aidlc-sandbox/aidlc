# What each route printed

The record of [Probe `awf` without an engine](../issues/14-probe-awf-without-an-engine.md).
Repository `aidlc-sandbox/probe-awf` (public, `contents: read`, no secret), workflow `probe`, on
the Target `aidlc-sandbox/probe-79` branch `target`. `awf` v0.29.11 and its three images
installed by `gh-aw`'s setup action v1.2.2 exactly as `aidlc-agent-code-service.lock.yml` does,
with the lock's `network` and `container` blocks and invocation, no `apiProxy` block and no
engine key. Nine runs on 2026-12-12; each fixed what the previous one exposed:

- [run 1, 48960490144](https://github.com/aidlc-sandbox/probe-awf/actions/runs/48960490144):
  the lock as generated; every Maven build stops at `mkdir: Permission denied`;
- [run 9, 48962698868](https://github.com/aidlc-sandbox/probe-awf/actions/runs/48962698868):
  with the three fixes below; every route builds the service. Firewall logs are its artifacts.

Two more on 2026-12-14, by [A service's build on `gh-aw`](../../wave-0-sandbox/issues/08-a-services-build-on-gh-aw.md),
with the workflow `lock`: the fixes read from the regenerated `aidlc-agent-code-service.lock.yml`
(its `setup-java` inputs, its `cacerts` step and its `~/.m2` mount), and neither the probe's
removal of `settings.xml` nor its truststore:

- [run 10, 49177511282](https://github.com/aidlc-sandbox/probe-awf/actions/runs/49177511282):
  `overwrite-settings: false`; `setup-java` still wrote `~/.m2/settings.xml`, `awf` skipped its
  proxy, and Maven could not resolve the Quarkus plugin. The `cacerts` copy worked: a file of
  120 entries inside `awf`;
- [run 11, 49177821991](https://github.com/aidlc-sandbox/probe-awf/actions/runs/49177821991):
  `settings-path` under the runner's temporary folder; `awf` wrote its proxy, and
  `./mvnw -DskipTests verify` ended in `BUILD SUCCESS` with 28 requests to
  `repo.maven.apache.org` in Squid's log and `example.com` refused.

## Installing and starting `awf`

- `github/gh-aw-actions/setup` runs outside a compiled workflow: `install_awf_binary.sh v0.29.11
  --rootless` and `download_docker_images.sh` work as in the lock.
- `awf` starts and finishes with no engine key. It warns "API proxy enabled but no API keys
  found in environment"; the API proxy sidecar turns healthy and the agent's health check skips
  it. The sidecar (172.30.0.30) opens `api.github.com` through Squid at start, a host on neither
  allow-list.
- The agent runs `chroot /host` as the runner's user (uid 1001), the workspace read-write, the
  tool cache read-only, `HTTPS_PROXY=http://172.30.0.10:3128`, and `JAVA_TOOL_OPTIONS` with
  `-Dhttps.proxyHost=squid-proxy` (which resolves to 172.30.0.10).

## Allow-list

With `code-service`'s 63 hosts:

| Inside the agent | Result |
| --- | --- |
| `curl https://repo.maven.apache.org/maven2/` | 200 |
| `curl https://registry.npmjs.org/`, `https://ghcr.io/v2/`, `https://example.com/`, `https://api.anthropic.com/` | refused: TLS answered with the certificate `awf-sni-guard.invalid` (curl exit 60); Squid logs `TCP_DENIED` |
| `./mvnw -DskipTests verify` with the three fixes | `BUILD SUCCESS`, dependencies through Squid |
| raw TCP to the runner's `sshd`, 172.30.0.1:22 (`awf-net`'s gateway) | **connects** |

With `code-app`'s 53 hosts: `registry.npmjs.org` 200, `npm ping` and `npm view react version`
pass; `repo.maven.apache.org`, `ghcr.io` and `example.com` refused the same way.

**`awf-net` is not cut off from the runner.** Its gateway, 172.30.0.1, is the runner, and every
runner listener bound to a non-loopback address answers the agent with no proxy and no log:
`sshd` here, a published port of the socket route below. Listeners on 127.0.0.1, such as the
MCP gateway the lock starts, are out of reach.

## Three faults of the Java build inside `awf`, whatever the engine

Each one alone stops `./mvnw` in the generated `code-service`, which installs the Devkit
libraries into `~/.m2` and runs `actions/setup-java` before `awf`:

1. **`~/.m2` is not in the sandbox.** `awf` mounts an empty home with an allow-list of tool
   folders (`.cache`, `.config`, `.local/…`, `.npm`, `.claude`, …); `.m2` is not one. The Devkit
   libraries are invisible, and the wrapper cannot create `~/.m2/wrapper`. Fixed in the probe
   by `--mount "$HOME/.m2:$HOME/.m2:rw"` (`sandbox.agent.mounts` in `gh-aw`).
2. **`setup-java`'s `~/.m2/settings.xml` keeps `awf`'s Maven proxy out.** `awf` writes a
   `settings.xml` with its proxy only when none exists; `setup-java` writes one (a `github`
   server) first. Maven ignores `JAVA_TOOL_OPTIONS`' proxy, connects directly and finds no
   route. Fixed in the probe by removing that file before `awf`. `overwrite-settings: false` in
   `setup-java` does not do the same: it spares only a file that exists and still writes one
   where there is none (run 10 below); `settings-path` outside `~/.m2` does (run 11).
3. **Java trusts no certificate.** Temurin's `lib/security/cacerts` is a link to
   `/etc/ssl/certs/adoptium/cacerts`; `awf` overlays `/etc/ssl/certs` with its filtered CA store
   and carries over only `java/cacerts`, so the link dangles: "the trustAnchors parameter must be
   non-empty". Fixed in the probe by a PKCS12 truststore built from `awf`'s PEM bundle
   (`$SSL_CERT_FILE`, 121 certificates) passed in `MAVEN_OPTS`.

## Socket route: the rootless Podman of `agent.yml`

Started as `agent.yml` starts it, without writing `DOCKER_HOST` to `GITHUB_ENV`; the socket
mounted at `/host/home/agent-containers/podman.sock`, `DOCKER_HOST=unix://…` and
`TESTCONTAINERS_HOST_OVERRIDE=172.30.0.1` given with `--env`.

| Inside the agent | Result |
| --- | --- |
| `docker version` | Podman 5.7.0 answers |
| `docker run -d -p 18080:80 nginx` | runs; the image is pulled by the engine, outside Squid, in no log |
| `curl 127.0.0.1:18080` / `host.docker.internal:18080` | refused / unresolved |
| `curl 172.30.0.1:18080` | 200 |
| a container the engine starts: `curl https://example.com` | **200**: the engine is a path around the allow-list |
| `./mvnw verify` | `BUILD SUCCESS`, 49 tests, the five `*IT` classes on PostgreSQL and Kafka, Ryuk on |

## Route A: rootless Podman in a peer container (`topologyAttach`)

`quay.io/podman/stable` (Podman 5.8.9, `sha256:f7a17ef9…`) run as user `podman` on the runner's
Docker, **not privileged**. Tried from the fewest relaxations up; the first that runs a
container:

- needs `kernel.apparmor_restrict_unprivileged_userns=0` on the runner, and
- `--device /dev/fuse --device /dev/net/tun --security-opt seccomp=unconfined --security-opt apparmor=unconfined`.

With fewer: "cannot clone: Operation not permitted" (Docker's seccomp), "failed to make mount
private" (AppArmor), "failed to reexec" (the userns sysctl). The image runs its containers in
the peer's own namespaces (`netns = "host"`), so published ports are ignored: an override
`netns = "bridge"` puts them on Podman's bridge, whose ports `rootlessport` binds on every
address of the peer, `awf-net`'s included. `pasta`'s published ports are unreliable from the
agent: refused in run 4 and 200 in run 9 with the peer open, a timeout with the peer confined.

The agent gets `DOCKER_HOST=tcp://aidlc-engine:2375` and
`TESTCONTAINERS_HOST_OVERRIDE=aidlc-engine`; `awf` puts `aidlc-engine` in `NO_PROXY` and in
Java's `nonProxyHosts`.

| | open: the peer on the runner's bridge | confined: the peer on an internal network only, its pulls through Squid |
| --- | --- | --- |
| `docker version` | answers | answers |
| a published port, `curl aidlc-engine:18080` | 200 | 200 |
| image pulls | outside Squid, in no log | through Squid with `gh-aw`'s `containers` ecosystem added: `registry-1.docker.io`, `production.cloudfront.docker.com`, `auth.docker.io`, all logged |
| a container the engine starts: `curl https://example.com` | **200** | no DNS, and Squid unreachable even when named: no egress at all |
| `./mvnw verify`, Ryuk on | the Ryuk container fails: "crun: mount `sysfs` to `sys`: Operation not permitted" (it asks for a privileged container) | same |
| `./mvnw verify`, `TESTCONTAINERS_RYUK_DISABLED=true` | `BUILD SUCCESS`, 49 tests | `BUILD SUCCESS`, 49 tests |

Route B (the legacy profile) was not run: route A works.

## Not verified

- `gh-aw` emitting any of this: `sandbox.agent.mounts` for `~/.m2` and the socket, extra `--env`,
  a step that starts the peer before `awf`, `topologyAttach` beside `awmg-mcpg`, and the
  `containers` ecosystem only for the engine.
- Ryuk with `TESTCONTAINERS_RYUK_CONTAINER_PRIVILEGED=false` on the peer.
- `ghcr.io` pulls through Squid (the Target's images come from Docker Hub).
- A self-hosted corporate runner: its Docker, AppArmor, seccomp and listeners replace
  `ubuntu-latest`'s.
