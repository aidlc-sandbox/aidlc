import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { WORKFLOW_TREE_BUDGET, checkWorkflowInvariants, workflowTreeSizes } from "./workflow-invariants.ts";

function fixture(name: string, path = `.github/workflows/${name}`, folder = "workflows") {
  return { path, text: readFileSync(new URL(`fixtures/${folder}/${name}`, import.meta.url), "utf8") };
}

test("no workflow at all is vacuously fine", () => {
  assert.deepEqual(checkWorkflowInvariants([]), []);
});

test("guarded Agent jobs with minimal permissions and pinned actions pass", () => {
  assert.deepEqual(
    checkWorkflowInvariants([fixture("agent-guarded-by-route.yml"), fixture("agent-guarded-itself.yml")]),
    [],
  );
});

function rules(name: string, path?: string): string[] {
  return checkWorkflowInvariants([fixture(name, path)]).map((f) => f.rule);
}

test("a workflow triggered by pull_request_target is refused", () => {
  assert.deepEqual(rules("pull-request-target.yml"), ["no-pull-request-target"]);
});

test("actions pinned by tag, short SHA or image tag are refused", () => {
  assert.deepEqual(rules("unpinned.yml"), ["pinned-by-sha", "pinned-by-sha", "pinned-by-sha"]);
});

test("a job that runs the Claude Code CLI outside the agent environment is refused", () => {
  assert.deepEqual(rules("agent-without-environment.yml"), ["agent-environment"]);
});

