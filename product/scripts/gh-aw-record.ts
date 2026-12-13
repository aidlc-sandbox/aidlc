// Executor of the gh-aw adapter's Agent record (core: core/gh-aw-record.ts, rendered by
// core/pull-request-body.ts), run by the generated workflow's `record` job after gh-aw's
// `safe_outputs`, with the agent App's token and no code of the Run:
//   gh-aw-record.ts <artifacts>
// <artifacts> is where the job downloaded this call's `<prefix>record-context`, `<prefix>agent`
// and `<prefix>detection`, each in a folder of its name. It renders the measured record and puts
// it in place of the one written before the run: in the pull request's body and, for a Revision,
// in its reply.
//
// Environment: GH_TOKEN (the agent App, pull requests write), REPOSITORY, PULL_REQUEST, COMMENT_ID
// (the Revision's reply, empty for a proposal), PREFIX (gh-aw's artifact prefix of this call),
// RETENTION_DAYS (how long the run keeps its artifacts).

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { GH_AW_RECORD_ARTIFACTS, GH_AW_RECORD_CONTEXT, ghAwRecord, type GhAwArtifact } from "./core/gh-aw-record.ts";
import { ghAwRecordSection, withMeasuredRecord, type PreRunRecordContext } from "./core/pull-request-body.ts";
import { call, summary } from "./github.ts";

function required(name: string): string {
  const value = process.env[name];
  if (value === undefined || value === "") {
    console.error(`::error::gh-aw-record: ${name} is not set`);
    process.exit(1);
  }
  return value;
}

/** A downloaded artifact's files by path; null when it was not downloaded. */
function artifact(folder: string, name: string): GhAwArtifact | null {
  const root = join(folder, name);
  if (!existsSync(root)) return null;
  const files: Record<string, string> = {};
  const walk = (relative: string): void => {
    for (const entry of readdirSync(join(root, relative))) {
      const path = relative === "" ? entry : `${relative}/${entry}`;
      const stat = statSync(join(root, path));
      if (stat.isDirectory()) walk(path);
      else if (stat.isFile()) files[path] = readFileSync(join(root, path), "utf8");
    }
  };
  walk("");
  return { name, files };
}

async function main(folder: string): Promise<void> {
  const token = required("GH_TOKEN");
  const repository = required("REPOSITORY");
  const pullRequest = Number(required("PULL_REQUEST"));
  const commentId = process.env["COMMENT_ID"] ?? "";
  const prefix = process.env["PREFIX"] ?? "";
  const retentionDays = Number(required("RETENTION_DAYS"));
  if (!Number.isInteger(pullRequest) || pullRequest <= 0) throw new Error(`PULL_REQUEST is ${process.env["PULL_REQUEST"]}: no pull request to write the record on`);

  const contextFile = join(folder, `${prefix}${GH_AW_RECORD_ARTIFACTS.context}`, GH_AW_RECORD_CONTEXT);
  if (!existsSync(contextFile)) throw new Error(`\`${prefix}${GH_AW_RECORD_ARTIFACTS.context}\` was not downloaded: the record written before the run stays`);
  const context = JSON.parse(readFileSync(contextFile, "utf8")) as PreRunRecordContext;
  const record = ghAwRecord({ prefix, agent: artifact(folder, `${prefix}${GH_AW_RECORD_ARTIFACTS.agent}`), detection: artifact(folder, `${prefix}${GH_AW_RECORD_ARTIFACTS.detection}`) });
  const transcript = `${prefix}${GH_AW_RECORD_ARTIFACTS.agent}`;
  const section = ghAwRecordSection(record, { ...context, transcript: { artifact: transcript, retentionDays } });

  const targets = [
    { what: `the body of #${pullRequest}`, path: `/repos/${repository}/pulls/${pullRequest}` },
    ...(commentId !== "" ? [{ what: `the reply ${commentId}`, path: `/repos/${repository}/issues/comments/${commentId}` }] : []),
  ];
  for (const target of targets) {
    const { body } = (await call(token, "GET", target.path)) as { body: string | null };
    const written = withMeasuredRecord(body ?? "", section, transcript);
    if (written === null) throw new Error(`${target.what} holds no Agent record written before the run`);
    if (written !== body) await call(token, "PATCH", target.path, { body: written });
  }
  await summary(
    [
      `### Agent record of \`${context.agent}\`, measured`,
      "",
      `Written in ${targets.map((t) => t.what).join(" and ")}.`,
      ...(record.missing.length > 0 ? ["", "Not read:", ...record.missing.map((m) => `- ${m}`)] : []),
    ].join("\n"),
  );
}

const [folder] = process.argv.slice(2);
if (!folder) {
  console.error("usage: gh-aw-record.ts <artifacts>");
  process.exit(2);
}
main(folder).catch((error: unknown) => {
  console.error(`::error::${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
