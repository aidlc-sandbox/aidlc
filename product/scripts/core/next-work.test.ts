import { test } from "node:test";
import assert from "node:assert/strict";
import { revisionMarker } from "./revision.ts";
import { nextWork, WORK_ITEM_STOPPED_MARKER, type NextWorkSnapshot, type PullRequest, type RepositorySnapshot, type Story } from "./next-work.ts";

// A Run of the Bounded context DEP: delivery repository `depreciation`, a service `asset-api`
// and an app `asset-web` that consumes it.

const APP = "aidlc-sandbox-agent[bot]";

function emptyRun(): NextWorkSnapshot {
  return {
    code: "DEP",
    revisionLimit: 5,
    appLogin: APP,
    delivery: {
      name: "depreciation",
      branches: [],
      pullRequests: [],
      main: { plan: null, scope: [], epics: [], decisions: [], manifest: null, contracts: {}, stories: [], designs: [] },
    },
    targets: {},
  };
}

const MANIFEST = {
  targets: [
    { id: "asset-api", kind: "service" as const, repository: "asset-api", consumes: [] },
    { id: "asset-web", kind: "app" as const, repository: "asset-web", consumes: ["asset-api"] },
  ],
};

function story(id: string, targets: readonly string[], decisions: readonly string[] = ["DEP-AD-001"]): Story {
  return { id, tasks: targets.map((target, i) => ({ id: `${id}-T${i + 1}`, target })), decisions };
}

/** Architecture approved and both Targets provisioned with the approved Contracts. */
function architected(scope: "all" | string[] = "all"): NextWorkSnapshot {
  const run = emptyRun();
  run.delivery.main = {
    ...run.delivery.main,
    plan: { epics: ["DEP-E01", "DEP-E02"] },
    scope,
    epics: ["DEP-E01", "DEP-E02"],
    decisions: ["DEP-AD-001", "DEP-AD-002"],
    manifest: MANIFEST,
    contracts: { "asset-api": "v1" },
  };
  run.targets = {
    "asset-api": { branches: ["main"], pullRequests: [], main: { contracts: { "asset-api": "v1" } } },
    "asset-web": { branches: ["main"], pullRequests: [], main: { contracts: { "asset-api": "v1" } } },
  };
  return run;
}

function pr(number: number, headRef: string, extra: Partial<PullRequest> = {}): PullRequest {
  return { number, headRef, baseRef: "main", state: "open", mergedAt: null, lastCommitAt: "2026-12-01T10:00:00Z", reviews: [], comments: [], gaps: [], answers: [], ...extra };
}

function claim(repository: RepositorySnapshot | undefined, ...names: string[]): void {
  repository!.branches = [...repository!.branches, ...names];
}

function publish(repository: RepositorySnapshot | undefined, ...pulls: PullRequest[]): void {
  repository!.pullRequests = [...repository!.pullRequests, ...pulls];
}

const branches = (work: ReturnType<typeof nextWork>) => work.start.map((s) => `${s.repository}:${s.branch}`);

test("Planning never starts: start-run runs it", () => {
  const work = nextWork(emptyRun());
  assert.deepEqual(work.start, []);
});

test("Architecture starts when the Plan is on main, on aidlc/architecture/<code>", () => {
  const run = emptyRun();
  run.delivery.main.plan = { epics: ["DEP-E01"] };
  run.delivery.main.epics = ["DEP-E01"];
  assert.deepEqual(nextWork(run).start, [{ item: { kind: "architecture", code: "DEP" }, repository: "depreciation", branch: "aidlc/architecture/DEP" }]);
});

test("Architecture has started when its branch exists or the manifest is on main", () => {
  const claimed = emptyRun();
  claimed.delivery.main.plan = { epics: ["DEP-E01"] };
  claimed.delivery.branches = ["main", "aidlc/architecture/DEP"];
  assert.deepEqual(branches(nextWork(claimed)), []);

  const approved = architected([]);
  assert.deepEqual(branches(nextWork(approved)), []);
});

test("Stories of an epic start when the epic is in the Run scope and the manifest and decisions are on main", () => {
  assert.deepEqual(branches(nextWork(architected(["DEP-E02"]))), ["depreciation:aidlc/stories/DEP-E02"]);
  assert.deepEqual(branches(nextWork(architected("all"))), ["depreciation:aidlc/stories/DEP-E01", "depreciation:aidlc/stories/DEP-E02"]);
  assert.deepEqual(branches(nextWork(architected([]))), []);

  const noDecisions = architected("all");
  noDecisions.delivery.main.decisions = [];
  assert.deepEqual(branches(nextWork(noDecisions)), []);
});

