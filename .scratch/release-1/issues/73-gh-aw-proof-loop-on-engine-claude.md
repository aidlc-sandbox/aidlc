# 73: `gh-aw` proof loop on `engine: claude`

**What to build:** the one proof that the generated workflows work: a real gate loop (start, one "Request changes", merge) on `runtime: gh-aw`, `engine: claude`, at the end of the build, on already-bought API credit. A new `ANTHROPIC_API_KEY` is made for it and placed in the environment only for this run, then removed. The runtime mapping table's states are updated with what the run proved. See the spec, user story 118; section "The `gh-aw` adapter" (Proof); ADR-0013.

**Blocked by:** 72

**Status:** resolved

- [x] The developer creates a new API key; it is added to the environment just for the run
- [x] One gate loop completes on `gh-aw` with `engine: claude`: a proposal, a Revision from "Request changes", a merge
- [x] Rows proven by the run move to "proven on `gh-aw` with `engine: claude`"; anything that failed is fixed in place or recorded as an accepted difference
- [x] The key is removed from every environment afterwards; `runtime` is back to `claude-code`

## Comments

**Where it ran.** A throwaway Run of the `depreciation` specification, code `DEP`, in a Delivery
repository of its own, with `planning` as the one Agent that spent credit. `main` said
`runtime: gh-aw` only in three short windows (the start, the "Request changes", the merge):
a run pins the product's commit when it starts, so the Run of `depreciation` and its Targets
were never read under `gh-aw`, and none of their pull requests was touched. Each window is a
pair of pull requests that change `runtime` and the generated reference page, nothing else.

**Verified live, `gh-aw` v1.2.2, `engine: claude`, CLI 2.1.337, model `opus`:**
- **A first start that published nothing** (run 48430425404 of the home repository, into
  `aidlc-sandbox/gh-aw-proof`). The guard picked the job `gh-aw-planning`; the Agent wrote a Plan
  and seven epics; the `safe_outputs` step refused "the Agent changed nothing", and `notify`
  wrote "Work item stopped" in the run's summary. Two beliefs of ticket 72 were wrong: `gh-aw`
  publishes commits and never a working tree, and `allow-empty: true` makes it build no patch at
  all. Fixed in #59: the Agent runs `gh-aw-publish.ts commit` before any safe output, and
  `allow-empty` is off.
- **A proposal** (run 48502076608, into `aidlc-sandbox/gh-aw-proof-2`). `gh-aw-proof-2#1`, "DEP
  Plan: Depreciation in 6 epics": 7 files, the path check "7 changed files from `f45cb80`, all
  inside `writes`", the commit written again by `gh-aw` through GitHub's API (the product's
  message, the agent App as author, signed), the body as the product script printed it, the
  seven Delivery checks green, review requested from `product-manager` and `functional-expert`,
  the Review issue made in Jira, and the evaluation after it. 34 turns.
- **A Revision** (run 48504398984 of `gh-aw-proof-2`), from a "Request changes" by the Product
  Manager that answered Open question Q1. One commit on the pull request's branch (2 files, path
  check from `e9b027b`), the body rewritten, the reply "Revision 1 of 5" with its marker as
  inline code, the checks green on the new commit. 20 turns.
- **A merge** (run 48508614883 of `gh-aw-proof-2`). Approved by the Product Manager and, through
  the way out of ticket 69 (the operator in `functional-expert` for two minutes), as Functional
  Expert; merged. The evaluation started the next Work item, `aidlc/architecture/DEP`, on
  `gh-aw`. With no credential in the environment its Agent failed, `notify` wrote "Work item
  stopped" with the two ways on, the claim stayed, and the next evaluation said "Nothing can
  start".
- The session offered the Agent `Read`, `Edit` and `Bash` only; a command outside the
  definition's (`mkdir`) was denied. Threat detection ran on both executions.

**What the Revision showed, fixed in #64:** the footers showed `&lt;code&gt;`, because `gh-aw`
writes a comment and a rewritten body again from what it parsed; the same rewriting puts
`<details>` and `<summary>` on two lines, which the reader of a body's Agent part did not allow
for; and threat detection had opened an issue of its own in the home repository (#58, closed)
when it warned on the first run. **What the code review found, fixed in the closing pull
request:** a second `commit` after more changes made a second commit, and now amends; Code's
commit message could differ between the adapters for a story without a title.

**Recorded as accepted differences** (mapping table, ADR-0013): an Amendment that changes
nothing opens no pull request; a Revision's commit is dated at the push, so a review submitted
while the Agent ran waits for the next request; with the pull request outputs `gh-aw` allows
the Agent `git add`, `git commit` and their like, and only the prompt keeps it from git.

**Not proven by this loop**, and said so in the table: Code, its drafts and its two commits, a
Target, `recreate-ref` over a claim, a Revision that changes nothing, that `report_incomplete`
ends a run as failed, any refusal of the login guard or of agent configuration, `timeout`, the
read-only view, and everything on `engine: copilot`.

**Cost**, from the runs' own usage records: 2.01 USD for the first start, 1.81 + 0.37 USD
for the proposal and its threat detection, 0.65 + 0.33 USD for the Revision and its
detection: 5.17 USD. Detection runs the engine once more, with the Agent's model.

**Pull requests:** #53 (two tests read `runtime: claude-code`; they hold under either value),
#54 to #57 and #60 to #63 and #65, #66 (the windows), #59 and #64 (the fixes, each with the
stub's tree probed from `aidlc-sandbox/probe-72` with a skipped job before the merge).

**Afterwards.** `runtime` is `claude-code` on `main`. `ANTHROPIC_API_KEY` is in no environment
of any repository of the organization, nor in the developer's `.env`; `gh-aw-proof-2` also lost
its `CLAUDE_CODE_OAUTH_TOKEN`. `gh-aw-proof` and `gh-aw-proof-2` are archived. Left for the
developer: deleting the key in the Anthropic Console, and the Review issue AIDLC-45 in Jira,
which stayed open because Jira answered 503 when the merge woke the mirrors; the Jira mirror
failed for the same reason, so the proof Run made no epics there.
