// Stopped Work items (spec, "Orchestration" and "Pull request body and comments"; ticket 26): what
// the adapter's `notify` job decides after a failed or cancelled job, and the "Work item stopped"
// comment that it, and `read` at `revision_limit`, post.
//
// - A Work item is stopped when its Agent will not start again until a person acts outside the
//   review: its last job failed or was cancelled, or its pull request had `revision_limit`
//   Revisions. Nothing is stored: "next work" reads the comment back by its marker.
// - The cause is the one the adapter wrote as the failed step's `cause` output before it exited
//   (the Agent's `max_turns`, the usage limit, the time limit, the path check, a refused working
//   tree...). A failed job that wrote none "failed: see the run"; a cancelled one reached its time
//   limit or was cancelled by hand.
// - An `agent` job cancelled before its first step waited in the queue of its branch and was
//   replaced by a newer run of the same Work item: nothing is stopped, the newer run goes on. So is
//   a `read` that refused the pull request: it is not an open Work item's.
// - The comment holds the cause, the run, the product SHA and the ways on, the last of them the
//   `retrospective` dispatch for a Run left stopped (ADR-0018), except on the Retrospective itself. It mentions nobody: the
//   person who asked for the Revision is the actor of the run, so GitHub tells them, and a cause
//   that quotes a path the Agent chose cannot mention anyone either.
// - A proposal has no pull request: `notify` writes the same text in the run's summary, next to
//   the claim, which every evaluation also lists.

/** Marks the agent App's "Work item stopped" comment. */
export const WORK_ITEM_STOPPED_MARKER = "<!-- aidlc:work-item-stopped -->";

/** The adapter's jobs after `guard`, in the order they run: `agent` and `publish` on Claude Code, `gh-aw` on gh-aw. */
export const ADAPTER_JOBS = ["read", "agent", "gh-aw", "publish"] as const;
export type AdapterJob = (typeof ADAPTER_JOBS)[number];

/** One entry of the workflow's `needs` context. */
export type JobState = { result: string; outputs?: Readonly<Record<string, string>> };

export type Stop =
  | { stopped: false; reason: string }
  | { stopped: true; job: AdapterJob; result: "failure" | "cancelled"; cause: string };

/** The jobs that call the gh-aw workflow of each Agent (ADR-0013); one of them runs. */
export const GH_AW_JOB_PREFIX = "gh-aw-";

/**
 * The workflow's `needs` with the gh-aw jobs, `gh-aw-<agent>`, as the one job `gh-aw`: the one
 * that failed or was cancelled, or else the one that ran.
 */
export function withGhAwJob(needs: Readonly<Record<string, JobState | undefined>>): Record<string, JobState | undefined> {
  const calls = Object.entries(needs).filter(([job]) => job.startsWith(GH_AW_JOB_PREFIX));
  const rest = Object.fromEntries(Object.entries(needs).filter(([job]) => !job.startsWith(GH_AW_JOB_PREFIX)));
  if (calls.length === 0) return rest;
  const stopped = calls.find(([, state]) => state?.result === "failure" || state?.result === "cancelled");
  const ran = calls.find(([, state]) => state?.result === "success");
  return { ...rest, "gh-aw": (stopped ?? ran ?? calls[0]!)[1] };
}

/** What the adapter's jobs ended as; `jobTimeouts` are the `timeout-minutes` known, to name them. */
export function stopOf(needs: Readonly<Record<string, JobState | undefined>>, jobTimeouts: Readonly<Partial<Record<AdapterJob, number>>>): Stop {
  for (const job of ADAPTER_JOBS) {
    const state = needs[job];
    if (!state || (state.result !== "failure" && state.result !== "cancelled")) continue;
    const outputs = state.outputs ?? {};
    if (job === "read" && outputs["refused"] === "true") {
      return { stopped: false, reason: `\`read\` refused the pull request: ${outputs["cause"] ?? "it is not an open Work item's"}` };
    }
    if (state.result === "cancelled" && job === "agent" && outputs["began"] !== "true") {
      return { stopped: false, reason: "the `agent` job was cancelled before its first step: it waited in the queue of its branch and a newer run of the same Work item replaced it" };
    }
    const written = (outputs["cause"] ?? "").trim();
    // A called workflow passes no step's cause: gh-aw's own logs say which job and why.
    const ghAw =
      state.result === "failure"
        ? "the gh-aw workflow failed: its path check, its threat detection, its Agent or a safe output; see the run, or `gh aw audit` with its id"
        : "the gh-aw workflow was cancelled: it reached its time limit, waited in the queue of its branch and a newer run replaced it, or someone cancelled the run";
    const cause =
      written !== ""
        ? written
        : job === "gh-aw"
          ? ghAw
          : state.result === "failure"
          ? `the \`${job}\` job failed at a step that names no cause: see the run`
          : `the \`${job}\` job was cancelled: it reached its time limit${jobTimeouts[job] ? ` of ${jobTimeouts[job]} minutes` : ""}, or someone cancelled the run`;
    return { stopped: true, job, result: state.result, cause };
  }
  return { stopped: false, reason: "no job of the adapter failed or was cancelled" };
}

