// The body of a product pull request (spec, "Pull request body and comments"). The Agent writes
// the part only it can write, following the Product instruction file and its Skill's template:
// a title, the Open questions, what each owning Role checks and what is proposed. The adapter
// wraps it with what it knows and the Agent does not: the head line (Stage, subject, Agent,
// owning Roles), the status callout, how a review reaches the Agent, the Agent record and the
// footer. In order:
//
//   1. head line          adapter
//   2. status callout     adapter, only when there are Gaps or Open questions, and a second one
//                         when a Gap heading names no Artifact the workflow can amend
//   3. Open questions     Agent, Gaps first under fixed headings (gaps.ts)
//   4. what each owner checks, 5. what is proposed      Agent
//      an Amendment's reach: the pull requests it answers and what cites the Artifact   adapter
//   6. collapsed: how your review reaches the Agent, the Agent record      adapter
//   7. footer: branch, the proposal's commit, product SHA                  adapter
//
// The Agent links a file of its change as `blob:<path>` and a line as `diff:<path>#L<n>`, since it
// cannot know the commit or the pull request; the adapter turns them into URLs.

import { createHash } from "node:crypto";
import type { AgentRecord, UtilizationWindow } from "./agent-record.ts";
import type { GhAwRecord } from "./gh-aw-record.ts";
import { answersMarker, refName, withoutAnswersMarkers, type PullRequestRef } from "./gaps.ts";

/**
 * What the Agent wrote, read for the adapter: its title apart, and its questions counted. A
 * question a Revision answered keeps its heading and carries a `**Decided** by ...` line: it is
 * counted as decided, not as open. A Gap a merged Amendment answered carries an `**Answered** by
 * ...` line, and is no longer counted.
 */
export type AgentBody = { title: string | null; text: string; gaps: number; openQuestions: number; decided: number };

const OPEN_QUESTIONS = "## Open questions";
// The fixed headings the workflow parses: `### Gap upstream · ...` and `### Q<n> · ...`.
const GAP_HEADING = /^### Gap upstream\b/;
const QUESTION_HEADING = /^### Q\d+\b/;
const DECIDED = /^\*\*Decided\*\*/;
const ANSWERED = /^\*\*Answered\*\*/;

