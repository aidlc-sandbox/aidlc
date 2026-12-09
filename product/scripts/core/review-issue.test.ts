import { test } from "node:test";
import assert from "node:assert/strict";
import { plainText, type AdfDocument, type AdfNode } from "./adf.ts";
import {
  artifactOf,
  bodySection,
  carries,
  descriptionDigest,
  jiraHolders,
  lastWriters,
  orderArtifacts,
  pullRequestLabel,
  pullRequestOfLabels,
  reviewActors,
  reviewDescription,
  reviewIssueWrites,
  reviewSummary,
  wakeOf,
  whatRoleChecks,
  type IssueSnapshot,
  type PullRequestSnapshot,
  type ReviewIssueContext,
  type Write,
} from "./review-issue.ts";

const HOLDER = "712020:holder";
const PRODUCT = "557058:product";
const SOMEONE = "712020:someone-else";
const A = "a".repeat(40);
const B = "b".repeat(40);

const BODY = [
  "**Planning** · Run `DEP` · by the `planning` Agent · owners **Product Manager** and **Functional Expert**, who decides in Jira and appears here as **aidlc-proxy-reviewer**",
  "",
  "> [!WARNING]",
  "> **1 Open question.** The Agent could not decide these alone.",
  "",
  "## Open questions",
  "",
  "### Q1 · Where do the fiscal periods come from?",
  "**Assumed:** General Accounting supplies them.",
  "→ [Answer on line 31 of DEP-E01](https://github.com/northwind/depreciation/pull/1/files#diff-abcR31)",
  "",
  "## What each owner checks",
  "",
  "| Role | Checks |",
  "| --- | --- |",
  "| **Product Manager** | The order of the epics |",
  "| **Functional Expert** | Each rule in the epic where you would look for it |",
  "",
  "## What is proposed",
  "",
  "The Plan and 2 epics. All rules are covered; see the [Plan](https://github.com/northwind/depreciation/blob/abc/docs/plan.md).",
  "",
  "| Artifact | What it says |",
  "| --- | --- |",
  "| [DEP-E01](https://github.com/northwind/depreciation/blob/abc/docs/epics/DEP-E01-periods.md) Periods | Fiscal periods |",
  "",
  "<details><summary><b>How your review reaches the Agent</b></summary>",
  "",
  "- **Request changes** with at least one line of text starts one Revision.",
  "</details>",
  "",
  "---",
  "<sub>Northwind AI-SDLC · Work item <code>aidlc/planning/DEP</code></sub>",
].join("\n");

const ARTIFACTS = orderArtifacts([
  { path: "docs/epics/DEP-E02-profiles.md", id: "DEP-E02", title: "Profiles" },
  { path: "docs/epics/DEP-E01-periods.md", id: "DEP-E01", title: "Periods" },
  { path: "docs/plan.md", id: "DEP-PLAN", title: "DEP Plan: Depreciation" },
]);

function pullRequest(change: Partial<PullRequestSnapshot> = {}): PullRequestSnapshot {
  return {
    repository: "northwind/depreciation",
    number: 1,
    title: "DEP Plan: Depreciation in 2 epics",
    state: "open",
    merged: false,
    mergedBy: null,
    draft: false,
    headRef: "aidlc/planning/DEP",
    headSha: A,
    body: BODY,
    reviews: [],
    lineComments: [],
    comments: [],
    artifacts: ARTIFACTS,
    ...change,
  };
}

const CONTEXT: ReviewIssueContext = {
  code: "DEP",
  stage: "Planning",
  owners: ["product-manager", "functional-expert"],
  holders: [{ role: "functional-expert", accountIds: [HOLDER] }],
  appLogin: "northwind-agent[bot]",
  operator: "the-operator",
  proxyReviewers: ["proxy-reviewer"],
  memberships: { "the-pm": ["product-manager"], "the-operator": ["product-manager"] },
  jira: {
    projectKey: "AIDLC",
    reviewIssueTypeId: "10005",
    productAccountId: PRODUCT,
    requiredFieldDefaults: { customfield_10042: { id: "10020" } },
    statuses: { waitingForReview: "10002", approved: "10003", changesRequested: "10004", merged: "10005", closed: "6" },
    transitions: { backToReview: "31", merge: "41", close: "51" },
  },
};

