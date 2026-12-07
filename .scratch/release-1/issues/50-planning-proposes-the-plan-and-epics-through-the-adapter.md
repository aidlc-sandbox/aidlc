# 50: Planning proposes the Plan and epics through the adapter

**What to build:** the walking skeleton of the whole Product. At the end of the start-run dispatch, a last job in the home repository's `agent` environment runs the Planning Agent on the Claude Code adapter and opens the Plan pull request in the new Delivery repository. The adapter's agent job: checks out the working tree; sparse-checks out the product at `main` (instruction file, scripts, schemas) and copies in only the Skills the definition names; sparse-checks out the Reference repository at its pinned tag with only the definition's `reads`; places `work.json` and the inputs read-only outside the working tree; refuses agent configuration in the checkout; runs the pinned `claude -p` with the flags from ticket 48 and the scrubbing environment; runs the path check; only then mints the App token, commits and opens the pull request with the body template (head line, Open questions with fixed headings, what each Role checks, what is proposed, collapsed instructions and Agent record, footer with branch, commit and product SHA); uploads the transcript for 30 days. This ticket also writes the Product instruction file, the `planning` definition and the `plan-and-epics` Skill (steps, template, self-check delegating to the coverage check), and makes the coverage check required on Planning pull requests. See the spec, user stories 6, 23, 24–25, 33, 67–70, 83, 98–101, 103–104, 125; sections "Agent definitions and Skills", "The Claude Code adapter", "Pull request body and comments"; ADR-0005, ADR-0006, ADR-0007, ADR-0012. Prior art: `prototype/gate-loop-walking-skeleton`, `prototype/reviewer-experience-on-github`.

**Blocked by:** 47, 48, 49

**Status:** resolved

- [x] A start-run dispatch on the depreciation specification ends with an open Plan pull request on `aidlc/planning/<code>` carrying `docs/plan.md` and `docs/epics/*`, owned as the Approval matrix says
- [x] Planning runs on `opus` at `high` effort with the starting limits; the definition passes the schema check, including `reads` against the Reference index files
- [x] No secret is in the Agent's process: the subscription token is scrubbed, the App token minted only after the Agent ends; `CLAUDE_CODE_DISABLE_CLAUDE_MDS`, `CLAUDE_CODE_DISABLE_BUNDLED_SKILLS`, `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB` set; no settings file written into the working tree
- [x] A path violation fails the job, lists the files and publishes nothing
- [x] The pull request body follows the template and carries the Agent record (product SHA from `job.workflow_sha`, model, duration, turns, tokens, utilization, denials, inputs with origin, transcript link)
- [x] Skills are in our own words, name no library, version or convention, and have a row in the provenance file
- [x] The coverage check is required on Planning pull requests in the Delivery repository
- [x] Canary run: a planted `CLAUDE.md` and `.claude/skills/canary/` do not appear in the transcript; only the definition's Skills are visible
- [x] The "start-run running Planning against a repository it has just created" unverified item is settled and recorded here
- [x] Product documentation: the "agents and runtimes" page started, and the Gate loop sequence (diagram 2)

## Comments

