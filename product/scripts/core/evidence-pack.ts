// The evidence pack of a Run (Retrospective spec, "The Run history and the evidence pack"; user
// stories 9 to 14 and 19): the friction a Run recorded, in one place, so that a Finding can cite
// it. A pure function over the Run history snapshot the run report reads (run-history.ts), with
// the same Work items and counts (run-report.ts, `workOfRun`).
//
// It holds:
// - events, the friction a Finding must explain, each with an identifier that does not change when
//   the history is read again, built on GitHub's own identifiers where they exist:
//   - `review:<review id>`, a review that requests changes, with its text and line comments;
//   - `gap:<owner/name>#<n>:<stage>:<artifact>`, a Gap, read from every version of the body of an
//     agent App's pull request, under the fixed heading of gaps.ts;
//   - `stopped:<comment id>`, a "Work item stopped" comment with its cause, and
//     `stopped:<owner/name>:<branch>`, a claim with no pull request that "next work" finds stopped;
//   - `red-draft:<comment id>`, the agent App's failed-checks comment, which names every check
//     that did not pass, a skipped one included (the agent App has no Checks permission, so the
//     check runs are not read);
//   - `denials:<run id>/<transcript artifact>`, one execution refused a tool, with its denials;
//   - `commit:<sha>`, a commit a person (anyone but the agent App) pushed onto a Work item's branch;
//   - `closed:<owner/name>#<n>`, a Work item pull request closed without a merge.
//   Each names its Work item, pull request, Stage, date, a link, and the execution it follows with
//   its product SHA: the latest execution of its Work item that started before it, the execution's
//   own for denials, the record of the body version that first reports a Gap, and the run and the
//   SHA the "Work item stopped" comment names. The execution's transcript is an Actions artifact
//   of its run; the Retrospective's adapter downloads it and marks the event (transcripts.ts).
// - context, which no Finding has to cite: per review, the part of the Revision reply that answers
//   it; per Gap, the Amendments that took it, with their "Gaps answered" rows, and the
//   Clarifications on `main` that name its pull request; per Work item, its Open questions, its
//   Agent records and its counts; per type, First-pass approval.
// - applied Improvements: every commit of the Home repository's `main` and of the Reference
//   repository up to its pin whose trailers name an `Improvement:`, with its date and files.
//
// Nothing about the planted cases, and no metric that needs a build or the code: the report keeps
// those. Nothing about the Retrospective's own Work item either: the pack is what it judges, and the
// report measures the judge.

import { readAnswers, readGaps, gapSections, kindOf, refName, type Gap, type GapKind } from "./gaps.ts";
import { WORK_ITEM_STOPPED_MARKER } from "./next-work.ts";
import { CHECKS_MARKER } from "./code-work.ts";
import { firstPassOf, RUN_WORK_ITEM_TYPES, workOfRun, type RunReport, type RunWorkItem, type WorkSnapshot } from "./run-report.ts";
import { recordsIn, recordsOf, type HistoryPullRequest, type ReadRecord } from "./run-history.ts";
import { deliveryMain, frontMatter } from "./run-snapshot.ts";
import { agentInputsOf } from "./work-items.ts";

