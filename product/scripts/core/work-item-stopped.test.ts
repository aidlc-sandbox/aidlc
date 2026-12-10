import { test } from "node:test";
import assert from "node:assert/strict";
import { oneLine, stopOf, waysOn, withGhAwJob, withoutMentions, workItemStopped, WORK_ITEM_STOPPED_MARKER, type JobState } from "./work-item-stopped.ts";

const timeouts = { agent: 45 };
const ok: JobState = { result: "success", outputs: {} };
const skipped: JobState = { result: "skipped", outputs: {} };

test("a failed job is stopped with the cause its failed step wrote", () => {
  const stop = stopOf({ guard: ok, read: ok, agent: { result: "failure", outputs: { began: "true", cause: "the Agent reached its max_turns of 100. Nothing is published." } }, publish: skipped }, timeouts);
  assert.deepEqual(stop, { stopped: true, job: "agent", result: "failure", cause: "the Agent reached its max_turns of 100. Nothing is published." });
});

test("the path check's cause comes from publish", () => {
  const stop = stopOf({ guard: ok, read: ok, agent: ok, publish: { result: "failure", outputs: { cause: "the Agent changed 1 path it may not change: .github/workflows/x.yml" } } }, timeouts);
  assert.equal(stop.stopped && stop.job, "publish");
  assert.match(stop.stopped ? stop.cause : "", /may not change: \.github/);
});

test("a failed job with no cause says to see the run; a cancelled one names its time limit", () => {
  const failed = stopOf({ guard: ok, read: ok, agent: { result: "failure", outputs: { began: "true" } }, publish: skipped }, timeouts);
  assert.equal(failed.stopped && failed.cause, "the `agent` job failed at a step that names no cause: see the run");
  // Killed by timeout-minutes: GitHub ends the job cancelled, and its first step's output is there.
  const killed = stopOf({ guard: ok, read: ok, agent: { result: "cancelled", outputs: { began: "true" } }, publish: skipped }, timeouts);
  assert.equal(killed.stopped && killed.cause, "the `agent` job was cancelled: it reached its time limit of 45 minutes, or someone cancelled the run");
  const publish = stopOf({ guard: ok, read: ok, agent: ok, publish: { result: "cancelled", outputs: {} } }, timeouts);
  assert.equal(publish.stopped && publish.cause, "the `publish` job was cancelled: it reached its time limit, or someone cancelled the run");
});

test("an agent job replaced in the queue of its branch, and a refused pull request, stop nothing", () => {
  const replaced = stopOf({ guard: ok, read: ok, agent: { result: "cancelled", outputs: {} }, publish: skipped }, timeouts);
  assert.equal(replaced.stopped, false);
  assert.match(replaced.stopped ? "" : replaced.reason, /replaced it/);
  const refused = stopOf({ guard: ok, read: { result: "failure", outputs: { refused: "true", cause: "no Revision: pull request #3 is closed" } }, agent: skipped, publish: skipped }, timeouts);
  assert.equal(refused.stopped, false);
  assert.equal(stopOf({ guard: ok, read: ok, agent: ok, publish: ok }, timeouts).stopped, false);
});

test("the first job that failed is the one named", () => {
  const stop = stopOf({ guard: ok, read: { result: "failure", outputs: { cause: "GET pull request #1 answered 502" } }, agent: skipped, publish: skipped }, timeouts);
  assert.deepEqual(stop, { stopped: true, job: "read", result: "failure", cause: "GET pull request #1 answered 502" });
});

const notice = {
  repository: "aidlc-sandbox/depreciation",
  branch: "aidlc/stories/DEP-E02",
  pullRequest: 9,
  cause: "the Agent reached its max_turns of 100. Nothing is published.",
  rerun: true,
  run: { url: "https://github.com/aidlc-sandbox/depreciation/actions/runs/42", attempt: 2 },
  productSha: "0123456789abcdef",
};

