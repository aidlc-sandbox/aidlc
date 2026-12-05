# Guardrails and audit

Map: [Release 1 map](../map.md)
Type: grilling
Status: open
Blocked by: 02, 07, 11, 25

## Question

What limits what an agent may do, and what record of its work is kept?

Decide: tool allowlists and permission mode per agent; what an agent may read and write in the
repository during each stage; which transcripts and run records are archived, where, and for
how long, given that Actions logs of the sandbox are public; how the public-repository
protections become product behavior rather than one-off settings; and whether separating data
per client bank needs anything in release 1 or is only a portability note.

## Comments

**2026-11-30, from "Synthetic pilot inputs and the vertical slice".**

- The key of the planted cases in the synthetic inputs is kept under `.scratch/`. The
  product's agents must not read that folder, or the cases stop testing anything.

**2026-11-30, from "Agent runtime portability".**

- Limits live in the runtime adapter's tool allowlist; release 1 agents use no hooks and no MCP servers. A hook added here must also get its Copilot translation in the mapping table.
- Agents never commit, push or edit their own configuration; the adapter gives them a view without dev tooling and without `.scratch/`.
- Transcript capture is adapter-specific: `execution_file` in the sandbox, `gh aw audit` in the corporate environment.

**2026-11-30, from "Gate loop walking skeleton".**

- F2 passed. With `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1`, the subscription token is absent from the agent's shell and not readable in `/proc`, and with the CLI adapter no GitHub token reaches the agent. The App token is minted after the agent ends.
- The full Bash sandbox fails nested inside the scrub on hosted runners, so network allow-listing through it is not available.
- The workflow refuses any change outside the stage's folder before it commits. This worked as a cheap write boundary.
- `claude-code-action` is not used (ADR-0007), so transcript capture is not `execution_file`. `claude -p --output-format json` gives only the final result and metrics; a full transcript needs `stream-json` or the session file. The comment filtering the action did is replaced by the workflow collecting only the developer's comments.
- F3 was not verified (no second person). It moves to the corporate environment.
- The `agent` environment now admits `refs/pull/*/merge` as well as `main`. That holds only while the App lacks the Workflows permission, CODEOWNERS covers `/.github/`, and only collaborators open pull requests (ADR-0007).

**2026-12-02, from "Artifact layout, ownership and traceability".**

- A second App, for provisioning, holds Repository creation, Administration, Environments and
  Workflows write. Its key lives only in the home repository, in a `provisioning` environment
  admitting only `main`, together with the Claude token and the agent App's key, which
  provisioning writes to each new repository's `agent` environment. No agent job runs there.
- Provisioning is started by a `repository_dispatch` whose payload it does not trust: it reads
  the manifest again from the delivery repository's protected `main`, validates it against a
  schema, only creates, and never takes permissions from an agent. Manifest fields reach shell
  steps, so they need strict patterns.
- Both Apps are installed on all repositories of the sandbox organization.

**2026-12-02, from "Spec ingestion and catalog consultation".**

- What an agent may read of the reference material is settled by ADR-0009: the workflow
  materialises only the stage's paths, outside the working tree. The functional specification
  is wholly readable by every stage. The reference repository is public in the sandbox, so the
  selection is a design constraint there and becomes an access control only where the
  repositories are private.

**2026-12-04, from "Code stage quality bar".**

- Code agents run Quarkus Dev Services in their own run, so Kafka and PostgreSQL containers
  start on the runner beside the agent. Docker under the subprocess scrub is unverified. Any
  network limit during tests must leave the local Docker daemon reachable.

**2026-12-05, from "Jira mirror".**

- The Jira token lives only in a `jira` environment of the home repository that admits only
  `main`. No agent job uses it, and it is never copied to delivery or target repositories.
- The mirror trusts no dispatch payload: it checks that the named repository is a delivery
  repository of the organization and reads everything again from `main`.

**2026-12-05, from "Cross-repository gate loop".**

- The home repository's `provisioning` environment holds every key at once: the provisioning
  App's, the agent App's, the Claude token and the API key. It admits only `main`, and no agent
  job uses it.
- Stubs pass `secrets: inherit`. A `gh-aw` stub must also grant contents, issues and
  pull-requests write to the caller's `GITHUB_TOKEN`, because a caller caps its callee's token.
- Provisioning mints a token per call with only the permissions that call needs. The
  provisioning App needs no Secrets permission.

**2026-12-05, from "Stage orchestration".**

- The workflow has three jobs with different powers (ADR-0011). `guard` holds no secrets.
  `advance` mints the App token to create claim branches and runs no agent. `agent` mints its
  token only after the agent has finished.
- Agents are now also started by a `push` to `main`, with the person who pushed as actor. The
  guard skips pushes made by an App.
- An evaluation in one repository can start a work item in another repository of the run, so
  each repository's `agent` environment mints tokens for the others.
- The agent's inputs, the reference material and the product are read-only folders under
  `$RUNNER_TEMP`, outside the working tree.
- The start-run workflow runs the Planning agent in the home repository's `agent` environment,
  with the delivery repository as working tree.

**2026-12-05, from the scope redraw.**

- Approvals from Jira are now in release 1. They open a way in that does not start from a
  GitHub collaborator: a transition by a Jira account can release a Gate, and the comment of
  a rejection can reach an Agent's prompt. A GitHub credential also has to live in Jira.
  "Jira approval path and trust" decides the checks on that path; this ticket does not wait
  on it, and should say only how its own answer leaves room for them.