export const EVENT_KINDS = ["changes-requested", "gap", "stopped", "red-draft", "permission-denials", "person-commit", "closed-without-merge"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

/**
 * The execution of an Agent an event follows, whose transcript may explain it: an Actions run of
 * the repository whose stub ran it.
 */
export type Execution = {
  /** `owner/name` of the repository whose run it is. */
  repository: string;
  /** The run's id. */
  run: string;
  attempt: number;
  /** The transcript artifact's name, from the Agent record; null when only the run is known (a "Work item stopped" comment). */
  artifact: string | null;
  /** When it started; null when not known. */
  startedAt: string | null;
};

/** Whether the transcript of an event's execution is in the Retrospective's view, and why not. */
export type TranscriptMark =
  | { status: "present"; folder: string }
  | { status: "expired"; reason: string }
  | { status: "unreadable"; reason: string };

type EventBase = {
  id: string;
  repository: string;
  /** The Work item's branch. */
  workItem: string;
  /** null for a claim with no pull request. */
  pullRequest: number | null;
  /** The Stage of its branch: planning, architecture, stories, design, code or amend. */
  stage: string;
  at: string;
  /** The short SHA of the Product of the execution it follows; null when none preceded it. */
  productSha: string | null;
  url: string;
  /** The execution it follows; null when no Agent record names one. */
  execution: Execution | null;
  /** Its execution's transcript, marked by the Retrospective's adapter; absent from the `evidence` dispatch's pack. */
  transcript?: TranscriptMark;
};

export type EvidenceEvent =
  | (EventBase & {
      kind: "changes-requested";
      reviewer: string;
      body: string;
      lineComments: Array<{ path: string; line: number | null; body: string }>;
      /** What followed it: the Revision that answered it, and the part of its reply about this review. */
      context: { revision: number | null; reply: string | null };
    })
  | (EventBase & {
      kind: "gap";
      gap: GapKind;
      artifact: string;
      /** The Gap's section, as its Agent wrote it. */
      text: string;
      context: {
        amendments: Array<{ repository: string; number: number; url: string; state: "merged" | "open" | "closed"; answer: string | null }>;
        clarifications: string[];
      };
    })
  | (EventBase & { kind: "stopped"; cause: string })
  | (EventBase & { kind: "red-draft"; commit: string | null; checks: string[] })
  | (EventBase & { kind: "permission-denials"; agent: string; denials: string[] })
  | (EventBase & { kind: "person-commit"; sha: string; author: string | null; message: string })
  | (EventBase & { kind: "closed-without-merge"; title: string });

export type PackWorkItem = Omit<RunWorkItem, "pulls" | "records"> & {
  stage: string;
  urls: string[];
  /** The Open questions of its pull requests, each as the latest version of its body holds it; `openQuestions` counts those of the first proposal. */
  questions: Array<{ pullRequest: number; heading: string; decided: boolean }>;
  records: ReadRecord[];
};

/** The commits of one repository the executor read: `main` of the Home repository, the Reference repository up to its pin. */
export type RepositoryHistory = {
  /** `owner/name`. */
  repository: string;
  /** The ref read: `main`, or the pinned tag. */
  ref: string;
  commits: ReadonlyArray<{ sha: string; date: string; message: string; files: readonly string[] }>;
};

export type AppliedImprovement = {
  /** As the trailer names it: `<delivery repository>#<improvement id>`. */
  improvement: string;
  repository: string;
  sha: string;
  date: string;
  files: string[];
};

export type EvidencePack = {
  delivery: string;
  readAt: string;
  runOver: boolean;
  /** Oldest first. */
  events: EvidenceEvent[];
  workItems: PackWorkItem[];
  firstPassApproval: RunReport["firstPassApproval"];
  improvements: { read: Array<{ repository: string; ref: string }>; applied: AppliedImprovement[] };
};

export function evidencePack(snapshot: WorkSnapshot, histories: readonly RepositoryHistory[]): EvidencePack {
  const { history } = snapshot;
  const app = history.appLogin;
  const owner = history.delivery.split("/")[0]!;
  const { code } = deliveryMain(owner, snapshot.delivery.files);
  const { work, items: all } = workOfRun(snapshot);
  const items = all.filter((i) => i.type !== "retrospective");
  const server = serverOf(history.pullRequests);

  const events: EvidenceEvent[] = [];
  for (const item of items) {
    const base = (pull: HistoryPullRequest | null) => ({ repository: item.repository, workItem: item.branch, pullRequest: pull?.number ?? null, stage: stageOf(item.branch) });
    const started = item.records.filter((r) => r.startedAt !== null).sort((a, b) => a.startedAt!.localeCompare(b.startedAt!));
    const recordBefore = (at: string) => started.filter((r) => r.startedAt! <= at).at(-1) ?? null;
    const before = (at: string) => recordBefore(at)?.productSha ?? null;
    const after = (at: string) => ({ productSha: before(at), execution: executionOfRecord(recordBefore(at)) });

    for (const pull of item.pulls) {
      for (const review of pull.reviews.filter((r) => r.state === "CHANGES_REQUESTED")) {
        events.push({
          ...base(pull),
          id: `review:${review.id}`,
          kind: "changes-requested",
          at: review.submittedAt,
          ...after(review.submittedAt),
          url: `${pull.url}#pullrequestreview-${review.id}`,
          reviewer: review.login,
          body: review.body,
          lineComments: pull.lineComments.filter((c) => c.reviewId === review.id).map((c) => ({ path: c.path, line: c.line, body: c.body })),
          context: answerOf(pull, review.id, app),
        });
      }

      if (pull.author === app) {
        for (const found of gapsOf(pull, code)) {
          events.push({
            ...base(pull),
            id: `gap:${pull.repository}#${pull.number}:${found.gap.stage}:${found.gap.artifact}`,
            kind: "gap",
            at: found.at,
            productSha: found.productSha,
            execution: executionOfRecord(found.record),
            url: pull.url,
            gap: kindOf(found.gap),
            artifact: found.gap.artifact,
            text: found.text,
            context: gapContext(snapshot, pull, found.gap),
          });
        }
      }

      for (const comment of pull.comments.filter((c) => c.login === app)) {
        const url = `${pull.url}#issuecomment-${comment.id}`;
        if (comment.body.includes(WORK_ITEM_STOPPED_MARKER)) {
          events.push({
            ...base(pull),
            id: `stopped:${comment.id}`,
            kind: "stopped",
            at: comment.createdAt,
            productSha: comment.body.match(/product `([0-9a-f]{7,40})`/)?.[1] ?? before(comment.createdAt),
            url,
            execution: stoppedExecution(comment.body) ?? executionOfRecord(recordBefore(comment.createdAt)),
            cause: comment.body.match(/^\*\*Cause:\*\* (.+)$/m)?.[1]?.trim() ?? "not stated",
          });
        } else if (comment.body.startsWith(CHECKS_MARKER)) {
          events.push({
            ...base(pull),
            id: `red-draft:${comment.id}`,
            kind: "red-draft",
            at: comment.createdAt,
            ...after(comment.createdAt),
            url,
            commit: comment.body.match(/(?:failed|skipped) on `([0-9a-f]{7,40})`/)?.[1] ?? null,
            checks: [...comment.body.matchAll(/^### `checks \/ ([^`]+)`/gm)].map((m) => m[1]!),
          });
        }
      }

      for (const record of recordsOf(pull, app).filter((r) => r.denials.length > 0)) {
        if (events.some((e) => e.id === denialsId(record))) continue;
        events.push({
          ...base(pull),
          id: denialsId(record),
          kind: "permission-denials",
          at: record.startedAt ?? pull.createdAt,
          productSha: record.productSha,
          url: record.transcript.match(/\((https?:\/\/[^)]+)\)/)?.[1] ?? pull.url,
          execution: executionOfRecord(record),
          agent: record.agent,
          denials: record.denials,
        });
      }

      for (const commit of pull.commits.filter((c) => c.authorLogin !== app)) {
        if (events.some((e) => e.id === `commit:${commit.sha}`)) continue;
        events.push({
          ...base(pull),
          id: `commit:${commit.sha}`,
          kind: "person-commit",
          at: commit.committedAt,
          ...after(commit.committedAt),
          url: `${pull.url}/commits/${commit.sha}`,
          sha: commit.sha,
          author: commit.authorLogin,
          message: commit.message,
        });
      }

      if (pull.state === "closed" && pull.mergedAt === null) {
        const at = pull.closedAt ?? history.readAt;
        events.push({ ...base(pull), id: `closed:${pull.repository}#${pull.number}`, kind: "closed-without-merge", at, ...after(at), url: pull.url, title: pull.title });
      }
    }

    // A claim with no pull request: its proposal stopped before opening one, and left no comment.
    const claim = work.stopped.find((s) => s.repository === item.repository && s.branch === item.branch && s.cause === "claimed-without-pull-request");
    if (claim) {
      events.push({
        ...base(null),
        id: `stopped:${claim.repository}:${claim.branch}`,
        kind: "stopped",
        at: history.readAt,
        productSha: started.at(-1)?.productSha ?? null,
        execution: executionOfRecord(started.at(-1) ?? null),
        url: `${server}/${claim.repository}/tree/${claim.branch}`,
        cause: "the branch is claimed and no pull request is open on it: the proposal or its publication stopped before opening one",
      });
    }
  }

  return {
    delivery: history.delivery,
    readAt: history.readAt,
    runOver: work.runOver,
    events: events.sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id)),
    workItems: items
      .map(({ pulls, records, ...row }) => ({ ...row, stage: stageOf(row.branch), urls: pulls.map((p) => p.url), questions: pulls.flatMap((p) => openQuestionsOf(p, app)), records }))
      .sort((a, b) => a.start.localeCompare(b.start) || a.branch.localeCompare(b.branch)),
    firstPassApproval: RUN_WORK_ITEM_TYPES.map((type) => firstPassOf(type, items)),
    improvements: { read: histories.map((h) => ({ repository: h.repository, ref: h.ref })), applied: appliedImprovements(histories) },
  };
}

