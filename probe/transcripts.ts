// Throwaway probe, never merged: builds the evidence pack of the slice's Delivery repository as
// `read` does, then downloads the transcripts behind its events with the agent App's Actions token.
import { statSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { readRunSnapshot } from "../product/scripts/run-read.ts";
import { evidencePack } from "../product/scripts/core/evidence-pack.ts";
import { executionsToRead, markTranscripts, transcriptCounts, executionKey } from "../product/scripts/core/transcripts.ts";
import { readTranscripts } from "../product/scripts/transcript-download.ts";

const out = process.argv[2]!;
const token = process.env["GH_READ_TOKEN"]!;
const actions = process.env["GH_ACTIONS_TOKEN"] || null;
const { snapshot } = await readRunSnapshot(token, { delivery: "aidlc-sandbox/depreciation", home: "aidlc-sandbox/aidlc", appSlug: "aidlc-sandbox-agent", reference: process.env["REFERENCE"]!, revisionLimit: 5, planted: null });
const pack = evidencePack(snapshot, []);
const executions = executionsToRead(pack);
console.log(`events ${pack.events.length}, work items ${pack.workItems.length}, executions behind events ${executions.length}, executions of the Run ${pack.workItems.flatMap((w) => w.records).length}`);
const read = await readTranscripts(actions, executions, out, snapshot.history.readAt);
const marked = markTranscripts(pack, read.marks);
for (const e of executions) {
  const mark = read.marks.get(executionKey(e))!;
  let size = "";
  if (mark.status === "present") {
    const folder = join(out, "transcripts", mark.folder);
    size = readdirSync(folder).map((f) => `${f} ${statSync(join(folder, f)).size}`).join(", ");
  }
  console.log(`${executionKey(e)} ${e.startedAt ?? "-"}: ${mark.status} ${"reason" in mark ? mark.reason : size}`);
}
for (const e of marked.events) console.log(`event ${e.id}: ${e.transcript?.status}`);
console.log(JSON.stringify(transcriptCounts(marked)), `artifact bytes ${read.bytes}`, existsSync(join(out, "transcripts")) ? "" : "no transcripts folder");