test("a job in the agent environment that only mints read-only tokens needs no login guard; one that writes, spends or hands the key on does", () => {
  const findings = checkWorkflowInvariants([fixture("reader-jobs.yml")]);
  assert.deepEqual(
    findings.map((f) => [f.rule, f.message.match(/job "([^"]+)"/)?.[1]]),
    [
      ["agent-login-guard", "writes"],
      ["agent-login-guard", "spends"],
      ["agent-login-guard", "unnamed"],
    ],
  );
});

test("an Agent job whose guard misses github.triggering_actor is refused", () => {
  assert.deepEqual(rules("agent-without-guard.yml"), ["agent-login-guard"]);
});

test("an Agent job that runs whatever its guarded needs did is refused", () => {
  assert.deepEqual(rules("agent-guard-bypassed.yml"), ["agent-login-guard"]);
});

test("an Agent job with inherited, write or read-all permissions is refused", () => {
  const findings = checkWorkflowInvariants([fixture("agent-broad-permissions.yml")]);
  assert.deepEqual(
    findings.map((f) => [f.rule, f.message.match(/"(\w+)"/)?.[1]]),
    [
      ["agent-permissions", "inherits"],
      // Write on the run's token is refused on any job with steps, an Agent job or not.
      ["token-read-only", "writes"],
      ["agent-permissions", "writes"],
      ["agent-permissions", "all"],
    ],
  );
});

test("a caller stub must pass secrets: inherit", () => {
  assert.deepEqual(rules("stub.yml", "product/skeletons/delivery/.github/workflows/aidlc.yml"), []);
  assert.deepEqual(
    rules("stub-without-inherit.yml", "product/skeletons/delivery/.github/workflows/aidlc.yml"),
    ["stub-secrets-inherit"],
  );
});

test("a workflow that does not parse is reported", () => {
  assert.deepEqual(rules("broken.yml"), ["workflow-yaml"]);
});

test("only workflow files are checked", () => {
  assert.deepEqual(rules("pull-request-target.yml", "checks/fixtures/workflows/pull-request-target.yml"), []);
});

test("jobs that run Claude through an action, npx, a path or a bare command are Agent jobs", () => {
  const findings = checkWorkflowInvariants([fixture("agent-evasions.yml")]);
  const jobs = new Set(findings.filter((f) => f.rule === "agent-environment").map((f) => f.message.match(/"(\w+)"/)?.[1]));
  assert.deepEqual([...jobs].sort(), ["action", "bare", "npx", "path"]);
});

test("a guard that can be bypassed by || or a status function is refused", () => {
  assert.deepEqual(rules("agent-guard-or.yml"), ["agent-login-guard"]);
});

test("a status function is allowed next to the job's own guard, never on a job that inherits it", () => {
  const findings = checkWorkflowInvariants([fixture("agent-guard-status.yml")]);
  assert.deepEqual(findings.map((f) => `${f.rule} ${f.message}`), ['agent-login-guard Agent job "after" carries no login guard on github.actor and github.triggering_actor']);
});

test("a job skipped by its own condition skips every job after it that neither repeats the condition nor says a status function", () => {
  const findings = checkWorkflowInvariants([fixture("skip-propagates.yml")]);
  assert.deepEqual(findings.map((f) => `${f.rule} ${f.message}`), [
    'skip-propagates job "operations" is skipped whenever "sources" is (inputs.kind == \'service\'): repeat the condition or say a status function',
    'skip-propagates job "ready" is skipped whenever "sources" is (inputs.kind == \'service\'): repeat the condition or say a status function',
  ]);
});

test("a home workflow must pin another repository's reusable workflow by SHA", () => {
  assert.deepEqual(rules("home-calls-unpinned-workflow.yml"), ["pinned-by-sha"]);
});

test("actions used inside a local composite action are pinned too", () => {
  const findings = checkWorkflowInvariants([
    fixture("unpinned-composite.yml", ".github/actions/local/action.yml", "actions"),
  ]);
  assert.deepEqual(findings.map((f) => f.rule), ["pinned-by-sha"]);
});

test("the gate environment and the Proxy reviewer's token belong to the guarded record job of review alone", () => {
  const findings = checkWorkflowInvariants([fixture("gate.yml", ".github/workflows/review.yml")]);
  assert.deepEqual(
    findings.map((f) => `${f.rule} ${f.message.match(/"(\w+)"/)?.[1]}`),
    ["gate-alone unguarded", "gate-login-guard unguarded", "gate-alone leaked"],
  );
  // The same record job in any other workflow is refused too.
  assert.deepEqual(rules("gate.yml").filter((r) => r === "gate-alone").length, 3);
});

test("the Preflight's guarded gate job is the one other job that may hold the gate environment", () => {
  const findings = checkWorkflowInvariants([fixture("gate-preflight.yml", ".github/workflows/preflight.yml")]);
  assert.deepEqual(findings.map((f) => `${f.rule} ${f.message.match(/"(\w+)"/)?.[1]}`), ["gate-alone record"]);
  // The Preflight's gate job in review is not review's record job.
  assert.deepEqual(rules("gate-preflight.yml", ".github/workflows/review.yml"), ["gate-alone"]);
});

test("a gh-aw lock file's jobs are guarded and granted by the job that calls it, and it is pinned", () => {
  const files = [fixture("gh-aw-lock.yml", ".github/workflows/aidlc-agent-planning.lock.yml"), fixture("gh-aw-agent.yml", ".github/workflows/agent.yml")];
  const findings = checkWorkflowInvariants(files).map((f) => `${f.path} ${f.rule} ${f.message.match(/"([\w-]+)"/)?.[1]}`);
  assert.deepEqual(findings, [
    ".github/workflows/aidlc-agent-planning.lock.yml pinned-by-sha safe_outputs",
    ".github/workflows/agent.yml agent-login-guard unguarded",
    ".github/workflows/agent.yml gh-aw-grants unguarded",
  ]);
});

test("a job calling a workflow that reaches gh-aw grants what its jobs ask for, and other callers grant no write", () => {
  const files = [
    fixture("gh-aw-lock.yml", ".github/workflows/aidlc-agent-planning.lock.yml"),
    fixture("gh-aw-agent.yml", ".github/workflows/agent.yml"),
    fixture("gh-aw-callers.yml", ".github/workflows/aidlc.yml"),
  ];
  const findings = checkWorkflowInvariants(files).filter((f) => f.path === ".github/workflows/aidlc.yml");
  assert.deepEqual(
    findings.map((f) => f.message),
    [
      'job "short" calls .github/workflows/agent.yml and does not grant actions: read, contents: write, issues: write, pull-requests: write, which the gh-aw jobs ask for',
      'job "elsewhere" calls .github/workflows/other.yml and grants write (contents) to a workflow that reaches no gh-aw workflow',
    ],
  );
});

test("no job with steps, and no workflow as a whole, grants the run's token write", () => {
  const findings = checkWorkflowInvariants([fixture("token-write.yml")]);
  assert.deepEqual(
    findings.map((f) => `${f.rule} ${f.message}`),
    [
      "token-read-only grants the run's token write for every job (contents)",
      'token-read-only job "commits" grants the run\'s token write (contents, pull-requests): only the gh-aw adapter\'s generated jobs may',
    ],
  );
});

test("a workflow and all it calls, each as often as it is called, stay under the size GitHub reads", () => {
  const workflow = (name: string, calls: string[]) => ({
    path: `.github/workflows/${name}.yml`,
    text: ["on: workflow_call", "permissions: {}", "jobs:", ...calls.flatMap((call, i) => [`  j${i}:`, `    uses: ./.github/workflows/${call}.yml`, "    permissions: {}"])].join("\n") + "\n" + "#".repeat(1000),
  });
  const leaf = { path: ".github/workflows/leaf.yml", text: `on: workflow_call\npermissions: {}\njobs: {}\n${"#".repeat(10_000)}` };
  const middle = workflow("middle", ["leaf", "leaf"]);
  const top = workflow("top", ["middle", "middle", "leaf"]);
  const stub = { path: "product/skeletons/delivery/.github/workflows/stub.yml", text: "on: push\npermissions: {}\njobs:\n  call:\n    uses: __HOME_REPOSITORY__/.github/workflows/top.yml@main\n    secrets: inherit\n    permissions: {}\n" };
  const files = [leaf, middle, top, stub];
  const sizes = workflowTreeSizes(files);
  assert.equal(sizes.get(middle.path), middle.text.length + 2 * leaf.text.length);
  assert.equal(sizes.get(top.path), top.text.length + 2 * sizes.get(middle.path)! + leaf.text.length, "the leaf counts five times");
  assert.equal(sizes.get(stub.path), stub.text.length + sizes.get(top.path)!, "a stub's tree is the home workflow's");
  assert.deepEqual(checkWorkflowInvariants(files, sizes.get(stub.path)!), []);
  assert.deepEqual(
    checkWorkflowInvariants(files, sizes.get(top.path)! - 1).map((f) => `${f.path} ${f.rule}`),
    [".github/workflows/top.yml workflow-tree-size", "product/skeletons/delivery/.github/workflows/stub.yml workflow-tree-size"],
  );
  assert.ok(WORKFLOW_TREE_BUDGET < 4_458_814, "under the tree that was seen to start");
});
