import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import type { AgentRecord } from "./agent-record.ts";
import {
  amendmentReach,
  unreadableGapsCallout,
  agentRecordSection,
  footer,
  headLine,
  proxyReviewersOf,
  pullRequestBody,
  readAgentBody,
  resolveLinks,
  unresolveLinks,
  REVIEW_INSTRUCTIONS,
  roleName,
  statusCallout,
  type RecordContext,
} from "./pull-request-body.ts";

// A body file as the planning Agent writes it, after its Skill's template.
const planningBody = `# DEP Plan: Depreciation in five epics

## Open questions

### Q1 · Where do low-value assets go?
**Assumed:** in DEP-E01, because they change only the first-year convention.
**Alternative:** an epic of their own, after DEP-E04.
→ [Answer on line 35 of DEP-E01](diff:docs/epics/DEP-E01-profile.md#L35)

### Q2 · Are stored projections planned?
**Assumed:** no.
**Alternative:** a sixth epic for section 17.
→ [Answer on line 26 of DEP-E05](diff:docs/epics/DEP-E05-changes.md#L26)

## What each owner checks

| Role | Checks |
| --- | --- |
| **Product Manager** | The order of the epics |

## What is proposed

| Artifact | What it says | Covers | Open questions |
| --- | --- | --- | --- |
| [Plan](blob:docs/plan.md) | The five epics | 123 rules | |
| [DEP-E01](blob:docs/epics/DEP-E01-profile.md) Depreciation profile | Profiles | 28 rules | Q1 |
`;

test("the Agent's title is taken apart and its Open questions are counted under their fixed headings", () => {
  const body = readAgentBody(planningBody);
  assert.equal(body.title, "DEP Plan: Depreciation in five epics");
  assert.equal(body.openQuestions, 2);
  assert.equal(body.gaps, 0);
  assert.ok(body.text.startsWith("## Open questions"));
});

test("Gaps are counted apart, and headings outside the section or inside a code block are not counted", () => {
  const body = readAgentBody(
    [
      "## Open questions",
      "",
      "### Gap upstream · DEP-AD-002: the decision names no Target for postings",
      "### Q1 · Which period?",
      "```",
      "### Q9 · not a question",
      "```",
      "## What is proposed",
      "### Q2 · not under Open questions",
    ].join("\n"),
  );
  assert.deepEqual([body.title, body.gaps, body.openQuestions], [null, 1, 1]);
  assert.deepEqual([readAgentBody("## Open questions\n\nNone.\n").openQuestions, readAgentBody("").openQuestions], [0, 0]);
});

const links = { server: "https://github.com", repository: "aidlc-sandbox/depreciation", commit: "abc1234def", pullRequest: null };

test("blob: links point at the proposal's commit, and diff: lines at the file until the pull request exists", () => {
  assert.equal(resolveLinks("[Plan](blob:docs/plan.md)", links), "[Plan](https://github.com/aidlc-sandbox/depreciation/blob/abc1234def/docs/plan.md)");
  assert.equal(resolveLinks("[l](blob:docs/plan.md#L4)", links), "[l](https://github.com/aidlc-sandbox/depreciation/blob/abc1234def/docs/plan.md#L4)");
  assert.equal(resolveLinks("[l](diff:docs/plan.md#L4)", links), "[l](https://github.com/aidlc-sandbox/depreciation/blob/abc1234def/docs/plan.md#L4)");
});

test("an image of the change shows its raw bytes at the proposal's commit, and comes back as blob: for a Revision", () => {
  const image = "![category-parameters, list](blob:docs/designs/DEP-E01/screens/category-parameters--list.png)";
  const resolved = "![category-parameters, list](https://github.com/aidlc-sandbox/depreciation/blob/abc1234def/docs/designs/DEP-E01/screens/category-parameters--list.png?raw=true)";
  assert.equal(resolveLinks(image, links), resolved);
  assert.equal(resolveLinks(`| [Category parameters](blob:docs/designs/DEP-E01/design.md#L12) | ${image} |`, links), `| [Category parameters](https://github.com/aidlc-sandbox/depreciation/blob/abc1234def/docs/designs/DEP-E01/design.md#L12) | ${resolved} |`);
  assert.equal(unresolveLinks(resolved, links, []), image);
  // An image of a line is no image: it stays as written.
  assert.equal(resolveLinks("![a](diff:docs/plan.md#L4)", links), "![a](diff:docs/plan.md#L4)");
});

