// The Review issue (spec, "Jira: Review issues and the `review` workflow"; ADR-0014, ADR-0015):
// a holder of a Role who decides in Jira gets one Jira issue per pull request whose Gate they
// take part in, and reads there everything they decide on. The `review` workflow keeps no state
// (ADR-0011): every wake reads the pull request and the issue again, and this core computes the
// writes that bring the issue in line with the pull request. So a lost event is recovered by the
// next one, and running it twice writes nothing the second time.
//
// What the issue reflects, by event:
//
// - opened or ready for review: the issue is created, assigned to the holder, with one PDF per
//   Artifact at the head commit; a draft gets none;
// - a push: the new PDFs replace the old, the description shows the new commit, and an issue
//   the holder had decided moves Back to review;
// - a review by another owner on GitHub, the agent App's "Work item stopped" comment and a
//   Revision's reply become comments;
// - closed: a comment, then Merge or Close.
//
// What has been reflected is kept on the issue itself, in its entity property `aidlc-review`:
// the commit it shows, a digest of the description written and the GitHub reviews and comments
// already turned into Jira comments. The issue never links the Jira mirror's issues, and never
// a repository: what a holder decides on is self-contained.

import { createHash } from "node:crypto";
import { adfDocument, heading, markdownToAdf, panel, paragraph, table, type AdfDocument, type AdfNode } from "./adf.ts";
import { pdfName } from "./artifact-pdf.ts";
import { OPERATOR } from "./ownership.ts";
import { listOf, roleName } from "./pull-request-body.ts";
import { WORK_ITEM_STOPPED_MARKER } from "./work-item-stopped.ts";

/** The entity property that records what the issue reflects. */
export const PROPERTY_KEY = "aidlc-review";

/** The fields of an issue whose last writer must be the product's account (ADR-0015). */
export const GUARDED_FIELDS = ["summary", "description", "labels"] as const;
export type GuardedField = (typeof GUARDED_FIELDS)[number];

const REVISION_MARKER = /<!-- aidlc:revision \d+ -->/;

// ---------------------------------------------------------------------------------------------
// Labels: how an issue and its pull request find each other.

/** `aidlc-pr-<repository>-<number>`: the label that pairs a Review issue with its pull request. */
export function pullRequestLabel(repository: string, number: number): string {
  return `aidlc-pr-${repository.split("/").pop()!}-${number}`;
}

/** The labels of a Review issue, in order. */
export function reviewLabels(repository: string, number: number, code: string): string[] {
  return [pullRequestLabel(repository, number), `aidlc-run-${code}`];
}

/** The pull request a Review issue's labels name, in the organization; null when none does. */
export function pullRequestOfLabels(labels: readonly string[], organization: string): { repository: string; number: number } | null {
  const found = labels.map((label) => label.match(/^aidlc-pr-([A-Za-z0-9._-]+)-(\d+)$/)).filter((m): m is RegExpMatchArray => m !== null);
  if (found.length !== 1) return null;
  return { repository: `${organization}/${found[0]![1]!}`, number: Number(found[0]![2]) };
}

// ---------------------------------------------------------------------------------------------
// What wakes the workflow and who may wake it.

export type Wake =
  | { kind: "issue"; key: string }
  | { kind: "pull-request"; repository: string; number: number };

export type WakeEvent = {
  /** `github.event_name`. */
  name: string;
  /** A repository dispatch's `client_payload`. */
  payload: { repository?: unknown; pull_request?: unknown };
  /** A workflow dispatch's inputs. */
  inputs: { issue?: string; repository?: string; pull_request?: string };
};

/**
 * What the wake names: an issue key (the Jira rule, or by hand) or a pull request (a stub's
 * dispatch, or by hand). Nothing it carries is trusted: it only says where to read.
 */
