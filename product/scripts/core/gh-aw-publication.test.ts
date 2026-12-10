import { test } from "node:test";
import assert from "node:assert/strict";
import { ghAwBody, ghAwCommit, ghAwOwners, ghAwReply, ghAwTitle, subscriptCode, visibleMarkers, type GhAwFrame } from "./gh-aw-publication.ts";
import { revisionsMade } from "./revision.ts";
import { readAnswers } from "./gaps.ts";

const frame: GhAwFrame = {
  server: "https://github.com",
  repository: "aidlc-sandbox/depreciation",
  branch: "aidlc/planning/DEP",
  productSha: "0123456789abcdef0123456789abcdef01234567",
  code: "DEP",
  title: "DEP Planning",
  head: { stage: "Planning", subject: "Run `DEP`", agent: "planning", proxyReviewers: {} },
  ownership: {
    default_owner: "product-manager",
    rules: [{ artifact: "plan", paths: ["docs/plan.md", "docs/epics/**"], owners: ["product-manager"] }, { artifact: "decisions", paths: ["docs/adr/**"], owners: ["architect"] }],
  },
  record: "<details><summary><b>Agent record</b></summary>\n\nbefore the run\n\n</details>",
  amendment: null,
  revision: null,
  commit: {
    author: { name: "aidlc-sandbox-agent[bot]", email: "aidlc-sandbox-agent[bot]@users.noreply.github.com" },
    date: null,
    message: null,
    rest: "Proposed by the planning Agent for the Work item aidlc/planning/DEP.\n\nProduct: aidlc-sandbox/aidlc@0123456789abcdef0123456789abcdef01234567\n",
  },
};

const body = "# DEP Plan: 3 epics\n\n## Open questions\n\nNone.\n\n## What is proposed\n\nSee [the Plan](blob:docs/plan.md) and [line 4](diff:docs/plan.md#L4).\n\n<!-- aidlc:answers aidlc-sandbox/x#1 -->\n";

test("the title is the body file's, or the Work item's", () => {
  assert.equal(ghAwTitle(frame, body), "DEP Plan: 3 epics");
  assert.equal(ghAwTitle(frame, "## Open questions\n\nNone.\n"), "DEP Planning");
});