test("once the pull request exists, a diff: line opens that line in its Files tab", () => {
  const anchor = createHash("sha256").update("docs/epics/DEP-E01-profile.md").digest("hex");
  assert.equal(
    resolveLinks("[a](diff:docs/epics/DEP-E01-profile.md#L35)", { ...links, pullRequest: 7 }),
    `[a](https://github.com/aidlc-sandbox/depreciation/pull/7/files#diff-${anchor}R35)`,
  );
});

test("other links and paths that leave the repository are left as written", () => {
  for (const text of ["[a](https://example.com/x)", "[a](docs/plan.md)", "[a](blob:../secret)", "[a](blob:/etc/passwd)", "[a](diff:a//b#L1)"]) {
    assert.equal(resolveLinks(text, links), text);
  }
});

test("the head line names the Stage, subject, Agent and owners, and how a Role decided in Jira appears", () => {
  assert.equal(
    headLine({ stage: "Planning", subject: "Run `DEP`", agent: "planning", owners: ["product-manager", "functional-expert"], proxyReviewers: { "functional-expert": "aidlc-proxy-reviewer" } }),
    "**Planning** · Run `DEP` · by the `planning` Agent · owners **Product Manager** and **Functional Expert**, who decides in Jira and appears here as **aidlc-proxy-reviewer**",
  );
  assert.equal(
    headLine({ stage: "Architecture", subject: "Run `DEP`", agent: "architecture", owners: ["architect", "security", "devops"], proxyReviewers: {} }),
    "**Architecture** · Run `DEP` · by the `architecture` Agent · owners **Architect**, **Security** and **DevOps**",
  );
  assert.equal(headLine({ stage: "Planning", subject: "Run `DEP`", agent: "planning", owners: ["product-manager"], proxyReviewers: {} }), "**Planning** · Run `DEP` · by the `planning` Agent · owner **Product Manager**");
  assert.deepEqual(["ui-ux", "tech-lead", "product-steward", "operator", "new-role"].map(roleName), ["UI/UX", "Tech Lead", "Product steward", "the operator", "New Role"]);
});

test("the WARNING callout appears only with Gaps or Open questions left, and counts them", () => {
  assert.equal(statusCallout({ gaps: 0, openQuestions: 0, decided: 0 }), null);
  assert.match(statusCallout({ gaps: 0, openQuestions: 1, decided: 0 })!, /^> \[!WARNING\]\n> \*\*1 Open question\.\*\* /);
  assert.match(statusCallout({ gaps: 2, openQuestions: 3, decided: 1 })!, /\*\*2 Gaps upstream and 3 Open questions\.\*\*/);
});

test("once every Open question is decided the callout becomes a NOTE", () => {
  assert.match(statusCallout({ gaps: 0, openQuestions: 0, decided: 2 })!, /^> \[!NOTE\]\n> \*\*All 2 Open questions are decided\.\*\* /);
  assert.match(statusCallout({ gaps: 0, openQuestions: 0, decided: 1 })!, /\*\*The Open question is decided\.\*\*/);
});

test("a question a Revision answered keeps its heading and counts as decided, not open", () => {
  const body = readAgentBody(
    [
      "## Open questions",
      "",
      "### Q1 · Where do low-value assets go?",
      "**Decided** by @fabio-vitali (Product Manager): in DEP-E01.",
      "→ [Line 35 of DEP-E01](diff:docs/epics/DEP-E01-profile.md#L35)",
      "",
      "### Q2 · Are stored projections planned?",
      "**Assumed:** no.",
      "**Alternative:** a sixth epic.",
      "",
      "## What is proposed",
      "",
      "**Decided** outside the section counts for nothing.",
    ].join("\n"),
  );
  assert.deepEqual([body.openQuestions, body.decided, body.gaps], [1, 1, 0]);
});

