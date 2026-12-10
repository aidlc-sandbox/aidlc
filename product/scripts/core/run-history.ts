// The Run history snapshot (spec, "Measuring: the `report` workflow"; Retrospective spec, "The
// Run history and the evidence pack"): every pull request of a Run on an `aidlc/` branch, in the
// Delivery repository and in its Targets, as GitHub holds it. The run report reads it, and so will
// the evidence pack of the Retrospective (evidence-pack.ts), so the executor that reads it is
// shared (report.ts).
//
// The Agent records are read back from what the adapter rendered (pull-request-body.ts): the
// proposal's in the body, each Revision's in its reply. A Revision rewrites the body with its own
// record, so the proposal's survives only in the body's earlier versions, which GitHub keeps as
// the edits of the body; the executor reads them too. One execution can appear in several
// versions and in a reply: its transcript artifact and run name it once.

export type HistoryCommit = { sha: string; authorLogin: string | null; message: string; committedAt: string };

export type HistoryPullRequest = {
  /** `owner/name`. */
  repository: string;
  number: number;
  title: string;
  url: string;
  author: string;
  headRef: string;
  baseRef: string;
  state: "open" | "closed";
  draft: boolean;
  createdAt: string;
  closedAt: string | null;
  mergedAt: string | null;
  body: string;
  /** The body's earlier versions, oldest first, as GitHub keeps its edits. */
  bodyVersions: readonly string[];
  reviews: ReadonlyArray<{ id: number; login: string; state: string; body: string; submittedAt: string }>;
  lineComments: ReadonlyArray<{ reviewId: number | null; login: string; path: string; line: number | null; body: string; createdAt: string }>;
  /** Comments outside a review, the agent App's replies among them; `id` is GitHub's. */
  comments: ReadonlyArray<{ id: number; login: string; body: string; createdAt: string }>;
  /** Oldest first. */
  commits: readonly HistoryCommit[];
  /** The check runs of its head commit; null when the token may not read them (the agent App has no Checks permission). */
  checkRuns: ReadonlyArray<{ name: string; conclusion: string | null }> | null;
};

export type RunHistory = {
  /** `owner/name` of the Delivery repository. */
  delivery: string;
  /** The agent App's bot login, `<slug>[bot]`. */
  appLogin: string;
  /** When the executor read it. */
  readAt: string;
  /** Every pull request on an `aidlc/` branch of the Delivery repository and of its Targets that exist. */
  pullRequests: readonly HistoryPullRequest[];
};

/** One execution of an Agent, read from its rendered record. */
export type ReadRecord = {
  agent: string;
  /** A Revision's record, not a proposal's. */
  revision: boolean;
  model: string | null;
  startedAt: string | null;
  durationMs: number | null;
  turns: number | null;
  outcome: string | null;
  tokens: { input: number; cacheRead: number; output: number } | null;
  /** Utilization at the end of the execution, 0 to 1, with the window's reset. */
  fiveHour: { utilization: number; resetsAt: string | null } | null;
  sevenDay: { utilization: number; resetsAt: string | null } | null;
  /** The short SHA of the Product the execution ran on. */
  productSha: string | null;
  /** The tool calls it was refused, as `tool(input)`. */
  denials: string[];
  /** The transcript's artifact and run: one per execution. */
  transcript: string;
};

const SECTION = /<details><summary><b>(Agent record(?: of this Revision)?)<\/b>[\s\S]*?<\/details>/g;

/** Every Agent record rendered in a text: a pull request body or a Revision reply. */
export function recordsIn(text: string): ReadRecord[] {
  return [...text.matchAll(SECTION)].flatMap((match): ReadRecord[] => {
    const rows = new Map<string, string>();
    for (const line of match[0].split(/\r?\n/)) {
      const row = line.match(/^\|\s*([A-Za-z]+)\s*\|\s*(.*?)\s*\|\s*$/);
      if (row && row[1] !== undefined) rows.set(row[1], row[2]!);
    }
    const agent = rows.get("Agent")?.match(/^`([^`]+)`/)?.[1];
    const transcript = rows.get("Transcript");
    if (agent === undefined || transcript === undefined) return [];
    const ran = rows.get("Ran") ?? "";
    const tokens = rows.get("Tokens")?.match(/^([\d,]+) in \(([\d,]+) from cache\), ([\d,]+) out$/);
    const subscription = rows.get("Subscription") ?? "";
    return [
      {
        agent,
        revision: match[1] !== "Agent record",
        model: rows.get("Model")?.match(/^`([^`]+)`/)?.[1] ?? null,
        startedAt: startedAt(ran),
        durationMs: durationOf(ran),
        turns: count(ran.match(/(\d+) of \d+ turns/)?.[1]),
        outcome: ran.match(/ended `([^`]+)`/)?.[1] ?? null,
        tokens: tokens ? { input: number(tokens[1]!), cacheRead: number(tokens[2]!), output: number(tokens[3]!) } : null,
        fiveHour: windowOf(subscription, "five-hour"),
        sevenDay: windowOf(subscription, "seven-day"),
        productSha: rows.get("Product")?.match(/^`[^`@]+@([0-9a-f]+)`/)?.[1] ?? null,
        denials: denialsOf(rows.get("Denied") ?? "none"),
        transcript: transcript.replace(/, kept \d+ days$/, ""),
      },
    ];
  });
}

/** The executions of a Work item's pull request: its body's versions and the agent App's Revision replies, each once. */
export function recordsOf(pull: HistoryPullRequest, appLogin: string): ReadRecord[] {
  const texts = [...(pull.author === appLogin ? [...pull.bodyVersions, pull.body] : []), ...pull.comments.filter((c) => c.login === appLogin).map((c) => c.body)];
  const seen = new Map<string, ReadRecord>();
  for (const record of texts.flatMap(recordsIn)) if (!seen.has(record.transcript)) seen.set(record.transcript, record);
  return [...seen.values()].sort((a, b) => (a.startedAt ?? "").localeCompare(b.startedAt ?? ""));
}

/** The Denied row: `none`, or each refused call in backquotes, separated by `<br>`. */
function denialsOf(cell: string): string[] {
  if (cell === "none") return [];
  return cell.split("<br>").map((d) => d.trim().replace(/^`|`$/g, "").replaceAll("\\|", "|")).filter((d) => d !== "");
}

function startedAt(ran: string): string | null {
  const match = ran.match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}) UTC/);
  return match ? `${match[1]}T${match[2]}:00Z` : null;
}

function durationOf(ran: string): number | null {
  const match = ran.match(/, (?:(\d+) min )?(\d+) s,/);
  return match ? (Number(match[1] ?? 0) * 60 + Number(match[2])) * 1000 : null;
}

function windowOf(text: string, name: string): ReadRecord["fiveHour"] {
  const match = text.match(new RegExp(`${name} window (\\d+)%(?: \\(resets (\\d{4}-\\d{2}-\\d{2}) (\\d{2}:\\d{2}) UTC\\))?`));
  if (!match) return null;
  return { utilization: Number(match[1]) / 100, resetsAt: match[2] ? `${match[2]}T${match[3]}:00Z` : null };
}

function number(text: string): number {
  return Number(text.replaceAll(",", ""));
}

function count(text: string | undefined): number | null {
  return text === undefined ? null : Number(text);
}
