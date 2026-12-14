// A Jira decision recorded on the pull request (spec, "Jira: Review issues and the `review`
// workflow"; ADR-0014, ADR-0015). A holder moves a Review issue to Approved or Changes requested;
// the `record` job of `review`, alone in the `gate` environment, reads Jira and GitHub again and
// runs the eight checks before the Proxy reviewer submits a review. Nothing the wake carries is
// believed, and nothing is kept between runs: the decision is read from Jira's changelog, and
// whether it is already recorded from the reviews on the pull request.
//
// The eight checks:
//
// 1. the issue is of the type `Review`, in the project;
// 2. its summary, description and labels were last written by the product's account, every PDF
//    the description names was attached by it, and since the issue last entered Waiting for
//    review no other account touched them, even if the product wrote them again since;
// 3. its label names an open pull request of the agent App, on a Work item's branch of the same
//    repository, of the Run its other label names;
// 4. the author of the last move is listed, in the environment file, for a Role that owns paths
//    the pull request changes, and that Role has a Proxy reviewer;
// 5. the issue is still in the status that move put it in;
// 6. the commit the description shows is the head of the pull request;
// 7. no review by a Proxy reviewer carries that changelog entry's id;
// 8. a rejection has text.
//
// Check 7 is read first: a decision already recorded is left alone, whatever changed since (a
// Revision's push, a merge), and its failure writes nothing. Check 1 writes nothing either: an
// issue of another type has no Back to review. Any other failure comments the reason on the issue
// and moves it Back to review, so the holder decides again on what the issue now shows.
//
// The commit shown and the PDFs named are read from the description, which check 2 proves the
// product wrote, never from the issue's entity property, which any Jira user can change without
// a changelog entry; and only from the product's own parts of it, the info panel and the table
// of Artifacts, never from what the Agent wrote there. The holder's comments travel only when
// nobody else edited them. A decision is read only when the pull request is still at the commit
// `read` saw, so that the owning Roles are those of the commit decided on.

import { plainText, type AdfDocument, type AdfNode, adfDocument, paragraph } from "./adf.ts";
import { listOf, roleName } from "./pull-request-body.ts";
import { lastWriters as lastWritersOf, pullRequestLabel, GUARDED_FIELDS, type GuardedField } from "./review-issue.ts";
import { workItemOfBranch } from "./revision.ts";

/** The longest quote of the holder's comments a review body carries; GitHub takes 65,536 characters. */
export const QUOTE_LIMIT = 60_000;

export type ChangelogEntry = {
  id: string;
  created: string;
  authorAccountId: string;
  /** The author's display name, as Jira shows it. */
  authorName: string;
  /** `from` and `to` are ids (a status, an attachment); `fromName` and `toName` their names. */
  items: ReadonlyArray<{ field: string; from: string | null; to: string | null; fromName?: string | null; toName?: string | null }>;
};

export type JiraComment = { id: string; created: string; authorAccountId: string; updateAuthorAccountId: string; body: unknown };

/** The Review issue, as `record` reads it from Jira. */
export type DecisionIssue = {
  key: string;
  projectKey: string;
  issueTypeId: string;
  statusId: string;
  created: string;
  creatorAccountId: string;
  labels: readonly string[];
  description: AdfDocument | null;
  attachments: ReadonlyArray<{ id: string; filename: string; authorAccountId: string }>;
  changelog: readonly ChangelogEntry[];
  comments: readonly JiraComment[];
};

/** The pull request, as `record` reads it from GitHub just before deciding. */
export type DecisionPullRequest = {
  /** `owner/name`. */
  repository: string;
  number: number;
  state: "open" | "closed";
  /** The login of the pull request's author. */
  author: string;
  headRef: string;
  /** `owner/name` of the head's repository; null when it is gone. */
  headRepository: string | null;
  headSha: string;
  reviews: ReadonlyArray<{ id: number; login: string; body: string }>;
};

export type DecisionContext = {
  /** The Run's Bounded context code, read from the pull request's repository. */
  code: string;
  /** The owning Roles of the paths the pull request changes, in the order of the Approval matrix. */
  owners: readonly string[];
  roles: Readonly<Record<string, { jira_account_ids: readonly string[]; proxy_reviewer: string | null }>>;
  /** The agent App's bot login, `<slug>[bot]`. */
  appLogin: string;
  /** The head commit `read` saw, whose files gave the owners. */
  readHead: string;
  jira: {
    projectKey: string;
    reviewIssueTypeId: string;
    productAccountId: string;
    statuses: { waitingForReview: string; approved: string; changesRequested: string };
    backToReview: string;
  };
};

