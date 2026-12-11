// Executor helper of the Retrospective's `read` (core: core/transcripts.ts): lists the artifacts
// of the run behind each execution, with the agent App's `Actions: read` token, and downloads the
// transcripts the core plans into the inputs folder. Nothing here throws: a listing or a download
// that fails is a mark, never a failed job.

import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Execution, TranscriptMark } from "./core/evidence-pack.ts";
import { downloadedMark, executionKey, TRANSCRIPT_FILES, transcriptPlans, TRANSCRIPTS_FOLDER, type RunArtifacts } from "./core/transcripts.ts";
import { github } from "./github.ts";

type RestArtifact = { id: number; name: string; expired: boolean; size_in_bytes: number };

/** Every artifact of a run, or the status that refused the listing. */
async function runArtifacts(token: string, execution: Execution): Promise<RunArtifacts> {
  const artifacts: RunArtifacts["artifacts"][number][] = [];
  for (let page = 1; ; page++) {
    let answer;
    try {
      answer = await github(token, "GET", `/repos/${execution.repository}/actions/runs/${execution.run}/artifacts?per_page=100&page=${page}`);
    } catch {
      return { status: 0, artifacts: [] };
    }
    if (answer.status !== 200) return { status: answer.status, artifacts: [] };
    const batch = (answer.body as { artifacts?: RestArtifact[] }).artifacts ?? [];
    artifacts.push(...batch.map((a) => ({ id: a.id, name: a.name, expired: a.expired, sizeInBytes: a.size_in_bytes })));
    if (batch.length < 100) return { status: 200, artifacts };
  }
}

/**
 * Downloads one artifact's zip and keeps its transcript files, as regular files only: a link in
 * the zip would carry a file of the runner into the inputs the job uploads. The API answers with a
 * redirect to storage, which is followed without the token.
 */
async function download(token: string, repository: string, id: number, to: string): Promise<{ files: string[] } | { error: string }> {
  const base = process.env["GITHUB_API_URL"] ?? "https://api.github.com";
  const scratch = mkdtempSync(join(tmpdir(), "transcript-"));
  try {
    const answer = await fetch(`${base}/repos/${repository}/actions/artifacts/${id}/zip`, {
      headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}`, "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "northwind-aidlc" },
      redirect: "manual",
    });
    const location = answer.headers.get("location");
    if (answer.status !== 302 || location === null) return { error: `the API answered ${answer.status}` };
    const zip = await fetch(location);
    if (!zip.ok) return { error: `the storage answered ${zip.status}` };
    const file = join(scratch, "artifact.zip");
    writeFileSync(file, Buffer.from(await zip.arrayBuffer()));
    const extracted = join(scratch, "files");
    mkdirSync(extracted);
    try {
      // Only the two named files; unzip warns, and exits 11, when one is not in the archive.
      execFileSync("unzip", ["-qq", "-o", file, ...TRANSCRIPT_FILES, "-d", extracted], { stdio: ["ignore", "ignore", "pipe"] });
    } catch (error) {
      if ((error as { status?: number }).status !== 11) return { error: `unzip failed: ${String((error as Error).message).split("\n")[0]}` };
    }
    mkdirSync(to, { recursive: true });
    const kept: string[] = [];
    for (const name of TRANSCRIPT_FILES) {
      const path = join(extracted, name);
      if (!existsSync(path) || !lstatSync(path).isFile()) continue;
      copyFileSync(path, join(to, name));
      kept.push(name);
    }
    return { files: kept };
  } catch (error) {
    return { error: String((error as Error).message).split("\n")[0]! };
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

/**
 * The transcripts of the given executions, downloaded under `<out>/transcripts/`, and the mark of
 * each by its key. With no token, every one is unreadable.
 */
export async function readTranscripts(token: string | null, executions: readonly Execution[], out: string, now: string): Promise<{ marks: Map<string, TranscriptMark>; bytes: number }> {
  let listings: Map<string, RunArtifacts> | null = null;
  if (token !== null) {
    listings = new Map();
    const byRun = new Map<string, Promise<RunArtifacts>>();
    for (const execution of executions) {
      const run = `${execution.repository}/${execution.run}`;
      if (!byRun.has(run)) byRun.set(run, runArtifacts(token, execution));
      listings.set(executionKey(execution), await byRun.get(run)!);
    }
  }
  const plans = transcriptPlans(executions, listings, now);
  const marks = new Map<string, TranscriptMark>();
  let bytes = 0;
  for (const execution of executions) {
    const key = executionKey(execution);
    const plan = plans.get(key)!;
    if ("mark" in plan) {
      marks.set(key, plan.mark);
      continue;
    }
    const outcome = await download(token!, execution.repository, plan.download.id, join(out, TRANSCRIPTS_FOLDER, plan.download.folder));
    const mark = downloadedMark(plan.download, outcome);
    if (mark.status === "present") bytes += plan.download.sizeInBytes;
    else rmSync(join(out, TRANSCRIPTS_FOLDER, plan.download.folder), { recursive: true, force: true });
    marks.set(key, mark);
  }
  return { marks, bytes };
}