// ---------------------------------------------------------------------------------------------
// Events and what followed them

function stageOf(branch: string): string {
  try {
    return agentInputsOf(branch).stage;
  } catch {
    return "unknown";
  }
}

function serverOf(pulls: readonly HistoryPullRequest[]): string {
  return pulls[0]?.url.match(/^(https?:\/\/[^/]+)/)?.[1] ?? "https://github.com";
}

/** The run and the transcript artifact an Agent record names, as "artifact `<name>` of [the run](<run url>)". */
export function executionOfRecord(record: ReadRecord | null): Execution | null {
  if (record === null) return null;
  const artifact = record.transcript.match(/artifact `([^`]+)`/)?.[1];
  const run = runOf(record.transcript);
  if (artifact === undefined || run === null) return null;
  return { ...run, attempt: Number(artifact.match(/-(\d+)$/)?.[1] ?? 1), artifact, startedAt: record.startedAt };
}

/** The run a "Work item stopped" comment was seen in, with its attempt; its transcript artifact is found in the run. */
function stoppedExecution(body: string): Execution | null {
  const seen = body.match(/Seen in \[the run\]\((https?:\/\/[^)\s]+)\)(?:, attempt (\d+))?/);
  const run = seen ? runOf(seen[1]!) : null;
  return run === null ? null : { ...run, attempt: Number(seen![2] ?? 1), artifact: null, startedAt: null };
}

function runOf(text: string): { repository: string; run: string } | null {
  const match = text.match(/https?:\/\/[^/\s]+\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)\/actions\/runs\/(\d+)/);
  return match ? { repository: match[1]!, run: match[2]! } : null;
}

function denialsId(record: ReadRecord): string {
  const run = record.transcript.match(/\/actions\/runs\/(\d+)/)?.[1];
  const artifact = record.transcript.match(/artifact `([^`]+)`/)?.[1];
  return `denials:${run && artifact ? `${run}/${artifact}` : record.transcript}`;
}