test("Stories of an epic have started when their branch exists or a story of the epic is on main", () => {
  const run = architected("all");
  run.delivery.branches = ["main", "aidlc/stories/DEP-E01"];
  run.delivery.main.stories = [story("DEP-E02-S01", ["asset-api"])];
  assert.deepEqual(branches(nextWork(run)).filter((b) => b.includes("stories")), []);
});

test("Design of an epic starts when its stories are on main and a Task names an app Target", () => {
  const run = architected("all");
  run.delivery.main.stories = [story("DEP-E01-S01", ["asset-api", "asset-web"]), story("DEP-E02-S01", ["asset-api"])];
  const design = nextWork(run).start.filter((s) => s.item.kind === "design");
  assert.deepEqual(design, [{ item: { kind: "design", epic: "DEP-E01" }, repository: "depreciation", branch: "aidlc/design/DEP-E01" }]);

  run.delivery.branches = ["main", "aidlc/design/DEP-E01"];
  assert.deepEqual(branches(nextWork(run)).filter((b) => b.includes("design")), []);
  run.delivery.branches = ["main"];
  run.delivery.main.designs = ["DEP-E01"];
  assert.deepEqual(branches(nextWork(run)).filter((b) => b.includes("design")), []);
});

/** E01's and E02's stories on main, E01's Design approved. */
function storied(): NextWorkSnapshot {
  const run = architected("all");
  run.delivery.main.stories = [
    story("DEP-E01-S02", ["asset-api", "asset-web"]),
    story("DEP-E01-S01", ["asset-api", "asset-web"]),
    story("DEP-E02-S01", ["asset-api", "asset-web"]),
  ];
  run.delivery.main.designs = ["DEP-E01", "DEP-E02"];
  return run;
}

const merged = (number: number, headRef: string) => pr(number, headRef, { state: "closed", mergedAt: "2026-12-02T10:00:00Z" });

test("backend and frontend code of one story start together when both can, on aidlc/code/<story> in each Target", () => {
  assert.deepEqual(nextWork(storied()).start, [
    { item: { kind: "code", story: "DEP-E01-S01", target: "asset-api" }, repository: "asset-api", branch: "aidlc/code/DEP-E01-S01" },
    { item: { kind: "code", story: "DEP-E01-S01", target: "asset-web" }, repository: "asset-web", branch: "aidlc/code/DEP-E01-S01" },
  ]);
});

test("code waits for its Target's repository to exist", () => {
  const run = storied();
  run.targets = { "asset-web": run.targets["asset-web"]! };
  assert.deepEqual(branches(nextWork(run)), ["asset-web:aidlc/code/DEP-E01-S01"]);
});

test("code starts on a Target only when no aidlc/code/* branch is open there", () => {
  const run = storied();
  claim(run.targets["asset-api"], "aidlc/code/DEP-E01-S01");
  publish(run.targets["asset-web"], pr(3, "aidlc/code/asset-api/asset-api-1"));
  assert.deepEqual(branches(nextWork(run)), []);
});

test("code takes the next story in order: epics in the Plan's order, then stories by number", () => {
  const run = storied();
  publish(run.targets["asset-api"], merged(1, "aidlc/code/DEP-E01-S01"));
  publish(run.targets["asset-web"], merged(1, "aidlc/code/DEP-E01-S01"), merged(2, "aidlc/code/DEP-E01-S02"));
  run.delivery.main.plan = { epics: ["DEP-E01", "DEP-E02"] };
  assert.deepEqual(branches(nextWork(run)), ["asset-api:aidlc/code/DEP-E01-S02", "asset-web:aidlc/code/DEP-E02-S01"]);
});

test("code merged into another base is not on main: its queue waits, and its branch while it exists is a claim", () => {
  const run = storied();
  claim(run.targets["asset-api"], "aidlc/code/DEP-E01-S01");
  publish(run.targets["asset-api"], pr(1, "aidlc/code/DEP-E01-S01", { baseRef: "unprotected", state: "closed", mergedAt: "2026-12-02T10:00:00Z" }));
  const work = nextWork(run);
  assert.deepEqual(branches(work), ["asset-web:aidlc/code/DEP-E01-S01"]);
  assert.deepEqual(work.stopped, [{ repository: "asset-api", branch: "aidlc/code/DEP-E01-S01", pullRequest: null, cause: "claimed-without-pull-request" }]);

  // With its branch deleted the story's code is neither on main nor claimed: it starts again.
  run.targets["asset-api"]!.branches = ["main"];
  assert.deepEqual(branches(nextWork(run)), ["asset-api:aidlc/code/DEP-E01-S01", "asset-web:aidlc/code/DEP-E01-S01"]);
});

test("epics are strictly ordered: a Target's queue waits for an earlier epic's stories", () => {
  const run = storied();
  run.delivery.main.stories = [story("DEP-E02-S01", ["asset-api"])];
  run.delivery.branches = ["main", "aidlc/stories/DEP-E01"];
  assert.deepEqual(branches(nextWork(run)), []);
});

