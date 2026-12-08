# 59: Stories propose an epic's stories with Tasks

**What to build:** for an epic in the Run scope, once the manifest and decisions are on `main`, the Stories Agent proposes the epic's stories in one pull request. Each story carries its Tasks, each naming one Target and the Contract operations it touches (`<target>#<operationId>`), with Given/When/Then acceptance criteria and no file paths. The Agent reads the Specification index, then the sections of the epic's `covers`, plus one hop of "cited by" (a Skill instruction); it never sees the Catalog. The epic-to-stories coverage check is required on Stories pull requests; the Gate is the Product Manager's. See the spec, user stories 14, 35, 69, 71, 76; sections "Agent definitions and Skills", "Artifacts, identifiers and formats".

**Blocked by:** 53, 54, 58

**Status:** resolved

- [x] `stories` definition (`sonnet`, `medium`) and the `story-with-tasks` Skill with template and self-check
- [x] After the scope and Architecture merges, the evaluation claims `aidlc/stories/<epic>` and the pull request carries `docs/stories/DEP-Ennn-Snn-*.md` with Tasks in front matter
- [x] The coverage check for the epic's `covers` is required there
- [x] Every Task names a Target from the manifest and real Contract operations

## Comments

**2026-12-08, resolved (PR #32, merged as `d6f24f7`).** Verified live on
`aidlc-sandbox/depreciation`, with every gesture made as `fabio-vitali`, the operator, and the
developer's go-ahead (dialog) before each action on `depreciation`.

- **`test` was green on PR #32:** typecheck, 391 tests (9 new in `core/stories.test.ts`),
  actionlint and all seven static checks.
- **The ruleset of `depreciation` now requires all six checks.** It required only
  `specification-index` and `plan-coverage`. `architecture-decisions`, `catalog-consultation`,
  `repository-manifest` and `stories` were added through the rulesets API (the developer said
  yes by dialog).
- **The claim, deleted and claimed again** (run 48123511467, a stub dispatch with no inputs):
  - `DELETE aidlc/stories/DEP-E01`, then the dispatch.
  - `advance` claimed the branch again at `6fa5304`, the `main` commit it read.
  - The adapter got `stage: stories` and `subject: DEP-E01`. `guard`, `read`, `agent` and
    `publish` all passed.
- **The Agent ran** from 17:54 UTC:
  - `claude-sonnet-5-5` at effort `medium`, 3 min 6 s, 33 of 100 turns, ended `success`;
  - 1.05 M tokens in (0.96 M from cache) and 31 k out;
  - five-hour window at 29 %;
  - three denials, two compound command lines and one line the parser gave up on.
- **What the Agent read, from its transcript.** It read the index whole. Then it read the
  specification by six line ranges (117+62, 464+50, 538+13, 678+23, 1165+77, 1263+49), never
  whole. It also read three decisions and parts of both Contracts. Its self-check
  `node …/stories.ts DEP-E01` printed `ok` before it wrote the body.
- **`publish` opened `depreciation#4`**, "DEP-E01 Stories: 6 stories, 11 Tasks":
  - one commit, `aae7615`, by `aidlc-sandbox-agent[bot]`, whose parent is `6fa5304`, so the
    push fast-forwarded the claim;
  - six files `docs/stories/DEP-E01-S01-…` to `S06-…` and nothing else;
  - review requested from the team `product-manager`; the head line names the Product Manager
    as the only owner;
  - S01 has one Task (service), S02 to S06 two each (service, app): 11 Tasks. Every Task names
    `depreciation-service` or `depreciation-app` and operations `depreciation-service#…`, events
    such as `publishCategoryParametersApproved` among them;
  - acceptance criteria are numbered Given/When/Then lines, each opening with the rules it
    proves. No story names a file;
  - the body has 6 Open questions, each linked to its marked line, and no Gap.
- **The checks on `depreciation#4`:** all six required checks passed, the new
  `checks / stories` among them. Run locally on the branch, `stories.ts DEP-E01` gives "ok 6
  stories are well formed, …, and DEP-E01 is covered".
- **Merging `depreciation#4`** (`87135e6`, approved and merged as `fabio-vitali` as Product
  Manager, with the developer's go-ahead; push run 48124954005):
  - `advance` claimed `aidlc/design/DEP-E01` in `depreciation` at `87135e6`, because a Task
    names the app;
  - it also claimed `aidlc/code/DEP-E01-S01` in `depreciation-service` at that repository's
    `main` (`dbdf4d1`). S01 is the first story with a Task on the service, and a service's
    queue does not wait for Design;
  - both adapter jobs failed in `guard` with "the Stage "design" / "code" has no Work item in
    the adapter yet", as expected. `evaluate-again` listed both under "Claimed branches with no
    pull request". **Both claims are left for tickets 60 and 62.**

**Decisions taken here:**

- **The Stories Work item's subject is the epic.** `codeOf` and `subjectNameOf` in
  `core/agent-work.ts` give the code and the branch's subject. `identityOf` fills `<code>` and
  `<epic>`. A Revision's `revise_subject` is the branch's subject, so it is the epic for
  Stories.
- **Stories reads no Reference material** (`reads: []`). Its inputs are the Delivery
  repository's own files: the index, the specification by lines, the Plan, the epics, the
  decisions, the Contracts and the manifest.
- **One script, `stories.ts`, with `<epic>` and `all`.** The epic-level coverage of
  `coverage.ts epic` runs inside it. It also checks:
  - identifiers and file names, and `covers` and `decisions` that exist;
  - Tasks numbered from T1, with only `id`, `target` and `operations`;
  - operations of the Task's Target or of a Target it consumes, OpenAPI or AsyncAPI;
  - the sections Story, Acceptance criteria (Given/When/Then) and Tasks, a `### <task id>`
    heading per Task, and no file of a Target.
- **One required check, `checks / stories`.** It runs `all` on every pull request, and on
  `aidlc/stories/<epic>` also the epic form, which fails until the epic has stories.
- **An operation no Contract has is a Gap on the Contract.** The Agent leaves it out of
  `operations`, so the check stays green while the Gap is open.
- `readYaml`, `readContracts` and `readArtifactsWithBody` moved to `artifacts.ts`, shared by
  `architecture.ts` and `stories.ts`. `contractOperations` is exported by
  `core/architecture.ts`.

**Known limits:**

- "An Agent job started by `push` to `main`" is still unseen for an Agent that exists. The
  push run of `depreciation#4` called the adapter for Design and Code, and both stopped in
  `guard`.
- The Agent ran read-only shell commands (`cat`, `grep`, `ls`) that its `commands: [node]` does
  not list. The CLI treats them as read-only and runs them; only compound lines were denied.
  This is what ADR-0012 accepts: the guardrails limit what an Agent can reach, not what it can
  run.
- "Every rule in a story's `covers` has an acceptance criterion that names it" is a Skill
  self-check item, not a script check.
- The file-path check is a heuristic. It catches `src/…` and a folder plus a source extension,
  and lets a Markdown link to an Artifact through.

