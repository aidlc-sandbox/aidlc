# Reports to `gh-aw-firewall`

Drafts decided by [A service's build on `gh-aw`](../issues/16-a-services-build-on-gh-aw.md), from
the record of [What each route printed](14-what-each-route-printed.md). The developer files
them; nothing in the Product waits for them. Check each against the repository's current
issues before filing.

## 1. Public issue: Java builds fail inside the agent sandbox

**Title:** Maven builds fail inside the agent sandbox after `actions/setup-java`: the proxy is
not applied and Java trusts no certificate

**Environment:** `awf` v0.29.11 and its images installed by `github/gh-aw-actions/setup` v1.2.2,
`ubuntu-latest`, `actions/setup-java` with `distribution: temurin`, `java-version: 21`, run
before `awf`. No `--ssl-bump`. Public run with the firewall logs:
<https://github.com/aidlc-sandbox/probe-awf/actions/runs/48962698868>.

**What happens**

1. `actions/setup-java` writes `~/.m2/settings.xml`. `awf` writes a `settings.xml` with its
   proxy only when none exists, so Maven gets no proxy (it ignores the proxy in
   `JAVA_TOOL_OPTIONS`), connects directly and finds no route.
2. Temurin's `lib/security/cacerts` is a link to `/etc/ssl/certs/adoptium/cacerts`. `awf`
   overlays `/etc/ssl/certs` with its filtered CA store and carries over only `java/cacerts`, so
   the link dangles and every TLS connection of Java fails with "the trustAnchors parameter must
   be non-empty".

**Expected:** a Maven build runs through the proxy on an allow-list that holds the `java`
ecosystem, after the usual `setup-java` step.

**Workarounds used:** `settings-path` on `setup-java`, outside `~/.m2` (`overwrite-settings:
false` does not do: it still writes a file where there is none), or removing the file before
`awf`; a truststore passed in `MAVEN_OPTS`, or a real file in place of the link.

**Request:** merge the proxy into an existing `settings.xml` or warn when one exists; carry
`adoptium/cacerts` over in the CA overlay as `java/cacerts` is. Also: `~/.m2` is not among the
tool folders of the sandbox's home, so a local repository filled before `awf` is invisible and
the Maven wrapper cannot write; could it join `.npm` and `.cache` there?

## 2. Private security report: the agent reaches the runner's listeners

File it through the repository's private vulnerability reporting, not as a public issue.

**Title:** The agent reaches every non-loopback listener of the runner through `awf-net`'s
gateway, with no proxy and no log

**Environment:** as above, the strict profile a compiled `gh-aw` workflow uses (the agent on
`awf-net`, whose documented exit is the Squid proxy).

**What happens:** from inside the agent, a raw TCP connection to 172.30.0.1 (the gateway of
`awf-net`, which is the runner) reaches any runner listener bound to a non-loopback address.
On `ubuntu-latest` the runner's `sshd` answers on 172.30.0.1:22; so does any port another step
published on the runner. The connection passes no allow-list and appears in no firewall log.
Listeners on 127.0.0.1 are out of reach.

**Why it matters:** the allow-list is the only stated exit of the agent. A service on the
runner that forwards traffic (a container engine's API or a published port, a proxy, a tunnel)
is a path around it, and the firewall logs do not show it.

**Suggestion:** drop traffic from `awf-net` to the host's own addresses except what `awf`
itself needs, or document the limit and how to close it on a self-hosted runner.