test("a story with no Task on a Target is skipped in that Target's queue", () => {
  const run = storied();
  run.delivery.main.stories = [story("DEP-E01-S01", ["asset-web"]), story("DEP-E01-S02", ["asset-api"])];
  run.delivery.main.scope = ["DEP-E01"];
  assert.deepEqual(branches(nextWork(run)), ["asset-api:aidlc/code/DEP-E01-S02", "asset-web:aidlc/code/DEP-E01-S01"]);
});

test("the frontend queue stops at the first story whose epic has no approved Design; the backend goes on", () => {
  const run = storied();
  run.delivery.main.designs = ["DEP-E02"];
  run.delivery.branches = ["main", "aidlc/design/DEP-E01"];
  assert.deepEqual(branches(nextWork(run)), ["asset-api:aidlc/code/DEP-E01-S01"]);
});

test("a story's code has started when its branch exists, even with its pull request closed: the queue waits there", () => {
  const run = storied();
  claim(run.targets["asset-api"], "aidlc/code/DEP-E01-S01");
  publish(run.targets["asset-api"], pr(1, "aidlc/code/DEP-E01-S01", { state: "closed" }));
  assert.deepEqual(branches(nextWork(run)), ["asset-web:aidlc/code/DEP-E01-S01"]);
});

test("a claimed branch with no pull request is stopped: a failed proposal", () => {
  const run = storied();
  claim(run.targets["asset-api"], "aidlc/code/DEP-E01-S01");
  claim(run.delivery, "aidlc/scope/DEP");
  assert.deepEqual(nextWork(run).stopped, [{ repository: "asset-api", branch: "aidlc/code/DEP-E01-S01", pullRequest: null, cause: "claimed-without-pull-request" }]);
});

test("a \"Work item stopped\" comment of the App newer than the last review stops the Work item: a failed Revision", () => {
  const stoppedAt = (login: string, createdAt: string) => ({ login, body: `The job failed.\n${WORK_ITEM_STOPPED_MARKER}`, createdAt });
  const review = { login: "fabio-vitali", state: "CHANGES_REQUESTED", submittedAt: "2026-12-03T10:00:00Z" };
  const run = storied();
  claim(run.delivery, "aidlc/design/DEP-E01", "aidlc/design/DEP-E02", "aidlc/stories/DEP-E01");
  publish(
    run.delivery,
    pr(7, "aidlc/design/DEP-E01", { reviews: [review], comments: [stoppedAt(APP, "2026-12-03T11:00:00Z")] }),
    pr(8, "aidlc/design/DEP-E02", { reviews: [review], comments: [stoppedAt(APP, "2026-12-03T09:00:00Z")] }),
    pr(9, "aidlc/stories/DEP-E01", { comments: [stoppedAt("someone-else", "2026-12-03T11:00:00Z")] }),
  );
  assert.deepEqual(nextWork(run).stopped, [{ repository: "depreciation", branch: "aidlc/design/DEP-E01", pullRequest: 7, cause: "revision-failed" }]);
});

test("App reply comments equal to revision_limit stop the Work item", () => {
  const replies = (n: number) => Array.from({ length: n }, (_, i) => ({ login: APP, body: `Revision ${i + 1}\n${revisionMarker(i + 1)}`, createdAt: "2026-12-03T10:00:00Z" }));
  const run = storied();
  run.revisionLimit = 3;
  claim(run.delivery, "aidlc/design/DEP-E01", "aidlc/design/DEP-E02");
  publish(run.delivery, pr(7, "aidlc/design/DEP-E01", { comments: replies(3) }), pr(8, "aidlc/design/DEP-E02", { comments: replies(2) }));
  assert.deepEqual(nextWork(run).stopped, [{ repository: "depreciation", branch: "aidlc/design/DEP-E01", pullRequest: 7, cause: "revision-limit" }]);
});

/** Every story of both epics merged on both Targets. */
function delivered(): NextWorkSnapshot {
  const run = storied();
  for (const target of ["asset-api", "asset-web"]) publish(run.targets[target], merged(1, "aidlc/code/DEP-E01-S01"), merged(2, "aidlc/code/DEP-E01-S02"), merged(3, "aidlc/code/DEP-E02-S01"));
  return run;
}

const RETROSPECTIVE = { item: { kind: "retrospective" as const, code: "DEP" }, repository: "depreciation", branch: "aidlc/retrospective/DEP" };

test("the Run is over when its code is approved, and the Retrospective starts on aidlc/retrospective/<code>", () => {
  const work = nextWork(delivered());
  assert.equal(work.runOver, true);
  assert.deepEqual(work.start, [RETROSPECTIVE]);
  assert.deepEqual(work.stopped, []);
  assert.equal(nextWork(storied()).runOver, false, "code can start");
});

