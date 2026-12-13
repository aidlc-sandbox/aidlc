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

**Status:** ready-for-agent

- [ ] Fixtures from both runs' artifacts, committed before the artifacts expire
- [ ] The core's tests: a record from each run, every field the Claude Code record has, a missing artifact named and never a silent zero
- [ ] The generated workflows carry the job, it holds only the agent App's token, and it runs no code of the Run
- [ ] Product documentation: `measuring.md` and `agents-and-runtimes.md` (what the record holds on each adapter); the Roadmap and the register of cuts
