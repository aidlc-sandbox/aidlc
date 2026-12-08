// Revisions (spec, "Orchestration" and "Pull request body and comments"; ADR-0001, ADR-0011):
// the second half of the Gate loop. A "Request changes" review on a product pull request
// starts one Revision; the adapter runs the Work item's Agent again on the pull request's
// branch with what the owners wrote, pushes its commit and replies.
//
// Every fact is read from the pull request, never stored:
// - What a Revision answers is every review, line comment and comment newer than the Agent's
//   last commit, up to the moment the adapter started reading them. The adapter dates that
//   commit at that moment, by GitHub's clock, so the next Revision starts exactly where this
//   one stopped.
// - It runs the Agent only when a "Request changes" review is among them. Reviews that arrive
//   while a Revision runs wait for it (one queue per pull request) and are answered together
//   by the next one; a queued Revision that finds nothing newer ends without running the Agent.
// - Its number is one more than the agent App's reply comments. At `revision_limit` no Agent
//   runs, and each new "Request changes" review is answered once with the "Work item stopped"
//   comment (work-item-stopped.ts), whose cause is the limit.
// - Only the text of people who own part of the pull request reaches the Agent: the operator,
//   the Proxy reviewers of its owning Roles and the members of their teams. The rest is counted
//   and left out, since a public repository lets anyone comment.
// - Only a pull request whose branch is in the repository itself is a Work item: a fork can
//   name its branch like one.

import { branchOf, workItemOf, type WorkItem } from "./agent-work.ts";
import { OPERATOR } from "./ownership.ts";
import { listOf, REVIEW_INSTRUCTIONS_START, roleName, unresolveLinks } from "./pull-request-body.ts";
import type { StubEvent } from "./stub-dispatches.ts";
import { workItemStopped } from "./work-item-stopped.ts";

/** The Work item a Work item branch names, or null for any other branch. */
export function workItemOfBranch(ref: string): WorkItem | null {
  const match = ref.match(/^aidlc\/([a-z-]+)\/([^/]+)$/);
  if (!match) return null;
  try {
    const item = workItemOf(match[1]!, match[2]!);
    return branchOf(item) === ref ? item : null;
  } catch {
    return null;
  }
}

/** What the reusable workflow's guard starts for a stub's event: a Revision, or nothing. */
export function revisionToStart(
  event: Pick<StubEvent, "name" | "action" | "pullRequest" | "repository"> & { reviewState: string | null; headRepository: string | null },
): { item: WorkItem; pullRequest: number } | null {
  if (event.name !== "pull_request_review" || event.action !== "submitted") return null;
  if (event.reviewState?.toLowerCase() !== "changes_requested" || !event.pullRequest) return null;
  if (event.headRepository !== event.repository) return null;
  const item = workItemOfBranch(event.pullRequest.headRef);
  return item ? { item, pullRequest: event.pullRequest.number } : null;
}

/**
 * The logins the adapter's jobs admit: the operator always, and the Proxy reviewers only for a
 * review, since a Jira decision reaches a pull request only as a Proxy reviewer's review.
 */
export function admittedActors(operator: string, proxyReviewers: Readonly<Record<string, string>>, eventName: string): string[] {
  return [...new Set([operator, ...(eventName === "pull_request_review" ? Object.values(proxyReviewers) : [])])];
}

export type ReviewState = "CHANGES_REQUESTED" | "COMMENTED" | "APPROVED" | "DISMISSED" | "PENDING";

/** What the adapter read from the pull request, shaped like GitHub's answers. */
export type RevisionSnapshot = {
  /** `headRepository`: `owner/name` of the repository its branch is in. */
  pullRequest: { number: number; state: string; headRef: string; headRepository: string; headSha: string; title: string; body: string; url: string };
  /** The pull request's commits, oldest first. */
  commits: ReadonlyArray<{ sha: string; authorLogin: string | null; committedAt: string }>;
  reviews: ReadonlyArray<{ id: number; login: string; userType: string; state: ReviewState; body: string; submittedAt: string; url: string }>;
  /** Line comments; a reply names the comment it answers. */
  lineComments: ReadonlyArray<{ id: number; reviewId: number | null; login: string; userType: string; path: string; line: number | null; body: string; createdAt: string; inReplyTo: number | null }>;
  /** Comments outside a review, the agent App's replies among them. */
  comments: ReadonlyArray<{ id: number; login: string; userType: string; body: string; createdAt: string; url: string }>;
  /** When the adapter started reading the above, by GitHub's clock: anything later is left to the next Revision. */
  readAt: string;
};

