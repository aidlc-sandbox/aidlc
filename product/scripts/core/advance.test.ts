import { test } from "node:test";
import assert from "node:assert/strict";
import { claimOutcome, claimRepositories, claimsOf, dispatchesReport, evaluates, evaluationSummary, isWorkItemPullRequest, matrixOf } from "./advance.ts";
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
  assert.equal(evaluates({ name: "push", ref: "refs/heads/main", action: null, pullRequest: null }), true);
  assert.equal(evaluates({ name: "workflow_dispatch", ref: "refs/heads/main", action: null, pullRequest: null }), true);
  assert.equal(evaluates({ name: "push", ref: "refs/heads/aidlc/architecture/DEP", action: null, pullRequest: null }), false);
  assert.equal(evaluates({ name: "workflow_dispatch", ref: "refs/heads/aidlc/planning/DEP", action: null, pullRequest: null }), false);
  for (const name of ["pull_request", "pull_request_review", "issue_comment"]) assert.equal(evaluates({ name, ref: "refs/heads/main", action: null, pullRequest: null }), false, name);
  // Closing an Amendment unblocks what depends on its Artifact; its merge is a push to main.
  const closed = (headRef: string, merged: boolean) => ({ name: "pull_request", ref: "refs/pull/9/merge", action: "closed", pullRequest: { number: 9, headRef, merged } });
  assert.equal(evaluates(closed("aidlc/amend/stories/DEP-E01-S06-1", false)), true);
  assert.equal(evaluates(closed("aidlc/amend/stories/DEP-E01-S06-1", true)), false);
  assert.equal(evaluates(closed("aidlc/stories/DEP-E01", false)), false);
  assert.equal(evaluates({ ...closed("aidlc/amend/stories/DEP-E01-S06-1", false), action: "opened" }), false);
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
    { stage: "architecture", subject: "DEP", repository: DELIVERY, branch: "aidlc/architecture/DEP", pull_request: 0, answers: "", amendments: "" },
    { stage: "stories", subject: "DEP-E01", repository: DELIVERY, branch: "aidlc/stories/DEP-E01", pull_request: 7, answers: "", amendments: "9" },
  ]);
});