test("the Run is not over with an empty Run scope, even with nothing to start and nothing open", () => {
  // Architecture approved, no docs/run.yaml yet: today's slice before its scope was chosen.
  const run = architected([]);
  const work = nextWork(run);
  assert.deepEqual(work.start, []);
  assert.equal(work.runOver, false);

  const unknown = delivered();
  unknown.delivery.main.scope = ["DEP-E09"];
  assert.equal(nextWork(unknown).runOver, false, "a scope naming no epic of the Plan names none");
});

test("the Run is not over while an epic of the Run scope has no stories on main", () => {
  const run = delivered();
  run.delivery.main.plan = { epics: ["DEP-E01", "DEP-E02", "DEP-E03"] };
  run.delivery.main.epics = ["DEP-E01", "DEP-E02", "DEP-E03"];
  claim(run.delivery, "aidlc/stories/DEP-E03");
  publish(run.delivery, merged(20, "aidlc/stories/DEP-E03"));
  const work = nextWork(run);
  assert.equal(work.runOver, false);
  assert.ok(!work.start.some((s) => s.item.kind === "retrospective"));
});

test("the Run is not over while a story's code is not merged in one of the Targets it names", () => {
  const run = delivered();
  run.targets["asset-web"]!.pullRequests = run.targets["asset-web"]!.pullRequests.filter((p) => p.headRef !== "aidlc/code/DEP-E02-S01");
  assert.equal(nextWork(run).runOver, false);

  const noRepository = delivered();
  noRepository.targets = { "asset-api": noRepository.targets["asset-api"]! };
  noRepository.delivery.main.manifest = { targets: [MANIFEST.targets[0]!, { ...MANIFEST.targets[1]!, consumes: [] }] };
  assert.equal(nextWork(noRepository).runOver, false, "a Target named by a story whose repository does not exist");

  const unmerged = delivered();
  unmerged.targets["asset-api"]!.pullRequests = unmerged.targets["asset-api"]!.pullRequests.map((p) => (p.headRef === "aidlc/code/DEP-E01-S02" ? { ...p, baseRef: "unprotected" } : p));
  assert.equal(nextWork(unmerged).runOver, false, "merged into another base passed no Gate");
});

test("the Run is not over while a Target's Contract copy is behind the approved Contracts", () => {
  // An Amendment changed the Contract; the provider's copy is in line, the consumer's is not.
  const run = delivered();
  run.delivery.main.contracts = { "asset-api": "v2" };
  run.targets["asset-api"]!.main.contracts = { "asset-api": "v2" };
  const work = nextWork(run);
  assert.equal(work.runOver, false);
  assert.deepEqual(branches(work), ["asset-web:aidlc/code/asset-web/asset-api-1"]);
});

test("the Run is not over while anything is open in any of its repositories", () => {
  const claimed = delivered();
  claim(claimed.targets["asset-web"], "aidlc/code/DEP-E02-S01-extra");
  claim(claimed.targets["asset-api"], "aidlc/code/asset-api/asset-api-1");
  assert.equal(nextWork(claimed).runOver, false, "a claim with no pull request is open");

  const scoping = delivered();
  claim(scoping.delivery, "aidlc/scope/DEP");
  publish(scoping.delivery, pr(12, "aidlc/scope/DEP"));
  assert.equal(nextWork(scoping).runOver, false, "a pull request of the Run scope is open");

  const amending = delivered();
  claim(amending.delivery, "aidlc/amend/architecture/DEP-AD-002-1");
  publish(amending.delivery, pr(13, "aidlc/amend/architecture/DEP-AD-002-1"));
  assert.equal(nextWork(amending).runOver, false, "an Amendment is open");

  const stopped = delivered();
  claim(stopped.delivery, "aidlc/design/DEP-E01");
  publish(stopped.delivery, pr(14, "aidlc/design/DEP-E01", { state: "closed" }));
  const work = nextWork(stopped);
  assert.equal(work.runOver, false, "a claim kept after its pull request was closed is a stopped Work item");
  assert.deepEqual(work.start, []);
});

test("the Retrospective starts once: the Run stays over while it is claimed, open or merged", () => {
  const claimed = delivered();
  claim(claimed.delivery, "aidlc/retrospective/DEP");
  const work = nextWork(claimed);
  assert.equal(work.runOver, true);
  assert.deepEqual(work.start, []);
  // A claim with no pull request is listed, as every stopped proposal is: its Agent did not publish.
  assert.deepEqual(work.stopped, [{ repository: "depreciation", branch: "aidlc/retrospective/DEP", pullRequest: null, cause: "claimed-without-pull-request" }]);

  const open = delivered();
  claim(open.delivery, "aidlc/retrospective/DEP");
  publish(open.delivery, pr(30, "aidlc/retrospective/DEP"));
  assert.equal(nextWork(open).runOver, true);
  assert.deepEqual(nextWork(open).start, []);

  const done = delivered();
  publish(done.delivery, merged(30, "aidlc/retrospective/DEP"));
  assert.equal(nextWork(done).runOver, true);
  assert.deepEqual(nextWork(done).start, []);
});