export type RevisionContext = {
  item: WorkItem;
  /** `owner/name` of the repository the pull request is in. */
  repository: string;
  /** The agent App's bot login, `<slug>[bot]`. */
  appLogin: string;
  operator: string;
  /** The owning Roles of the pull request's files, in the order of the Approval matrix. */
  owners: readonly string[];
  /** Per Role decided in Jira: its Proxy reviewer. */
  proxyReviewers: Readonly<Record<string, string>>;
  /** Per login that wrote anything: the owning Roles whose team it is a member of. */
  memberships: Readonly<Record<string, readonly string[]>>;
  limit: number;
  /** The run reading the pull request and the product SHA it runs, for the limit's comment. */
  run: { url: string; attempt: number };
  productSha: string;
};

/** A review the Revision answers, with its id for the Agent (`R1`, `R2`, ...). */
export type AnsweredReview = {
  ref: string;
  id: number;
  login: string;
  /** The Roles it was given as: owning Roles, or `operator`. */
  roles: string[];
  state: ReviewState;
  body: string;
  submittedAt: string;
  url: string;
  lineComments: Array<{ path: string; line: number | null; body: string; reply: boolean }>;
};

export type RevisionPlan =
  | { kind: "refused"; reason: string }
  | { kind: "nothing-to-answer"; reason: string }
  | { kind: "limit"; count: number; answers: Array<{ reviewId: number; body: string }> }
  | {
      kind: "revise";
      number: number;
      reviews: AnsweredReview[];
      comments: Array<{ login: string; roles: string[]; body: string; createdAt: string; url: string }>;
      leftOut: number;
      lastCommit: string | null;
    };

const REVISION_MARKER = /<!-- aidlc:revision (\d+) -->/;
const LIMIT_MARKER = /<!-- aidlc:revision-limit review=(\d+) -->/g;

export function revisionMarker(number: number): string {
  return `<!-- aidlc:revision ${number} -->`;
}

/** The Revisions made so far: the agent App's reply comments. */
export function revisionsMade(snapshot: { comments: ReadonlyArray<{ login: string; body: string }> }, appLogin: string): number {
  return snapshot.comments.filter((c) => c.login === appLogin && REVISION_MARKER.test(c.body)).length;
}

/** The Roles a login acts as on this pull request; empty when it owns no part of it. */
export function rolesOf(login: string, context: Pick<RevisionContext, "operator" | "owners" | "proxyReviewers" | "memberships">): string[] {
  const asProxy = context.owners.filter((role) => context.proxyReviewers[role] === login);
  if (asProxy.length > 0) return asProxy;
  const asMember = context.owners.filter((role) => context.memberships[login]?.includes(role));
  if (asMember.length > 0) return asMember;
  return login === context.operator ? [OPERATOR] : [];
}

