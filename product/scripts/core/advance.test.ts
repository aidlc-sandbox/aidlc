import { test } from "node:test";
import assert from "node:assert/strict";
import { claimsOf, evaluates, evaluationSummary, matrixOf } from "./advance.ts";
import type { NextWork } from "./next-work.ts";

const DELIVERY = "aidlc-sandbox/depreciation";
const API = "aidlc-sandbox/depreciation-asset-api";

/** Architecture in the Delivery repository, Code in a Target, and a Revision after an Amendment. */
const work: NextWork = {
  start: [
    { item: { kind: "architecture", code: "DEP" }, repository: DELIVERY, branch: "aidlc/architecture/DEP" },
    { item: { kind: "code", story: "DEP-E01-S01", target: "asset-api" }, repository: API, branch: "aidlc/code/DEP-E01-S01" },
    {
      item: { kind: "revision", pullRequest: { repository: DELIVERY, number: 7 }, branch: "aidlc/stories/DEP-E01", amendments: [9] },
      repository: DELIVERY,
      branch: "aidlc/stories/DEP-E01",
    },
  ],
  stopped: [],
  runOver: false,
};

test("a push to main and a dispatch of the stub on main wake an evaluation; nothing else does", () => {
  assert.equal(evaluates({ name: "push", ref: "refs/heads/main" }), true);
  assert.equal(evaluates({ name: "workflow_dispatch", ref: "refs/heads/main" }), true);
  assert.equal(evaluates({ name: "push", ref: "refs/heads/aidlc/architecture/DEP" }), false);
  assert.equal(evaluates({ name: "workflow_dispatch", ref: "refs/heads/aidlc/planning/DEP" }), false);
  for (const name of ["pull_request", "pull_request_review", "issue_comment"]) assert.equal(evaluates({ name, ref: "refs/heads/main" }), false, name);
});

test("each Work item that can start is claimed by creating its branch at the main commit the evaluation read; a Revision claims nothing", () => {
  assert.deepEqual(claimsOf(work, { [DELIVERY]: "d0d0", [API]: "a1a1" }), [
    { repository: DELIVERY, branch: "aidlc/architecture/DEP", sha: "d0d0" },
    { repository: API, branch: "aidlc/code/DEP-E01-S01", sha: "a1a1" },
  ]);
});

test("the agent job runs once per claim this evaluation created and per Revision; a claim that already existed lost a race and starts nothing", () => {
  const outcomes = [
    { repository: DELIVERY, branch: "aidlc/architecture/DEP", created: true },
    { repository: API, branch: "aidlc/code/DEP-E01-S01", created: false },
  ];
  assert.deepEqual(matrixOf(work, outcomes), [
    { stage: "architecture", subject: "DEP", repository: DELIVERY, branch: "aidlc/architecture/DEP", pull_request: 0 },
    { stage: "stories", subject: "DEP-E01", repository: DELIVERY, branch: "aidlc/stories/DEP-E01", pull_request: 7 },
  ]);
});

test("the Stage and subject the adapter receives are the two parts of the branch name", () => {
  const amendment: NextWork = {
    start: [
      { item: { kind: "amendment", stage: "architecture", artifact: "DEP-AD-001", n: 2, gaps: [] }, repository: DELIVERY, branch: "aidlc/amend/architecture/DEP-AD-001-2" },
      { item: { kind: "contract-code", target: "asset-web", contract: "asset-api", n: 1 }, repository: API, branch: "aidlc/code/asset-web/asset-api-1" },
    ],
    stopped: [],
    runOver: false,
  };
  const created = amendment.start.map((s) => ({ repository: s.repository, branch: s.branch, created: true }));
  assert.deepEqual(
    matrixOf(amendment, created).map((m) => [m.stage, m.subject]),
    [
      ["amend", "architecture/DEP-AD-001-2"],
      ["code", "asset-web/asset-api-1"],
    ],
  );
});

const quiet: NextWork = { start: [], stopped: [], runOver: false };

test("the summary names what started, the claims another evaluation made first, and every stopped Work item with its way on", () => {
  const stopped: NextWork["stopped"] = [
    { repository: DELIVERY, branch: "aidlc/design/DEP-E02", pullRequest: null, cause: "claimed-without-pull-request" },
    { repository: DELIVERY, branch: "aidlc/stories/DEP-E03", pullRequest: 12, cause: "revision-failed" },
    { repository: API, branch: "aidlc/code/DEP-E01-S02", pullRequest: 4, cause: "revision-limit" },
  ];
  const outcomes = [
    { repository: DELIVERY, branch: "aidlc/architecture/DEP", created: true },
    { repository: API, branch: "aidlc/code/DEP-E01-S01", created: false },
  ];
  const text = evaluationSummary({ delivery: DELIVERY, trigger: "push to `main` by `fabio-vitali`", work: { ...work, stopped }, outcomes, matrix: matrixOf(work, outcomes) });
  assert.match(text, /Evaluation of the Run of `aidlc-sandbox\/depreciation`, woken by push to `main` by `fabio-vitali`/);
  assert.match(text, /- `aidlc\/architecture\/DEP` in `aidlc-sandbox\/depreciation`: claimed, its Agent starts/);
  assert.match(text, /- Revision of `aidlc-sandbox\/depreciation#7` \(`aidlc\/stories\/DEP-E01`\)/);
  assert.match(text, /- `aidlc\/code\/DEP-E01-S01` in `aidlc-sandbox\/depreciation-asset-api`: already claimed by another evaluation, which starts it/);
  assert.match(text, /Claimed branches with no pull request/);
  assert.match(text, /- `aidlc\/design\/DEP-E02` in `aidlc-sandbox\/depreciation`/);
  assert.match(text, /- `aidlc-sandbox\/depreciation#12` \(`aidlc\/stories\/DEP-E03`\): its last Revision failed/);
  assert.match(text, /- `aidlc-sandbox\/depreciation-asset-api#4` \(`aidlc\/code\/DEP-E01-S02`\): it reached `revision_limit`/);
  assert.doesNotMatch(text, /Run is over/);
});

test("an evaluation with nothing to start says so, and says the Run is over only when nothing is open either", () => {
  const waiting = evaluationSummary({ delivery: DELIVERY, trigger: "dispatch", work: quiet, outcomes: [], matrix: [] });
  assert.match(waiting, /Nothing can start/);
  assert.doesNotMatch(waiting, /Run is over/);
  assert.doesNotMatch(waiting, /Claimed branches/);
  const over = evaluationSummary({ delivery: DELIVERY, trigger: "dispatch", work: { ...quiet, runOver: true }, outcomes: [], matrix: [] });
  assert.match(over, /\*\*The Run is over:\*\* nothing can start and nothing is open/);
});