test("a merged Retrospective never starts again, even when the Run scope grows and its code is approved again", () => {
  const run = delivered();
  publish(run.delivery, merged(30, "aidlc/retrospective/DEP"));
  run.delivery.main.plan = { epics: ["DEP-E01", "DEP-E02", "DEP-E03"] };
  run.delivery.main.epics = ["DEP-E01", "DEP-E02", "DEP-E03"];
  // The scope grew: the Run goes on with E03's Stories.
  assert.equal(nextWork(run).runOver, false);
  assert.deepEqual(branches(nextWork(run)), ["depreciation:aidlc/stories/DEP-E03"]);

  run.delivery.main.stories = [...run.delivery.main.stories, story("DEP-E03-S01", ["asset-api"])];
  publish(run.targets["asset-api"], merged(4, "aidlc/code/DEP-E03-S01"));
  const work = nextWork(run);
  assert.equal(work.runOver, true);
  assert.deepEqual(work.start, []);
});

test("a Retrospective closed without a merge and its branch deleted starts again, as every Work item of fixed name", () => {
  const run = delivered();
  publish(run.delivery, pr(30, "aidlc/retrospective/DEP", { state: "closed" }));
  assert.deepEqual(nextWork(run).start, [RETROSPECTIVE]);

  // With its branch kept, it is a claim: open, stopped, and the Run stays over.
  claim(run.delivery, "aidlc/retrospective/DEP");
  const kept = nextWork(run);
  assert.deepEqual(kept.start, []);
  assert.equal(kept.runOver, true);
  assert.deepEqual(kept.stopped, [{ repository: "depreciation", branch: "aidlc/retrospective/DEP", pullRequest: null, cause: "claimed-without-pull-request" }]);
});

const AD2 = { stage: "architecture" as const, artifact: "DEP-AD-002" };

test("a Gap in an open pull request with no Amendment starts one, taking every open Gap on that Artifact", () => {
  const run = storied();
  claim(run.delivery, "aidlc/design/DEP-E01");
  publish(run.delivery, pr(7, "aidlc/design/DEP-E01", { gaps: [AD2] }), pr(4, "aidlc/stories/DEP-E02", { state: "closed", gaps: [{ stage: "planning", artifact: "DEP-E02" }] }));
  claim(run.targets["asset-api"], "aidlc/code/DEP-E01-S01");
  publish(run.targets["asset-api"], pr(2, "aidlc/code/DEP-E01-S01", { gaps: [AD2, { stage: "architecture", artifact: "asset-api" }] }));
  const amendments = nextWork(run).start.filter((s) => s.item.kind === "amendment");
  assert.deepEqual(amendments, [
    {
      item: { kind: "amendment", stage: "architecture", artifact: "DEP-AD-002", n: 1, gaps: [{ repository: "depreciation", number: 7 }, { repository: "asset-api", number: 2 }] },
      repository: "depreciation",
      branch: "aidlc/amend/architecture/DEP-AD-002-1",
    },
    {
      item: { kind: "amendment", stage: "architecture", artifact: "asset-api", n: 1, gaps: [{ repository: "asset-api", number: 2 }] },
      repository: "depreciation",
      branch: "aidlc/amend/architecture/asset-api-1",
    },
  ]);
});

test("a Gap starts an Amendment only when its Artifact is on main", () => {
  const run = storied();
  claim(run.delivery, "aidlc/design/DEP-E01");
  const gaps = [
    { stage: "architecture" as const, artifact: "DEP-AD-009" },
    { stage: "architecture" as const, artifact: "asset-web" },
    { stage: "stories" as const, artifact: "DEP-E01-S09" },
    { stage: "design" as const, artifact: "DEP-E01" },
    { stage: "planning" as const, artifact: "DEP-E07" },
    { stage: "planning" as const, artifact: "DEP-PLAN" },
    { stage: "stories" as const, artifact: "DEP-E01-S02" },
  ];
  publish(run.delivery, pr(7, "aidlc/design/DEP-E01", { gaps }));
  const amendments = nextWork(run).start.filter((s) => s.item.kind === "amendment");
  assert.deepEqual(amendments.map((s) => s.branch), ["aidlc/amend/design/DEP-E01-1", "aidlc/amend/planning/DEP-PLAN-1", "aidlc/amend/stories/DEP-E01-S02-1"]);
});

