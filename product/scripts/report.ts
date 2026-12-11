// Executor of the Run history (core/run-history.ts) and of what is computed from it: the run
// report (core/run-report.ts), called by the home repository's workflow `report`, and the
// evidence pack (core/evidence-pack.ts), called by its workflow `evidence`; the reading is in
// run-read.ts, which the adapter shares. Run from the root of a
// checkout of the home repository, one subcommand per job:
//
//   node product/scripts/report.ts guard [<what>]
//     No secret. Reads the wake (GITHUB_EVENT_NAME, GITHUB_EVENT_PATH) and the environment file
//     that AIDLC_ENVIRONMENT names; prints the logins admitted (`actors`) and the Delivery
//     repository it names (`delivery`). <what> names the workflow in its summary.
//   node product/scripts/report.ts read <reference> <file>
//     `agent`, with the agent App's read-only token (GH_TOKEN) and slug (APP_SLUG). Checks that
//     DELIVERY is a Delivery repository of the home repository (GITHUB_REPOSITORY), then reads the
//     Run history (every `aidlc/` pull request of it and of its Targets, with the earlier
//     versions of its body), `main` of each, and the Catalog and the Devkit of <reference>, a
//     checkout of the Reference repository at the pinned tag. Writes the snapshot to <file> and
//     prints `targets`, the Targets that exist, for the coverage builds.
//   node product/scripts/report.ts coverage <kind> <target checkout> <file>
//     No secret. After the build of a Target's `main` (BUILD: its outcome), reads the JaCoCo or
//     Jest whole-module line coverage and writes it to <file>.
//   node product/scripts/report.ts report <snapshot> <coverage folder> <out folder>
//     No secret. Computes the report, writes `report.md` and `metrics.json` to <out folder> and
//     the report to the job summary.
//   node product/scripts/report.ts pack <snapshot> <home checkout> <reference checkout> <out folder>
//     No secret. Reads with git the commits that carry an `Improvement:` trailer: on `main` of
//     <home checkout> (GITHUB_REPOSITORY), fetched whole, and up to the pinned tag in <reference
//     checkout> (REFERENCE, REFERENCE_TAG). Builds the evidence pack, writes `evidence.json` to
//     <out folder> and its events per kind to the job summary.
//
// Nothing is kept: the report and the pack are computed again from git and pull requests on every run.

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readEnvironment, readProduct } from "./configuration.ts";
import { evidencePack, evidenceSummary, type RepositoryHistory } from "./core/evidence-pack.ts";
import { mirrorActors, wakeOfMirror } from "./core/jira-mirror.ts";
import { jacocoLines, jestLines, reportMarkdown, runReport, type CoverageResult, type PlantedKey, type ReportSnapshot } from "./core/run-report.ts";
import { summary } from "./github.ts";
import { output, required } from "./repository.ts";
import { improvementCommits, readRunSnapshot } from "./run-read.ts";

type Environment = {
  github: { organization: string; operator: string; agent_app: string };
  planted_cases: { catalog_reuse: string; near_miss: string; distant_exception: string[] } | null;
};

function environment(): Environment {
  return readEnvironment(".", process.env["AIDLC_ENVIRONMENT"]) as Environment;
}

// ---------------------------------------------------------------------------------------------