export type DecisionPlan =
  | { kind: "none"; why: string }
  | { kind: "refuse"; check: number; reason: string; comment: AdfDocument; transition: string }
  | {
      kind: "record";
      event: "APPROVE" | "REQUEST_CHANGES";
      role: string;
      proxyReviewer: string;
      /** The head commit the holder saw, in full. */
      commitId: string;
      body: string;
      confirmation: AdfDocument;
      /** The changelog entry of the decision. */
      entry: string;
    };

/** The marker that ends the review body of a recorded Jira decision: check 7 looks for it. */
export function decisionMarker(key: string, entry: string): string {
  return `<!-- aidlc:jira-decision ${key} ${entry} -->`;
}

/** The status moves of the changelog, oldest first. */
export function statusMoves(changelog: readonly ChangelogEntry[]): Array<{ id: string; created: string; authorAccountId: string; authorName: string; from: string | null; to: string }> {
  return [...changelog]
    .sort((a, b) => instant(a.created) - instant(b.created) || Number(a.id) - Number(b.id))
    .flatMap((entry) =>
      entry.items
        .filter((item) => item.field === "status" && item.to !== null)
        .map((item) => ({ id: entry.id, created: entry.created, authorAccountId: entry.authorAccountId, authorName: entry.authorName, from: item.from, to: item.to! })),
    );
}

/**
 * The commit a Review issue's description shows, read from the "Which version." paragraph of its
 * info panel, which the product writes; null when it names none.
 */
export function shownCommit(description: AdfDocument | null): string | null {
  const panel = description?.content[0];
  if (panel?.type !== "panel") return null;
  const paragraph = (panel.content ?? []).map((node) => plainText([node]).trim()).find((text) => text.startsWith("Which version."));
  return paragraph?.match(/^Which version\. This issue shows the proposal at commit ([0-9a-f]{7,40}) of pull request \d+/)?.[1] ?? null;
}

/**
 * The PDF files a Review issue's description names: the last column of the product's table of
 * Artifacts, right after the first "What is proposed" heading. The Agent's text after it names
 * nothing.
 */
export function namedPdfs(description: AdfDocument | null): string[] {
  if (description === null) return [];
  const at = description.content.findIndex((node) => node.type === "heading" && plainText([node]).trim() === "What is proposed");
  const table = at < 0 ? undefined : description.content[at + 1];
  if (table?.type !== "table") return [];
  const names = (table.content ?? []).slice(1).map((row) => plainText(row.content?.[2]?.content ?? []).trim());
  return [...new Set(names.filter((name) => /^[A-Za-z0-9-]+_[0-9a-f]{7}\.pdf$/.test(name)))];
}

/**
 * The text of a Jira comment, block by block, and the number of pictures and files it shows,
 * which a review cannot carry.
 */
export function commentText(body: unknown): { text: string; media: number } {
  let media = 0;
  const inline = (nodes: readonly AdfNode[]): string =>
    nodes
      .map((node) => {
        switch (node.type) {
          case "text":
            return node.text ?? "";
          case "hardBreak":
            return "\n";
          case "mention":
            return String(node.attrs?.["text"] ?? "@someone");
          case "emoji":
            return String(node.attrs?.["text"] ?? node.attrs?.["shortName"] ?? "");
          case "inlineCard":
            return String(node.attrs?.["url"] ?? "");
          case "mediaInline":
            media += 1;
            return "";
          default:
            return inline(node.content ?? []);
        }
      })
      .join("");
  const block = (node: AdfNode, prefix = ""): string[] => {
    switch (node.type) {
      case "paragraph":
      case "heading": {
        const text = inline(node.content ?? []).trim();
        return text === "" ? [] : [prefix + text];
      }
      case "bulletList":
      case "orderedList":
        return [
          (node.content ?? [])
            .flatMap((item, index) => {
              const lines = (item.content ?? []).flatMap((child) => block(child)).join("\n").split("\n");
              const mark = node.type === "bulletList" ? "- " : `${index + 1}. `;
              return lines[0] === "" ? [] : [prefix + mark + lines[0], ...lines.slice(1).map((l) => `${prefix}   ${l}`)];
            })
            .join("\n"),
        ].filter((text) => text !== "");
      case "codeBlock":
        return [prefix + inline(node.content ?? [])];
      case "blockquote":
        return (node.content ?? []).flatMap((child) => block(child, `${prefix}> `));
      case "table":
        return (node.content ?? []).map((row) => prefix + (row.content ?? []).map((cell) => (cell.content ?? []).flatMap((c) => block(c)).join(" ")).join(" | "));
      case "media":
      case "mediaInline":
        media += 1;
        return [];
      case "mediaSingle":
      case "mediaGroup":
        for (const child of node.content ?? []) if (child.type === "media") media += 1;
        return [];
      case "rule":
        return [];
      case "blockCard":
      case "embedCard":
        return node.attrs?.["url"] ? [prefix + String(node.attrs["url"])] : [];
      default:
        return (node.content ?? []).flatMap((child) => block(child, prefix));
    }
  };
  const content = typeof body === "object" && body !== null && Array.isArray((body as { content?: unknown }).content) ? ((body as { content: AdfNode[] }).content) : [];
  const text = typeof body === "string" ? body.trim() : content.flatMap((node) => block(node)).join("\n\n").trim();
  return { text, media };
}