**2026-12-07, from ticket 47.** Start-run works (PR #17). Dispatch it with
`gh workflow run start-run.yml -f context=depreciation -f code=DEP -f specification=functional-specs/depreciation.md`.
`aidlc-sandbox/depreciation` was deleted after its verification, so the first run of this
ticket creates it again. The Planning job goes after `create` in `.github/workflows/start-run.yml`;
the repository's name is the output `name` of `create`'s step `plan` (expose it as a job output). The App's own pushes wake the stubs, but
their `dispatch` job skips them.

**2026-12-07, resolved (PR #20).** Verified live on `main` at `b90c3a6`. The command was
`gh workflow run start-run.yml -f context=depreciation -f code=DEP -f specification=functional-specs/depreciation.md -f canary=true`
(run 47844361355). Every job was green: `validate`, `create`, `planning / guard`,
`planning / agent` and `planning / publish`.

- **The Plan pull request:** `aidlc-sandbox/depreciation#1`.
  - It is on `aidlc/planning/DEP`, opened by `aidlc-sandbox-agent[bot]`, with one commit
    whose trailer is `Product: aidlc-sandbox/aidlc@b90c3a6…`.
  - It carries `docs/plan.md` and eight epics `docs/epics/DEP-E01…E08-*.md`, and nothing else.
  - Reviews were requested from the `product-manager` and `functional-expert` teams, as the
    Approval matrix says.
  - The head line names the Functional Expert as deciding in Jira through
    `aidlc-proxy-reviewer`.
  - The body has the WARNING callout, 1 Gap upstream (DEP-BR-043 against DEP-BR-080) and
    Q1–Q8. Each one links to its marked line in the Files tab.
- **The Agent record:**
  - product `b90c3a6`, taken from `job.workflow_sha`;
  - CLI 2.1.337, `claude-opus-5-5` at effort `high`;
  - 7 min 9 s, 34 of 100 turns, ended `success`;
  - 2.12 M tokens in (1.99 M from cache) and 51 k out;
  - five-hour window 12%, seven-day window 16%;
  - one denial (a `grep | while` pipeline);
  - inputs with their origin: GitHub `fabio-vitali`, the specification and its index at
    `main` `9fe3083`, and the definition, instructions and Skill at `b90c3a6`;
  - the transcript is the artifact `transcript-planning-DEP-1`, which expires 2027-01-06.
- **Required checks:** the ruleset requires `checks / specification-index` and
  `checks / plan-coverage`. Both passed on the pull request. The Agent itself ran
  `node <view>/product/scripts/coverage.ts plan` twice from its Skill's self-check, and both
  runs printed `ok`, 123 rules.
- **No secret reached the Agent:**
  - The subscription token is only in the `Run the Agent` step's environment.
  - The three `CLAUDE_CODE_*` variables come from the invocation. The CLI wrote "Permission
    mode forced to default — CLAUDE_CODE_SUBPROCESS_ENV_SCRUB is set", which shows the scrub
    is on.
  - The App token is minted only in `publish`, on another runner, after the path check.
  - No settings file is written anywhere.
- **The canary passed:**
  - `init` listed `skills: []` and `slash_commands: []`.
  - The planted `CLAUDE.md`, `AGENTS.md` and `.claude/` showed up only as names in the
    Agent's own `ls -la` and `git status`. No marker appears in its text.
  - Its last message reports them as "untracked files I didn't create".
  - `init` still lists built-in plugins (`cc-plugin-agents-md` among them). They load nothing
    under `CLAUDE_CODE_DISABLE_CLAUDE_MDS`.
- **"Start-run running Planning against a repository it has just created" is settled: it
  works.**
  - `agent` checks out the new public repository with the home `GITHUB_TOKEN`.
  - `publish` mints an App token scoped to the repository created minutes before.
  - The App's pull request woke the new repository's stubs: `aidlc / guard`,
    `aidlc / dispatch`, `checks / *`.
- **A path violation** was verified on the real executor locally, not live. The Agent's
  working tree had `README.md` changed, `.github/workflows/evil.yml` added and a symlink
  `docs/epics/link.md`. The patch was applied to a fresh clone, and `check` exited 1 after
  writing "Path check failed: nothing is published" with one line per file and reason. That
  run also fixed the count in its final message, which had counted a file with two reasons
  twice.
- **Observed and worth knowing:**
  - Under `default` mode the CLI ran read-only commands (`ls`, `cat`, `git status`) that no
    allow rule names. This is what ADR-0012 expects: reach is limited, running is not.
  - The Bash sandbox shows mount placeholders (`.bashrc`, `.gitconfig`, `.mcp.json`,
    `.vscode`, `scripts`, …) in the Agent's `git status`. They are not on disk after the
    run, so they never reach the patch.

**Decisions taken here:**
- **The `publish` job runs on a fresh runner.** It applies the Agent's patch to a fresh
  checkout and only then mints the token (ADR-0007 and ADR-0012 amended).
- **Skills reach the Agent as files of a read-only view, with `--disable-slash-commands`.**
- **Planning's `reads` is `[]`.**
- **`plan-coverage` passes before the Plan exists, but not on a Planning pull request without
  one.**
- **The pinned CLI is 2.1.337.**