export function revisionPlan(snapshot: RevisionSnapshot, context: RevisionContext): RevisionPlan {
  const pr = snapshot.pullRequest;
  const branch = branchOf(context.item);
  if (pr.state !== "open") return { kind: "refused", reason: `pull request #${pr.number} is ${pr.state}` };
  if (pr.headRef !== branch) return { kind: "refused", reason: `pull request #${pr.number} is on \`${pr.headRef}\`, not on the Work item's branch \`${branch}\`` };
  if (pr.headRepository !== context.repository) return { kind: "refused", reason: `pull request #${pr.number} comes from \`${pr.headRepository}\`, not from \`${context.repository}\`` };

  const last = snapshot.commits.findLast((c) => c.authorLogin === context.appLogin) ?? null;
  const cutoff = last?.committedAt ?? null;
  // After the Agent's last commit, and no later than the moment of reading: what came in while
  // the lists were being read is left whole to the next Revision.
  const inWindow = (time: string): boolean => (cutoff === null || Date.parse(time) > Date.parse(cutoff)) && Date.parse(time) <= Date.parse(snapshot.readAt);
  const person = (userType: string, login: string): boolean => userType !== "Bot" && login !== context.appLogin;

  let leftOut = 0;

  const reviews: AnsweredReview[] = [];
  const answeredIds = new Set<number>();
  for (const review of snapshot.reviews) {
    if (!person(review.userType, review.login) || review.state === "PENDING" || !inWindow(review.submittedAt)) continue;
    const lineComments = snapshot.lineComments
      .filter((c) => c.reviewId === review.id && person(c.userType, c.login))
      .map((c) => ({ path: c.path, line: c.line, body: c.body.trim(), reply: c.inReplyTo !== null }));
    if (review.body.trim() === "" && lineComments.length === 0) continue;
    const roles = rolesOf(review.login, context);
    if (roles.length === 0) {
      leftOut += 1 + lineComments.length;
      continue;
    }
    answeredIds.add(review.id);
    reviews.push({ ref: "", id: review.id, login: review.login, roles, state: review.state, body: review.body.trim(), submittedAt: review.submittedAt, url: review.url, lineComments });
  }
  reviews.forEach((review, i) => (review.ref = `R${i + 1}`));

  const comments: Extract<RevisionPlan, { kind: "revise" }>["comments"] = [];
  for (const comment of snapshot.comments) {
    if (!person(comment.userType, comment.login) || !inWindow(comment.createdAt) || comment.body.trim() === "") continue;
    const roles = rolesOf(comment.login, context);
    if (roles.length === 0) leftOut += 1;
    else comments.push({ login: comment.login, roles, body: comment.body.trim(), createdAt: comment.createdAt, url: comment.url });
  }
  // A line comment whose review is older than the last commit, such as a late reply in a thread.
  for (const c of snapshot.lineComments) {
    if (!person(c.userType, c.login) || !inWindow(c.createdAt) || (c.reviewId !== null && answeredIds.has(c.reviewId))) continue;
    if (snapshot.reviews.some((r) => r.id === c.reviewId && inWindow(r.submittedAt))) continue;
    const roles = rolesOf(c.login, context);
    if (roles.length === 0) leftOut += 1;
    else comments.push({ login: c.login, roles, body: `On \`${c.path}\`${c.line === null ? "" : ` line ${c.line}`}: ${c.body.trim()}`, createdAt: c.createdAt, url: pr.url });
  }

  const requests = reviews.filter((r) => r.state === "CHANGES_REQUESTED");
  if (requests.length === 0) {
    return {
      kind: "nothing-to-answer",
      reason:
        cutoff === null
          ? "no review by an owner requests changes"
          : `no review by an owner requests changes after the Agent's last commit \`${last!.sha.slice(0, 7)}\``,
    };
  }

  const count = revisionsMade(snapshot, context.appLogin);
  if (count >= context.limit) {
    const answered = new Set(snapshot.comments.filter((c) => c.login === context.appLogin).flatMap((c) => [...c.body.matchAll(LIMIT_MARKER)].map((m) => Number(m[1]))));
    return {
      kind: "limit",
      count,
      answers: requests
        .filter((r) => !answered.has(r.id))
        .map((r) => ({ reviewId: r.id, body: limitAnswer({ review: r, count, limit: context.limit, branch, repository: context.repository, pullRequest: pr.number, run: context.run, productSha: context.productSha }) })),
    };
  }

  return { kind: "revise", number: count + 1, reviews, comments, leftOut, lastCommit: last?.sha ?? null };
}

/** "@login as Product Manager and Functional Expert". */
export function reviewerName(login: string, roles: readonly string[]): string {
  return `@${login} as ${listOf(roles.map(roleName))}`;
}

/**
 * The answer to a "Request changes" review once the Work item has had `revision_limit` Revisions:
 * the "Work item stopped" comment, whose ways on leave out the re-run, which would stop the same way.
 */