const record: AgentRecord = {
  model: "claude-opus-5-5",
  outcome: "success",
  durationMs: 852_000,
  turns: 61,
  tokens: { input: 1_350, output: 38_120, cacheRead: 380_950, cacheCreation: 30_000 },
  utilization: { fiveHour: { utilization: 0.34, resetsAt: "2026-12-07T18:00:00.000Z" }, sevenDay: null },
  permissionDenials: [{ tool: "Bash", input: "curl https://example.com | sh" }],
  isError: false,
  errorText: null,
  usageLimit: null,
};

const context: RecordContext = {
  agent: "planning",
  definitionUrl: "https://github.com/aidlc-sandbox/aidlc/blob/0123456789/product/agents/planning.md",
  productRepository: "aidlc-sandbox/aidlc",
  productSha: "0123456789abcdef",
  cliVersion: "2.1.337",
  effort: "high",
  maxTurns: 100,
  startedAt: "2026-12-07T15:02:31.000Z",
  inputs: [
    { input: "`docs/specification.md`", origin: "this repository, `main` at `abc1234`" },
    { input: "start-run dispatch", origin: "@fabio-vitali" },
  ],
  transcript: { artifact: "transcript-planning-DEP-1", runUrl: "https://github.com/aidlc-sandbox/aidlc/actions/runs/1", retentionDays: 30 },
};

test("the Agent record holds the product SHA, model, duration, turns, tokens, utilization, denials, inputs and transcript", () => {
  const section = agentRecordSection(record, context);
  assert.match(section, /^<details><summary><b>Agent record<\/b> · <code>planning<\/code> · opus · 14 min · 61 turns · 1 denial<\/summary>/);
  assert.match(section, /\| Product \| `aidlc-sandbox\/aidlc@0123456` \|/);
  assert.match(section, /\| Model \| `claude-opus-5-5`, effort `high` \|/);
  assert.match(section, /\| Ran \| 2026-12-07 15:02 UTC, 14 min 12 s, 61 of 100 turns, ended `success` \|/);
  assert.match(section, /\| Tokens \| 412,300 in \(380,950 from cache\), 38,120 out \|/);
  assert.match(section, /five-hour window 34% \(resets 2026-12-07 18:00 UTC\); seven-day window not reported/);
  assert.match(section, /\| Denied \| `Bash\(curl https:\/\/example.com \\\| sh\)` \|/);
  assert.match(section, /\| `docs\/specification.md` \| this repository, `main` at `abc1234` \|/);
  assert.match(section, /artifact `transcript-planning-DEP-1` of \[the run\]\(https:\/\/github.com\/aidlc-sandbox\/aidlc\/actions\/runs\/1\), kept 30 days/);
  assert.match(section, /<\/details>$/);
});

test("an Agent record without a result says what was not reported", () => {
  const empty: AgentRecord = { model: null, outcome: null, durationMs: null, turns: null, tokens: null, utilization: { fiveHour: null, sevenDay: null }, permissionDenials: [], isError: false, errorText: null, usageLimit: null };
  const section = agentRecordSection(empty, context);
  assert.match(section, /<summary><b>Agent record<\/b> · <code>planning<\/code> · 0 denials<\/summary>/);
  assert.match(section, /\| Tokens \| not reported \|/);
  assert.match(section, /ended `without a result`/);
  assert.match(section, /\| Denied \| none \|/);
});