test("a Gap that an Amendment answers, merged or closed, starts nothing; the next Amendment of the Artifact takes the next number", () => {
  const run = storied();
  claim(run.delivery, "aidlc/design/DEP-E01", "aidlc/design/DEP-E02");
  publish(
    run.delivery,
    pr(7, "aidlc/design/DEP-E01", { gaps: [AD2] }),
    pr(8, "aidlc/design/DEP-E02", { gaps: [AD2] }),
    pr(10, "aidlc/amend/architecture/DEP-AD-002-1", { state: "closed", answers: [{ repository: "depreciation", number: 7 }] }),
  );
  const amendments = nextWork(run).start.filter((s) => s.item.kind === "amendment");
  assert.deepEqual(amendments.map((s) => [s.branch, s.item.kind === "amendment" && s.item.gaps]), [["aidlc/amend/architecture/DEP-AD-002-2", [{ repository: "depreciation", number: 8 }]]]);
});

test("at most one Amendment per Artifact is open: a new Gap waits for it to close", () => {
  const opened = storied();
  claim(opened.delivery, "aidlc/design/DEP-E01", "aidlc/design/DEP-E02", "aidlc/amend/architecture/DEP-AD-002-1");
  publish(opened.delivery, pr(7, "aidlc/design/DEP-E01", { gaps: [AD2] }), pr(8, "aidlc/design/DEP-E02", { gaps: [AD2] }), pr(10, "aidlc/amend/architecture/DEP-AD-002-1", { answers: [{ repository: "depreciation", number: 7 }] }));
  assert.deepEqual(nextWork(opened).start.filter((s) => s.item.kind === "amendment"), []);

  const claimed = storied();
  claim(claimed.delivery, "aidlc/design/DEP-E02", "aidlc/amend/architecture/DEP-AD-002-1");
  publish(claimed.delivery, pr(8, "aidlc/design/DEP-E02", { gaps: [AD2] }));
  assert.deepEqual(nextWork(claimed).start.filter((s) => s.item.kind === "amendment"), []);
});

test("a merged Amendment starts a Revision of each pull request it answers that is open and older than the merge", () => {
  const run = storied();
  claim(run.delivery, "aidlc/design/DEP-E01", "aidlc/design/DEP-E02");
  publish(
    run.delivery,
    pr(7, "aidlc/design/DEP-E01", { gaps: [AD2], lastCommitAt: "2026-12-02T09:00:00Z" }),
    pr(8, "aidlc/design/DEP-E02", { gaps: [AD2], lastCommitAt: "2026-12-02T11:00:00Z" }),
    pr(6, "aidlc/stories/DEP-E02", { state: "closed", gaps: [AD2], lastCommitAt: "2026-12-02T09:00:00Z" }),
    pr(10, "aidlc/amend/architecture/DEP-AD-002-1", {
      state: "closed",
      mergedAt: "2026-12-02T10:00:00Z",
      answers: [{ repository: "depreciation", number: 7 }, { repository: "depreciation", number: 8 }, { repository: "depreciation", number: 6 }, { repository: "asset-api", number: 2 }],
    }),
  );
  claim(run.targets["asset-api"], "aidlc/code/DEP-E01-S01");
  publish(run.targets["asset-api"], pr(2, "aidlc/code/DEP-E01-S01", { gaps: [AD2], lastCommitAt: "2026-12-01T09:00:00Z" }));
  const revisions = nextWork(run).start.filter((s) => s.item.kind === "revision");
  assert.deepEqual(revisions, [
    { item: { kind: "revision", pullRequest: { repository: "depreciation", number: 7 }, branch: "aidlc/design/DEP-E01", amendments: [10] }, repository: "depreciation", branch: "aidlc/design/DEP-E01" },
    { item: { kind: "revision", pullRequest: { repository: "asset-api", number: 2 }, branch: "aidlc/code/DEP-E01-S01", amendments: [10] }, repository: "asset-api", branch: "aidlc/code/DEP-E01-S01" },
  ]);
});

test("a stopped pull request gets no Revision from a merged Amendment", () => {
  const run = storied();
  run.revisionLimit = 1;
  claim(run.delivery, "aidlc/design/DEP-E01");
  publish(
    run.delivery,
    pr(7, "aidlc/design/DEP-E01", { gaps: [AD2], lastCommitAt: "2026-12-02T09:00:00Z", comments: [{ login: APP, body: revisionMarker(1), createdAt: "2026-12-01T12:00:00Z" }] }),
    pr(10, "aidlc/amend/architecture/DEP-AD-002-1", { state: "closed", mergedAt: "2026-12-02T10:00:00Z", answers: [{ repository: "depreciation", number: 7 }] }),
  );
  assert.deepEqual(nextWork(run).start.filter((s) => s.item.kind === "revision"), []);
});