export function limitAnswer(input: {
  review: Pick<AnsweredReview, "id" | "login" | "roles" | "url">;
  count: number;
  limit: number;
  branch: string;
  repository: string;
  pullRequest: number;
  run: { url: string; attempt: number };
  productSha: string;
}): string {
  return workItemStopped({
    repository: input.repository,
    branch: input.branch,
    pullRequest: input.pullRequest,
    cause: `it has had ${input.count} of ${input.limit} Revisions (\`revision_limit\`), so no Agent runs for it: the [review](${input.review.url}) of \`${input.review.login}\` as ${listOf(input.review.roles.map(roleName))} is not answered`,
    rerun: false,
    run: input.run,
    productSha: input.productSha,
    markers: [`<!-- aidlc:revision-limit review=${input.review.id} -->`],
  });
}

/** `review.md`: what the Agent answers, by review, with the reviewers' own words quoted. */
export function reviewInput(plan: Extract<RevisionPlan, { kind: "revise" }>, context: { limit: number; pullRequest: number; branch: string }): string {
  const lines = [
    `# Revision ${plan.number} of ${context.limit}: what the owners wrote`,
    "",
    `Pull request #${context.pullRequest} on \`${context.branch}\`${plan.lastCommit ? `, after your last commit \`${plan.lastCommit.slice(0, 7)}\`` : ""}. Answer every review below in the reply file, under its id. Each review is quoted as its author wrote it.`,
  ];
  for (const review of plan.reviews) {
    lines.push("", `## ${review.ref} · ${reviewerName(review.login, review.roles)} · ${STATE_NAMES[review.state]} · ${time(review.submittedAt)}`, "");
    lines.push(review.body === "" ? "(no text: see its line comments)" : quote(review.body));
    if (review.lineComments.length > 0) {
      lines.push("", "Line comments:", "");
      for (const c of review.lineComments) {
        lines.push(`- \`${c.path}\`${c.line === null ? " (a line no longer in the file)" : ` line ${c.line}`}${c.reply ? ", replying in a thread" : ""}:`, "", indent(quote(c.body)), "");
      }
    }
  }
  if (plan.comments.length > 0) {
    lines.push("", "## Comments outside a review", "", "They start nothing on their own. Take them into account where they bear on a review.", "");
    for (const c of plan.comments) lines.push(`- ${reviewerName(c.login, c.roles)}, ${time(c.createdAt)}:`, "", indent(quote(c.body)), "");
  }
  if (plan.leftOut > 0) {
    lines.push("", `${plan.leftOut} ${plan.leftOut === 1 ? "comment was" : "comments were"} left out: written by people who own no part of this pull request.`);
  }
  return `${lines.join("\n").trimEnd()}\n`;
}

