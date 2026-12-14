# Guardrails limit what an agent can reach, not what it can run

A Code agent runs `mvn` and `npm`, and both run code the agent itself writes: a plugin in
`pom.xml`, an npm script. No list of allowed commands can contain an agent that decides to
leave it, and Claude Code's deny rules match command text, not behaviour. So the product's
security boundary is what an agent can reach:

1. no secret in the agent's process: the subscription token is scrubbed from its shell and
   the App token is minted only on runners where no agent runs, after it ends or, to read a
   Revision's reviews, before it starts (ADR-0007, amended on 2026-12-07). The read-only token
   with which the agent's job checks out the repositories it reads is revoked before the agent
   starts (amended on 2026-12-14);
2. no secret in a job that runs the Run's code: a check or a measure that builds a Target runs
   code an agent wrote, which can read the runner's memory and every secret its job references.
   A job before it, which builds nothing, reads what the build needs with the agent App's
   read-only token and hands it over as an artifact (amended on 2026-12-14);
3. its inputs, the reference material and the product are read-only folders outside the
   working tree (ADR-0009, ADR-0011);
4. the runtime adapter checks the paths the agent changed before anything is published;
5. the Gate.

The agent definition's `tools` and `commands` keep the agent on its task and make it portable.
They are not a sandbox.

## Considered options

- **Command allowlists and deny rules as the boundary.** Rejected. They are bypassed by
  `sh -c`, absolute paths and build tools that run arbitrary code, and would give false
  comfort.
- **A network allow-list through Claude Code's Bash sandbox.** Deferred. It fails nested inside
  the subprocess scrub on hosted runners. `enableWeakerNestedSandbox` might work, but Docker
  for Quarkus Dev Services under it is unverified. With no secret to exfiltrate, the cost is
  not yet worth it. It is a line in the register of cuts.
- **Edit deny rules for the write boundary.** Rejected. Bash writes anyway; only a check of
  the resulting diff is reliable.

## Consequences

- **Translating the definition.** The adapter runs every agent in `dontAsk` mode:
  - `tools` become `--tools`;
  - `commands` become `Bash(<prefix> *)` allow rules;
  - every other tool of `tools` is an allow rule too, because `dontAsk` denies Edit and Write
    unless a rule names them; Bash is never allowed whole (amended on 2026-12-07);
  - a product-wide denial that no definition can lift removes MCP, subagents, web fetch and
    web search.
- **What an agent may write.** Each agent definition gains `writes`: path globs with
  placeholders resolved from the work item's identity. A list of protected paths in
  `product.yaml` is never writable, whatever `writes` says:
  - `.github/**`;
  - contract copies;
  - the CI overlay;
  - `docs/specification.md`;
  - `docs/run.yaml`;
  - agent configuration at any depth (`.claude/**`, `.mcp.json`, `CLAUDE.md`, `AGENTS.md`,
    `.github/copilot-instructions.md`).
- **When the check fails.** The adapter refuses to start an agent on a checkout that holds
  agent configuration. After the agent it fails the job, and publishes nothing, if one changed
  path falls outside `writes` or inside a protected path. The check runs on the agent's change
  applied to a fresh checkout on another runner (ADR-0007), and also refuses a symbolic link or
  a submodule wherever it is (amended on 2026-12-07).
- **Limits on length.** Each agent definition gains `timeout` (minutes, the job's
  `timeout-minutes`) and `max_turns`.
- **Two records of an agent's work.**
  - The transcript (`stream-json`) is an Actions artifact kept 30 days.
  - The **Agent record** is written into the pull request, which keeps it as long as the
    pull request exists. It holds the product SHA, the model, duration, turns and tokens,
    the subscription's five-hour and seven-day utilization at the end of the run (amended on
    2026-12-06, empty when the CLI does not report it), the permission denials, every input with its origin, and a link to the transcript. The
    pull request remains the audit record of who approved what (ADR-0001).
  - On the `gh-aw` adapter the Agent record is measured after the run from `gh-aw`'s
    artifacts, with its cost in AI credits instead of the subscription's utilization and the
    firewall's blocked domains among the denials (ADR-0013, amended on 2026-12-05 and on
    2026-12-13).
- **Retention.** Actions retention is 90 days for every repository and the organization,
  because check runs and commit statuses follow it: a shorter value erases the checks of a
  slow Gate.
- **A build's containers (amended on 2026-12-10).** The runner's Docker socket is root on the
  runner, so it stays out of the agent's reach, where the subprocess scrub puts it. A service's
  build gets a container engine that is no more than another unprivileged user of the runner:
  rootless, run by a user of its own, in a unit that sees every file system read-only but that
  user's home. Rejected:
  - the runner's socket behind a proxy that filters calls: a list of allowed commands again;
  - a privileged Docker-in-Docker: root on the runner's kernel;
  - a rootless engine as the runner's own user: its containers write what the scrub denies the
    agent's shell, the CLI's configuration and the folders on the `PATH`.

  On `gh-aw` (amended on 2026-12-14) the Product gives the build no engine: the route is the
  company's, Early check 3 of the Roadmap.
- **Who started the agent.** Limits never depend on who started an agent. The origin of each
  input is recorded, so a check on an untrusted origin (a Jira account) can be added without
  changing this model.