/** The Agent's body file: its title, its text without any answers marker, and its counts. */
export function readAgentBody(text: string): AgentBody {
  const lines = withoutAnswersMarkers(text).replace(/\r\n/g, "\n").split("\n");
  const first = lines.findIndex((line) => line.trim() !== "");
  let title: string | null = null;
  if (first >= 0 && /^# \S/.test(lines[first]!)) {
    title = lines[first]!.slice(2).trim();
    lines.splice(0, first + 1);
  }
  let gaps = 0;
  let questions = 0;
  let decided = 0;
  let inQuestions = false;
  let inQuestion = false;
  let questionDecided = false;
  let inGap = false;
  let fence: string | null = null;
  for (const line of lines) {
    const marker = line.match(/^(```|~~~)/)?.[1];
    if (marker && (fence === null || fence === marker)) fence = fence === null ? marker : null;
    if (fence !== null || marker) continue;
    if (/^#{1,3} /.test(line)) {
      inQuestion = false;
      inGap = false;
    }
    if (/^## /.test(line)) inQuestions = line.trim() === OPEN_QUESTIONS;
    else if (inQuestions && GAP_HEADING.test(line)) {
      gaps += 1;
      inGap = true;
    } else if (inGap && ANSWERED.test(line.trim())) {
      gaps -= 1;
      inGap = false;
    } else if (inQuestions && QUESTION_HEADING.test(line)) {
      questions += 1;
      inQuestion = true;
      questionDecided = false;
    } else if (inQuestion && !questionDecided && DECIDED.test(line.trim())) {
      questionDecided = true;
      decided += 1;
    }
  }
  return { title, text: lines.join("\n").trim(), gaps, openQuestions: questions - decided, decided };
}

export type LinkTarget = {
  /** The server, `https://github.com` in the sandbox. */
  server: string;
  /** `owner/name` of the repository the pull request is in. */
  repository: string;
  /** The proposal's commit. */
  commit: string;
  /** The pull request's number once it exists; before that, lines link the file at the commit. */
  pullRequest: number | null;
};

/**
 * `blob:<path>[#L<n>]` and `diff:<path>#L<n>` link targets become URLs; nothing else changes. An
 * image, `![text](blob:<path>)`, links the file's raw bytes, so that the body shows it.
 */
export function resolveLinks(text: string, target: LinkTarget): string {
  const base = `${target.server}/${target.repository}`;
  return text.replace(/(!?\[[^\]\n]*)?\]\((blob|diff):([^)\s#]+)(?:#L(\d+))?\)/g, (whole, label: string | undefined = "", scheme: string, path: string, line: string | undefined) => {
    if (!isRelativePath(path)) return whole;
    if (label.startsWith("!")) return scheme === "blob" && line === undefined ? `${label}](${base}/blob/${target.commit}/${path}?raw=true)` : whole;
    if (scheme === "diff" && line !== undefined && target.pullRequest !== null) {
      const anchor = createHash("sha256").update(path).digest("hex");
      return `${label}](${base}/pull/${target.pullRequest}/files#diff-${anchor}R${line})`;
    }
    return `${label}](${base}/blob/${target.commit}/${path}${line === undefined ? "" : `#L${line}`})`;
  });
}

/**
 * The reverse of `resolveLinks`, for a body a Revision's Agent updates: links to a file of the
 * repository at any commit, and to a line in the pull request's Files tab, become `blob:` and
 * `diff:` again, so that they are resolved to the Revision's commit. A Files-tab anchor is
 * found among `paths`, the pull request's files; any other link stays as it is.
 */
export function unresolveLinks(text: string, target: Pick<LinkTarget, "server" | "repository">, paths: readonly string[]): string {
  const base = escapeRegExp(`${target.server}/${target.repository}`);
  const anchors = new Map(paths.map((path) => [createHash("sha256").update(path).digest("hex"), path]));
  return text
    .replace(new RegExp(`\\]\\(${base}/blob/[0-9a-f]{7,40}/([^)\\s#?]+)(?:\\?raw=true)?(#L\\d+)?\\)`, "g"), (_whole, path: string, line: string | undefined) => `](blob:${path}${line ?? ""})`)
    .replace(new RegExp(`\\]\\(${base}/pull/\\d+/files#diff-([0-9a-f]{64})R(\\d+)\\)`, "g"), (whole, anchor: string, line: string) => {
      const path = anchors.get(anchor);
      return path === undefined ? whole : `](diff:${path}#L${line})`;
    });
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** How a Role is named to people. */
export function roleName(role: string): string {
  const names: Record<string, string> = {
    architect: "Architect",
    security: "Security",
    devops: "DevOps",
    "product-manager": "Product Manager",
    "functional-expert": "Functional Expert",
    "ui-ux": "UI/UX",
    "tech-lead": "Tech Lead",
    "product-steward": "Product steward",
    operator: "the operator",
  };
  return names[role] ?? role.split("-").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
}

export type HeadLine = {
  /** The Stage, as people name it: Planning, Architecture, ... */
  stage: string;
  /** The subject, already formatted: Run `DEP`, epic `DEP-E01`, ... */
  subject: string;
  agent: string;
  /** The owning Roles of the change, in the order of the Approval matrix. */
  owners: readonly string[];
  /** Per owning Role with a holder who decides in Jira: the Proxy reviewer they appear as. */
  proxyReviewers: Readonly<Record<string, string>>;
};

/** Per Role whose holders decide in Jira: the Proxy reviewer whose review records their decision. */
export function proxyReviewersOf(roles: Readonly<Record<string, { jira_account_ids: readonly string[]; proxy_reviewer: string | null }>>): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [name, role] of Object.entries(roles)) {
    if (role.jira_account_ids.length > 0 && role.proxy_reviewer !== null) result[name] = role.proxy_reviewer;
  }
  return result;
}

export function headLine(head: HeadLine): string {
  const owners = head.owners.map((role) => {
    const proxy = head.proxyReviewers[role];
    return proxy ? `**${roleName(role)}**, who decides in Jira and appears here as **${proxy}**` : `**${roleName(role)}**`;
  });
  const who = owners.length === 0 ? "" : ` · owner${owners.length > 1 ? "s" : ""} ${listOf(owners)}`;
  return `**${head.stage}** · ${head.subject} · by the \`${head.agent}\` Agent${who}`;
}

/**
 * The status callout: `WARNING` while a Gap or an Open question is left, `NOTE` once every Open
 * question is decided, none when there never was one.
 */
export function statusCallout(body: Pick<AgentBody, "gaps" | "openQuestions" | "decided">): string | null {
  const parts = [
    body.gaps > 0 ? `${body.gaps} ${body.gaps === 1 ? "Gap" : "Gaps"} upstream` : null,
    body.openQuestions > 0 ? `${body.openQuestions} Open ${body.openQuestions === 1 ? "question" : "questions"}` : null,
  ].filter((part): part is string => part !== null);
  if (parts.length === 0) {
    if (body.decided === 0) return null;
    return [
      "> [!NOTE]",
      `> **${body.decided === 1 ? "The Open question is" : `All ${body.decided} Open questions are`} decided.** Each says who decided it; the Revisions' replies keep the history. **Approve** when nothing is left to change.`,
    ].join("\n");
  }
  return [
    "> [!WARNING]",
    `> **${parts.join(" and ")}.** The Agent could not decide these alone. Answer each with a line comment on its line, then submit **Request changes** to have your answers applied, or **Approve** to accept what was assumed.`,
  ].join("\n");
}

/** Where the adapter's part of an Amendment's body starts after the Agent's. */
export const AMENDMENT_REACH_START = "## What this Amendment answers and reaches";

/** An Amendment's reach, computed by script: the pull requests it answers and what cites the Artifact. */
export type AmendmentReach = {
  /** The amended Artifact, as people name it. */
  artifact: string;
  answers: ReadonlyArray<PullRequestRef & { title: string; url: string }>;
  /** The approved Artifacts that cite it, with their paths in the Delivery repository. */
  approved: ReadonlyArray<{ path: string; id: string }>;
  open: ReadonlyArray<PullRequestRef & { title: string; url: string }>;
};

export function amendmentReach(reach: AmendmentReach): string {
  const pull = (p: AmendmentReach["answers"][number]) => `- [${refName(p)}](${p.url}) ${cell(p.title)}`;
  return [
    AMENDMENT_REACH_START,
    "",
    `**It answers the Gaps on the ${reach.artifact}** reported by:`,
    "",
    ...reach.answers.map(pull),
    "",
    "Merging it starts a Revision of each of them that is still open. Closing it refuses the correction: each assumption their Gaps state then stands, and the Gaps count as answered.",
    "",
    `**Approved Artifacts that cite the ${reach.artifact}**, listed by script and not redone:`,
    "",
    ...(reach.approved.length === 0 ? ["None."] : reach.approved.map((a) => `- [\`${a.id}\`](blob:${a.path})`)),
    "",
    "**Open pull requests that cite it**, which wait for their reviewers:",
    "",
    ...(reach.open.length === 0 ? ["None."] : reach.open.map(pull)),
    "",
    answersMarker(reach.answers),
  ].join("\n");
}

/** Where the adapter's part of the body starts again after the Agent's. */
export const REVIEW_INSTRUCTIONS_START = "<details><summary><b>How your review reaches the Agent</b></summary>";
/** The same in a published body: gh-aw writes a body it rewrites again from what it parsed, with `<details>` and `<summary>` on two lines. */
export const REVIEW_INSTRUCTIONS_PATTERN = /<details>\s*<summary><b>How your review reaches the Agent<\/b><\/summary>/;

export const REVIEW_INSTRUCTIONS = [
  REVIEW_INSTRUCTIONS_START,
  "",
  "- **Request changes** with at least one line of text starts one Revision. The Agent reads every review, line comment and comment newer than its last commit.",
  "- One point per comment, on the line it is about. Say what you want, not only what is wrong.",
  "- **Approve** when nothing is left to change. An Open question you do not answer stays as assumed.",
  "- A **Comment** review, or a comment outside a review, starts nothing. The next Revision reads it.",
  "- Each Revision replies with a comment that says what changed. Its commit dismisses earlier approvals.",
  "</details>",
].join("\n");

/** What the adapter knows about an execution besides its transcript. */
export type RecordContext = {
  agent: string;
  /** URL of the Agent definition at the product SHA. */
  definitionUrl: string;
  productRepository: string;
  productSha: string;
  cliVersion: string;
  effort: string;
  maxTurns: number;
  /** ISO time the Agent started. */
  startedAt: string;
  inputs: ReadonlyArray<{ input: string; origin: string }>;
  transcript: { artifact: string; runUrl: string; retentionDays: number };
  /** What the collapsed summary calls the record; "Agent record" by default. */
  label?: string;
};

export function agentRecordSection(record: AgentRecord, context: RecordContext): string {
  const model = record.model ?? "not reported";
  const summary = [
    `<code>${context.agent}</code>`,
    shortModel(record.model),
    record.durationMs === null ? null : minutes(record.durationMs),
    record.turns === null ? null : `${record.turns} ${record.turns === 1 ? "turn" : "turns"}`,
    `${record.permissionDenials.length} ${record.permissionDenials.length === 1 ? "denial" : "denials"}`,
  ].filter((part): part is string => part !== null);
  const tokens = record.tokens;
  const rows: Array<[string, string]> = [
    ["Agent", `\`${context.agent}\`, defined in [\`product/agents/${context.agent}.md\`](${context.definitionUrl})`],
    ["Product", `\`${context.productRepository}@${short(context.productSha)}\``],
    ["Runtime", `Claude Code CLI ${context.cliVersion}, Claude Code adapter`],
    ["Model", `\`${model}\`, effort \`${context.effort}\``],
    [
      "Ran",
      [
        `${context.startedAt.slice(0, 16).replace("T", " ")} UTC`,
        record.durationMs === null ? "duration not reported" : duration(record.durationMs),
        `${record.turns ?? "?"} of ${context.maxTurns} turns`,
        `ended \`${record.outcome ?? "without a result"}\``,
      ].join(", "),
    ],
    [
      "Tokens",
      tokens === null
        ? "not reported"
        : `${thousands(tokens.input + tokens.cacheRead + tokens.cacheCreation)} in (${thousands(tokens.cacheRead)} from cache), ${thousands(tokens.output)} out`,
    ],
    ["Subscription", `five-hour window ${utilization(record.utilization.fiveHour)}; seven-day window ${utilization(record.utilization.sevenDay)}`],
    [
      "Denied",
      record.permissionDenials.length === 0
        ? "none"
        : record.permissionDenials.map((denial) => `\`${cell(`${denial.tool}(${truncate(denial.input, 80)})`).replaceAll("`", "'")}\``).join("<br>"),
    ],
    ["Transcript", `artifact \`${context.transcript.artifact}\` of [the run](${context.transcript.runUrl}), kept ${context.transcript.retentionDays} days`],
  ];
  return recordTable(context.label, summary.join(" · "), rows, context.inputs);
}

/** What the gh-aw adapter knows before the Agent runs: its record holds that and a link to the run (ADR-0013). */
export type PreRunRecordContext = Omit<RecordContext, "cliVersion" | "transcript"> & {
  /** `gh-aw v1.2.2, engine claude (Claude Code CLI 2.1.337)`: the Runtime as the environment file pins it. */
  runtime: string;
  /** The model alias the definition names; the engine resolves it. */
  model: string;
  runUrl: string;
};

/** The Agent record on gh-aw: no transcript reaches the adapter, so the run's own logs say how it ran. */
export function preRunRecordSection(context: PreRunRecordContext): string {
  const rows: Array<[string, string]> = [
    ["Agent", `\`${context.agent}\`, defined in [\`product/agents/${context.agent}.md\`](${context.definitionUrl})`],
    ["Product", `\`${context.productRepository}@${short(context.productSha)}\``],
    ["Runtime", `${context.runtime}, gh-aw adapter`],
    ["Model", `\`${context.model}\`, effort \`${context.effort}\``],
    ["Ran", `from ${context.startedAt.slice(0, 16).replace("T", " ")} UTC, at most ${context.maxTurns} turns`],
    ["How it ran", `turns, tokens, denials and the transcript are in [the run](${context.runUrl}): \`gh aw audit\` with its id`],
  ];
  return recordTable(context.label, `<code>${context.agent}</code> · ${shortModel(context.model) ?? context.model} · ${BEFORE_THE_RUN}`, rows, context.inputs);
}

/** What the gh-aw adapter's record job knows: the context written before the run, and where the transcript is. */
export type GhAwRecordContext = PreRunRecordContext & {
  /** gh-aw's `<prefix>agent` artifact of the run, which holds the engine's transcript. */
  transcript: { artifact: string; retentionDays: number };
};

/**
 * The Agent record on gh-aw, measured from the run's artifacts (gh-aw-record.ts): the rows of the
 * Claude Code adapter's, which the run report reads alike, with the cost in AI credits in place
 * of the subscription's windows, the firewall's denials among the refusals, and what could not
 * be read.
 */
export function ghAwRecordSection(record: GhAwRecord, context: GhAwRecordContext): string {
  const firewall = (record.firewallDenials ?? []).map((d) => `firewall(${d.domain}, ${d.requests} ${d.requests === 1 ? "request" : "requests"})`);
  const denials = [...record.permissionDenials.map((d) => `${d.tool}(${truncate(d.input, 80)})`), ...firewall];
  const summary = [
    `<code>${context.agent}</code>`,
    shortModel(record.model ?? context.model),
    record.durationMs === null ? null : minutes(record.durationMs),
    record.turns === null ? null : `${record.turns} ${record.turns === 1 ? "turn" : "turns"}`,
    `${denials.length} ${denials.length === 1 ? "denial" : "denials"}`,
  ].filter((part): part is string => part !== null);
  const tokens = record.tokens;
  const detection = record.detection === "did not run" ? "; threat detection did not run" : record.detection === null ? "; threat detection not reported" : `, and ${credits(record.detection)} for threat detection`;
  const rows: Array<[string, string]> = [
    ["Agent", `\`${context.agent}\`, defined in [\`product/agents/${context.agent}.md\`](${context.definitionUrl})`],
    ["Product", `\`${context.productRepository}@${short(context.productSha)}\``],
    ["Runtime", `${context.runtime}, gh-aw adapter`],
    ["Model", `\`${record.model ?? context.model}\`, effort \`${context.effort}\``],
    [
      "Ran",
      [
        `${context.startedAt.slice(0, 16).replace("T", " ")} UTC`,
        record.durationMs === null ? "duration not reported" : duration(record.durationMs),
        `${record.turns ?? "?"} of ${context.maxTurns} turns`,
        `ended \`${record.outcome ?? "without a result"}\``,
      ].join(", "),
    ],
    ["Tokens", tokens === null ? "not reported" : `${thousands(tokens.input + tokens.cacheRead + tokens.cacheCreation)} in (${thousands(tokens.cacheRead)} from cache), ${thousands(tokens.output)} out`],
    ["Cost", `${record.aiCredits === null ? "not reported" : credits(record.aiCredits)}${detection}`],
    ["Denied", denials.length === 0 ? "none" : denials.map((d) => `\`${cell(d).replaceAll("`", "'")}\``).join("<br>")],
    ["Transcript", `artifact \`${context.transcript.artifact}\` of [the run](${context.runUrl}), kept ${context.transcript.retentionDays} days`],
    ...(record.missing.length > 0 ? [["Not read", record.missing.map(cell).join("<br>")] as [string, string]] : []),
  ];
  return recordTable(context.label, summary.join(" · "), rows, context.inputs);
}

/** The summary of the record the gh-aw adapter writes before the run, which the record job replaces. */
const BEFORE_THE_RUN = "before the run";

/** Each Agent record in a text, from its `<details>` to its `</details>`. */
const RECORD_SECTION = /<details><summary><b>Agent record[^<]*<\/b>((?:(?!<\/summary>)[\s\S])*)<\/summary>[\s\S]*?<\/details>/g;

/**
 * A body or a reply with the measured record in place of the one written before the run, or of
 * the measured record of the same transcript artifact, which a re-run of the record job finds;
 * null when it holds neither.
 */
export function withMeasuredRecord(text: string, measured: string, transcriptArtifact: string): string | null {
  const ours = [...text.matchAll(RECORD_SECTION)].find((match) => match[1]!.trimEnd().endsWith(BEFORE_THE_RUN) || match[0].includes(`artifact \`${transcriptArtifact}\` of`));
  if (ours === undefined) return null;
  return text.slice(0, ours.index) + measured + text.slice(ours.index + ours[0].length);
}

/** A record: its collapsed summary, its rows, and its inputs. */
function recordTable(label: string | undefined, summary: string, rows: ReadonlyArray<[string, string]>, inputs: RecordContext["inputs"]): string {
  return [
    `<details><summary><b>${label ?? "Agent record"}</b> · ${summary}</summary>`,
    "",
    "| | |",
    "| --- | --- |",
    ...rows.map(([name, value]) => `| ${name} | ${value} |`),
    "",
    "**Inputs**",
    "",
    "| Input | Origin |",
    "| --- | --- |",
    ...inputs.map((input) => `| ${cell(input.input)} | ${cell(input.origin)} |`),
    "",
    "</details>",
  ].join("\n");
}

/** The footer names the proposal's commit; on gh-aw it is not known when the body is written. */
export type Footer = { branch: string; commit: string | null; productSha: string };

export function footer(f: Footer): string {
  const proposal = f.commit === null ? "" : ` · proposal at <code>${short(f.commit)}</code>`;
  return `---\n<sub>Northwind AI-SDLC · Work item <code>${f.branch}</code>${proposal} · product <code>${short(f.productSha)}</code></sub>`;
}

/**
 * The callout for Gap headings that name no Artifact the workflow can amend (gaps.ts): they start
 * no Amendment until a Revision writes them in the fixed form.
 */
export function unreadableGapsCallout(unreadable: ReadonlyArray<{ heading: string; problem: string }>): string | null {
  if (unreadable.length === 0) return null;
  return [
    "> [!IMPORTANT]",
    `> **${unreadable.length === 1 ? "A Gap starts" : `${unreadable.length} Gaps start`} no Amendment:** ${unreadable.length === 1 ? "its heading names" : "their headings name"} no approved Artifact the workflow can amend. Request changes to have ${unreadable.length === 1 ? "it" : "them"} written as \`### Gap upstream · <Kind> <identifier>: <what is wrong>\`, or answer ${unreadable.length === 1 ? "it" : "them"} here.`,
    ...unreadable.map((u) => `> - ${cell(u.heading.replace(/^### /, ""))}: ${cell(u.problem)}`),
  ].join("\n");
}

/** The whole body, in the template's order. */
export function pullRequestBody(parts: {
  head: HeadLine;
  agentBody: AgentBody;
  record: string;
  footer: Footer;
  links: LinkTarget;
  /** The Gap headings that start no Amendment. */
  unreadableGaps?: ReadonlyArray<{ heading: string; problem: string }>;
  /** An Amendment's reach. */
  amendment?: AmendmentReach;
}): string {
  const callout = statusCallout(parts.agentBody);
  const unreadable = unreadableGapsCallout(parts.unreadableGaps ?? []);
  return [
    headLine(parts.head),
    ...(callout ? [callout] : []),
    ...(unreadable ? [unreadable] : []),
    resolveLinks(parts.agentBody.text, parts.links),
    ...(parts.amendment ? [resolveLinks(amendmentReach(parts.amendment), parts.links)] : []),
    REVIEW_INSTRUCTIONS,
    parts.record,
    footer(parts.footer),
  ].join("\n\n") + "\n";
}

/** "a", "a and b", "a, b and c". */
export function listOf(items: readonly string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function isRelativePath(path: string): boolean {
  return !path.startsWith("/") && path.split("/").every((segment) => segment !== "" && segment !== "." && segment !== "..");
}

function short(sha: string): string {
  return sha.slice(0, 7);
}

function shortModel(model: string | null): string | null {
  if (model === null) return null;
  return model.match(/(opus|sonnet|haiku)/)?.[1] ?? model;
}

function minutes(ms: number): string {
  const total = Math.round(ms / 1000);
  return total < 60 ? `${total} s` : `${Math.round(total / 60)} min`;
}

function duration(ms: number): string {
  const total = Math.round(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m === 0 ? `${s} s` : `${m} min ${s} s`;
}

/** AI credits to the hundredth. */
function credits(n: number): string {
  return `${n.toFixed(2)} AI credits`;
}

function thousands(n: number): string {
  return n.toLocaleString("en-US");
}

function utilization(window: UtilizationWindow | null): string {
  if (window === null) return "not reported";
  const percent = `${Math.round(window.utilization * 100)}%`;
  return window.resetsAt === null ? percent : `${percent} (resets ${window.resetsAt.slice(0, 16).replace("T", " ")} UTC)`;
}

function truncate(text: string, length: number): string {
  return text.length <= length ? text : `${text.slice(0, length - 1)}…`;
}

function cell(text: string): string {
  return text.replace(/\r?\n/g, " ").replaceAll("|", "\\|");
}