test("an Amendment merged into another base starts no Revision, and its Artifact stays under it while its branch exists", () => {
  const run = storied();
  run.delivery.main.stories = [story("DEP-E01-S01", ["asset-api"], ["DEP-AD-002"])];
  run.delivery.main.scope = ["DEP-E01"];
  claim(run.delivery, "aidlc/design/DEP-E01", "aidlc/amend/architecture/DEP-AD-002-1");
  publish(
    run.delivery,
    pr(7, "aidlc/design/DEP-E01", { gaps: [AD2], lastCommitAt: "2026-12-02T09:00:00Z" }),
    pr(10, "aidlc/amend/architecture/DEP-AD-002-1", { baseRef: "unprotected", state: "closed", mergedAt: "2026-12-02T10:00:00Z", answers: [{ repository: "depreciation", number: 7 }] }),
  );
  const work = nextWork(run);
  assert.deepEqual(work.start, []);
  assert.deepEqual(work.stopped, [{ repository: "depreciation", branch: "aidlc/amend/architecture/DEP-AD-002-1", pullRequest: null, cause: "claimed-without-pull-request" }]);

  // With its branch deleted the Amendment ends unmerged: the code citing DEP-AD-002 starts, no Revision.
  run.delivery.branches = ["main", "aidlc/design/DEP-E01"];
  assert.deepEqual(branches(nextWork(run)), ["asset-api:aidlc/code/DEP-E01-S01"]);
});

test("an approved Contract that differs from a Target's copy on main starts Code there, before the next story", () => {
  const run = storied();
  run.delivery.main.contracts = { "asset-api": "v2" };
  assert.deepEqual(nextWork(run).start, [
    { item: { kind: "contract-code", target: "asset-api", contract: "asset-api", n: 1 }, repository: "asset-api", branch: "aidlc/code/asset-api/asset-api-1" },
    { item: { kind: "contract-code", target: "asset-web", contract: "asset-api", n: 1 }, repository: "asset-web", branch: "aidlc/code/asset-web/asset-api-1" },
  ]);
});

test("Code for a changed Contract waits for the Target's queue to be free", () => {
  const run = storied();
  run.delivery.main.contracts = { "asset-api": "v2" };
  claim(run.targets["asset-web"], "aidlc/code/DEP-E01-S01");
  publish(run.targets["asset-web"], pr(4, "aidlc/code/DEP-E01-S01"));
  assert.deepEqual(branches(nextWork(run)), ["asset-api:aidlc/code/asset-api/asset-api-1"]);
});

test("Code for a changed Contract takes the next number: a closed one ended, and a new claim takes a new branch", () => {
  const run = storied();
  run.delivery.main.contracts = { "asset-api": "v3" };
  run.targets["asset-api"]!.main = { contracts: { "asset-api": "v2" } };
  publish(run.targets["asset-api"], merged(5, "aidlc/code/asset-api/asset-api-1"));
  claim(run.targets["asset-web"], "aidlc/code/asset-web/asset-api-1");
  publish(run.targets["asset-web"], pr(5, "aidlc/code/asset-web/asset-api-1", { state: "closed" }));
  assert.deepEqual(branches(nextWork(run)), ["asset-api:aidlc/code/asset-api/asset-api-2", "asset-web:aidlc/code/asset-web/asset-api-2"]);
});

/** An Amendment of the Artifact, claimed and not yet published. */
function amending(run: NextWorkSnapshot, stage: string, artifact: string): NextWorkSnapshot {
  claim(run.delivery, `aidlc/amend/${stage}/${artifact}-1`);
  return run;
}

test("nothing starts that depends on an Artifact under an open Amendment: Architecture on the Plan and epics", () => {
  const run = emptyRun();
  run.delivery.main.plan = { epics: ["DEP-E01"] };
  assert.deepEqual(branches(nextWork(amending(run, "planning", "DEP-E01"))), []);
});

test("nothing starts that depends on an Artifact under an open Amendment: Stories on their epic, the Plan and the architecture", () => {
  assert.deepEqual(branches(nextWork(amending(architected("all"), "planning", "DEP-E02"))), ["depreciation:aidlc/stories/DEP-E01"]);
  assert.deepEqual(branches(nextWork(amending(architected("all"), "planning", "DEP-PLAN"))), []);
  assert.deepEqual(branches(nextWork(amending(architected("all"), "architecture", "DEP-AD-002"))), []);
});