/** Text that mentions nobody: an `@` before a name is followed by a word joiner, which GitHub does not link. */
export function withoutMentions(text: string): string {
  return text.replace(/@(?=[A-Za-z0-9])/g, "@⁠");
}

/** One line, at most `max` characters: a step output and a comment's cause line. */
export function oneLine(text: string, max = 1000): string {
  const line = text.replace(/\s*\r?\n\s*/g, " ").trim();
  return line.length <= max ? line : `${line.slice(0, max - 1)}…`;
}

export type StoppedNotice = {
  /** `owner/name` of the repository of the Work item. */
  repository: string;
  branch: string;
  /** null for a proposal, which has no pull request yet. */
  pullRequest: number | null;
  /** What stopped it, one line. */
  cause: string;
  /** Whether re-running the failed jobs can help: not at `revision_limit`. */
  rerun: boolean;
  run: { url: string; attempt: number };
  productSha: string;
  /** Extra markers after the stopped one, such as the limit's per review. */
  markers?: readonly string[];
};

/** The ways on, as list items. */
export function waysOn(notice: Pick<StoppedNotice, "repository" | "branch" | "pullRequest" | "rerun" | "run">): string[] {
  const dispatch = `dispatch the \`aidlc\` workflow of \`${notice.repository}\` with no inputs`;
  const ways: string[] = [];
  if (notice.rerun) {
    ways.push(
      notice.pullRequest === null
        ? `**re-run the failed jobs** of [the run](${notice.run.url}): they find the claim \`${notice.branch}\` and run the Agent again, with nothing claimed twice;`
        : `**re-run the failed jobs** of [the run](${notice.run.url}): the Revision runs again with the reviews it read;`,
    );
  }
  if (notice.pullRequest !== null) ways.push(`**push the change by hand** to \`${notice.branch}\`, then approve;`);
  // Closing an Amendment refuses it (ADR-0016): its Gaps count as answered, so it never starts again.
  ways.push(
    notice.pullRequest === null
      ? `**delete \`${notice.branch}\` and ${dispatch}**, to start the Work item again from nothing.`
      : notice.branch.startsWith("aidlc/amend/")
        ? `**close this pull request**, which refuses the Amendment: the Gaps it takes count as answered, and the assumptions they state stand.`
        : `**close this pull request, delete \`${notice.branch}\` and ${dispatch}**, to start the Work item again from nothing, with no Revision counted.`,
  );
  // A Run that stays stopped can still be looked back on (ADR-0018); its own Retrospective cannot.
  if (!notice.branch.startsWith("aidlc/retrospective/")) {
    ways.push("or, to leave the Run stopped or unfinished and look back on it, **dispatch the `retrospective` workflow of the home repository** with the name of the Delivery repository: it starts the Run's Retrospective.");
  }
  return ways;
}

/** The "Work item stopped" comment, or the same text for a proposal's run summary. */
export function workItemStopped(notice: StoppedNotice): string {
  const run = `[the run](${notice.run.url})${notice.run.attempt > 1 ? `, attempt ${notice.run.attempt}` : ""}`;
  const lines = [
    `### Work item stopped · \`${notice.branch}\``,
    "",
    `**Cause:** ${withoutMentions(oneLine(notice.cause))}`,
    "",
    `Its Agent does not start again until a person acts. Seen in ${run}, product \`${notice.productSha.slice(0, 7)}\`. The ways on:`,
    "",
    ...waysOn(notice).map((way) => `- ${way}`),
    "",
    `<sub>Northwind AI-SDLC · product <code>${notice.productSha.slice(0, 7)}</code></sub>`,
    WORK_ITEM_STOPPED_MARKER,
    ...(notice.markers ?? []),
  ];
  return `${lines.join("\n")}\n`;
}