test("the comment holds the cause, the run, the product SHA and the ways on, and its marker", () => {
  const text = workItemStopped(notice);
  assert.match(text, /^### Work item stopped · `aidlc\/stories\/DEP-E02`\n\n\*\*Cause:\*\* the Agent reached its max_turns of 100\. Nothing is published\.\n/);
  assert.match(text, /Seen in \[the run\]\(https:\/\/github.com\/aidlc-sandbox\/depreciation\/actions\/runs\/42\), attempt 2, product `0123456`/);
  assert.match(text, /- \*\*re-run the failed jobs\*\* of \[the run\]\(.+\): the Revision runs again with the reviews it read;/);
  assert.match(text, /- \*\*push the change by hand\*\* to `aidlc\/stories\/DEP-E02`, then approve;/);
  assert.match(text, /- \*\*close this pull request, delete `aidlc\/stories\/DEP-E02` and dispatch the `aidlc` workflow of `aidlc-sandbox\/depreciation` with no inputs\*\*/);
  assert.ok(text.trimEnd().endsWith(WORK_ITEM_STOPPED_MARKER));
});

test("a proposal's text names the claim, and has no pull request to push to", () => {
  const text = workItemStopped({ ...notice, pullRequest: null, run: { ...notice.run, attempt: 1 } });
  assert.match(text, /they find the claim `aidlc\/stories\/DEP-E02` and run the Agent again, with nothing claimed twice/);
  assert.doesNotMatch(text, /push the change by hand|attempt 1/);
  assert.match(text, /\*\*delete `aidlc\/stories\/DEP-E02` and dispatch/);
});

test("the comment mentions nobody, even when the cause quotes a path the Agent chose", () => {
  const text = workItemStopped({ ...notice, cause: "the Agent changed 1 path it may not change: docs/@fabio-vitali.md and @aidlc-sandbox/tech-lead" });
  assert.doesNotMatch(text, /@[A-Za-z0-9]/);
  assert.equal(withoutMentions("a@b and @c"), "a@⁠b and @⁠c");
  assert.equal(oneLine("one\n  two\r\nthree"), "one two three");
  assert.equal(oneLine("x".repeat(20), 10), `${"x".repeat(9)}…`);
});

test("on an Amendment, closing refuses it: no restart from nothing is offered", () => {
  const text = workItemStopped({ ...notice, branch: "aidlc/amend/stories/DEP-E01-S06-1" });
  assert.match(text, /\*\*close this pull request\*\*, which refuses the Amendment/);
  assert.doesNotMatch(text, /delete `aidlc\/amend/);
});

test("the last way on is the retrospective dispatch for a Run left stopped, except on the Retrospective itself", () => {
  const ways = waysOn(notice);
  assert.match(ways.at(-1)!, /\*\*dispatch the `retrospective` workflow of the home repository\*\* with the name of the Delivery repository/);
  assert.match(workItemStopped({ ...notice, pullRequest: null }), /`retrospective` workflow of the home repository/);
  const own = waysOn({ ...notice, branch: "aidlc/retrospective/DEP", pullRequest: null });
  assert.ok(!own.some((way) => way.includes("`retrospective` workflow")));
  assert.match(own.at(-1)!, /\*\*delete `aidlc\/retrospective\/DEP` and dispatch the `aidlc` workflow/);
});

test("on gh-aw, the Agent's called workflow counts as one job, and names where to look", () => {
  const needs = withGhAwJob({ guard: ok, read: ok, agent: skipped, publish: skipped, "gh-aw-planning": skipped, "gh-aw-stories": { result: "failure", outputs: {} } });
  assert.deepEqual(Object.keys(needs).sort(), ["agent", "gh-aw", "guard", "publish", "read"]);
  const stop = stopOf(needs, timeouts);
  assert.equal(stop.stopped && stop.job, "gh-aw");
  assert.match(stop.stopped ? stop.cause : "", /the gh-aw workflow failed: .*`gh aw audit`/);
  const cancelled = stopOf(withGhAwJob({ read: ok, "gh-aw-planning": { result: "cancelled" } }), timeouts);
  assert.match(cancelled.stopped ? cancelled.cause : "", /the gh-aw workflow was cancelled/);
  assert.deepEqual(stopOf(withGhAwJob({ read: ok, "gh-aw-planning": ok, "gh-aw-design": skipped }), timeouts).stopped, false);
});