async function guard(what = "the run report"): Promise<void> {
  const env = environment();
  const name = required("GITHUB_EVENT_NAME");
  const event = JSON.parse(readFileSync(required("GITHUB_EVENT_PATH"), "utf8")) as { client_payload?: Record<string, unknown>; inputs?: Record<string, string> };
  const actors = mirrorActors(name, { operator: env.github.operator, agentApp: env.github.agent_app });
  const repository = event.inputs?.["repository"];
  const wake = wakeOfMirror({ name, payload: event.client_payload ?? {}, inputs: { repository } }, env.github.organization, what);
  if ("problem" in wake) throw new Error(wake.problem);
  output({ actors: JSON.stringify(actors), delivery: wake.delivery });
  await summary(`### ${what[0]!.toUpperCase()}${what.slice(1)} woken by \`${name}\`\n\nThe Run of \`${wake.delivery}\`. Admitted: ${actors.map((a) => `\`${a}\``).join(", ")}.\n`);
}

// ---------------------------------------------------------------------------------------------

async function read(reference: string, file: string): Promise<void> {
  const planted = environment().planted_cases;
  const { snapshot, existing } = await readRunSnapshot(required("GH_TOKEN"), {
    delivery: required("DELIVERY"),
    home: required("GITHUB_REPOSITORY"),
    appSlug: required("APP_SLUG"),
    reference,
    revisionLimit: (readProduct(".") as { revision_limit: number }).revision_limit,
    planted: planted === null ? null : ({ catalogReuse: planted.catalog_reuse, nearMiss: planted.near_miss, distantException: planted.distant_exception } satisfies PlantedKey),
  });
  writeFileSync(file, `${JSON.stringify(snapshot)}\n`);
  output({ targets: JSON.stringify(existing) });
  console.log(`Read ${snapshot.history.pullRequests.length} pull requests of ${1 + existing.length} repositories; Targets that exist: ${existing.map((t) => t.id).join(", ") || "none"}.`);
}

// ---------------------------------------------------------------------------------------------

function coverage(kind: string, checkout: string, file: string): void {
  const build = process.env["BUILD"] === "success" ? "passed" : "failed";
  let result: CoverageResult;
  const source = kind === "service" ? join(checkout, "target/site/jacoco/jacoco.xml") : join(checkout, "coverage/coverage-summary.json");
  if (kind !== "service" && kind !== "app") result = { problem: `the kind "${kind}" has no coverage report` };
  else if (!existsSync(source)) result = { problem: `the build wrote no ${kind === "service" ? "JaCoCo" : "Jest"} report` };
  else {
    const lines = kind === "service" ? jacocoLines(readFileSync(source, "utf8")) : jestLines(readFileSync(source, "utf8"));
    result = lines === null ? { problem: `the ${kind === "service" ? "JaCoCo" : "Jest"} report has no line counter` } : { tool: kind === "service" ? "JaCoCo" : "Jest", ...lines, build };
  }
  writeFileSync(file, `${JSON.stringify(result)}\n`);
  console.log(JSON.stringify(result));
}

// ---------------------------------------------------------------------------------------------

async function report(snapshotFile: string, coverageFolder: string, out: string): Promise<void> {
  const snapshot = JSON.parse(readFileSync(snapshotFile, "utf8")) as Omit<ReportSnapshot, "coverage">;
  const measured: Record<string, CoverageResult> = {};
  if (existsSync(coverageFolder)) {
    // One folder per Target, `coverage-<id>`, as the coverage jobs uploaded them.
    for (const folder of readdirSync(coverageFolder)) {
      const path = join(coverageFolder, folder, "coverage.json");
      if (folder.startsWith("coverage-") && existsSync(path)) measured[folder.slice("coverage-".length)] = JSON.parse(readFileSync(path, "utf8")) as CoverageResult;
    }
  }
  // A Target that exists but whose build left nothing was built and failed before any report.
  for (const id of Object.keys(snapshot.targets)) measured[id] ??= { problem: "its coverage job left no result" };
  const result = runReport({ ...snapshot, coverage: measured });
  const markdown = reportMarkdown(result);
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "report.md"), markdown);
  writeFileSync(join(out, "metrics.json"), `${JSON.stringify(result, null, 2)}\n`);
  await summary(markdown);
}

// ---------------------------------------------------------------------------------------------

async function pack(snapshotFile: string, home: string, reference: string, out: string): Promise<void> {
  const snapshot = JSON.parse(readFileSync(snapshotFile, "utf8")) as Omit<ReportSnapshot, "coverage">;
  const tag = required("REFERENCE_TAG");
  const histories: RepositoryHistory[] = [
    { repository: required("GITHUB_REPOSITORY"), ref: "main", commits: improvementCommits(home, "refs/remotes/origin/main") },
    { repository: required("REFERENCE"), ref: tag, commits: improvementCommits(reference, "HEAD") },
  ];
  const result = evidencePack(snapshot, histories);
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "evidence.json"), `${JSON.stringify(result, null, 2)}\n`);
  await summary(evidenceSummary(result));
  console.log(`${result.events.length} events over ${result.workItems.length} Work items; ${result.improvements.applied.length} applied Improvements.`);
}

// ---------------------------------------------------------------------------------------------

const [command, ...args] = process.argv.slice(2);
try {
  if (command === "guard" && args.length <= 1) await guard(args[0]);
  else if (command === "read" && args.length === 2) await read(args[0]!, args[1]!);
  else if (command === "coverage" && args.length === 3) coverage(args[0]!, args[1]!, args[2]!);
  else if (command === "report" && args.length === 3) await report(args[0]!, args[1]!, args[2]!);
  else if (command === "pack" && args.length === 4) await pack(args[0]!, args[1]!, args[2]!, args[3]!);
  else {
    console.error("usage: report.ts guard [<what>] | read <reference> <file> | coverage <kind> <target checkout> <file> | report <snapshot> <coverage folder> <out folder> | pack <snapshot> <home checkout> <reference checkout> <out folder>");
    process.exitCode = 2;
  }
} catch (error) {
  console.log(`::error title=${command === "pack" ? "evidence pack" : "run report"}::${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
