// The transcripts in the Retrospective's view (Retrospective spec, "The Retrospective Agent",
// Transcripts; user stories 20 and 21). The transcript of an execution is the Actions artifact
// `transcript-<...>-<attempt>` of the run of the repository whose stub ran it, kept 30 days
// (agent-job.ts). The adapter's `read` job lists the artifacts of the run behind each event of the
// evidence pack, with the agent App's `Actions: read` token, downloads the transcripts that are
// still there into the inputs it hands to the agent job, and marks each event's transcript:
//
// - `present`, with the folder of the view that holds `transcript.jsonl` and `stderr.txt`;
// - `expired`, when the artifact is past its retention, or gone with a run older than it;
// - `unreadable`, with the reason: no Agent record names the execution, the App may not read the
//   run, the run holds no transcript of that attempt, the download failed, or the view's budget is
//   spent. The record of an execution on gh-aw names gh-aw's artifact of the Agent, which holds
//   no `transcript.jsonl`: it is marked without a download.
//
// Only the executions behind events are read, never every execution of the Run. Nothing here
// fails the job: a transcript that cannot be read is missing evidence, which the Agent declares.

import type { EvidencePack, Execution, TranscriptMark } from "./evidence-pack.ts";

/** How long the agent job keeps a transcript (`retention-days` of its upload). */
export const TRANSCRIPT_RETENTION_DAYS = 30;

/**
 * The most the transcripts of one view may weigh, as GitHub sizes their artifacts (compressed).
 * The Agent searches a transcript rather than reading it whole, so the budget bounds the inputs'
 * upload, not the Agent's context.
 */
export const TRANSCRIPT_BUDGET_BYTES = 200 * 1024 * 1024;

/** What the name of every transcript artifact of the Claude Code adapter starts with. */
const TRANSCRIPT_ARTIFACT = "transcript-";

/** The files of a transcript artifact the view keeps, at the artifact's root. */
export const TRANSCRIPT_FILES = ["transcript.jsonl", "stderr.txt"] as const;

/** The folder of the inputs, and of the view, that holds the transcripts. */
export const TRANSCRIPTS_FOLDER = "transcripts";

/** One key per execution: the run, and its artifact or attempt. */
export function executionKey(execution: Execution): string {
  return `${execution.repository}/${execution.run}/${execution.artifact ?? `attempt-${execution.attempt}`}`;
}

/** The executions behind the pack's events, each once, in the order of their first event. */
export function executionsToRead(pack: Pick<EvidencePack, "events">): Execution[] {
  const seen = new Map<string, Execution>();
  for (const event of pack.events) if (event.execution && !seen.has(executionKey(event.execution))) seen.set(executionKey(event.execution), event.execution);
  return [...seen.values()];
}

/** The answer to listing a run's artifacts: its HTTP status and, on 200, the artifacts. */
export type RunArtifacts = { status: number; artifacts: ReadonlyArray<{ id: number; name: string; expired: boolean; sizeInBytes: number }> };

/** What to do with one execution: download an artifact into a folder, or mark it as it is. */
export type TranscriptPlan = { download: { id: number; name: string; sizeInBytes: number; folder: string } } | { mark: TranscriptMark };

/**
 * The plan for every execution, in order, from the listing of its run's artifacts (absent when
 * there is no token that may read Actions). `now` decides whether a missing artifact expired;
 * the budget leaves out a transcript that would not fit, and keeps looking for smaller ones.
 */
export function transcriptPlans(
  executions: readonly Execution[],
  listings: ReadonlyMap<string, RunArtifacts> | null,
  now: string,
  budget: number = TRANSCRIPT_BUDGET_BYTES,
): Map<string, TranscriptPlan> {
  const plans = new Map<string, TranscriptPlan>();
  let left = budget;
  for (const execution of executions) {
    const key = executionKey(execution);
    if (execution.artifact !== null && !execution.artifact.startsWith(TRANSCRIPT_ARTIFACT)) {
      plans.set(key, { mark: unreadable(`\`${execution.artifact}\` is gh-aw's artifact of the Agent, which holds no transcript.jsonl: the engine's transcript is its agent-stdio.log, which the view does not take`) });
      continue;
    }
    const listing = listings?.get(key);
    const plan = listing === undefined ? { mark: unreadable("no token that may read the Actions of the Run's repositories was given") } : planOf(execution, listing, now);
    if ("download" in plan) {
      if (plan.download.sizeInBytes > left) {
        plans.set(key, { mark: unreadable(`left out: its ${megabytes(plan.download.sizeInBytes)} would pass the view's budget of ${megabytes(budget)} for transcripts`) });
        continue;
      }
      left -= plan.download.sizeInBytes;
    }
    plans.set(key, plan);
  }
  return plans;
}