/** The decision recorded from a Review issue, or why nothing is, or why it is refused. */
export function decisionPlan(issue: DecisionIssue, pr: DecisionPullRequest, context: DecisionContext): DecisionPlan {
  const { statuses, productAccountId } = context.jira;
  if (issue.statusId !== statuses.approved && issue.statusId !== statuses.changesRequested) return { kind: "none", why: `${issue.key} holds no decision: it is in neither Approved nor Changes requested` };
  const moves = statusMoves(issue.changelog);
  const move = moves.at(-1);
  if (!move) return { kind: "none", why: `${issue.key} has no status move in its changelog` };
  const proxies = new Set(Object.values(context.roles).flatMap((r) => (r.proxy_reviewer ? [r.proxy_reviewer] : [])));
  const marker = decisionMarker(issue.key, move.id);

  // 7, read first: a decision already recorded is left alone.
  const recorded = pr.reviews.find((r) => proxies.has(r.login) && r.body.trimEnd().endsWith(marker));
  if (recorded) return { kind: "none", why: `the decision of ${issue.key} (changelog entry ${move.id}) is recorded already, by review ${recorded.id}` };
  // The owners were read at another commit: the push that moved the head wakes `review` again.
  if (pr.headSha !== context.readHead) return { kind: "none", why: `pull request ${pr.number} moved from ${context.readHead.slice(0, 7)} to ${pr.headSha.slice(0, 7)} since it was read; the wake of that push reads it again` };

  // 1.
  if (issue.projectKey !== context.jira.projectKey || issue.issueTypeId !== context.jira.reviewIssueTypeId) {
    return { kind: "none", why: `${issue.key} is not a Review issue of the project ${context.jira.projectKey}` };
  }

  const refuse = (check: number, reason: string, advice: string): DecisionPlan => ({
    kind: "refuse",
    check,
    reason,
    comment: adfDocument([
      paragraph(
        `**Your decision was not recorded on GitHub.** ${reason} This issue is back in Waiting for review. ${advice} Comments you wrote before this one do not travel with your next decision: write again what still matters.`,
      ),
    ]),
    transition: context.jira.backToReview,
  });
  // Since the issue last asked for a decision: what the holder read, and wrote, was written then.
  const since = Math.max(instant(issue.created), ...moves.filter((m) => m.to === statuses.waitingForReview).map((m) => instant(m.created)));

  // 2.
  const writers = lastWritersOf(issue.creatorAccountId, issue.changelog.map((e) => ({ created: e.created, authorAccountId: e.authorAccountId, fields: e.items.map((i) => i.field) })));
  const foreign = GUARDED_FIELDS.filter((field: GuardedField) => writers[field] !== productAccountId);
  if (foreign.length > 0) {
    return refuse(2, `The ${listOf(foreign)} of this issue ${foreign.length === 1 && foreign[0] !== "labels" ? "was" : "were"} last changed by someone other than the product, so the issue may not have shown what the Agent proposed.`, "The product writes it again: read the issue once more, then decide.");
  }
  const shown = shownCommit(issue.description);
  if (shown === null) return refuse(2, "The description no longer says which commit it shows.", "The product writes it again: read the issue once more, then decide.");
  const named = namedPdfs(issue.description);
  const meddled = issue.changelog.filter(
    (e) =>
      e.authorAccountId !== productAccountId &&
      instant(e.created) >= since &&
      e.items.some((i) => (GUARDED_FIELDS as readonly string[]).includes(i.field) || (i.field === "attachment" && (named.includes(i.toName ?? "") || named.includes(i.fromName ?? "")))),
  );
  if (meddled.length > 0) {
    return refuse(2, "Since this issue last asked for your decision, someone other than the product changed what it shows, so you may have read something the Agent did not propose.", "Read the issue once more, then decide.");
  }
  for (const name of named) {
    const files = issue.attachments.filter((a) => a.filename === name);
    if (files.length === 0) return refuse(2, `The PDF file ${name} that the description names is not attached.`, "The product attaches it again: read the issue once more, then decide.");
    if (files.some((a) => a.authorAccountId !== productAccountId)) {
      return refuse(2, `A PDF file named ${name} was attached by someone other than the product, so you may have read something the Agent did not propose.`, "The product removes it: read the issue once more, then decide.");
    }
  }

  // 3.
  const runLabel = `aidlc-run-${context.code}`;
  if (!issue.labels.includes(pullRequestLabel(pr.repository, pr.number)) || !issue.labels.includes(runLabel)) {
    return refuse(3, `This issue's labels do not name pull request ${pr.number} of the Run ${context.code}.`, "Tell the operator.");
  }
  if (pr.state !== "open") return refuse(3, `Pull request ${pr.number} is no longer open, so there is nothing to decide on.`, "Nothing more is needed from you.");
  if (pr.author !== context.appLogin || pr.headRepository !== pr.repository || workItemOfBranch(pr.headRef) === null) {
    return refuse(3, `Pull request ${pr.number} is not a proposal of an Agent, so a decision on it is not recorded from Jira.`, "Tell the operator.");
  }

  // 4.
  const role = context.owners.find((r) => context.roles[r]?.jira_account_ids.includes(move.authorAccountId));
  if (role === undefined) {
    return refuse(4, `${safe(move.authorName)} is not listed as a holder of a Role that owns what this pull request changes.`, "If that is wrong, tell the operator, who lists holders in the environment file.");
  }
  const proxyReviewer = context.roles[role]!.proxy_reviewer;
  if (proxyReviewer === null) return refuse(4, `The Role ${roleName(role)} has no Proxy reviewer to record a decision with.`, "Tell the operator.");

  // 5.
  if (move.to !== issue.statusId) return refuse(5, "The issue moved again before the decision could be read.", "Decide again.");

  // 6.
  if (!pr.headSha.startsWith(shown)) {
    return refuse(6, `You decided on commit ${shown}, but the proposal is now at commit ${pr.headSha.slice(0, 7)}.`, "The issue now shows the new version: read it and decide again.");
  }

  // 8. A comment someone else edited is not the holder's word: it is left out and counted.
  const theirs = issue.comments.filter((c) => c.authorAccountId === move.authorAccountId && instant(c.created) >= since).sort((a, b) => instant(a.created) - instant(b.created));
  const edited = theirs.filter((c) => c.updateAuthorAccountId !== move.authorAccountId).length;
  const comments = theirs.filter((c) => c.updateAuthorAccountId === move.authorAccountId).map((c) => commentText(c.body));
  const texts = comments.map((c) => c.text).filter((t) => t !== "");
  const media = comments.reduce((n, c) => n + c.media, 0);
  const approve = move.to === statuses.approved;
  if (!approve && texts.length === 0) return refuse(8, "Request changes needs a comment, written and last edited by you, that says what has to change.", "Write it, then use Request changes again.");

  const commit = pr.headSha.slice(0, 7);
  return {
    kind: "record",
    event: approve ? "APPROVE" : "REQUEST_CHANGES",
    role,
    proxyReviewer,
    commitId: pr.headSha,
    entry: move.id,
    body: reviewBody({ approve, who: move.authorName, role, key: issue.key, at: move.created, commit, texts, media, edited, entry: move.id }),
    confirmation: adfDocument([
      paragraph(
        `**Your decision was recorded on GitHub**: ${approve ? "approved" : "changes requested"} at commit \`${commit}\`, as a review by **${proxyReviewer}** for the ${roleName(role)}.` +
          (approve
            ? " The pull request is merged once every owner has approved, and this issue then moves to Merged."
            : " The Agent now revises the proposal, and this issue comes back to you in Waiting for review when it does."),
      ),
    ]),
  };
}