/** The Revision that answered a review, and its reply's section on it; or the answer at `revision_limit`. */
function answerOf(pull: HistoryPullRequest, reviewId: number, app: string): { revision: number | null; reply: string | null } {
  const mine = pull.comments.filter((c) => c.login === app);
  const reply = mine.find((c) => /<!-- aidlc:revision \d+ -->/.test(c.body) && c.body.includes(`#pullrequestreview-${reviewId})`));
  if (reply) {
    const revision = Number(reply.body.match(/<!-- aidlc:revision (\d+) -->/)![1]);
    return { revision, reply: sectionOf(reply.body, `#pullrequestreview-${reviewId})`) };
  }
  const limit = mine.find((c) => c.body.includes(`<!-- aidlc:revision-limit review=${reviewId} -->`));
  return { revision: null, reply: limit ? (limit.body.match(/^\*\*Cause:\*\* (.+)$/m)?.[1]?.trim() ?? null) : null };
}

/** The `####` section of a Revision reply whose heading holds `needle`, up to the next section or the reply's closing parts. */
function sectionOf(body: string, needle: string): string | null {
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  const start = lines.findIndex((l) => l.startsWith("#### ") && l.includes(needle));
  if (start < 0) return null;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((l) => l.startsWith("#### ") || /^\*\*(Not changed|Open questions left|Approvals):\*\*/.test(l));
  return (end < 0 ? rest : rest.slice(0, end)).join("\n").trim();
}

/** Every Gap an agent App's body reported in any of its versions, at the first version that reports it. */
function gapsOf(pull: HistoryPullRequest, code: string): Array<{ gap: Gap; at: string; productSha: string | null; record: ReadRecord | null; text: string }> {
  const found: Array<{ gap: Gap; at: string; productSha: string | null; record: ReadRecord | null; text: string }> = [];
  for (const text of [...pull.bodyVersions, pull.body]) {
    const record = recordsIn(text)[0];
    for (const gap of readGaps(text, code).gaps) {
      if (found.some((f) => f.gap.stage === gap.stage && f.gap.artifact === gap.artifact)) continue;
      found.push({ gap, at: record?.startedAt ?? pull.createdAt, productSha: record?.productSha ?? null, record: record ?? null, text: gapSections(text, gap, code).join("\n\n") });
    }
  }
  return found;
}