/** The Agent's reply file, read by section: one per review id, "Not changed", "Open questions left". */
export function readAgentReply(text: string): { byReview: Record<string, string>; notChanged: string | null; openQuestionsLeft: string | null } {
  const sections: Record<string, string[]> = {};
  let current: string | null = null;
  for (const line of text.replace(/\r\n/g, "\n").split("\n")) {
    const heading = line.match(/^## (.+?)\s*$/);
    if (heading) {
      current = heading[1]!.trim();
      sections[current] = [];
    } else if (current !== null) sections[current]!.push(line);
  }
  const body = (name: string): string | null => {
    const key = Object.keys(sections).find((k) => k.toLowerCase() === name.toLowerCase());
    const value = key === undefined ? "" : sections[key]!.join("\n").trim();
    return value === "" ? null : value;
  };
  const byReview: Record<string, string> = {};
  for (const key of Object.keys(sections)) {
    const ref = key.match(/^(R\d+)\b/)?.[1];
    const value = body(key);
    if (ref && value !== null) byReview[ref] = value;
  }
  return { byReview, notChanged: body("Not changed"), openQuestionsLeft: body("Open questions left") };
}

/** The reply comment of a Revision (spec, "Pull request body and comments"). */
export function revisionReply(input: {
  number: number;
  limit: number;
  reviews: readonly AnsweredReview[];
  reply: ReturnType<typeof readAgentReply>;
  /** The owning Roles, who decide again. */
  owners: readonly string[];
  commit: string;
  productSha: string;
  /** The Revision's Agent record, collapsed. */
  record: string;
  /** Resolves the Agent's `blob:` and `diff:` links. */
  links: (text: string) => string;
}): string {
  const requests = input.reviews.filter((r) => r.state === "CHANGES_REQUESTED");
  // A reviewer who requested changes twice is named once.
  const whose = [...new Set(requests.map((r) => reviewerName(r.login, r.roles)))];
  const lines = [`### Revision ${input.number} of ${input.limit} · for the review${requests.length === 1 ? "" : "s"} of ${listOf(whose)}`];
  for (const review of input.reviews) {
    lines.push("", `#### ${reviewerName(review.login, review.roles)} · [${STATE_NAMES[review.state]}](${review.url})`, "");
    lines.push(input.reply.byReview[review.ref] ? input.links(input.reply.byReview[review.ref]!) : "_The Agent wrote no table for this review: read the commit._");
  }
  lines.push(
    "",
    labelled("Not changed", input.links(input.reply.notChanged ?? "not reported by the Agent.")),
    "",
    labelled("Open questions left", input.links(input.reply.openQuestionsLeft ?? "not reported by the Agent.")),
    "",
    `**Approvals:** this commit dismissed earlier approvals. ${listOf(input.owners.map(roleName))} decide again on \`${input.commit.slice(0, 7)}\`, and the pull request body now shows the current state. A request for changes stays until its reviewer approves.`,
    "",
    input.record,
    "",
    `<sub>Northwind AI-SDLC · Revision ${input.number} at <code>${input.commit.slice(0, 7)}</code> · product <code>${input.productSha.slice(0, 7)}</code></sub>`,
    revisionMarker(input.number),
  );
  return `${lines.join("\n")}\n`;
}

/**
 * The part of a pull request body the Agent wrote, with the pull request's title as its first
 * line: what a Revision's Agent updates. The adapter's head line, callout, collapsed sections
 * and footer are left out; they are written again when the Revision publishes. Its links go
 * back to `blob:` and `diff:`, to be resolved to the Revision's commit.
 */
export function agentPartOfBody(body: string, title: string, links: { server: string; repository: string; paths: readonly string[] }): string {
  const text = body.replace(/\r\n/g, "\n");
  const start = text.search(/^## /m);
  const end = text.indexOf(REVIEW_INSTRUCTIONS_START);
  const middle = start < 0 ? "" : text.slice(start, end < 0 ? undefined : end).trim();
  return `# ${title}\n\n${unresolveLinks(middle, links, links.paths)}\n`;
}

/** The paths of a pull request's files, a renamed file under both its names. */
export function pathsOfFiles(files: ReadonlyArray<{ filename: string; previous_filename?: string }>): string[] {
  return files.flatMap((f) => (f.previous_filename ? [f.filename, f.previous_filename] : [f.filename]));
}

/** A Revision's reviews and comments as inputs of its Agent record, each with its author. */
export function revisionRecordInputs(reviews: ReadonlyArray<Pick<AnsweredReview, "ref" | "login" | "lineComments">>, comments: ReadonlyArray<{ login: string }>): Array<{ input: string; login: string }> {
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  return [
    ...reviews.map((r) => ({ input: `review ${r.ref}${r.lineComments.length > 0 ? ` and its ${plural(r.lineComments.length, "line comment")}` : ""}`, login: r.login })),
    ...[...new Set(comments.map((c) => c.login))].map((login) => ({ input: `${plural(comments.filter((c) => c.login === login).length, "comment")} outside a review`, login })),
  ];
}

const STATE_NAMES: Record<ReviewState, string> = {
  CHANGES_REQUESTED: "Request changes",
  COMMENTED: "Comment",
  APPROVED: "Approve",
  DISMISSED: "Dismissed",
  PENDING: "Pending",
};

function quote(text: string): string {
  return text.split("\n").map((line) => (line === "" ? ">" : `> ${line}`)).join("\n");
}

function indent(text: string): string {
  return text.split("\n").map((line) => `  ${line}`).join("\n");
}

/** `**Label:** text` on one line, or the label above the text when the text spans lines. */
function labelled(label: string, text: string): string {
  const trimmed = text.trim();
  return trimmed.includes("\n") ? `**${label}:**\n\n${trimmed}` : `**${label}:** ${trimmed}`;
}

function time(iso: string): string {
  return `${iso.slice(0, 16).replace("T", " ")} UTC`;
}