export function wakeOf(event: WakeEvent, organization: string, projectKey: string): Wake | { problem: string } {
  const pullRequest = (repository: unknown, number: unknown): Wake | { problem: string } => {
    const name = typeof repository === "string" ? repository.trim() : "";
    const full = name.includes("/") ? name : `${organization}/${name}`;
    const [owner, repo] = full.split("/");
    if (owner !== organization || !repo || !/^[A-Za-z0-9._-]+$/.test(repo)) return { problem: `"${name}" is not a repository of ${organization}` };
    const n = typeof number === "number" ? number : Number(String(number ?? "").trim());
    if (!Number.isInteger(n) || n < 1) return { problem: `"${String(number ?? "")}" is not a pull request number` };
    return { kind: "pull-request", repository: full, number: n };
  };
  if (event.name === "repository_dispatch") return pullRequest(event.payload.repository, event.payload.pull_request);
  if (event.name !== "workflow_dispatch") return { problem: `the event ${event.name} does not wake review` };
  const issue = (event.inputs.issue ?? "").trim();
  const repository = (event.inputs.repository ?? "").trim();
  if (issue !== "" && repository !== "") return { problem: "name either an issue or a pull request, not both" };
  if (issue !== "") {
    if (!new RegExp(`^${projectKey}-[1-9][0-9]*$`).test(issue)) return { problem: `"${issue}" is not an issue key of the project ${projectKey}` };
    return { kind: "issue", key: issue };
  }
  if (repository === "") return { problem: "name an issue, or a repository and a pull request number" };
  return pullRequest(repository, event.inputs.pull_request);
}

/**
 * The logins `review` admits: the agent App for the stubs' repository dispatches; the Proxy
 * reviewers (the Jira rule's token) and the operator for a workflow dispatch.
 */
export function reviewActors(eventName: string, environment: { operator: string; agentApp: string; proxyReviewers: readonly string[] }): string[] {
  if (eventName === "repository_dispatch") return [`${environment.agentApp}[bot]`];
  if (eventName === "workflow_dispatch") return [...new Set([environment.operator, ...environment.proxyReviewers])];
  return [];
}

// ---------------------------------------------------------------------------------------------
// The Roles decided in Jira.

export type Roles = Readonly<Record<string, { jira_account_ids: readonly string[]; proxy_reviewer: string | null }>>;

/** The owning Roles that have holders in Jira, in the order given, with their account ids. */
export function jiraHolders(owners: readonly string[], roles: Roles): Array<{ role: string; accountIds: string[] }> {
  return owners.flatMap((role) => {
    const ids = roles[role]?.jira_account_ids ?? [];
    return ids.length > 0 ? [{ role, accountIds: [...ids] }] : [];
  });
}

// ---------------------------------------------------------------------------------------------
// Artifacts.

export type Artifact = { path: string; id: string; title: string };

