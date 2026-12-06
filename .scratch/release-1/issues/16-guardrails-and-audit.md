# Guardrails and audit

Map: [Release 1 map](../map.md)
Type: grilling
Status: resolved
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

**2026-12-06, from the consistency review.** Corrected from
[Provision the GitHub sandbox](05-provision-the-github-sandbox.md): "Issues: collaborators
only" has no API, so start-run and provisioning cannot apply it. In the sandbox the
organization's interaction limit covers every repository and must be renewed when it expires.
In the corporate environment the repositories are private. The rest of the baseline is applied
as said.

## Answer

Guardrails limit what an agent can **reach**, not what it can **run**. A Code agent runs `mvn`
and `npm`, which run code the agent writes, so no command allowlist contains it. The boundary
has four parts: no secret in the agent's process, read-only inputs outside the working tree, a
check of the changed paths before anything is published, and the Gate. The agent definition's
`tools` and `commands` keep the agent on its task and make it portable; they are not a sandbox.
Recorded as
[ADR-0012](../../../docs/adr/0012-guardrails-limit-what-an-agent-can-reach-not-what-it-can-run.md),
with a line added to
[ADR-0010](../../../docs/adr/0010-the-product-configuration-is-the-single-source.md) for the new
fields. The glossary gains **Agent record**.

Facts used, read in the Claude Code and GitHub documentation on 2026-12-05 (not run):

- `claude -p` denies, without stopping, every call that is neither allowed nor denied, and
  `dontAsk` is the documented mode for locked-down CI.
- Deny rules match command text, so `sh -c 'curl …'` passes them.
- Hooks in a `.claude/settings.json` and servers in a `.mcp.json` of the working tree run even
  in an untrusted folder.
- `stream-json --verbose` emits every tool call, result and permission denial; the session file
  format is internal.
- Actions logs and artifacts of a public repository are readable by any signed-in user, and
  kept 1 to 90 days.

**Tool limits**

- The only sources of limits are the agent definition's `tools` and `commands`. There is no
  override per stage or per environment.
- The Claude Code adapter runs `--permission-mode dontAsk`:
  - `tools` become `--tools`: `read` to Read, `search` to Glob and Grep, `edit` to Edit and
    Write, `execute` to Bash;
  - each prefix in `commands` becomes `--allowedTools "Bash(<prefix> *)"`;
  - Claude Code's built-in read-only commands (`cat`, `ls`, `grep`) stay allowed, because they
    read only what the view holds.
- A product-wide denial that no definition can lift: `--disallowedTools "mcp__*" WebFetch
  WebSearch Task`. It goes into the mapping table, so a Copilot adapter reproduces it.
- Everything is passed as flags; no settings file is written into the working tree.
- Each agent definition gains `timeout` (minutes, which becomes the job's `timeout-minutes`
  and is portable) and `max_turns` (`--max-turns` where the runtime has it).
  - `--max-budget-usd` is not used: on a subscription it is only an estimate.
  - A limit that is hit fails the job and publishes nothing. A re-run recovers (ADR-0011).
  - Starting values are generous. "Model and effort per stage" tunes them, and "When an agent
    cannot converge" decides what follows a stop.

**What an agent may read and write**

- **Reading** is settled by what the workflow materialises (ADR-0009, ADR-0011). No Read deny
  rules: Bash reads past them.
- **Writing:** each agent definition gains `writes`, path globs with placeholders resolved
  from the work item's identity, such as `docs/stories/{epic}-*.md`, or `src/**` for
  `code-service`. It is not derived from the approval matrix, which says who approves, not who
  writes.
- **Protected paths** in `product.yaml` are never writable, whatever `writes` says:
  - `.github/**`;
  - contract copies (`src/main/contracts/**`, `contracts/**`);
  - the CI overlay files;
  - `docs/specification.md`;
  - `docs/run.yaml`;
  - agent configuration at any depth: `.claude/**`, `.mcp.json`, `CLAUDE.md`, `AGENTS.md`,
    `.github/copilot-instructions.md`.