test("the Stage and subject the adapter receives are the two parts of the branch name", () => {
  const amendment: NextWork = {
    start: [
      {
        item: { kind: "amendment", stage: "architecture", artifact: "DEP-AD-001", n: 2, gaps: [{ repository: API, number: 4 }, { repository: DELIVERY, number: 6 }] },
        repository: DELIVERY,
        branch: "aidlc/amend/architecture/DEP-AD-001-2",
      },
      { item: { kind: "contract-code", target: "asset-web", contract: "asset-api", n: 1 }, repository: API, branch: "aidlc/code/asset-web/asset-api-1" },
    ],
    stopped: [],
    runOver: false,
  };
  const created = amendment.start.map((s) => ({ repository: s.repository, branch: s.branch, created: true }));
  assert.deepEqual(
    matrixOf(amendment, created).map((m) => [m.stage, m.subject, m.answers]),
    [
      ["amend", "architecture/DEP-AD-001-2", "aidlc-sandbox/depreciation-asset-api#4 aidlc-sandbox/depreciation#6"],
      ["code", "asset-web/asset-api-1", ""],
    ],
  );
  const text = evaluationSummary({ delivery: DELIVERY, trigger: "dispatch", work: amendment, outcomes: created, matrix: matrixOf(amendment, created), report: false });
  assert.match(text, /- `aidlc\/amend\/architecture\/DEP-AD-001-2` in `aidlc-sandbox\/depreciation`: claimed, its Agent starts, taking the Gaps of `aidlc-sandbox\/depreciation-asset-api#4`, `aidlc-sandbox\/depreciation#6`/);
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
  const text = evaluationSummary({ delivery: DELIVERY, trigger: "push to `main` by `fabio-vitali`", work: { ...work, stopped }, outcomes, matrix: matrixOf(work, outcomes), report: false });
  assert.match(text, /Evaluation of the Run of `aidlc-sandbox\/depreciation`, woken by push to `main` by `fabio-vitali`/);
  assert.match(text, /- `aidlc\/architecture\/DEP` in `aidlc-sandbox\/depreciation`: claimed, its Agent starts/);
  assert.match(text, /- Revision of `aidlc-sandbox\/depreciation#7` \(`aidlc\/stories\/DEP-E01`\) after the merged Amendment #9: its Agent starts/);
  assert.match(text, /- `aidlc\/code\/DEP-E01-S01` in `aidlc-sandbox\/depreciation-asset-api`: already claimed by another evaluation, which starts it/);
  assert.match(text, /Claimed branches with no pull request/);
  assert.match(text, /- `aidlc\/design\/DEP-E02` in `aidlc-sandbox\/depreciation`/);
  assert.match(text, /- `aidlc-sandbox\/depreciation#12` \(`aidlc\/stories\/DEP-E03`\): its last Revision failed/);
  assert.match(text, /- `aidlc-sandbox\/depreciation-asset-api#4` \(`aidlc\/code\/DEP-E01-S02`\): it reached `revision_limit`/);
  assert.doesNotMatch(text, /Run is over/);
});

test("an evaluation with nothing to start says so, and says the Run is over only when its code is approved", () => {
  const waiting = evaluationSummary({ delivery: DELIVERY, trigger: "dispatch", work: quiet, outcomes: [], matrix: [], report: false });
  assert.match(waiting, /Nothing can start/);
  assert.doesNotMatch(waiting, /Run is over/);
  assert.doesNotMatch(waiting, /Claimed branches/);
  const over = evaluationSummary({ delivery: DELIVERY, trigger: "dispatch", work: { ...quiet, runOver: true }, outcomes: [], matrix: [], report: true });
  assert.match(over, /\*\*The Run is over:\*\* its code is approved\.\nThe run report is dispatched\./);
  const followUp = evaluationSummary({ delivery: DELIVERY, trigger: "the end of the Agents", work: { ...quiet, runOver: true }, outcomes: [], matrix: [], report: false });
  assert.match(followUp, /No run report: a follow-up evaluation does not dispatch it/);
});

test("only a pull request from a Work item branch of the repository itself is read: a fork can name its branch like one", () => {
  assert.equal(isWorkItemPullRequest({ headRef: "aidlc/architecture/DEP", headRepository: DELIVERY }, DELIVERY), true);
  assert.equal(isWorkItemPullRequest({ headRef: "aidlc/architecture/DEP", headRepository: "someone/depreciation" }, DELIVERY), false);
  assert.equal(isWorkItemPullRequest({ headRef: "aidlc/architecture/DEP", headRepository: null }, DELIVERY), false);
  assert.equal(isWorkItemPullRequest({ headRef: "fix-readme", headRepository: DELIVERY }, DELIVERY), false);
});

test("creating a claim's branch: 201 claims it, 422 'Reference already exists' is a race another evaluation won, anything else leaves it unclaimed for the next evaluation", () => {
  const claim = { repository: DELIVERY, branch: "aidlc/architecture/DEP", sha: "d0d0" };
  assert.deepEqual(claimOutcome(claim, 201, { ref: "refs/heads/aidlc/architecture/DEP" }), { repository: DELIVERY, branch: "aidlc/architecture/DEP", created: true });
  assert.deepEqual(claimOutcome(claim, 422, { message: "Reference already exists" }), { repository: DELIVERY, branch: "aidlc/architecture/DEP", created: false });
  assert.deepEqual(claimOutcome(claim, 403, { message: "Resource not accessible by integration" }), {
    repository: DELIVERY,
    branch: "aidlc/architecture/DEP",
    created: false,
    failed: '403 {"message":"Resource not accessible by integration"}',
  });
  assert.deepEqual(claimOutcome(claim, 422, { message: "Invalid reference name" }).failed, '422 {"message":"Invalid reference name"}');
});

test("the claim token is scoped to the repositories the evaluation claims in, by name", () => {
  assert.deepEqual(claimRepositories(claimsOf(work, { [DELIVERY]: "d0d0", [API]: "a1a1" })), ["depreciation", "depreciation-asset-api"]);
  assert.deepEqual(claimRepositories([]), []);
});

test("a claim that could not be made is named in the summary, and starts nothing", () => {
  const outcomes = [{ repository: DELIVERY, branch: "aidlc/architecture/DEP", created: false, failed: "500 {}" }];
  assert.deepEqual(matrixOf(work, outcomes).filter((m) => m.pull_request === 0), []);
  const text = evaluationSummary({ delivery: DELIVERY, trigger: "dispatch", work: quiet, outcomes, matrix: [], report: false });
  assert.match(text, /- `aidlc\/architecture\/DEP` in `aidlc-sandbox\/depreciation`: could not be claimed \(500 \{\}\); the next evaluation tries again/);
  assert.doesNotMatch(text, /already claimed/);
});

test("the evaluation a stub's event woke dispatches the report when it finds the Run over; a follow-up evaluation never does", () => {
  // A push to main, the Retrospective's merge among them, or a dispatch of the stub with no inputs.
  assert.equal(dispatchesReport({ runOver: true }, false), true);
  // The end of the Agents it started, the Retrospective's among them: the first evaluation already dispatched it.
  assert.equal(dispatchesReport({ runOver: true }, true), false);
  assert.equal(dispatchesReport({ runOver: false }, false), false);
});

test("the Retrospective is claimed and its Agent started like any Work item, on aidlc/retrospective/<code>", () => {
  const over: NextWork = { start: [{ item: { kind: "retrospective", code: "DEP" }, repository: DELIVERY, branch: "aidlc/retrospective/DEP" }], stopped: [], runOver: true };
  assert.deepEqual(claimsOf(over, { [DELIVERY]: "d0d0" }), [{ repository: DELIVERY, branch: "aidlc/retrospective/DEP", sha: "d0d0" }]);
  const outcomes = [{ repository: DELIVERY, branch: "aidlc/retrospective/DEP", created: true }];
  assert.deepEqual(matrixOf(over, outcomes), [
    { stage: "retrospective", subject: "DEP", repository: DELIVERY, branch: "aidlc/retrospective/DEP", pull_request: 0, answers: "", amendments: "" },
  ]);
  const text = evaluationSummary({ delivery: DELIVERY, trigger: "dispatch", work: over, outcomes, matrix: matrixOf(over, outcomes), report: true });
  assert.match(text, /- `aidlc\/retrospective\/DEP` in `aidlc-sandbox\/depreciation`: claimed, its Agent starts/);
  assert.match(text, /\*\*The Run is over:\*\* its code is approved\.\nThe run report is dispatched\./);
});

test("the summary's ways on name the retrospective dispatch for a Run left stopped", () => {
  const stopped: NextWork = { start: [], stopped: [{ repository: DELIVERY, branch: "aidlc/stories/DEP-E01", pullRequest: null, cause: "claimed-without-pull-request" }], runOver: false };
  const text = evaluationSummary({ delivery: DELIVERY, trigger: "dispatch", work: stopped, outcomes: [], matrix: [], report: false });
  assert.match(text, /`retrospective` dispatch of the home repository/);
});