let next = 100;

/** The issue as Jira would hold it after `writes` were applied to `before` (null: not yet created). */
function applied(before: IssueSnapshot | null, writes: readonly Write[]): IssueSnapshot {
  let issue: IssueSnapshot = before ?? {
    key: "AIDLC-1",
    statusId: CONTEXT.jira.statuses.waitingForReview,
    summary: "",
    labels: [],
    attachments: [],
    property: null,
    lastWriters: { summary: PRODUCT, description: PRODUCT, labels: PRODUCT },
  };
  for (const write of writes) {
    if (write.kind === "create") issue = { ...issue, summary: String(write.fields["summary"]), labels: write.fields["labels"] as string[] };
    if (write.kind === "edit") {
      issue = {
        ...issue,
        ...(write.fields.summary ? { summary: write.fields.summary } : {}),
        ...(write.fields.labels ? { labels: write.fields.labels } : {}),
        lastWriters: { summary: PRODUCT, description: PRODUCT, labels: PRODUCT },
      };
    }
    if (write.kind === "attach") issue = { ...issue, attachments: [...issue.attachments, ...write.files.map((filename) => ({ id: String(next++), filename, authorAccountId: PRODUCT }))] };
    if (write.kind === "remove-attachment") issue = { ...issue, attachments: issue.attachments.filter((a) => a.id !== write.id) };
    if (write.kind === "property") issue = { ...issue, property: write.value };
    if (write.kind === "transition") {
      const to: Record<string, string> = { "31": CONTEXT.jira.statuses.waitingForReview, "41": CONTEXT.jira.statuses.merged, "51": CONTEXT.jira.statuses.closed };
      issue = { ...issue, statusId: to[write.id]! };
    }
  }
  return issue;
}

const kinds = (writes: readonly Write[]) => writes.map((w) => (w.kind === "transition" ? `transition ${w.name}` : w.kind === "comment" ? `comment ${w.about}` : w.kind));

function allNodes(nodes: readonly AdfNode[]): AdfNode[] {
  return nodes.flatMap((n) => [n, ...allNodes(n.content ?? [])]);
}

function text(doc: AdfDocument): string {
  return plainText(doc.content);
}

test("opening the Plan pull request creates the Review issue, assigned to the holder, with one PDF per Artifact", () => {
  const writes = reviewIssueWrites(pullRequest(), null, CONTEXT);
  assert.deepEqual(kinds(writes), ["create", "attach", "property"]);
  const create = writes[0] as Extract<Write, { kind: "create" }>;
  assert.deepEqual(create.fields["project"], { key: "AIDLC" });
  assert.deepEqual(create.fields["issuetype"], { id: "10005" });
  assert.deepEqual(create.fields["assignee"], { accountId: HOLDER });
  assert.deepEqual(create.fields["labels"], ["aidlc-pr-depreciation-1", "aidlc-run-DEP"]);
  assert.deepEqual(create.fields["customfield_10042"], { id: "10020" });
  assert.equal(create.fields["summary"], "Review: DEP Planning, the Plan and 2 epics");
  assert.deepEqual((writes[1] as Extract<Write, { kind: "attach" }>).files, ["DEP-PLAN_aaaaaaa.pdf", "DEP-E01_aaaaaaa.pdf", "DEP-E02_aaaaaaa.pdf"]);
  const property = (writes[2] as Extract<Write, { kind: "property" }>).value;
  assert.equal(property.commit, A);
  assert.equal(property.repository, "northwind/depreciation");
});

test("a draft, a closed pull request with no issue and one with no holder in Jira get no issue", () => {
  assert.deepEqual(reviewIssueWrites(pullRequest({ draft: true }), null, CONTEXT), []);
  assert.deepEqual(reviewIssueWrites(pullRequest({ state: "closed", merged: true }), null, CONTEXT), []);
  assert.deepEqual(reviewIssueWrites(pullRequest(), null, { ...CONTEXT, holders: [] }), []);
});