function planOf(execution: Execution, listing: RunArtifacts, now: string): TranscriptPlan {
  const run = `run ${execution.run} of \`${execution.repository}\``;
  if (listing.status === 401 || listing.status === 403) return { mark: unreadable(`the agent App may not read the artifacts of ${run} (answered ${listing.status})`) };
  if (listing.status === 404 || listing.status === 410) return { mark: pastRetention(execution, now) ? expired(`${run} is gone, and older than the ${TRANSCRIPT_RETENTION_DAYS} days a transcript is kept`) : unreadable(`${run} is not found`) };
  if (listing.status !== 200) return { mark: unreadable(`listing the artifacts of ${run} answered ${listing.status}`) };
  const pattern = new RegExp(`^${TRANSCRIPT_ARTIFACT}.+-${execution.attempt}$`);
  const artifact = listing.artifacts.find((a) => (execution.artifact === null ? pattern.test(a.name) : a.name === execution.artifact));
  const name = execution.artifact === null ? `the transcript of attempt ${execution.attempt}` : `\`${execution.artifact}\``;
  if (artifact === undefined) return { mark: pastRetention(execution, now) ? expired(`${run} no longer holds ${name}`) : unreadable(`${run} holds no ${name}: its Agent may not have started`) };
  if (artifact.expired) return { mark: expired(`\`${artifact.name}\` of ${run} expired: a transcript is kept ${TRANSCRIPT_RETENTION_DAYS} days`) };
  return { download: { id: artifact.id, name: artifact.name, sizeInBytes: artifact.sizeInBytes, folder: `${execution.run}/${artifact.name}` } };
}

/** The mark of a download: present when it gave `transcript.jsonl`, unreadable with its cause otherwise. */
export function downloadedMark(download: { name: string; folder: string }, outcome: { files: readonly string[] } | { error: string }): TranscriptMark {
  if ("error" in outcome) return unreadable(`downloading \`${download.name}\` failed: ${outcome.error}`);
  if (!outcome.files.includes("transcript.jsonl")) return unreadable(`\`${download.name}\` holds no transcript.jsonl`);
  return { status: "present", folder: download.folder };
}

/** The pack with each event's transcript marked; an event no Agent record names an execution for is unreadable. */
export function markTranscripts(pack: EvidencePack, marks: ReadonlyMap<string, TranscriptMark>): EvidencePack {
  return {
    ...pack,
    events: pack.events.map((event) => ({
      ...event,
      transcript: event.execution === null ? unreadable("no Agent record or stop comment names the execution it follows") : (marks.get(executionKey(event.execution)) ?? unreadable("its execution was not read")),
    })),
  };
}

/**
 * The executions a Revision reads again: those whose transcript its committed pack marks present,
 * since the pack is not marked again. One that expired since is not in its view, and the Skill
 * tells the Agent so.
 */
export function executionsToReadAgain(pack: Pick<EvidencePack, "events">): Execution[] {
  return executionsToRead({ events: pack.events.filter((e) => e.transcript?.status === "present") });
}

/** How the pack's events stand, for the job summary: present, expired, unreadable. */
export function transcriptCounts(pack: Pick<EvidencePack, "events">): Record<TranscriptMark["status"], number> {
  const counts = { present: 0, expired: 0, unreadable: 0 };
  for (const event of pack.events) if (event.transcript) counts[event.transcript.status]++;
  return counts;
}

function pastRetention(execution: Execution, now: string): boolean {
  if (execution.startedAt === null) return false;
  return Date.parse(now) - Date.parse(execution.startedAt) > TRANSCRIPT_RETENTION_DAYS * 24 * 60 * 60 * 1000;
}

function expired(reason: string): TranscriptMark {
  return { status: "expired", reason };
}

function unreadable(reason: string): TranscriptMark {
  return { status: "unreadable", reason };
}

function megabytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