- **Before the agent,** the adapter fails if the checkout holds any agent configuration, so no
  commit, even an approved one, can give an agent configuration the product did not write.
- **After the agent,** the adapter compares the diff with `writes` minus the protected paths.
  If one file falls outside, the job fails, publishes nothing and lists the files in the job
  summary. Nothing is dropped silently. This replaces the walking skeleton's "refuse changes
  outside the stage's folder".

**What is kept, where and for how long**

- **Transcript:** the adapter runs `--output-format stream-json --verbose
  --no-session-persistence` and uploads the stream as an Actions artifact of the job,
  `transcript-<work item>-<attempt>`, with `retention-days: 30`.
  - Not committed: it would stay public for ever and swell the repositories.
  - No archive repository: a private repository on Free has neither environments nor
    rulesets.
  - No encryption in the sandbox: the content is synthetic and the scrub keeps secrets out.
- **Agent record:** written into the pull request body at the proposal and into the reply
  comment of each revision. It records:
  - the product SHA, already there ("Stage orchestration");
  - the model;
  - duration, turns and tokens;
  - the count and list of permission denials;
  - every input that reached the prompt, with its origin (the GitHub login or Jira account and
    the event);
  - the link to the transcript.

  It lasts as long as the pull request, and "Measuring the success criteria" reads it there.
- The pull request stays the audit record of who approved what (ADR-0001). The transcript is
  short-lived on purpose.
- **Retention:** 90 days, the maximum for public repositories, for logs, artifacts and checks,
  in the baseline of every kind of repository and in the organization. Since 2026-10-01 check
  runs and commit statuses follow the Actions retention ("A gate result on GitHub without a
  reviewer account"). The sandbox organization's current 3 days, chosen by the safe-triggering
  checklist, would erase the checks of any Gate open longer than that. Logs and artifacts share
  one setting; an artifact can only go shorter.

**Public-repository protections as product behavior**

- **Per repository:** collaborator-only pull requests and issues, the ruleset, the `agent`
  environment and the retention. They are part of the baseline per kind of repository in
  `product.yaml`, applied by start-run and provisioning.
- **Per workflow:** the actor guard and actions pinned to SHAs are product code. A CI check in
  the home repository refuses any `uses:` not pinned to a SHA.
- **Per organization:** the interaction limit, renewed every six months; the Actions policy;
  the retention, now 90 days. They go in a setup checklist versioned next to
  `config/environments/sandbox.yaml`. They are not product behavior.
- A drift check of these settings is cut (register of cuts).

**Room for approvals from Jira**

- An agent's limits never depend on who started it.
- The origin of every input is in the Agent record, so "Jira approval path and trust" can add
  checks on a Jira account's comment without changing this model.

**Separating data per client bank:** nothing in release 1. The product handles no client bank's
data: the specifications describe Northwind Lending's own product, and the sandbox is
synthetic.

**Cut for speed** (lines added to the [register of cuts](../cuts.md))

| Cut | To take it up again |
| --- | --- |
| A network allow-list for the agent's Bash | `sandbox.enabled` with `enableWeakerNestedSandbox` and the allowed domains (Maven, npm, registry), after verifying Docker for Dev Services under it. |
| A drift check of the public-repository settings | A manually dispatched workflow comparing every repository of the organization with the baseline in `product.yaml`. |

**Portability:**

- **Repositories:** the corporate ones are private, so the public-log concern, the interaction
  limit and the collaborator-only settings fall away. Retention can reach 400 days and follows
  company policy.
- **Client banks:** if a specification ever belongs to one, separation follows the delivery
  repository's boundary: private, with team access.
- **`gh-aw`:**
  - it has its own tool allowlist and `safe-outputs`;
  - `writes` and the protected paths map to its allowed files and branch patterns;
  - the transcript comes from `gh aw audit`;
  - its threat detection adds a check that the sandbox does not have.
- **Audit log:** GitHub Enterprise Cloud adds the audit log API and streaming.
