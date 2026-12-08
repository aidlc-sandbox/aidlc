import { test } from "node:test";
import assert from "node:assert/strict";
import { deliveryMain, filesToRead, type MainFiles } from "./run-snapshot.ts";
import { planScope, requestedScope, SCOPE_FILE, scopeDispatch, type ScopeDispatch, type ScopePlan, type ScopeResult, type ScopeSnapshot } from "./scope.ts";

const environment = { github: { organization: "northwind", operator: "the-operator", agent_app: "northwind-agent" } };

function dispatch(overrides: Partial<ScopeDispatch> = {}): ScopeDispatch {
  return {
    request: { context: "depreciation", epics: "DEP-E01" },
    actor: "the-operator",
    triggeringActor: "the-operator",
    ref: "refs/heads/main",
    environment,
    ...overrides,
  };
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
const TARGET_STUB = STUB.replace("    secrets: inherit", "    secrets: inherit\n    with:\n      delivery: northwind/depreciation");

const INDEX = "---\ncode: DEP\nversion: \"2.3\"\nsha256: 9a2a\n---\n\n# Specification index\n";
const PLAN = "---\nid: DEP-PLAN\nepics: [DEP-E02, DEP-E01, DEP-E03]\n---\n\n# DEP Plan\n";
const epic = (id: string) => `---\nid: ${id}\ncovers: [DEP-BR-001]\n---\n\n# ${id}\n`;
const PLANNED = {
  "docs/specification.md": "# Depreciation\n",
  "docs/specification.index.md": INDEX,
  "docs/plan.md": PLAN,
  "docs/epics/DEP-E01-periods.md": epic("DEP-E01"),
  "docs/epics/DEP-E02-profiles.md": epic("DEP-E02"),
  "docs/epics/DEP-E03-run.md": epic("DEP-E03"),
};

function files(texts: Record<string, string>): MainFiles {
  const tree = Object.keys(texts)
    .sort()
    .map((path) => ({ path, sha: `sha-of-${path}` }));
  return { tree, texts: Object.fromEntries(Object.entries(texts).filter(([path]) => filesToRead(tree.map((t) => t.path)).includes(path))) };
}

function snapshot(overrides: Partial<ScopeSnapshot> = {}, texts: Record<string, string> = PLANNED): ScopeSnapshot {
  return {
    homeRepository: "northwind/aidlc",
    delivery: "northwind/depreciation",
    scope: ["DEP-E01"],
    deliveryStub: STUB,
    main: { sha: "main-sha", files: files(texts) },
    scopeBranches: [],
    openScopePullRequests: [],
    product: "northwind/aidlc@product-sha",
    runUrl: "https://github.com/northwind/aidlc/actions/runs/1",
    actor: "the-operator",
    ...overrides,
  };
}

function plan(result: ScopeResult): ScopePlan {
  assert.ok("plan" in result, `refused: ${"refusals" in result ? result.refusals.join("; ") : ""}`);
  return result.plan;
}

function refusals(result: ScopeResult): string[] {
  assert.ok("refusals" in result, "expected a refusal, got a plan");
  return result.refusals;
}

/** What the evaluation reads back from the file the pull request carries. */
function scopeOnMainAfter(p: ScopePlan): unknown {
  return deliveryMain("northwind", files({ ...PLANNED, [SCOPE_FILE]: p.content })).main.scope;
}

test("the operator's dispatch from main names the Delivery repository in the organization and the epics", () => {
  assert.deepEqual(scopeDispatch(dispatch()), { delivery: "northwind/depreciation", scope: ["DEP-E01"] });
  assert.deepEqual(scopeDispatch(dispatch({ request: { context: "depreciation", epics: " all " } })), { delivery: "northwind/depreciation", scope: "all" });
});

test("the dispatch admits only the operator, as actor and as triggering actor, and only from main", () => {
  const someone = scopeDispatch(dispatch({ actor: "someone", triggeringActor: "someone" }));
  assert.deepEqual(someone, { refusals: ["only the operator the-operator chooses the Run scope; this dispatch came from someone"] });
  const rerun = scopeDispatch(dispatch({ triggeringActor: "someone" }));
  assert.deepEqual(rerun, { refusals: ["only the operator the-operator chooses the Run scope; this dispatch came from the-operator (triggered by someone)"] });
  const app = scopeDispatch(dispatch({ actor: "northwind-agent[bot]", triggeringActor: "northwind-agent[bot]" }));
  assert.equal(refusals(app as ScopeResult).length, 1);
  assert.deepEqual(scopeDispatch(dispatch({ ref: "refs/heads/feature" })), { refusals: ["the scope dispatch runs from main only, not from refs/heads/feature"] });
});

test("a Bounded context that cannot name a repository is refused before anything is read", () => {
  for (const context of ["Depreciation", "../reference", "depreciation/x", ""]) {
    const result = scopeDispatch(dispatch({ request: { context, epics: "DEP-E01" } }));
    assert.match(refusals(result as ScopeResult)[0]!, /must be kebab-case/, context);
  }
});

test("the epics are `all` alone or identifiers separated by commas or spaces, without repeats", () => {
  assert.deepEqual(requestedScope("DEP-E01, DEP-E03 DEP-E01\n"), { scope: ["DEP-E01", "DEP-E03"] });
  assert.deepEqual(requestedScope("all"), { scope: "all" });
  assert.match((requestedScope(" , ") as { refusal: string }).refusal, /names no epic/);
  assert.match((requestedScope("all, DEP-E01") as { refusal: string }).refusal, /name it alone/);
});

test("naming one epic opens a pull request on aidlc/scope/<code> that changes only docs/run.yaml, at the main commit read", () => {
  const p = plan(planScope(snapshot()));
  assert.equal(p.repository, "northwind/depreciation");
  assert.equal(p.branch, "aidlc/scope/DEP");
  assert.equal(p.base, "main-sha");
  assert.equal(p.path, "docs/run.yaml");
  assert.equal(p.moveBranch, false);
  assert.deepEqual(scopeOnMainAfter(p), ["DEP-E01"]);
  assert.equal(p.title, "Run scope of DEP: DEP-E01");
  assert.match(p.commitMessage, /^Set the Run scope to DEP-E01\n\nScope dispatch: https:\/\/github\.com\/northwind\/aidlc\/actions\/runs\/1\nProduct: northwind\/aidlc@product-sha\n$/);
  assert.match(p.body, /changes only `docs\/run\.yaml`/);
  assert.match(p.body, /On `main`: no epic yet\./);
  assert.match(p.body, /Comes into the Run scope: DEP-E01\./);
  assert.match(p.body, /Leaves the Run scope: nothing\./);
  assert.match(p.body, /sent by `the-operator`/);
});

test("named epics are written in the Plan's order, and `all` as `all`", () => {
  assert.deepEqual(scopeOnMainAfter(plan(planScope(snapshot({ scope: ["DEP-E03", "DEP-E02"] })))), ["DEP-E02", "DEP-E03"]);
  const all = plan(planScope(snapshot({ scope: "all" })));
  assert.equal(scopeOnMainAfter(all), "all");
  assert.equal(all.title, "Run scope of DEP: all epics");
  assert.match(all.body, /Comes into the Run scope: DEP-E02, DEP-E01, DEP-E03\./);
});

test("an identifier that is not an epic on main is refused with a message, and nothing is opened", () => {
  const result = refusals(planScope(snapshot({ scope: ["DEP-E01", "DEP-E09", "DEP-E1"] })));
  assert.deepEqual(result, [
    "DEP-E09 is not an epic on main of northwind/depreciation; its epics are DEP-E01, DEP-E02, DEP-E03",
    "DEP-E1 is not an epic on main of northwind/depreciation; its epics are DEP-E01, DEP-E02, DEP-E03",
  ]);
});

test("before the Plan is on main nothing can be named, not even all", () => {
  const created = { "docs/specification.md": "# Depreciation\n", "docs/specification.index.md": INDEX };
  for (const scope of ["all", ["DEP-E01"]] as const) {
    assert.deepEqual(refusals(planScope(snapshot({ scope }, created))), ["docs/plan.md is not on main of northwind/depreciation yet: the Run scope names epics of the approved Plan"]);
  }
});

test("a repository that is not a Delivery repository of the home repository gets no pull request", () => {
  for (const deliveryStub of [null, TARGET_STUB, STUB.replace("northwind/aidlc", "elsewhere/aidlc")]) {
    assert.match(refusals(planScope(snapshot({ deliveryStub })))[0]!, /is not a Delivery repository of northwind\/aidlc/);
  }
  assert.deepEqual(refusals(planScope(snapshot({ main: null }))), ["northwind/depreciation has no main branch"]);
});

test("an open pull request of the Run scope is merged or closed before another one is opened", () => {
  const open = snapshot({ scopeBranches: ["aidlc/scope/DEP"], openScopePullRequests: [{ number: 12, headRef: "aidlc/scope/DEP" }] });
  assert.deepEqual(refusals(planScope(open)), ["northwind/depreciation#12, a pull request of the Run scope, is open: merge or close it first"]);
});

test("a branch left by an earlier pull request of the Run scope is moved to the new commit", () => {
  const p = plan(planScope(snapshot({ scopeBranches: ["aidlc/scope/DEP"], openScopePullRequests: [] }, { ...PLANNED, [SCOPE_FILE]: "- DEP-E02\n" })));
  assert.equal(p.moveBranch, true);
  assert.match(p.body, /On `main`: DEP-E02\./);
  assert.match(p.body, /Comes into the Run scope: DEP-E01\./);
  assert.match(p.body, /Leaves the Run scope: DEP-E02\./);
  assert.match(p.body, /leaving only keeps new work from starting/);
});

test("a scope equal to the one on main opens nothing; `all` equals only `all`", () => {
  const listed = { ...PLANNED, [SCOPE_FILE]: "- DEP-E02\n- DEP-E01\n" };
  assert.deepEqual(refusals(planScope(snapshot({ scope: ["DEP-E01", "DEP-E02"] }, listed))), [
    "the Run scope on main of northwind/depreciation is already DEP-E02, DEP-E01: nothing to open",
  ]);
  const all = { ...PLANNED, [SCOPE_FILE]: "all\n" };
  assert.match(refusals(planScope(snapshot({ scope: "all" }, all)))[0]!, /is already all epics: nothing to open/);
  // Every epic by name is not `all`: a later epic of an amended Plan would not join it.
  assert.ok("plan" in planScope(snapshot({ scope: ["DEP-E01", "DEP-E02", "DEP-E03"] }, all)));
  assert.ok("plan" in planScope(snapshot({ scope: "all" }, listed)));
});

test("a main that the evaluation cannot read is named, and nothing is opened", () => {
  assert.match(refusals(planScope(snapshot({}, { ...PLANNED, [SCOPE_FILE]: "some\n" })))[0]!, /^main of northwind\/depreciation cannot be read: docs\/run\.yaml/);
});