/** What `record` makes of GitHub's answer to the Proxy reviewer's review. */
export type ReviewAnswer = { kind: "recorded" } | { kind: "superseded"; why: string } | { kind: "failed" };

type SentReview = { event: "APPROVE" | "REQUEST_CHANGES"; commitId: string };

/** Whether GitHub refused an approval: only then does `record` read the pull request's head again. */
export function refusedApproval(review: SentReview, status: number): boolean {
  return review.event === "APPROVE" && status === 422;
}

/**
 * GitHub's answer to the review `record` sent at `commitId`. A refused approval is told by the
 * head read again (`null` when it was not read), never by the refusal's message, which is
 * undocumented: with a moved head it is "superseded", since the ruleset's stale dismissal refuses
 * an approval for a commit that is no longer the head, and the wake of that push asks the holder
 * again. GitHub accepts a Request changes on a superseded commit, so its refusal is a failure.
 */
export function reviewAnswer(review: SentReview, status: number, headAgain: string | null): ReviewAnswer {
  if (status === 200) return { kind: "recorded" };
  if (!refusedApproval(review, status) || headAgain === null || headAgain === review.commitId) return { kind: "failed" };
  return {
    kind: "superseded",
    why: `the proposal moved from ${review.commitId.slice(0, 7)} to ${headAgain.slice(0, 7)} while the decision was being recorded; the wake of that push asks the holder again`,
  };
}