test("the description says what to decide, as which Role, for which commit, how to answer and to expect a confirmation", () => {
  const description = reviewDescription(pullRequest(), CONTEXT);
  const panel = description.content[0]!;
  assert.equal(panel.type, "panel");
  const info = plainText(panel.content!);
  assert.match(info, /What you decide\. Whether the Plan and 2 epics of this Planning proposal for the Run DEP are right\. You decide as Functional Expert: Each rule in the epic where you would look for it\./);
  assert.match(info, /Who else decides\. Product Manager decides on GitHub\. Every owner must approve\./);
  assert.match(info, /at commit aaaaaaa of pull request 1 in depreciation\. Your decision counts only for this version/);
  assert.match(info, /Approve.*Request changes.*"DEP-E01: …"/s);
  assert.match(info, /Confirmation\. A comment here confirms that your decision was recorded on GitHub/);
  const all = text(description);
  assert.match(all, /What is proposed\nArtifact\nTitle\nPDF attached\nDEP-PLAN\nDEP Plan: Depreciation\nDEP-PLAN_aaaaaaa\.pdf/);
  assert.match(all, /What the Agent says\nThe Plan and 2 epics\. All rules are covered; see the Plan\./);
  assert.match(all, /Open questions\n.*\nQ1 · Where do the fiscal periods come from\?\nAssumed: General Accounting supplies them\.\n→ Answer on line 31 of DEP-E01/);
  assert.doesNotMatch(all, /How your review reaches the Agent|Work item|github\.com/);
});