const KINDS: ReadonlyArray<[RegExp, ArtifactKind]> = [
  [/^docs\/plan\.md$/, "plan"],
  [/^docs\/epics\//, "epic"],
  [/^docs\/stories\//, "story"],
  [/^docs\/adr\//, "decision"],
  [/^docs\/designs\//, "design"],
];
type ArtifactKind = "plan" | "epic" | "story" | "decision" | "design" | "other";

function kindOf(path: string): ArtifactKind {
  return KINDS.find(([pattern]) => pattern.test(path))?.[1] ?? "other";
}

/**
 * An Artifact a Review issue carries: a Markdown file whose front matter names its `id`; its
 * title is its first heading, without the identifier. Null for any other file.
 */
export function artifactOf(path: string, text: string): Artifact | null {
  if (!path.endsWith(".md")) return null;
  const front = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const id = front?.[1]!.match(/^id:\s*["']?([A-Za-z0-9-]+)["']?\s*$/m)?.[1];
  if (!id) return null;
  const h1 = text.slice(front![0].length).match(/^# (.+)$/m)?.[1]?.trim() ?? "";
  const title = h1.startsWith(`${id} `) ? h1.slice(id.length + 1).trim() : h1;
  return { path, id, title };
}

/** Artifacts in the order the issue lists them: the Plan first, then by identifier. */
export function orderArtifacts(artifacts: readonly Artifact[]): Artifact[] {
  const rank = (a: Artifact) => (kindOf(a.path) === "plan" ? 0 : 1);
  return [...artifacts].sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id, "en", { numeric: true }) || a.path.localeCompare(b.path));
}

/** What the issue carries, in words: "the Plan and 8 epics". */
export function carries(artifacts: readonly Artifact[]): string {
  const count = (kind: ArtifactKind) => artifacts.filter((a) => kindOf(a.path) === kind).length;
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const parts = [
    count("plan") > 0 ? "the Plan" : null,
    count("epic") > 0 ? plural(count("epic"), "epic", "epics") : null,
    count("story") > 0 ? plural(count("story"), "story", "stories") : null,
    count("decision") > 0 ? plural(count("decision"), "architecture decision", "architecture decisions") : null,
    count("design") === 1 ? "the design proposal" : count("design") > 1 ? plural(count("design"), "design proposal", "design proposals") : null,
    count("other") > 0 ? plural(count("other"), "other Artifact", "other Artifacts") : null,
  ].filter((p): p is string => p !== null);
  return parts.length === 0 ? "no Artifact" : listOf(parts);
}

/** `Review: <code> <Stage>, <what it carries>`, within Jira's 255 characters. */
export function reviewSummary(code: string, stage: string, artifacts: readonly Artifact[]): string {
  const summary = `Review: ${code} ${stage}, ${carries(artifacts)}`;
  return summary.length <= 255 ? summary : `${summary.slice(0, 254)}…`;
}

// ---------------------------------------------------------------------------------------------
// The pull request, as `read` gives it.

export type ReviewState = "APPROVED" | "CHANGES_REQUESTED" | "COMMENTED" | "DISMISSED" | "PENDING";

export type PullRequestSnapshot = {
  /** `owner/name`. */
  repository: string;
  number: number;
  title: string;
  state: "open" | "closed";
  merged: boolean;
  mergedBy: string | null;
  draft: boolean;
  headRef: string;
  headSha: string;
  body: string;
  reviews: ReadonlyArray<{ id: number; login: string; userType: string; state: ReviewState; body: string; commitId: string }>;
  lineComments: ReadonlyArray<{ id: number; reviewId: number | null; path: string; line: number | null; body: string }>;
  /** Comments outside a review. */
  comments: ReadonlyArray<{ id: number; login: string; userType: string; body: string }>;
  /** The Artifacts the pull request changes, read at its head commit, in the issue's order. */
  artifacts: readonly Artifact[];
};

export type ReviewIssueContext = {
  /** The Bounded context code of the Run. */
  code: string;
  /** The Stage, as people name it: Planning, Architecture, Amendment, ... */
  stage: string;
  /** The owning Roles of the pull request's files, in the order of the Approval matrix. */
  owners: readonly string[];
  /** The owning Roles with holders in Jira; the issue is assigned to the first holder of the first. */
  holders: ReadonlyArray<{ role: string; accountIds: readonly string[] }>;
  /** The agent App's bot login, `<slug>[bot]`. */
  appLogin: string;
  operator: string;
  /** Every Proxy reviewer's login: their reviews are recorded Jira decisions, confirmed by `record`. */
  proxyReviewers: readonly string[];
  /** Per login that reviewed: the owning Roles whose team it is a member of. */
  memberships: Readonly<Record<string, readonly string[]>>;
  jira: {
    projectKey: string;
    reviewIssueTypeId: string;
    productAccountId: string;
    requiredFieldDefaults: Readonly<Record<string, unknown>>;
    statuses: { waitingForReview: string; approved: string; changesRequested: string; merged: string; closed: string };
    transitions: { backToReview: string; merge: string; close: string };
  };
};

// ---------------------------------------------------------------------------------------------
// The description.

/** The text of a `## <name>` section of the pull request body, up to the next section or the adapter's part. */
export function bodySection(body: string, name: string): string | null {
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  const start = lines.findIndex((line) => line.trim() === `## ${name}`);
  if (start < 0) return null;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^## /.test(line) || /^<details\b/.test(line) || /^---\s*$/.test(line));
  const text = (end < 0 ? rest : rest.slice(0, end)).join("\n").trim();
  return text === "" ? null : text;
}

/** What the body's "What each owner checks" says a Role checks; null when it says nothing. */
export function whatRoleChecks(body: string, role: string): string | null {
  const section = bodySection(body, "What each owner checks");
  if (section === null) return null;
  for (const line of section.split("\n")) {
    const cells = line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
    if (cells.length >= 2 && cells[0]!.replace(/\*/g, "").trim() === roleName(role)) return cells.slice(1).join(" | ") || null;
  }
  return null;
}

export function reviewDescription(pr: PullRequestSnapshot, context: ReviewIssueContext): AdfDocument {
  const holder = context.holders[0]!;
  const others = context.owners.filter((role) => !context.holders.some((h) => h.role === role));
  const checks = whatRoleChecks(pr.body, holder.role);
  const commit = pr.headSha.slice(0, 7);
  const repository = pr.repository.split("/").pop()!;
  const info = [
    paragraph(
      `**What you decide.** Whether ${carries(pr.artifacts)} of this ${context.stage} proposal for the Run \`${context.code}\` ${pr.artifacts.length === 1 ? "is" : "are"} right. You decide as **${roleName(holder.role)}**${checks ? `: ${withoutLinks(checks)}.` : "."}`,
    ),
    ...(others.length > 0
      ? [paragraph(`**Who else decides.** ${listOf(others.map((r) => `**${roleName(r)}**`))} ${others.length === 1 && others[0] !== OPERATOR ? "decides" : "decide"} on GitHub. Every owner must approve.`)]
      : []),
    paragraph(
      `**Which version.** This issue shows the proposal at commit \`${commit}\` of pull request ${pr.number} in \`${repository}\`. Your decision counts only for this version: if the Agent revises it, the issue comes back to you in Waiting for review.`,
    ),
    paragraph(
      "**How to answer.** Read the PDF files attached, one per Artifact. Then use the status button: **Approve** if they are right, **Request changes** if not. Request changes needs a comment: say what has to change and name the Artifact, for example \"" +
        `${pr.artifacts.find((a) => kindOf(a.path) !== "plan")?.id ?? pr.artifacts[0]?.id ?? "the Artifact"}: …". Comments you write here before deciding travel with your decision.`,
    ),
    paragraph("**Confirmation.** A comment here confirms that your decision was recorded on GitHub. If none comes within a few minutes, tell the operator: the status alone does not mean that it was recorded."),
  ];
  const what = bodySection(pr.body, "What is proposed");
  const questions = bodySection(pr.body, "Open questions");
  return adfDocument([
    panel("info", info),
    heading(2, "What is proposed"),
    table([["Artifact", "Title", "PDF attached"], ...pr.artifacts.map((a) => [`\`${a.id}\``, escapeCell(a.title), escapeCell(pdfName(a.id, pr.headSha))])]),
    ...(what ? [heading(2, "What the Agent says"), ...markdownToAdf(what)] : []),
    ...(questions
      ? [
          heading(2, "Open questions"),
          paragraph("The Agent could not ask while it worked: each question says what it assumed. If you disagree, say so in a comment before you decide; it travels with your decision."),
          ...markdownToAdf(questions),
        ]
      : []),
  ]);
}

/** A short digest of a description, kept in the property to tell whether it must be written again. */
export function descriptionDigest(description: AdfDocument): string {
  return createHash("sha256").update(JSON.stringify(description)).digest("hex").slice(0, 16);
}

// ---------------------------------------------------------------------------------------------
// The comments that tell the story.

export type Mirrored = { id: string; body: AdfDocument };

/** The GitHub reviews and comments a holder is told about, each with its Jira comment, in order. */
export function storyComments(pr: PullRequestSnapshot, context: ReviewIssueContext): Mirrored[] {
  const items: Array<Mirrored & { order: number }> = [];
  const nameOf = new Map(pr.artifacts.map((a) => [a.path, a.id]));
  for (const review of pr.reviews) {
    if (review.state === "PENDING" || review.userType === "Bot" || review.login === context.appLogin || context.proxyReviewers.includes(review.login)) continue;
    const roles = review.login === context.operator ? [OPERATOR, ...(context.memberships[review.login] ?? [])] : [...(context.memberships[review.login] ?? [])];
    // Anyone may review a public repository; only an owner's review is part of the story.
    if (roles.length === 0) continue;
    const lines = pr.lineComments.filter((c) => c.reviewId === review.id && c.body.trim() !== "");
    if (review.state === "COMMENTED" && review.body.trim() === "" && lines.length === 0) continue;
    const verb: Record<Exclude<ReviewState, "PENDING">, string> = {
      APPROVED: "**approved** the proposal",
      CHANGES_REQUESTED: "**asked for changes** to the proposal",
      COMMENTED: "**commented** on the proposal",
      DISMISSED: "reviewed the proposal (a later commit dismissed the review)",
    };
    const as = listOf([...new Set(roles)].map((r) => (r === OPERATOR ? "the operator" : roleName(r))));
    const markdown = [
      `**${review.login}**, as ${as}, ${verb[review.state]} on GitHub, at commit \`${review.commitId.slice(0, 7)}\`.${review.state === "CHANGES_REQUESTED" ? " The Agent revises it, and this issue comes back to you when it does." : ""}`,
      ...(review.body.trim() !== "" ? ["", quote(review.body)] : []),
      ...lines.flatMap((c) => ["", `On \`${nameOf.get(c.path) ?? c.path}\`${c.line === null ? "" : `, line ${c.line}`}:`, "", quote(c.body)]),
    ].join("\n");
    items.push({ id: `review:${review.id}`, body: adfDocument(markdownToAdf(markdown)), order: review.id });
  }
  for (const comment of pr.comments) {
    if (comment.login !== context.appLogin) continue;
    if (comment.body.includes(WORK_ITEM_STOPPED_MARKER)) {
      const cause = comment.body.match(/^\*\*Cause:\*\*\s*(.+)$/m)?.[1]?.trim() ?? "not given.";
      const markdown = `**The Agent stopped** working on this proposal. Cause: ${cause}\n\nThe operator decides how to go on. Until then nothing changes here, and you need not do anything.`;
      items.push({ id: `comment:${comment.id}`, body: adfDocument(markdownToAdf(markdown)), order: comment.id });
    } else if (REVISION_MARKER.test(comment.body)) {
      const commit = comment.body.match(/Revision \d+ at <code>([0-9a-f]{7,40})<\/code>/)?.[1]?.slice(0, 7);
      const reply = comment.body.replace(/^<sub>.*$/gm, "").replace(/^\*\*Approvals:\*\*.*$/m, "");
      const markdown = `**The Agent revised the proposal${commit ? `, now at commit \`${commit}\`` : ""}.** The PDF files and the description show the new version, and a decision on the earlier one no longer counts. What it says it changed:\n\n${reply}`;
      items.push({ id: `comment:${comment.id}`, body: adfDocument(markdownToAdf(markdown)), order: comment.id });
    }
  }
  return items.sort((a, b) => a.order - b.order).map(({ id, body }) => ({ id, body }));
}

export function closedComment(pr: Pick<PullRequestSnapshot, "merged" | "mergedBy" | "headSha">): AdfDocument {
  return adfDocument([
    pr.merged
      ? paragraph(`**The pull request was merged**${pr.mergedBy ? ` by **${pr.mergedBy}**` : ""} at commit \`${pr.headSha.slice(0, 7)}\`: the proposal is approved, and this review is over.`)
      : paragraph("**The pull request was closed without a merge**: the proposal was not accepted, and this review is over."),
  ]);
}

// ---------------------------------------------------------------------------------------------
// The issue, as `issue` reads it from Jira, and the writes.

export type ReviewProperty = {
  repository: string;
  pullRequest: number;
  /** The head commit the description and the PDFs show. */
  commit: string;
  /** `descriptionDigest` of the description last written. */
  description: string;
  /** The GitHub reviews and comments already told, `review:<id>` and `comment:<id>`. */
  mirrored: string[];
};

export type IssueSnapshot = {
  key: string;
  statusId: string;
  summary: string;
  labels: readonly string[];
  attachments: ReadonlyArray<{ id: string; filename: string; authorAccountId: string }>;
  property: ReviewProperty | null;
  /** Per guarded field, the account that last wrote it: the changelog's last entry, else the issue's creator. */
  lastWriters: Readonly<Record<GuardedField, string>>;
};

export type IssueFields = {
  summary?: string;
  description?: AdfDocument;
  labels?: string[];
};

export type Write =
  | { kind: "create"; fields: Record<string, unknown> }
  | { kind: "edit"; fields: IssueFields }
  | { kind: "attach"; files: string[] }
  | { kind: "remove-attachment"; id: string; filename: string }
  | { kind: "comment"; about: string; body: AdfDocument }
  | { kind: "transition"; name: "Back to review" | "Merge" | "Close"; id: string }
  | { kind: "property"; value: ReviewProperty };

/** The last account to write each guarded field: the changelog's last entry for it, else the creator. */
export function lastWriters(
  creatorAccountId: string,
  changelog: ReadonlyArray<{ created: string; authorAccountId: string; fields: readonly string[] }>,
): Record<GuardedField, string> {
  const result = Object.fromEntries(GUARDED_FIELDS.map((f) => [f, creatorAccountId])) as Record<GuardedField, string>;
  const ordered = [...changelog].sort((a, b) => Date.parse(a.created) - Date.parse(b.created));
  for (const entry of ordered) {
    for (const field of entry.fields) if ((GUARDED_FIELDS as readonly string[]).includes(field)) result[field as GuardedField] = entry.authorAccountId;
  }
  return result;
}

/**
 * The writes that bring the Review issue in line with the pull request, in the order they are
 * applied. `issue` is null when no issue carries the pull request's label.
 */
export function reviewIssueWrites(pr: PullRequestSnapshot, issue: IssueSnapshot | null, context: ReviewIssueContext): Write[] {
  if (context.holders.length === 0) return [];
  const labels = reviewLabels(pr.repository, pr.number, context.code);
  const summary = reviewSummary(context.code, context.stage, pr.artifacts);
  const description = reviewDescription(pr, context);
  const digest = descriptionDigest(description);
  const pdfs = pr.artifacts.map((a) => pdfName(a.id, pr.headSha));
  const story = storyComments(pr, context);
  const open = pr.state === "open";
  const { statuses, transitions } = context.jira;

  if (issue === null) {
    // Created when the pull request asks for a review: open and not a draft. A closed one
    // that never had an issue gets none.
    if (!open || pr.draft) return [];
    const fields: Record<string, unknown> = {
      project: { key: context.jira.projectKey },
      issuetype: { id: context.jira.reviewIssueTypeId },
      summary,
      description,
      labels,
      assignee: { accountId: context.holders[0]!.accountIds[0]! },
      ...context.jira.requiredFieldDefaults,
    };
    return [
      { kind: "create", fields },
      ...(pdfs.length > 0 ? [{ kind: "attach" as const, files: pdfs }] : []),
      // What the pull request said before the issue existed is in the description already.
      { kind: "property", value: { repository: pr.repository, pullRequest: pr.number, commit: pr.headSha, description: digest, mirrored: story.map((s) => s.id) } },
    ];
  }

  const writes: Write[] = [];
  const over = issue.statusId === statuses.merged || issue.statusId === statuses.closed;
  const product = context.jira.productAccountId;
  const shown = issue.property?.commit ?? null;
  let property: ReviewProperty = issue.property ?? { repository: pr.repository, pullRequest: pr.number, commit: "", description: "", mirrored: [] };

  if (open && !over) {
    const ours = issue.attachments.filter((a) => a.authorAccountId === product);
    const missing = pdfs.filter((name) => !ours.some((a) => a.filename === name));
    if (missing.length > 0) writes.push({ kind: "attach", files: missing });
    const fields: IssueFields = {};
    if (issue.summary !== summary || issue.lastWriters.summary !== product) fields.summary = summary;
    if (property.description !== digest || issue.lastWriters.description !== product) fields.description = description;
    if (!sameSet(issue.labels, labels) || issue.lastWriters.labels !== product) fields.labels = labels;
    if (Object.keys(fields).length > 0) writes.push({ kind: "edit", fields });
    // The PDFs of an earlier commit go once the new ones and the description naming them are there.
    for (const stale of ours.filter((a) => !pdfs.includes(a.filename))) writes.push({ kind: "remove-attachment", id: stale.id, filename: stale.filename });
    // A file someone else attached under a PDF's name could be read in its place: `record` refuses
    // a decision while it is there (check 2).
    for (const foreign of issue.attachments.filter((a) => a.authorAccountId !== product && pdfs.includes(a.filename))) {
      writes.push({ kind: "remove-attachment", id: foreign.id, filename: foreign.filename });
    }
    property = { ...property, repository: pr.repository, pullRequest: pr.number, commit: pr.headSha, description: digest };
  }

  const told = new Set(property.mirrored);
  for (const item of story.filter((s) => !told.has(s.id))) writes.push({ kind: "comment", about: item.id, body: item.body });
  property = { ...property, mirrored: [...property.mirrored, ...story.filter((s) => !told.has(s.id)).map((s) => s.id)] };

  if (open && !over && shown !== null && shown !== pr.headSha && (issue.statusId === statuses.approved || issue.statusId === statuses.changesRequested)) {
    writes.push({ kind: "transition", name: "Back to review", id: transitions.backToReview });
  }
  if (!open && !over) {
    writes.push({ kind: "comment", about: pr.merged ? "merged" : "closed", body: closedComment(pr) });
    writes.push(pr.merged ? { kind: "transition", name: "Merge", id: transitions.merge } : { kind: "transition", name: "Close", id: transitions.close });
  }
  if (JSON.stringify(property) !== JSON.stringify(issue.property)) writes.push({ kind: "property", value: property });
  return writes;
}

/** The writes in words, one line each, for the run's summary. */
export function describeWrite(write: Write): string {
  switch (write.kind) {
    case "create":
      return `create the Review issue "${String(write.fields["summary"])}"`;
    case "edit":
      return `write ${listOf(Object.keys(write.fields))}`;
    case "attach":
      return `attach ${write.files.map((f) => `\`${f}\``).join(", ")}`;
    case "remove-attachment":
      return `remove the earlier \`${write.filename}\``;
    case "comment":
      return `comment on ${write.about}`;
    case "transition":
      return `move it with ${write.name}`;
    case "property":
      return `record what it shows (commit \`${write.value.commit.slice(0, 7)}\`, ${write.value.mirrored.length} told)`;
  }
}

function sameSet(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((x) => b.includes(x));
}

function quote(text: string): string {
  return text
    .trim()
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n");
}

function withoutLinks(markdown: string): string {
  return markdown.replace(/!?\[([^\]\n]*)\]\([^)\s]*\)/g, "$1");
}

function escapeCell(text: string): string {
  return text.replace(/\|/g, "\\|");
}
