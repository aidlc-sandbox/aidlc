# 02: The Agent record on `gh-aw`

**What to build:** an execution on the `gh-aw` adapter leaves the same Agent record as one on
the Claude Code adapter: duration, model requests and turns ("N of M"), tokens and cost, the
refusals (`gh-aw`'s firewall denials and the engine's refused tools), the inputs and the
Product version. The record is kept with the pull request. The register of cuts proposes the
mechanism: a job after `safe-outputs` reads the run's logs and usage (`gh aw audit` or the
run's artifacts) and edits the pull request body as the agent App. A pure core turns those
artifacts into the record that `agent-record.ts` already renders (ADR-0017), and the executor
only downloads them and writes. The core is built and tested on the real artifacts of ticket
73's runs: `*-agent`, `*-usage` and `*-detection` of runs 48430425404 and 48502076608 of
`aidlc-sandbox/aidlc`. **They expire on 2027-03-09 and 2027-03-10.** Copy the parts the tests
need into fixtures first. The record counts model requests, which
[`max_turns`](../../sandbox-before-production/issues/09-max-turns.md)'s tuning rule reads.
Its run on a real `gh-aw` execution is the acceptance pass's: the sandbox has no paid engine
([Spend or not](../../sandbox-before-production/issues/03-spend-or-not.md)). Say so once.
Regenerate with `npm run generate:gh-aw -- sandbox` (ADR-0013).

**Takes up a Cut:** "A complete Agent record on the `gh-aw` adapter (duration, turns, tokens,
denials)". The Roadmap moves it to Taken up, noting that it is verified in the acceptance pass.

**Blocked by:** none. By the order of work, after 01.

**Status:** resolved

- [x] Fixtures from both runs' artifacts, committed before the artifacts expire
- [x] The core's tests: a record from each run, every field the Claude Code record has, a missing artifact named and never a silent zero
- [x] The generated workflows carry the job, it holds only the agent App's token, and it runs no code of the Run
- [x] Product documentation: `measuring.md` and `agents-and-runtimes.md` (what the record holds on each adapter); the Roadmap and the register of cuts

## Comments

- **Verified live.** The artifacts of runs 48430425404 and 48502076608 were downloaded and
  their files copied into `checks/fixtures/gh-aw-runs/` (d74927f, the branch's first commit),
  outside `product/`, whose scripts every Agent's view carries. A stub tree probe
  ([aidlc-sandbox/probe-02](https://github.com/aidlc-sandbox/probe-02/actions/runs/49163325754))
  calls this branch's `aidlc.yml` with a skipped job, and ends `skipped`, not `startup_failure`:
  the lock files, about 3,750 characters larger each, still start. The `record` job itself has
  not run: the sandbox runs `claude-code` and pays for no engine, so its first run is the
  acceptance pass's (the Adoption guide's checklist, item 3.1).
- **Verified off line.** On both runs, what the core reads from `gh-aw`'s session agrees with
  `agentRecord` on the engine's own `agent-stdio.log`: model, outcome, 23 and 21 requests,
  duration, refused tools; tokens agree with the transcript's result and AI credits with
  `agent_usage.json`; the firewall's denials with `gh-aw`'s own `activity/summary.json` (none).
  The executor, run against a fake API on the real artifacts, wrote the body and a Revision's
  reply once, and a re-run changed nothing. It loads with no `node_modules`.
- **`<prefix>usage` is not read.** `gh-aw` v1.2.2 makes `conclusion` wait for every custom job,
  so `needs: conclusion` is a cycle, and `usage` is uploaded by `conclusion`. The job reads
  `<prefix>agent` (`agent-session.jsonl`, `agent_usage.json`, the firewall's `audit.jsonl`) and
  `<prefix>detection`. The prefixed artifact names were seen in both runs.
- **The record stays as written before the run** after a detector that did not pass: `gh-aw`
  gates a custom job on `detection_success`, and `detection-gate: status-only`, which lifts it,
  refuses a job that downloads artifacts. Also after an execution reported incomplete, and when
  the job fails: it is `continue-on-error`, so a failed record never posts "Work item stopped"
  on a published pull request.
- **The record context is an artifact** (`<prefix>record-context`), uploaded by the agent job's
  own steps before the Agent starts, rather than parsed back from the body `gh-aw` rewrote.
- **The Retrospective** marks `<prefix>agent` unreadable without downloading it: it holds no
  `transcript.jsonl`, and a download would spend the view's budget for transcripts.
- **Exception to ADR-0017**, amended: the fixtures are recorded, not hand-written, since the
  sandbox cannot write such files again.