/** The body of the Proxy reviewer's review: the record of a Jira decision (ADR-0014). */
export function reviewBody(decision: { approve: boolean; who: string; role: string; key: string; at: string; commit: string; texts: readonly string[]; media: number; edited: number; entry: string }): string {
  const lines = [
    `**${decision.approve ? "Approved" : "Changes requested"} in Jira** by ${safe(decision.who).replace(/</g, "&lt;")}, as **${roleName(decision.role)}**, on the Review issue \`${decision.key}\`, at ${utc(decision.at)}, for commit \`${decision.commit}\`.`,
  ];
  let room = QUOTE_LIMIT;
  const quoted: string[] = [];
  for (const text of decision.texts) {
    const clean = safe(text).replace(/</g, "&lt;");
    if (clean.length > room) {
      quoted.push(quote(`${clean.slice(0, Math.max(0, room))}…`), "(The rest of the comments is in Jira only: too long for a review.)");
      room = 0;
      break;
    }
    room -= clean.length;
    quoted.push(quote(clean));
  }
  if (quoted.length > 0) lines.push("", decision.texts.length === 1 ? "Their comment in Jira:" : "Their comments in Jira, oldest first:", "", quoted.join("\n\n"));
  else lines.push("", "No comment was written in Jira since the issue last asked for a decision.");
  if (decision.edited > 0) lines.push("", `${decision.edited === 1 ? "One comment" : `${decision.edited} comments`} of theirs, edited in Jira by someone else, ${decision.edited === 1 ? "is" : "are"} left out.`);
  if (decision.media > 0) lines.push("", `${decision.media === 1 ? "One picture or file" : `${decision.media} pictures or files`} in those comments ${decision.media === 1 ? "is" : "are"} left out: they are in Jira only.`);
  lines.push("", `<sub>Recorded by the Proxy reviewer from entry ${decision.entry} of the changelog of ${decision.key}.</sub>`, decisionMarker(decision.key, decision.entry));
  return lines.join("\n");
}

// The lookbehind starts a match only where an address can start, so a long word costs one pass.
const EMAIL = /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

/**
 * A text with every email address left out, since a review on a public repository never shows
 * one, and every `@` kept from mentioning anyone on GitHub: a word joiner follows it.
 */
function safe(text: string): string {
  return text.replace(EMAIL, "(an email address)").replace(/@(?=[A-Za-z0-9])/g, "@\u2060");
}

function quote(text: string): string {
  return text
    .split("\n")
    .map((line) => (line === "" ? ">" : `> ${line}`))
    .join("\n");
}

/** Jira's `2026-12-09T14:42:20.154+0100` as milliseconds. */
function instant(text: string): number {
  return Date.parse(text.replace(/([+-]\d{2})(\d{2})$/, "$1:$2"));
}

function utc(text: string): string {
  const ms = instant(text);
  return Number.isNaN(ms) ? text : `${new Date(ms).toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