test("the issue never links: not a repository, not the Jira mirror's issues", () => {
  const pr = pullRequest({
    headSha: B,
    reviews: [{ id: 7, login: "the-pm", userType: "User", state: "APPROVED", body: "See [the Plan](https://github.com/northwind/depreciation/blob/abc/docs/plan.md).", commitId: A }],
    comments: [{ id: 9, login: "northwind-agent[bot]", userType: "Bot", body: "### Revision 1 of 5 · for the review of [x](https://github.com/x)\n\n<sub>Northwind AI-SDLC · Revision 1 at <code>bbbbbbb</code></sub>\n<!-- aidlc:revision 1 -->" }],
  });
  const issue = applied(null, reviewIssueWrites(pullRequest(), null, CONTEXT));
  const writes = reviewIssueWrites(pr, issue, CONTEXT);
  const documents = writes.flatMap((w) => (w.kind === "edit" && w.fields.description ? [w.fields.description] : w.kind === "comment" ? [w.body] : []));
  assert.equal(documents.length, 3);
  for (const doc of documents) {
    assert.equal(allNodes(doc.content).filter((n) => n.marks?.some((m) => m.type === "link") || n.type === "inlineCard").length, 0);
    assert.doesNotMatch(text(doc), /https?:|\/browse\//);
  }
});

test("a push replaces the PDFs and the description, posts the Agent's reply and moves a decided issue Back to review", () => {
  const created = applied(null, reviewIssueWrites(pullRequest(), null, CONTEXT));
  const decided = { ...created, statusId: CONTEXT.jira.statuses.changesRequested };
  const reply = "### Revision 1 of 5 · for the review of Functional Expert\n\n#### Functional Expert · Request changes\n\n| Asked | Done |\n| --- | --- |\n| Rename | Renamed |\n\n**Not changed:** nothing.\n\n**Approvals:** this commit dismissed earlier approvals.\n\n<details><summary>Agent record</summary>\n\n| a | b |\n</details>\n\n<sub>Northwind AI-SDLC · Revision 1 at <code>bbbbbbb</code> · product <code>ccccccc</code></sub>\n<!-- aidlc:revision 1 -->\n";
  const pushed = pullRequest({ headSha: B, comments: [{ id: 50, login: "northwind-agent[bot]", userType: "Bot", body: reply }] });
  const writes = reviewIssueWrites(pushed, decided, CONTEXT);
  assert.deepEqual(kinds(writes), ["attach", "edit", "remove-attachment", "remove-attachment", "remove-attachment", "comment comment:50", "transition Back to review", "property"]);
  assert.deepEqual((writes[0] as Extract<Write, { kind: "attach" }>).files, ["DEP-PLAN_bbbbbbb.pdf", "DEP-E01_bbbbbbb.pdf", "DEP-E02_bbbbbbb.pdf"]);
  assert.deepEqual(Object.keys((writes[1] as Extract<Write, { kind: "edit" }>).fields), ["description"]);
  assert.deepEqual(writes.filter((w) => w.kind === "remove-attachment").map((w) => (w as { filename: string }).filename), ["DEP-PLAN_aaaaaaa.pdf", "DEP-E01_aaaaaaa.pdf", "DEP-E02_aaaaaaa.pdf"]);
  const comment = text((writes[5] as Extract<Write, { kind: "comment" }>).body);
  assert.match(comment, /^The Agent revised the proposal, now at commit bbbbbbb\. The PDF files and the description show the new version/);
  assert.match(comment, /Rename\nRenamed/);
  assert.doesNotMatch(comment, /Agent record|Approvals|product ccccccc/);
  assert.equal((writes[7] as Extract<Write, { kind: "property" }>).value.commit, B);

  // Waiting for review already: no move, the rest the same.
  assert.ok(!kinds(reviewIssueWrites(pushed, created, CONTEXT)).includes("transition Back to review"));
});

test("reviews by the other owner and a stopped Work item become comments; the Proxy reviewer's and a stranger's do not", () => {
  const created = applied(null, reviewIssueWrites(pullRequest(), null, CONTEXT));
  const pr = pullRequest({
    reviews: [
      { id: 11, login: "the-pm", userType: "User", state: "CHANGES_REQUESTED", body: "Split DEP-E02.", commitId: A },
      { id: 12, login: "proxy-reviewer", userType: "User", state: "APPROVED", body: "**Approved** in Jira", commitId: A },
      { id: 13, login: "a-stranger", userType: "User", state: "CHANGES_REQUESTED", body: "Spam", commitId: A },
      { id: 14, login: "the-pm", userType: "User", state: "COMMENTED", body: "", commitId: A },
    ],
    lineComments: [{ id: 21, reviewId: 11, path: "docs/epics/DEP-E02-profiles.md", line: 12, body: "Too big." }],
    comments: [
      { id: 30, login: "northwind-agent[bot]", userType: "Bot", body: "### Work item stopped · `aidlc/planning/DEP`\n\n**Cause:** the Revision limit is reached.\n\n- **re-run** ...\n<!-- aidlc:work-item-stopped -->" },
      { id: 31, login: "northwind-agent[bot]", userType: "Bot", body: "Some other note" },
    ],
  });
  const writes = reviewIssueWrites(pr, created, CONTEXT);
  assert.deepEqual(kinds(writes), ["comment review:11", "comment comment:30", "property"]);
  const review = text((writes[0] as Extract<Write, { kind: "comment" }>).body);
  assert.match(review, /^the-pm, as Product Manager, asked for changes to the proposal on GitHub, at commit aaaaaaa\. The Agent revises it/);
  assert.match(review, /Split DEP-E02\.\nOn DEP-E02, line 12:\nToo big\./);
  assert.match(text((writes[1] as Extract<Write, { kind: "comment" }>).body), /^The Agent stopped working on this proposal\. Cause: the Revision limit is reached\./);
  // Told once.
  assert.deepEqual(reviewIssueWrites(pr, applied(created, writes), CONTEXT), []);
});

test("closed brings a comment, then Merge or Close; an issue already over is left alone", () => {
  const created = applied(null, reviewIssueWrites(pullRequest(), null, CONTEXT));
  const merged = reviewIssueWrites(pullRequest({ state: "closed", merged: true, mergedBy: "the-pm" }), created, CONTEXT);
  assert.deepEqual(kinds(merged), ["comment merged", "transition Merge"]);
  assert.match(text((merged[0] as Extract<Write, { kind: "comment" }>).body), /merged by the-pm at commit aaaaaaa: the proposal is approved/);
  const closed = reviewIssueWrites(pullRequest({ state: "closed" }), created, CONTEXT);
  assert.deepEqual(kinds(closed), ["comment closed", "transition Close"]);
  assert.deepEqual(reviewIssueWrites(pullRequest({ state: "closed", merged: true }), applied(created, merged), CONTEXT), []);
});

test("every wake runs the whole reconciliation: a lost event is recovered, and a second run writes nothing", () => {
  // The issue was created at A; the push to B, a review and the merge were all lost.
  const created = applied(null, reviewIssueWrites(pullRequest(), null, CONTEXT));
  const later = pullRequest({
    headSha: B,
    state: "closed",
    merged: true,
    mergedBy: "the-operator",
    reviews: [{ id: 11, login: "the-pm", userType: "User", state: "APPROVED", body: "", commitId: B }],
  });
  const writes = reviewIssueWrites(later, created, CONTEXT);
  assert.deepEqual(kinds(writes), ["comment review:11", "comment merged", "transition Merge", "property"]);
  assert.deepEqual(reviewIssueWrites(later, applied(created, writes), CONTEXT), []);

  // An open pull request: in line after one run.
  const open = pullRequest({ headSha: B });
  const once = reviewIssueWrites(open, created, CONTEXT);
  assert.deepEqual(reviewIssueWrites(open, applied(created, once), CONTEXT), []);
});

test("a summary, description or labels last written by someone else are written again", () => {
  const created = applied(null, reviewIssueWrites(pullRequest(), null, CONTEXT));
  const edited = { ...created, labels: [...created.labels, "mine"], lastWriters: { summary: PRODUCT, description: SOMEONE, labels: SOMEONE } };
  const writes = reviewIssueWrites(pullRequest(), edited, CONTEXT);
  assert.deepEqual(kinds(writes), ["edit"]);
  assert.deepEqual(Object.keys((writes[0] as Extract<Write, { kind: "edit" }>).fields).sort(), ["description", "labels"]);
  // A PDF someone else attached stays, unless it bears the name of one of the product's.
  const extra = { ...created, attachments: [...created.attachments, { id: "9", filename: "notes.pdf", authorAccountId: SOMEONE }] };
  assert.deepEqual(reviewIssueWrites(pullRequest(), extra, CONTEXT), []);
  const lookalike = { ...created, attachments: [...created.attachments, { id: "8", filename: "DEP-E01_aaaaaaa.pdf", authorAccountId: SOMEONE }] };
  assert.deepEqual(reviewIssueWrites(pullRequest(), lookalike, CONTEXT), [{ kind: "remove-attachment", id: "8", filename: "DEP-E01_aaaaaaa.pdf" }]);
});

test("the last writer of a field is the changelog's last entry for it, else the creator", () => {
  const writers = lastWriters(PRODUCT, [
    { created: "2026-12-09T10:00:00.000+0000", authorAccountId: SOMEONE, fields: ["description", "status"] },
    { created: "2026-12-09T09:00:00.000+0000", authorAccountId: PRODUCT, fields: ["description"] },
    { created: "2026-12-09T11:00:00.000+0000", authorAccountId: PRODUCT, fields: ["labels"] },
  ]);
  assert.deepEqual(writers, { summary: PRODUCT, description: SOMEONE, labels: PRODUCT });
});

test("labels pair the issue and the pull request", () => {
  assert.equal(pullRequestLabel("northwind/depreciation-service", 12), "aidlc-pr-depreciation-service-12");
  assert.deepEqual(pullRequestOfLabels(["aidlc-run-DEP", "aidlc-pr-depreciation-service-12"], "northwind"), { repository: "northwind/depreciation-service", number: 12 });
  assert.equal(pullRequestOfLabels(["aidlc-run-DEP"], "northwind"), null);
  assert.equal(pullRequestOfLabels(["aidlc-pr-a-1", "aidlc-pr-b-2"], "northwind"), null);
});

test("a wake names an issue key or a pull request; anything else is refused", () => {
  const dispatch = (inputs: Record<string, string>) => wakeOf({ name: "workflow_dispatch", payload: {}, inputs }, "northwind", "AIDLC");
  assert.deepEqual(dispatch({ issue: "AIDLC-13" }), { kind: "issue", key: "AIDLC-13" });
  assert.deepEqual(dispatch({ issue: "", repository: "depreciation", pull_request: "4" }), { kind: "pull-request", repository: "northwind/depreciation", number: 4 });
  assert.deepEqual(dispatch({ repository: "northwind/depreciation", pull_request: "4" }), { kind: "pull-request", repository: "northwind/depreciation", number: 4 });
  assert.ok("problem" in dispatch({ issue: "OTHER-1" }));
  assert.ok("problem" in dispatch({ issue: "AIDLC-1", repository: "depreciation", pull_request: "4" }));
  assert.ok("problem" in dispatch({ repository: "elsewhere/depreciation", pull_request: "4" }));
  assert.ok("problem" in dispatch({ repository: "depreciation", pull_request: "x" }));
  assert.ok("problem" in dispatch({}));
  assert.deepEqual(wakeOf({ name: "repository_dispatch", payload: { repository: "northwind/depreciation", pull_request: 3 }, inputs: {} }, "northwind", "AIDLC"), {
    kind: "pull-request",
    repository: "northwind/depreciation",
    number: 3,
  });
  assert.ok("problem" in wakeOf({ name: "push", payload: {}, inputs: {} }, "northwind", "AIDLC"));
});

test("review admits the agent App for repository dispatches, the Proxy reviewers and the operator for workflow dispatches", () => {
  const env = { operator: "the-operator", agentApp: "northwind-agent", proxyReviewers: ["proxy-reviewer"] };
  assert.deepEqual(reviewActors("repository_dispatch", env), ["northwind-agent[bot]"]);
  assert.deepEqual(reviewActors("workflow_dispatch", env), ["the-operator", "proxy-reviewer"]);
  assert.deepEqual(reviewActors("push", env), []);
});

test("the Roles decided in Jira are the owners with holders there", () => {
  const roles = {
    "product-manager": { jira_account_ids: [], proxy_reviewer: null },
    "functional-expert": { jira_account_ids: [HOLDER], proxy_reviewer: "proxy-reviewer" },
  };
  assert.deepEqual(jiraHolders(["product-manager", "functional-expert"], roles), [{ role: "functional-expert", accountIds: [HOLDER] }]);
  assert.deepEqual(jiraHolders(["product-manager"], roles), []);
});

test("an Artifact is a Markdown file whose front matter names its id; its title is its heading without the id", () => {
  assert.deepEqual(artifactOf("docs/epics/DEP-E01-x.md", "---\nid: DEP-E01\n---\n\n# DEP-E01 Fiscal periods\n\nText"), { path: "docs/epics/DEP-E01-x.md", id: "DEP-E01", title: "Fiscal periods" });
  assert.deepEqual(artifactOf("docs/plan.md", "---\nid: DEP-PLAN\nepics: [DEP-E01]\n---\n# DEP Plan: Depreciation\n"), { path: "docs/plan.md", id: "DEP-PLAN", title: "DEP Plan: Depreciation" });
  assert.equal(artifactOf("docs/designs/DEP-E01/mocks/a.html", "---\nid: X\n---"), null);
  assert.equal(artifactOf("README.md", "# Read me"), null);
});

test("the summary says the code, the Stage and what the issue carries", () => {
  assert.equal(reviewSummary("DEP", "Planning", ARTIFACTS), "Review: DEP Planning, the Plan and 2 epics");
  assert.equal(carries([{ path: "docs/epics/DEP-E04-x.md", id: "DEP-E04", title: "" }]), "1 epic");
  assert.equal(carries([{ path: "docs/designs/DEP-E01/design.md", id: "DEP-E01", title: "" }]), "the design proposal");
  assert.equal(carries([]), "no Artifact");
});

test("sections of the body stop at the next section and at the adapter's part", () => {
  assert.equal(bodySection(BODY, "What is proposed")?.split("\n")[0], "The Plan and 2 epics. All rules are covered; see the [Plan](https://github.com/northwind/depreciation/blob/abc/docs/plan.md).");
  assert.doesNotMatch(bodySection(BODY, "What is proposed")!, /details|Request changes/);
  assert.equal(bodySection(BODY, "Nothing"), null);
  assert.equal(whatRoleChecks(BODY, "functional-expert"), "Each rule in the epic where you would look for it");
  assert.equal(whatRoleChecks(BODY, "architect"), null);
});

test("the digest of a description changes with what it says", () => {
  const a = descriptionDigest(reviewDescription(pullRequest(), CONTEXT));
  assert.equal(a, descriptionDigest(reviewDescription(pullRequest(), CONTEXT)));
  assert.notEqual(a, descriptionDigest(reviewDescription(pullRequest({ headSha: B }), CONTEXT)));
});
