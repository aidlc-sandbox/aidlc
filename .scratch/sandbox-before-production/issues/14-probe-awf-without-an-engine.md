# Probe `awf` without an engine

Map: [Sandbox before production map](../map.md)
Type: task
Status: open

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
