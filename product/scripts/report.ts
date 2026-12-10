// Executor of the Run history (core/run-history.ts) and of what is computed from it: the run
// report (core/run-report.ts), called by the home repository's workflow `report`, and the
// evidence pack (core/evidence-pack.ts), called by its workflow `evidence`. Run from the root of a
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

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { readEnvironment, readProduct } from "./configuration.ts";
import { isWorkItemPullRequest } from "./core/advance.ts";
import { evidencePack, evidenceSummary, type RepositoryHistory } from "./core/evidence-pack.ts";
import { mirrorActors, wakeOfMirror } from "./core/jira-mirror.ts";
import { isDeliveryStub, STUB } from "./core/provisioning.ts";
import type { HistoryPullRequest, RunHistory } from "./core/run-history.ts";
import { jacocoLines, jestLines, reportMarkdown, runReport, targetFilesToRead, type CoverageResult, type PlantedKey, type ReportSnapshot, type ReportTargetMain } from "./core/run-report.ts";
import { deliveryMain } from "./core/run-snapshot.ts";
import { catalogInterface } from "./core/target-checks.ts";
import { call, github, paged, summary } from "./github.ts";
import { readMain, textOnMain } from "./main-files.ts";
import { output, required } from "./repository.ts";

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

type User = { login: string } | null;

type RestPull = {
  number: number;
  title: string;
  html_url: string;
  user: User;
  state: "open" | "closed";
  draft?: boolean;
  created_at: string;
  closed_at: string | null;
  merged_at: string | null;
  body: string | null;
  head: { ref: string; sha: string; repo: { full_name: string } | null };
  base: { ref: string };
};

/** Every `aidlc/` pull request of a repository, as the Run history holds it. */
async function readPullRequests(token: string, repository: string): Promise<HistoryPullRequest[]> {
  const pulls = (await paged<RestPull>(token, `/repos/${repository}/pulls?state=all`)).filter((p) =>
    isWorkItemPullRequest({ headRef: p.head.ref, headRepository: p.head.repo?.full_name ?? null }, repository),
  );
  return Promise.all(
    pulls.map(async (p): Promise<HistoryPullRequest> => {
      const [reviews, lineComments, comments, commits, checks, bodyVersions] = await Promise.all([
        paged<{ id: number; user: User; state: string; body: string | null; submitted_at: string | null }>(token, `/repos/${repository}/pulls/${p.number}/reviews`),
        paged<{ pull_request_review_id: number | null; user: User; path: string; line: number | null; body: string; created_at: string }>(token, `/repos/${repository}/pulls/${p.number}/comments`),
        paged<{ id: number; user: User; body: string | null; created_at: string }>(token, `/repos/${repository}/issues/${p.number}/comments`),
        paged<{ sha: string; author: User; commit: { message: string; committer: { date: string } } }>(token, `/repos/${repository}/pulls/${p.number}/commits`),
        checkRunsOf(token, repository, p.head.sha),
        bodyVersionsOf(token, repository, p.number),
      ]);
      return {
        repository,
        number: p.number,
        title: p.title,
        url: p.html_url,
        author: p.user?.login ?? "",
        headRef: p.head.ref,
        baseRef: p.base.ref,
        state: p.state,
        draft: p.draft === true,
        createdAt: p.created_at,
        closedAt: p.closed_at,
        mergedAt: p.merged_at,
        body: p.body ?? "",
        bodyVersions,
        reviews: reviews.filter((r) => r.submitted_at !== null).map((r) => ({ id: r.id, login: r.user?.login ?? "", state: r.state, body: r.body ?? "", submittedAt: r.submitted_at! })),
        lineComments: lineComments.map((c) => ({ reviewId: c.pull_request_review_id, login: c.user?.login ?? "", path: c.path, line: c.line, body: c.body, createdAt: c.created_at })),
        comments: comments.map((c) => ({ id: c.id, login: c.user?.login ?? "", body: c.body ?? "", createdAt: c.created_at })),
        commits: commits.map((c) => ({ sha: c.sha, authorLogin: c.author?.login ?? null, message: c.commit.message, committedAt: c.commit.committer.date })),
        checkRuns: checks,
      };
    }),
  );
}

/** The check runs of a commit; null when the token may not read them. */
async function checkRunsOf(token: string, repository: string, sha: string): Promise<HistoryPullRequest["checkRuns"]> {
  const answer = await github(token, "GET", `/repos/${repository}/commits/${sha}/check-runs?per_page=100`);
  if (answer.status === 403) return null;
  if (answer.status !== 200) throw new Error(`GET the check runs of ${repository}@${sha} answered ${answer.status}`);
  return (answer.body as { check_runs: Array<{ name: string; conclusion: string | null }> }).check_runs.map((c) => ({ name: c.name, conclusion: c.conclusion }));
}

/**
 * The earlier versions of a pull request's body, oldest first: GitHub keeps every edit of it, and
 * each edit's `diff` holds the whole body as it was. A Revision rewrites the body with its own
 * Agent record, so the proposal's record is read here.
 */