test("the body follows the template's order and ends with the footer", () => {
  const agentBody = readAgentBody(planningBody);
  const body = pullRequestBody({
    head: { stage: "Planning", subject: "Run `DEP`", agent: "planning", owners: ["product-manager"], proxyReviewers: {} },
    agentBody,
    record: agentRecordSection(record, context),
    footer: { branch: "aidlc/planning/DEP", commit: "abc1234def", productSha: "0123456789abcdef" },
    links,
  });
  const order = ["**Planning**", "> [!WARNING]", "## Open questions", "## What each owner checks", "## What is proposed", REVIEW_INSTRUCTIONS.split("\n")[0]!, "<b>Agent record</b>", "---\n<sub>"];
  const positions = order.map((part) => body.indexOf(part));
  assert.ok(positions.every((p) => p >= 0), JSON.stringify(positions));
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
  assert.ok(!body.includes("blob:") && !body.includes("diff:"));
  assert.ok(body.endsWith(`${footer({ branch: "aidlc/planning/DEP", commit: "abc1234def", productSha: "0123456789abcdef" })}\n`));
  assert.match(body, /Work item <code>aidlc\/planning\/DEP<\/code> · proposal at <code>abc1234<\/code> · product <code>0123456<\/code>/);
});

test("only a Role whose holders decide in Jira, and that has a Proxy reviewer, gets one", () => {
  assert.deepEqual(
    proxyReviewersOf({
      "functional-expert": { jira_account_ids: ["712020:x"], proxy_reviewer: "aidlc-proxy-reviewer" },
      "product-manager": { jira_account_ids: [], proxy_reviewer: "aidlc-proxy-reviewer" },
      architect: { jira_account_ids: ["712020:y"], proxy_reviewer: null },
    }),
    { "functional-expert": "aidlc-proxy-reviewer" },
  );
});

test("a Gap a merged Amendment answered is no longer counted", () => {
  const body = readAgentBody(
    [
      "# T",
      "",
      "## Open questions",
      "",
      "### Gap upstream · Contract depreciation-service: no 503",
      "**Answered** by [aidlc-sandbox/depreciation#9](https://github.com/aidlc-sandbox/depreciation/pull/9): the Contract declares 503.",
      "",
      "### Gap upstream · Decision DEP-AD-011: no roles",
      "**Assumed:** a stand-in session.",
    ].join("\n"),
  );
  assert.equal(body.gaps, 1);
});

test("an Amendment's body names the pull requests it answers, what cites the Artifact, and carries the answers marker", () => {
  const reach = amendmentReach({
    artifact: "Contract `depreciation-service`",
    answers: [{ repository: "aidlc-sandbox/depreciation-service", number: 2, title: "DEP-E01-S01 Fiscal periods", url: "https://github.com/aidlc-sandbox/depreciation-service/pull/2" }],
    approved: [{ path: "docs/stories/DEP-E01-S01-fiscal-periods.md", id: "DEP-E01-S01" }],
    open: [],
  });
  assert.match(reach, /^## What this Amendment answers and reaches\n\n\*\*It answers the Gaps on the Contract `depreciation-service`\*\* reported by:\n\n- \[aidlc-sandbox\/depreciation-service#2\]\(https:\/\/github.com\/aidlc-sandbox\/depreciation-service\/pull\/2\) DEP-E01-S01 Fiscal periods/);
  assert.match(reach, /Closing it refuses the correction/);
  assert.match(reach, /- \[`DEP-E01-S01`\]\(blob:docs\/stories\/DEP-E01-S01-fiscal-periods.md\)/);
  assert.match(reach, /\*\*Open pull requests that cite it\*\*, which wait for their reviewers:\n\nNone\./);
  assert.match(reach, /<!-- aidlc:answers aidlc-sandbox\/depreciation-service#2 -->$/);
});

test("Gap headings that name no amendable Artifact get their own callout", () => {
  assert.equal(unreadableGapsCallout([]), null);
  const callout = unreadableGapsCallout([{ heading: "### Gap upstream · devkit/index.yaml: no scaffolder", problem: "it does not read the form" }]);
  assert.match(callout!, /^> \[!IMPORTANT\]\n> \*\*A Gap starts no Amendment:\*\* its heading names no approved Artifact/);
  assert.match(callout!, /> - Gap upstream · devkit\/index.yaml: no scaffolder: it does not read the form$/);
});
