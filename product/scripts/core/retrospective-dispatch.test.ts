import { test } from "node:test";
import assert from "node:assert/strict";
import { filesToRead, type MainFiles } from "./run-snapshot.ts";
import { planRetrospective, retrospectiveDispatch, type RetrospectiveDispatch, type RetrospectiveSnapshot } from "./retrospective-dispatch.ts";

const environment = { github: { organization: "northwind", operator: "the-operator", agent_app: "northwind-agent" } };

function dispatch(overrides: Partial<RetrospectiveDispatch> = {}): RetrospectiveDispatch {
  return { context: "depreciation", actor: "the-operator", triggeringActor: "the-operator", ref: "refs/heads/main", environment, ...overrides };
}

const STUB = [
  "name: aidlc",
  "on: { push: { branches: [main] }, workflow_dispatch: {} }",
  "jobs:",
  "  aidlc:",
  "    uses: northwind/aidlc/.github/workflows/aidlc.yml@main",
  "    secrets: inherit",
  "",
].join("\n");

const INDEX = "---\ncode: DEP\nversion: \"2.3\"\nsha256: 9a2a\n---\n\n# Specification index\n";

function files(texts: Record<string, string>): MainFiles {
  const tree = Object.keys(texts)
    .sort()
    .map((path) => ({ path, sha: `sha-of-${path}` }));
  return { tree, texts: Object.fromEntries(Object.entries(texts).filter(([path]) => filesToRead(tree.map((t) => t.path)).includes(path))) };
}

/** A Run stopped in Architecture: the Plan on main, Architecture's claim kept, nothing more. */
function snapshot(overrides: Partial<RetrospectiveSnapshot> = {}): RetrospectiveSnapshot {
  return {
    homeRepository: "northwind/aidlc",
    delivery: "northwind/depreciation",
    deliveryStub: STUB,
    main: { sha: "main-sha", files: files({ "docs/specification.index.md": INDEX, "docs/plan.md": "---\nid: DEP-PLAN\nepics: [DEP-E01]\n---\n\n# Plan\n" }) },
    branches: [],
    pullRequests: [],
    ...overrides,
  };
}

test("the operator's dispatch from main names the Delivery repository of the organization", () => {
  assert.deepEqual(retrospectiveDispatch(dispatch()), { delivery: "northwind/depreciation" });
});

test("the dispatch is refused to anyone but the operator, off main, or for a name that is no repository", () => {
  const refused = retrospectiveDispatch(dispatch({ actor: "someone", triggeringActor: "someone", ref: "refs/heads/feature", context: "Depreciation" }));
  assert.ok("refusals" in refused);
  assert.match(refused.refusals[0]!, /only the operator the-operator starts a Retrospective by dispatch; this dispatch came from someone/);
  assert.match(refused.refusals[1]!, /the retrospective dispatch runs from main only, not from refs\/heads\/feature/);
  assert.match(refused.refusals[2]!, /must be kebab-case/);
  const rerun = retrospectiveDispatch(dispatch({ triggeringActor: "someone" }));
  assert.ok("refusals" in rerun && /\(triggered by someone\)/.test(rerun.refusals[0]!));
});

test("on a stopped or unfinished Run, the dispatch claims aidlc/retrospective/<code> at the main commit read", () => {
  assert.deepEqual(planRetrospective(snapshot({ branches: ["aidlc/retrospective/OTHER"] })), {
    claim: { repository: "northwind/depreciation", branch: "aidlc/retrospective/DEP", sha: "main-sha", code: "DEP" },
  });
});

test("the dispatch refuses when the Retrospective has started: its branch exists, or a pull request from it was merged", () => {
  const claimed = planRetrospective(snapshot({ branches: ["aidlc/retrospective/DEP"] }));
  assert.deepEqual(claimed, {
    refusals: ["the Retrospective of DEP has started: aidlc/retrospective/DEP exists in northwind/depreciation. To start it again, close its pull request if it has one and delete the branch"],
  });

  const merged = planRetrospective(snapshot({ pullRequests: [{ number: 31, headRef: "aidlc/retrospective/DEP", baseRef: "main", mergedAt: "2026-12-10T10:00:00Z" }] }));
  assert.deepEqual(merged, { refusals: ["the Retrospective of DEP has started: northwind/depreciation#31 from aidlc/retrospective/DEP was merged, and a Run has one Retrospective"] });

  // Closed without a merge and its branch deleted: it starts again.
  const closed = planRetrospective(snapshot({ pullRequests: [{ number: 31, headRef: "aidlc/retrospective/DEP", baseRef: "main", mergedAt: null }] }));
  assert.ok("claim" in closed);
});

test("the dispatch refuses a repository that is no Delivery repository of this home repository, or has no main to read", () => {
  const foreign = planRetrospective(snapshot({ deliveryStub: STUB.replace("northwind/aidlc/", "someone/else/") }));
  assert.deepEqual(foreign, { refusals: ["northwind/depreciation is not a Delivery repository of northwind/aidlc: its .github/workflows/aidlc.yml does not call the home repository's workflow"] });
  assert.deepEqual(planRetrospective(snapshot({ deliveryStub: null })), foreign);
  assert.deepEqual(planRetrospective(snapshot({ main: null })), { refusals: ["northwind/depreciation has no main branch"] });
  const unnamed = planRetrospective(snapshot({ main: { sha: "main-sha", files: files({ "docs/plan.md": "# Plan\n" }) } }));
  assert.ok("refusals" in unnamed && /main of northwind\/depreciation cannot be read: .* names no Bounded context code/.test(unnamed.refusals[0]!));
});