async function bodyVersionsOf(token: string, repository: string, number: number): Promise<string[]> {
  const [owner, name] = repository.split("/");
  const query = `query($owner: String!, $name: String!, $number: Int!) { repository(owner: $owner, name: $name) { pullRequest(number: $number) { userContentEdits(first: 100) { nodes { editedAt diff } } } } }`;
  const answer = (await call(token, "POST", "/graphql", { query, variables: { owner, name, number } })) as {
    data?: { repository?: { pullRequest?: { userContentEdits?: { nodes?: Array<{ editedAt: string; diff: string | null }> } } } };
    errors?: unknown;
  };
  if (answer.errors) throw new Error(`the edits of the body of ${repository}#${number}: ${JSON.stringify(answer.errors).slice(0, 300)}`);
  const nodes = answer.data?.repository?.pullRequest?.userContentEdits?.nodes ?? [];
  return nodes
    .filter((n) => typeof n.diff === "string")
    .sort((a, b) => a.editedAt.localeCompare(b.editedAt))
    .map((n) => n.diff!);
}

async function branchesOf(token: string, repository: string): Promise<string[]> {
  const refs = (await call(token, "GET", `/repos/${repository}/git/matching-refs/heads/aidlc/`)) as Array<{ ref: string }>;
  return refs.map((r) => r.ref.slice("refs/heads/".length));
}

async function commitsOfMain(token: string, repository: string): Promise<Array<{ message: string; date: string }>> {
  const commits = await paged<{ commit: { message: string; committer: { date: string } } }>(token, `/repos/${repository}/commits?sha=main`);
  return commits.map((c) => ({ message: c.commit.message, date: c.commit.committer.date }));
}

async function read(reference: string, file: string): Promise<void> {
  const token = required("GH_TOKEN");
  const delivery = required("DELIVERY");
  const home = required("GITHUB_REPOSITORY");
  const owner = delivery.split("/")[0]!;

  // The dispatch only names a repository: it is read only if it is a Delivery repository of this home repository.
  if (!isDeliveryStub(await textOnMain(token, delivery, STUB), home)) {
    throw new Error(`${delivery} is not a Delivery repository of ${home}: its ${STUB} on main does not call the home repository's workflow`);
  }
  const readAt = new Date().toISOString();
  const deliveryRead = await readMain(token, delivery);
  if (!deliveryRead) throw new Error(`${delivery} has no main branch`);
  const { main } = deliveryMain(owner, deliveryRead.files);
  const deliveryCommits = await commitsOfMain(token, delivery);
  const firstCommitAt = deliveryCommits.at(-1)!.date;

  const pullRequests = await readPullRequests(token, delivery);
  const targets: Record<string, ReportTargetMain> = {};
  const existing: Array<{ id: string; kind: string; repository: string }> = [];
  for (const target of main.manifest?.targets ?? []) {
    // A repository the agent App cannot see, or one with no main yet, is a Target that does not exist yet.
    const files = await readMain(token, target.repository, targetFilesToRead);
    if (!files) continue;
    targets[target.id] = { branches: await branchesOf(token, target.repository), files: files.files, commits: (await commitsOfMain(token, target.repository)).map((c) => c.message) };
    pullRequests.push(...(await readPullRequests(token, target.repository)));
    existing.push({ id: target.id, kind: target.kind, repository: target.repository });
  }

  const catalogIndex = parse(readFileSync(join(reference, "catalog/index.yaml"), "utf8")) as { entries?: Array<{ id?: unknown; integration?: unknown }> } | null;
  const catalog = (catalogIndex?.entries ?? []).map((e) => {
    if (typeof e.id !== "string" || typeof e.integration !== "string") throw new Error("catalog/index.yaml: an entry has no `id` and `integration`");
    return catalogInterface(e.id, readFileSync(join(reference, e.integration), "utf8"));
  });
  const devkitIndex = parse(readFileSync(join(reference, "devkit/index.yaml"), "utf8")) as { entries?: Array<{ id?: unknown; kind?: unknown }> } | null;
  const devkitLibraries = (devkitIndex?.entries ?? []).filter((e) => e.kind === "library" && typeof e.id === "string").map((e) => e.id as string);

  const planted = environment().planted_cases;
  const history: RunHistory = { delivery, appLogin: `${required("APP_SLUG")}[bot]`, readAt, pullRequests };
  const snapshot: Omit<ReportSnapshot, "coverage"> = {
    history,
    revisionLimit: (readProduct(".") as { revision_limit: number }).revision_limit,
    firstCommitAt,
    delivery: { branches: await branchesOf(token, delivery), files: deliveryRead.files },
    targets,
    catalog,
    devkitLibraries,
    planted: planted === null ? null : ({ catalogReuse: planted.catalog_reuse, nearMiss: planted.near_miss, distantException: planted.distant_exception } satisfies PlantedKey),
  };
  writeFileSync(file, `${JSON.stringify(snapshot)}\n`);
  output({ targets: JSON.stringify(existing) });
  console.log(`Read ${pullRequests.length} pull requests of ${1 + existing.length} repositories; Targets that exist: ${existing.map((t) => t.id).join(", ") || "none"}.`);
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

/** The commits of `ref` in a checkout whose message has a line starting `Improvement:`, with the files each changed; the core reads the trailers. */
function improvementCommits(checkout: string, ref: string): RepositoryHistory["commits"] {
  const log = execFileSync("git", ["-C", checkout, "log", ref, "--grep=^Improvement:", "--format=%x1e%H%x1f%cI%x1f%B%x1f", "--name-only"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return log
    .split("\x1e")
    .filter((entry) => entry.trim() !== "")
    .map((entry) => {
      const [sha, date, message, files] = entry.split("\x1f");
      return { sha: sha!.trim(), date: date!.trim(), message: message!.trim(), files: (files ?? "").split("\n").map((f) => f.trim()).filter((f) => f !== "") };
    });
}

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
