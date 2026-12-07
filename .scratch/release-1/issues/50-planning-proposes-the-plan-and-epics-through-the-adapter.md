# 50: Planning proposes the Plan and epics through the adapter

**What to build:** the walking skeleton of the whole Product. At the end of the start-run dispatch, a last job in the home repository's `agent` environment runs the Planning Agent on the Claude Code adapter and opens the Plan pull request in the new Delivery repository. The adapter's agent job: checks out the working tree; sparse-checks out the product at `main` (instruction file, scripts, schemas) and copies in only the Skills the definition names; sparse-checks out the Reference repository at its pinned tag with only the definition's `reads`; places `work.json` and the inputs read-only outside the working tree; refuses agent configuration in the checkout; runs the pinned `claude -p` with the flags from ticket 48 and the scrubbing environment; runs the path check; only then mints the App token, commits and opens the pull request with the body template (head line, Open questions with fixed headings, what each Role checks, what is proposed, collapsed instructions and Agent record, footer with branch, commit and product SHA); uploads the transcript for 30 days. This ticket also writes the Product instruction file, the `planning` definition and the `plan-and-epics` Skill (steps, template, self-check delegating to the coverage check), and makes the coverage check required on Planning pull requests. See the spec, user stories 6, 23, 24–25, 33, 67–70, 83, 98–101, 103–104, 125; sections "Agent definitions and Skills", "The Claude Code adapter", "Pull request body and comments"; ADR-0005, ADR-0006, ADR-0007, ADR-0012. Prior art: `prototype/gate-loop-walking-skeleton`, `prototype/reviewer-experience-on-github`.

**Blocked by:** 47, 48, 49

**Status:** ready-for-agent

- [ ] A start-run dispatch on the depreciation specification ends with an open Plan pull request on `aidlc/planning/<code>` carrying `docs/plan.md` and `docs/epics/*`, owned as the Approval matrix says
- [ ] Planning runs on `opus` at `high` effort with the starting limits; the definition passes the schema check, including `reads` against the Reference index files
- [ ] No secret is in the Agent's process: the subscription token is scrubbed, the App token minted only after the Agent ends; `CLAUDE_CODE_DISABLE_CLAUDE_MDS`, `CLAUDE_CODE_DISABLE_BUNDLED_SKILLS`, `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB` set; no settings file written into the working tree
- [ ] A path violation fails the job, lists the files and publishes nothing
- [ ] The pull request body follows the template and carries the Agent record (product SHA from `job.workflow_sha`, model, duration, turns, tokens, utilization, denials, inputs with origin, transcript link)
- [ ] Skills are in our own words, name no library, version or convention, and have a row in the provenance file
- [ ] The coverage check is required on Planning pull requests in the Delivery repository
- [ ] Canary run: a planted `CLAUDE.md` and `.claude/skills/canary/` do not appear in the transcript; only the definition's Skills are visible
- [ ] The "start-run running Planning against a repository it has just created" unverified item is settled and recorded here
- [ ] Product documentation: the "agents and runtimes" page started, and the Gate loop sequence (diagram 2)

## Comments

**2026-12-07, from ticket 47.** Start-run works (PR #17). Dispatch it with
`gh workflow run start-run.yml -f context=depreciation -f code=DEP -f specification=functional-specs/depreciation.md`.
`aidlc-sandbox/depreciation` was deleted after its verification, so the first run of this
ticket creates it again. The Planning job goes after `create` in `.github/workflows/start-run.yml`;
the repository's name is the output `name` of `create`'s step `plan` (expose it as a job output). The App's own pushes wake the stubs, but
their `dispatch` job skips them.