/** The Amendments that took a pull request's Gap on an Artifact, and the Clarifications on `main` that name the pull request. */
function gapContext(snapshot: WorkSnapshot, pull: HistoryPullRequest, gap: Gap): Extract<EvidenceEvent, { kind: "gap" }>["context"] {
  const ref = { repository: pull.repository, number: pull.number };
  const asked = refName(ref);
  const prefix = `aidlc/amend/${gap.stage}/${gap.artifact}-`;
  const amendments = snapshot.history.pullRequests
    .filter((p) => p.headRef.startsWith(prefix) && /^\d+$/.test(p.headRef.slice(prefix.length)))
    .filter((p) => readAnswers(p.body).some((r) => r.repository === ref.repository && r.number === ref.number))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((p) => ({
      repository: p.repository,
      number: p.number,
      url: p.url,
      state: p.mergedAt !== null ? ("merged" as const) : p.state,
      answer: gapsAnsweredRow(p.body, asked),
    }));
  return { amendments, clarifications: clarificationsAsked(snapshot, gap, asked) };
}

/** The rows of an Amendment's "Gaps answered" table whose "Asked in" names the pull request. */
function gapsAnsweredRow(body: string, asked: string): string | null {
  const rows: string[] = [];
  let inSection = false;
  for (const line of body.replace(/\r\n/g, "\n").split("\n")) {
    if (/^## /.test(line)) inSection = line.trim() === "## Gaps answered";
    else if (inSection && line.startsWith("|") && line.includes(asked)) rows.push(line.trim());
  }
  return rows.length === 0 ? null : rows.join("\n");
}

/** The Clarifications of an epic or story on `main` whose "Asked in" names the pull request. */
function clarificationsAsked(snapshot: WorkSnapshot, gap: Gap, asked: string): string[] {
  if (gap.stage !== "planning" && gap.stage !== "stories") return [];
  const files = snapshot.delivery.files;
  const folder = gap.stage === "planning" ? "docs/epics/" : "docs/stories/";
  const path = files.tree.map((e) => e.path).find((p) => p.startsWith(folder) && p.endsWith(".md") && idOf(files, p) === gap.artifact);
  if (path === undefined) return [];
  const entries: string[][] = [];
  let inSection = false;
  for (const line of (files.texts[path] ?? "").replace(/\r\n/g, "\n").split("\n")) {
    if (/^## /.test(line)) inSection = line.trim() === "## Clarifications";
    else if (inSection && /^### /.test(line)) entries.push([line]);
    else if (inSection && entries.length > 0) entries.at(-1)!.push(line);
  }
  return entries.map((e) => e.join("\n").trim()).filter((e) => e.includes(asked));
}

function idOf(files: WorkSnapshot["delivery"]["files"], path: string): unknown {
  try {
    return frontMatter(files, path)?.["id"];
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------------------------
// Work items

/** The Open questions (`### Q<n>`) of an agent App's pull request over its body's versions, each once, as the latest version holds it. */
function openQuestionsOf(pull: HistoryPullRequest, app: string): PackWorkItem["questions"] {
  if (pull.author !== app) return [];
  const byNumber = new Map<string, { heading: string; decided: boolean }>();
  for (const text of [...pull.bodyVersions, pull.body]) for (const { number, ...q } of questionsIn(text)) byNumber.set(number, q);
  return [...byNumber.values()].map((q) => ({ pullRequest: pull.number, ...q }));
}

function questionsIn(text: string): Array<{ number: string; heading: string; decided: boolean }> {
  const found: Array<{ number: string; heading: string; decided: boolean }> = [];
  let inQuestions = false;
  let current: { number: string; heading: string; decided: boolean } | null = null;
  let fence: string | null = null;
  for (const line of text.replace(/\r\n/g, "\n").split("\n")) {
    const marker = line.match(/^(```|~~~)/)?.[1];
    if (marker && (fence === null || fence === marker)) {
      fence = fence === null ? marker : null;
      continue;
    }
    if (fence !== null) continue;
    if (/^#{1,3} /.test(line)) current = null;
    if (/^## /.test(line)) inQuestions = line.trim() === "## Open questions";
    else if (inQuestions && /^### Q\d+\b/.test(line)) {
      current = { number: line.match(/^### (Q\d+)/)![1]!, heading: line.slice(4).trim(), decided: false };
      found.push(current);
    } else if (current && /^\*\*Decided\*\*/.test(line.trim())) current.decided = true;
  }
  return found;
}

// ---------------------------------------------------------------------------------------------
// Applied Improvements

/** The `Improvement:` trailers of a commit message: the lines of its last paragraph. */
export function improvementTrailers(message: string): string[] {
  const paragraphs = message.replace(/\r\n/g, "\n").trim().split(/\n\s*\n/);
  const last = paragraphs.length > 1 ? paragraphs.at(-1)! : "";
  return last.split("\n").flatMap((line) => {
    const match = line.match(/^Improvement:\s*(\S+#\S+)\s*$/);
    return match ? [match[1]!] : [];
  });
}

export function appliedImprovements(histories: readonly RepositoryHistory[]): AppliedImprovement[] {
  return histories
    .flatMap((h) => h.commits.flatMap((c) => improvementTrailers(c.message).map((improvement) => ({ improvement, repository: h.repository, sha: c.sha, date: c.date, files: [...c.files].sort() }))))
    .sort((a, b) => a.date.localeCompare(b.date) || a.improvement.localeCompare(b.improvement));
}

// ---------------------------------------------------------------------------------------------
// The job summary

const KIND_NAMES: Readonly<Record<EventKind, string>> = {
  "changes-requested": "Review requesting changes",
  gap: "Gap",
  stopped: "Work item stopped",
  "red-draft": "Red draft",
  "permission-denials": "Execution refused a tool",
  "person-commit": "Commit by a person",
  "closed-without-merge": "Closed without a merge",
};

/** The pack's events per kind, for the job summary. */
export function evidenceSummary(pack: EvidencePack): string {
  const out = [`# Evidence pack: \`${pack.delivery}\``, ""];
  out.push(
    `Read at ${pack.readAt.slice(0, 16).replace("T", " ")} UTC. ${pack.runOver ? "The Run is over: its code is approved." : "The Run is not over: the pack holds the events so far."} ${pack.events.length} events over ${pack.workItems.length} Work items; ${pack.improvements.applied.length} applied Improvements in ${pack.improvements.read.map((r) => `\`${r.repository}\` at \`${r.ref}\``).join(" and ") || "no repository"}.`,
    "",
    "| Kind | Events |",
    "| --- | --- |",
    ...EVENT_KINDS.map((kind) => `| ${KIND_NAMES[kind]} | ${pack.events.filter((e) => e.kind === kind).length} |`),
    "",
  );
  for (const kind of EVENT_KINDS) {
    const of = pack.events.filter((e) => e.kind === kind);
    if (of.length === 0) continue;
    out.push(`## ${KIND_NAMES[kind]}`, "");
    for (const e of of) out.push(`- [\`${e.id}\`](${e.url}) · \`${e.workItem}\`${e.pullRequest === null ? "" : ` #${e.pullRequest}`} · ${e.at.slice(0, 16).replace("T", " ")} UTC${e.productSha ? ` · product \`${e.productSha.slice(0, 7)}\`` : ""}: ${oneLine(detailOf(e))}`);
    out.push("");
  }
  if (pack.improvements.applied.length > 0) {
    out.push("## Applied Improvements", "", ...pack.improvements.applied.map((i) => `- \`${i.improvement}\` · \`${i.repository}\` \`${i.sha.slice(0, 7)}\` · ${i.date.slice(0, 10)}: ${i.files.map((f) => `\`${f}\``).join(", ")}`), "");
  }
  return `${out.join("\n")}\n`;
}

function detailOf(e: EvidenceEvent): string {
  switch (e.kind) {
    case "changes-requested":
      return `\`${e.reviewer}\`, ${e.lineComments.length} line comments; ${e.context.revision === null ? "no Revision answered it" : `answered by Revision ${e.context.revision}`}`;
    case "gap":
      return `${e.gap} ${e.artifact}; ${e.context.amendments.length === 0 ? "no Amendment took it" : e.context.amendments.map((a) => `#${a.number} ${a.state}`).join(", ")}`;
    case "stopped":
      return e.cause;
    case "red-draft":
      return e.checks.map((c) => `\`${c}\``).join(", ") || "no check named";
    case "permission-denials":
      return `\`${e.agent}\`, ${e.denials.length} denied`;
    case "person-commit":
      return `\`${e.author ?? "unknown author"}\`: ${e.message.split("\n")[0]}`;
    case "closed-without-merge":
      return e.title;
  }
}

function oneLine(text: string, max = 200): string {
  const line = text.replace(/\s+/g, " ").trim().replaceAll("|", "\\|");
  return line.length <= max ? line : `${line.slice(0, max - 1)}…`;
}