test("the body links the branch, names the owners of what changed and no commit", () => {
  const text = ghAwBody(frame, body, ["docs/plan.md"]);
  assert.match(text, /^\*\*Planning\*\* · Run `DEP` · by the `planning` Agent · owner \*\*Product Manager\*\*/);
  assert.match(text, /\(https:\/\/github\.com\/aidlc-sandbox\/depreciation\/blob\/aidlc\/planning\/DEP\/docs\/plan\.md\)/);
  assert.match(text, /\(https:\/\/github\.com\/aidlc-sandbox\/depreciation\/blob\/aidlc\/planning\/DEP\/docs\/plan\.md#L4\)/);
  assert.match(text, /How your review reaches the Agent/);
  assert.match(text, /before the run/);
  assert.match(text, /^<sub>Northwind AI-SDLC · Work item `aidlc\/planning\/DEP` · product `0123456`<\/sub>$/m, "gh-aw shows `<code>` inside `<sub>` as text");
  assert.doesNotMatch(text, /aidlc:answers/, "the Agent's own markers are dropped");
});

test("an Amendment's reach keeps its answers marker as inline code, which readers still find", () => {
  const amendment: GhAwFrame = {
    ...frame,
    amendment: {
      reach: { artifact: "Plan `DEP-PLAN`", answers: [{ repository: "aidlc-sandbox/depreciation", number: 7, title: "Stories", url: "https://github.com/aidlc-sandbox/depreciation/pull/7" }], approved: [], open: [] },
      files: ["docs/plan.md"],
    },
  };
  const text = ghAwBody(amendment, body, []);
  assert.match(text, /^`<!-- aidlc:answers aidlc-sandbox\/depreciation#7 -->`$/m);
  assert.deepEqual(readAnswers(text).map((r) => `${r.repository}#${r.number}`), ["aidlc-sandbox/depreciation#7"]);
  assert.deepEqual(ghAwOwners(amendment, []), ["product-manager"], "an Amendment that changed nothing is owned by its Artifact's owners");
});

test("a Revision's reply carries its marker as inline code, and counts as a Revision", () => {
  const revision: GhAwFrame = {
    ...frame,
    revision: {
      number: 2,
      limit: 3,
      pullRequest: 5,
      paths: ["docs/adr/DEP-AD-001.md"],
      reviews: [{ ref: "R1", id: 1, login: "fabio-vitali", roles: ["operator"], state: "CHANGES_REQUESTED", body: "Fix", submittedAt: "2026-12-09T10:00:00Z", url: "https://github.com/x", lineComments: [] }],
      amendments: [],
    },
  };
  const reply = ghAwReply(revision, "## R1\n\n| You asked | Done | Where |\n| --- | --- | --- |\n| a | b | [c](diff:docs/plan.md#L2) |\n\n## Not changed\n\nNothing.\n\n## Open questions left\n\nNone.\n", ["docs/plan.md"]);
  assert.match(reply, /^### Revision 2 of 3/);
  assert.match(reply, /pull\/5\/files#diff-/);
  assert.match(reply, /decide again on its commit/);
  assert.match(reply, /^<sub>Northwind AI-SDLC · Revision 2 · product `0123456`<\/sub>$/m);
  assert.match(reply, /^`<!-- aidlc:revision 2 -->`$/m);
  assert.deepEqual(ghAwOwners(revision, ["docs/plan.md"]), ["product-manager", "architect"]);
  assert.equal(revisionsMade({ comments: [{ login: "aidlc-sandbox-agent[bot]", body: reply }] }, "aidlc-sandbox-agent[bot]"), 1);
  assert.throws(() => ghAwReply(frame, "", []), /a proposal/);
});

test("markers in code stay as they are", () => {
  assert.equal(visibleMarkers("a\n```\n<!-- aidlc:revision 1 -->\n```\n<!-- aidlc:revision 1 -->"), "a\n```\n<!-- aidlc:revision 1 -->\n```\n`<!-- aidlc:revision 1 -->`");
});

test("code in a subscript is a code span, outside fences only", () => {
  assert.equal(subscriptCode("<sub>a <code>b</code> · <code>c</code></sub>\n<summary><code>d</code></summary>"), "<sub>a `b` · `c`</sub>\n<summary><code>d</code></summary>", "gh-aw keeps it anywhere else");
  assert.equal(subscriptCode("```\n<sub><code>b</code></sub>\n```"), "```\n<sub><code>b</code></sub>\n```");
});

test("the Agent's change is one commit by the App: the title, then who proposed it and the product", () => {
  assert.deepEqual(ghAwCommit(frame, body, { staged: 3, ahead: 0, committed: 0 }), {
    commit: true,
    amend: false,
    message: "DEP Plan: 3 epics\n\nProposed by the planning Agent for the Work item aidlc/planning/DEP.\n\nProduct: aidlc-sandbox/aidlc@0123456789abcdef0123456789abcdef01234567\n",
    env: {
      GIT_AUTHOR_NAME: "aidlc-sandbox-agent[bot]",
      GIT_AUTHOR_EMAIL: "aidlc-sandbox-agent[bot]@users.noreply.github.com",
      GIT_COMMITTER_NAME: "aidlc-sandbox-agent[bot]",
      GIT_COMMITTER_EMAIL: "aidlc-sandbox-agent[bot]@users.noreply.github.com",
    },
    say: "Committed 3 files on aidlc/planning/DEP.",
  });
});

test("a Revision is dated when its reviews were read, and Code carries its own message", () => {
  const revised: GhAwFrame = { ...frame, commit: { ...frame.commit, date: "2026-12-09T10:00:00Z", message: "fix(DEP-E01-S01): revision 1 of Fiscal periods\n\nRefs: DEP-E01-S01\n" } };
  const plan = ghAwCommit(revised, body, { staged: 1, ahead: 0, committed: 0 });
  assert.ok(plan.commit);
  assert.equal(plan.message, "fix(DEP-E01-S01): revision 1 of Fiscal periods\n\nRefs: DEP-E01-S01\n");
  assert.equal(plan.env["GIT_AUTHOR_DATE"], "2026-12-09T10:00:00Z");
  assert.equal(plan.env["GIT_COMMITTER_DATE"], "2026-12-09T10:00:00Z");
  assert.equal(plan.say, "Committed 1 file on aidlc/planning/DEP.");
});

test("with nothing changed there is no commit: a proposal publishes nothing, unless the branch holds the Contract copies in line", () => {
  const nothing = ghAwCommit(frame, body, { staged: 0, ahead: 0, committed: 0 });
  assert.deepEqual({ commit: nothing.commit, publishes: "publishes" in nothing && nothing.publishes }, { commit: false, publishes: false });
  assert.match(nothing.say, /Nothing changed.*call `report_incomplete`/s);
  const aligned = ghAwCommit(frame, body, { staged: 0, ahead: 1, committed: 0 });
  assert.deepEqual({ commit: aligned.commit, publishes: "publishes" in aligned && aligned.publishes }, { commit: false, publishes: true });
  assert.match(aligned.say, /call `create_pull_request`/);
});

test("a Revision that changes nothing pushes nothing and still replies", () => {
  const revision: GhAwFrame = { ...frame, revision: { number: 1, limit: 5, pullRequest: 5, paths: [], reviews: [], amendments: [] } };
  const plan = ghAwCommit(revision, body, { staged: 0, ahead: 0, committed: 0 });
  assert.deepEqual({ commit: plan.commit, publishes: "publishes" in plan && plan.publishes }, { commit: false, publishes: true });
  assert.match(plan.say, /skip `push_to_pull_request_branch`/);
});

test("run again with nothing new, the commit made before stands", () => {
  const plan = ghAwCommit(frame, body, { staged: 0, ahead: 0, committed: 1 });
  assert.deepEqual(plan, { commit: false, publishes: true, say: "Nothing new: your change is already committed on aidlc/planning/DEP." });
});

test("run again after more changes, the commit made before is amended: the branch keeps one commit", () => {
  const first = ghAwCommit(frame, body, { staged: 3, ahead: 0, committed: 0 });
  assert.ok(first.commit);
  assert.equal(first.amend, false);
  const again = ghAwCommit(frame, body, { staged: 1, ahead: 0, committed: 1 });
  assert.ok(again.commit);
  assert.equal(again.amend, true);
  assert.equal(again.message, first.message);
  assert.equal(again.say, "Added 1 file to your commit on aidlc/planning/DEP.");
});
