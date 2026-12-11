# 80: The `gh-aw` Code Agent's build has no container engine

**What to build:** on the `gh-aw` adapter the `code-service` Agent can run the whole `./mvnw verify`, as it can on the Claude Code adapter since ticket 79. Found by reading, in ticket 79, not by a run: Code on `gh-aw` has never run (ticket 73, "Not proven by this loop").

- **What the generated workflow shows.** `aidlc-agent-code-service.lock.yml` runs the Agent inside the firewall's container (`awf ... --mount`), which gets no container socket: `awf` takes `--docker-host` only for a `tcp://` daemon, and the workflow mounts none. The tests on Dev Services therefore cannot start there, and the Skill's fallback applies: the Agent says so in its body, and the draft's checks run them first.
- **What does not apply.** The `commondir` fault of ticket 79 comes from Claude Code's subprocess scrub, which the generated workflow does not set.
- **Where the fix would go.** A step before the Agent, as on the Claude Code adapter (`Start the container engine of the Agent's build` in `agent.yml`): the same rootless engine as a user of its own, reached from inside the firewall's container. Whether `awf` lets a socket or a port through, and what its firewall does to the engine's image pulls, is unverified. On `engine: copilot` the place is Copilot's setup steps.

A run on `gh-aw` needs an engine credential in the `agent` environment, which the sandbox does not hold now. See `docs/how-it-works/agents-and-runtimes.md`, "What a Code Agent's build can run" and "Portability".

**Blocked by:** none

**Status:** wontfix

- [ ] A Code run on `gh-aw` shows whether the tests on Dev Services start, and the result is recorded here
- [ ] If they do not: the generated workflow gives the build an engine that is no more than another unprivileged user, and a probe run records it
- [ ] Product documentation: `agents-and-runtimes.md` says what the Agent can run for a service on `gh-aw`

## Comments

- **Triage, 2026-12-11: not built in the sandbox.** A run on `gh-aw` needs a credential of its
  engine, which is paid, and the sandbox must cost nothing. Whether the `gh-aw` agent sandbox can
  give the build a container engine is Early check 3 of the [Roadmap](../../../docs/roadmap.md#early-checks),
  made in the corporate environment before the first corporate Run.
