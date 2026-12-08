# 63: Code on an app

**What to build:** the frontend counterpart of ticket 62. When a story's Target is an `app`, its queue is free and the epic's Design is on `main`, the `code-app` Agent works test-first on `aidlc/code/<story>` in the application repository. It reads the frontend Standards and Devkit, the index and the story's `covers` plus one hop, and the design proposal's Markdown and mocks; it uses the typed client generated from its Contract copy. The frontend queue stops at the first story whose epic has no approved Design, while the backend code of the same story does not wait. See the spec, user stories 16–17, 80–82; sections "Code stage quality bar", "Agent definitions and Skills".

**Blocked by:** 60, 62

**Status:** resolved

- [x] `code-app` definition (`sonnet`, `medium`, 60 minutes, 200 turns) and the `code-app` Skill, sharing `test-first`
- [x] With the Design merged, the evaluation starts the app code Work item; the service code of the same story starts without waiting for Design
- [x] The draft goes ready when the Devkit's checks (lint, design-system rules, Jest at 80 %, `jest-axe`) and the product's contract-copy check are green
- [x] Components are only the design system's `ds-` wrappers

## Comments

**2026-12-08, resolved (PR #39, merged as `20bf54b`; PR #40, merged as `3ba61fc`).** Verified
live on `aidlc-sandbox/depreciation` and `aidlc-sandbox/depreciation-app`, with every gesture
made as `fabio-vitali` and the developer's go-ahead (dialog) before each action on
`depreciation`.

- **`test` was green on both pull requests:** typecheck, 444 tests (6 new: 3 in
  `agent-work.test.ts`, 2 in `code-work.test.ts` for FDS-001, 2 in `agent-record.test.ts`, one
  changed in the configuration check), actionlint and all seven static checks.
- **The frontend queue waits for the Design** (run 48159797401, a stub dispatch with no inputs,
  while `depreciation#5` was open with changes requested):
  - `advance` said "Nothing can start.", and the matrix and `evaluate-again` were skipped;
  - `depreciation-app` kept `main` as its only branch;
  - DEP-E01-S01 has no `app` Task, so the app's queue starts at S02. It stopped there because
    DEP-E01 had no Design on `main`. The service's queue was busy with `depreciation-service#2`
    (S01, waiting for the Tech Lead), which no Design holds back.
- **`depreciation#5` approved and merged** (`dfc79ad`), approved as UI/UX by `fabio-vitali`
  with the developer's go-ahead (dialog). It still had 8 Open questions, accepted as the Agent
  assumed them. In push run 48160175350, `advance` claimed `aidlc/code/DEP-E01-S02` in
  `depreciation-app` at its `main` (`a150580`). The adapter got `stage: code`, `subject:
  DEP-E01-S02` and the Delivery repository; `guard`, `read`, `agent` and `publish` all passed.
- **Before the Agent:**
  - the view held the six Delivery inputs plus `docs/designs/DEP-E01/design.md` and `mocks/`,
    not the 59 images;
  - the Reference material was `devkit/app-template`, `devkit/index.yaml`, the three frontend
    Standards and `standards/index.yaml`, at `v0.6.0`;
  - the Contract copies were already in line, so there was no alignment commit;
  - `npm ci` installed the application's dependencies in the working tree in 7 s.
- **The Agent** ran from 21:02 to 21:33 UTC: `claude-sonnet-5-5` at effort `medium`, 163 of 200
  turns, ended `success`. It used 15.8 M tokens in (15.6 M from cache) and 90 k out; the
  subscription stood at 24 % (five hours) and 26 % (seven days).
  - 11 denials, all Bash lines outside `npm` and `node`: compound `cd …;` lines, `python3`,
    `sed -i`, `pkill`, `cat >>`, `ps`.
  - Its self-check printed `ok` for both checks: 2 Contract copies equal, and 7 templates use
    only `ds-` components, the application's own components and plain HTML for text.
  - In its run, `npm run build`, `npm run lint` and `npm test` passed: 79 tests, 100 % of
    lines.
- **The Agent record was wrong, and PR #40 fixes it.** The body of `depreciation-app#2` says
  "2 s · 1 turn · 0 denials". The Agent had started a page spec in the background. When that
  task was stopped after the answer, the CLI resumed the session: a second `init`, one turn,
  and a second `result` of 2 s and 155 tokens out. `agentRecord` read only the last `result`.
  It now adds up turns, duration, tokens and denials over every `result`, and keeps the first
  outcome that is not a success. On this transcript that gives 164 turns, 1,829 s, 90,166
  tokens out and 11 denials. The body of #2 keeps the old figures.
- **The draft and the footers.** `publish` passed the path check on 13 files and opened the
  draft
  [depreciation-app#2](https://github.com/aidlc-sandbox/depreciation-app/pull/2), "DEP-E01-S02
  Propose and read category parameters".
  - Its single commit `106d4ae` is by `aidlc-sandbox-agent[bot]`:
    `feat(DEP-E01-S02): Propose and read category parameters`, with `Refs: DEP-E01-S02`,
    `Implements: DEP-E01-S02-T2` and `Product: aidlc-sandbox/aidlc@20bf54b…`.
  - The files are a `reference-data` feature (routes, page, template, form, typed client and
    their specs), `core/session.ts` and `core/clock.ts`, `app.routes.ts`, `app.config.ts` and
    `README.md`. Nothing under `src/app/design-system/`, `contracts/` or `package*.json`.
  - The body carries 2 Gaps upstream and 6 Open questions (Q3–Q8). The Gaps:
    - DEP-AD-011 and FCO-011: the app has no source for the user's roles and legal entities,
      so `app.config.ts` provides a stand-in session;
    - the Design: `ds-button` has no tooltip for the disabled reason on `periods-error`.
  - The body's table names all 12 states of the Category parameters screen.
- **Only `ds-` components.** The page's template uses `ds-page-layout`, `ds-table` (2),
  `ds-form-field` (13) and `ds-button` (3), plus `section`, `h2`, `p`, `div`, `ng-container` and
  `ng-template`. The page spec runs `axe` 14 times, once in each rendered state.
- **Green, ready, review to `tech-lead`** (checks run 48166538190):
  - `devkit` passed in 4 min 22 s: the build, ESLint with the design-system rules, Stylelint,
    Prettier ("All matched files use Prettier code style!"), and Jest with `jest-axe`
    (11 suites, 79 tests, lines 100 %, statements 99.03 %);
  - `contracts` passed, and `rule-tests`, `operations`, `catalog-reuse` and `deployment` passed
    with nothing to check on an app;
  - `verdict` and `ready` passed and `red` was skipped. The timeline shows `ready_for_review`
    and `review_requested` for the team `tech-lead`, both by `aidlc-sandbox-agent[bot]`;
  - #2 waits for the Tech Lead's review.

**Decisions taken here:**

- **`code-app`** is `sonnet`, `medium`, 60 minutes and 200 turns, with the Skills `code-app`
  and `test-first`.
  - Commands: `npm` and `node`. Reads: `standards.frontend` and `devkit.app-template`, whose
    folder holds the design system's description and its static kit.
  - Writes: `src/app/features/**`, `src/app/shared/**`, `src/app/core/**`, `src/app/app.*` and
    `README.md`.
  - So the path check refuses any change to the design system's wrappers (FDS-005), a
    dependency, the lint, test or build configuration, and a Contract copy.
- **The Design is an input of the Work item, not only of "next work".** `work.json` lists the
  Delivery files of the view in `delivery.inputs`. For an app these are the epic's `design.md`
  and `mocks/`, never `screens/`. `guard` refuses an app story whose Design is not on `main` at
  the commit it read (`codeInputsProblem`).
- **The adapter runs `npm ci` in the working tree before the Agent.** The Agent never installs.
  `node_modules`, `src/app/api`, `coverage` and `.angular` are ignored by the template, so the
  patch never carries them.
- **FDS-001 is the Agent's self-check, not a CI check.** The spec puts the design-system rules
  in the Devkit (user story 105). `designSystemProblems` therefore runs only in `target-checks.ts
  self-check`. It applies to the templates outside `src/app/design-system/`, inline ones
  included. The tags it allows are the same as for the Design's mocks (`foreignElements` in
  `core/design.ts`), plus the components the application declares, Angular's own elements and
  `form`.
- **`test-first` is shared and now covers screens, states and the HTTP boundary.** On a service
  it still asks for a test for every rule and example of `covers`; on an app only for those a
  screen decides or shows.

**Known limits:**

- **A hand-built `<button>` or `<input>` passes the CI overlay.** Only the Agent's self-check
  and the Tech Lead see it. A Devkit ESLint rule on the templates would make it a company check
  that covers human pushes too. That belongs to the Reference repository.
- **Locale files are outside `writes`.** `angular.json` has only `sourceLocale: en`. A Target
  with more locales would need `src/locale/**`.
- **The Agent sees sandbox files in `git status`** (`.bashrc`, `.gitconfig`, `.idea`,
  `.mcp.json`). It reported them, but they did not reach the patch.
- **A command the Agent runs in the background** can outlive its answer and resume the session
  (PR #40). The Agent's own run kept the slow page spec in the foreground afterwards.
- **The page spec takes about three minutes,** because axe runs on the full page in every state.
  `devkit` takes 4 min 22 s.
- **Code on an app under a changed Contract and a Revision of a red app draft** are not seen
  live. Both use the same path as the service.