test("nothing starts that depends on an Artifact under an open Amendment: Design on its epic, its stories and the architecture", () => {
  const designable = () => {
    const run = architected(["DEP-E01"]);
    run.delivery.main.stories = [story("DEP-E01-S01", ["asset-web"])];
    return run;
  };
  assert.deepEqual(branches(nextWork(designable())), ["depreciation:aidlc/design/DEP-E01"]);
  assert.deepEqual(branches(nextWork(amending(designable(), "stories", "DEP-E01-S01"))), []);
  assert.deepEqual(branches(nextWork(amending(designable(), "planning", "DEP-E01"))), []);
  assert.deepEqual(branches(nextWork(amending(designable(), "architecture", "asset-api"))), []);
});

test("nothing starts that depends on an Artifact under an open Amendment: Code on its story, epic, decisions, Contracts and Design", () => {
  assert.deepEqual(branches(nextWork(amending(storied(), "stories", "DEP-E01-S01"))), []);
  assert.deepEqual(branches(nextWork(amending(storied(), "planning", "DEP-E01"))), []);
  assert.deepEqual(branches(nextWork(amending(storied(), "architecture", "DEP-AD-001"))), []);
  assert.deepEqual(branches(nextWork(amending(storied(), "architecture", "DEP-AD-002"))), ["asset-api:aidlc/code/DEP-E01-S01", "asset-web:aidlc/code/DEP-E01-S01"], "no story cites it");
  assert.deepEqual(branches(nextWork(amending(storied(), "architecture", "asset-api"))), [], "the app consumes the service's Contract");
  assert.deepEqual(branches(nextWork(amending(storied(), "design", "DEP-E01"))), ["asset-api:aidlc/code/DEP-E01-S01"]);

  const changed = storied();
  changed.delivery.main.contracts = { "asset-api": "v2" };
  assert.deepEqual(branches(nextWork(amending(changed, "architecture", "asset-api"))), [], "nor Code for the changed Contract");
});

test("a Revision after a merged Amendment waits while another Amendment its pull request asked for is open", () => {
  const run = storied();
  claim(run.delivery, "aidlc/design/DEP-E01", "aidlc/amend/planning/DEP-E01-1");
  publish(
    run.delivery,
    pr(7, "aidlc/design/DEP-E01", { gaps: [AD2, { stage: "planning", artifact: "DEP-E01" }], lastCommitAt: "2026-12-02T09:00:00Z" }),
    pr(10, "aidlc/amend/architecture/DEP-AD-002-1", { state: "closed", mergedAt: "2026-12-02T10:00:00Z", answers: [{ repository: "depreciation", number: 7 }] }),
  );
  assert.deepEqual(nextWork(run).start.filter((s) => s.item.kind === "revision"), []);
});

test("removing an epic from the Run scope closes nothing already open; it only keeps new work from starting", () => {
  const run = storied();
  run.delivery.main.scope = ["DEP-E01"];
  run.delivery.main.stories = run.delivery.main.stories.filter((s) => !s.id.startsWith("DEP-E02"));
  claim(run.delivery, "aidlc/stories/DEP-E02");
  publish(run.delivery, pr(5, "aidlc/stories/DEP-E02"));
  for (const target of ["asset-api", "asset-web"]) publish(run.targets[target], merged(1, "aidlc/code/DEP-E01-S01"), merged(2, "aidlc/code/DEP-E01-S02"));
  const work = nextWork(run);
  assert.deepEqual(work.start, []);
  assert.deepEqual(work.stopped, []);
  assert.equal(work.runOver, false, "its pull request is still open");
});

test("a branch claimed again after its pull request was closed is open: the queue waits, the Run goes on, a failed proposal shows as stopped", () => {
  const run = delivered();
  run.delivery.main.contracts = { "asset-api": "v2" };
  run.targets["asset-api"]!.main = { contracts: { "asset-api": "v2" } };
  run.targets["asset-web"]!.pullRequests = run.targets["asset-web"]!.pullRequests.filter((p) => p.number !== 3);
  claim(run.targets["asset-web"], "aidlc/code/DEP-E02-S01");
  publish(run.targets["asset-web"], pr(3, "aidlc/code/DEP-E02-S01", { state: "closed" }));
  const work = nextWork(run);
  assert.deepEqual(work.start, []);
  assert.deepEqual(work.stopped, [{ repository: "asset-web", branch: "aidlc/code/DEP-E02-S01", pullRequest: null, cause: "claimed-without-pull-request" }]);
  assert.equal(work.runOver, false);
});

test("an Amendment of the Plan holds back Design and Code too", () => {
  const designable = architected(["DEP-E01"]);
  designable.delivery.main.stories = [story("DEP-E01-S01", ["asset-web"])];
  assert.deepEqual(branches(nextWork(amending(designable, "planning", "DEP-PLAN"))), []);
  assert.deepEqual(branches(nextWork(amending(storied(), "planning", "DEP-PLAN"))), []);
});
