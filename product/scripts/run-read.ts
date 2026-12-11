// Executor helper: reads the Run history snapshot (core/run-history.ts, core/run-report.ts) with the
// agent App's read-only token, and the commits that carry an `Improvement:` trailer with git. Shared
// by report.ts (the run report and the `evidence` dispatch) and agent-job.ts (the evidence pack of
// the Retrospective, built in the adapter's `read` job before its Agent runs).

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { isWorkItemPullRequest } from "./core/advance.ts";
import type { RepositoryHistory } from "./core/evidence-pack.ts";
import { isDeliveryStub, STUB } from "./core/provisioning.ts";
import type { HistoryPullRequest, RunHistory } from "./core/run-history.ts";
import { targetFilesToRead, type PlantedKey, type ReportSnapshot, type ReportTargetMain } from "./core/run-report.ts";
import { deliveryMain } from "./core/run-snapshot.ts";
import { catalogInterface } from "./core/target-checks.ts";
import { call, github, paged } from "./github.ts";
import { readMain, textOnMain } from "./main-files.ts";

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


/**
 * The Run history snapshot of a Delivery repository, with the agent App's read-only token: every
 * `aidlc/` pull request of it and of its Targets (with the earlier versions of its body), `main`
 * of each, and the Catalog and the Devkit of `reference`, a checkout of the Reference repository
 * at the pinned tag. Refuses a repository that is not a Delivery repository of `home`. Also names
 * the Targets that exist.
 */
export async function readRunSnapshot(
  token: string,
  input: { delivery: string; home: string; appSlug: string; reference: string; revisionLimit: number; planted: PlantedKey | null },
): Promise<{ snapshot: Omit<ReportSnapshot, "coverage">; existing: Array<{ id: string; kind: string; repository: string }> }> {
  const { delivery, home } = input;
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

  const catalogIndex = parse(readFileSync(join(input.reference, "catalog/index.yaml"), "utf8")) as { entries?: Array<{ id?: unknown; integration?: unknown }> } | null;
  const catalog = (catalogIndex?.entries ?? []).map((e) => {
    if (typeof e.id !== "string" || typeof e.integration !== "string") throw new Error("catalog/index.yaml: an entry has no `id` and `integration`");
    return catalogInterface(e.id, readFileSync(join(input.reference, e.integration), "utf8"));
  });
  const devkitIndex = parse(readFileSync(join(input.reference, "devkit/index.yaml"), "utf8")) as { entries?: Array<{ id?: unknown; kind?: unknown }> } | null;
  const devkitLibraries = (devkitIndex?.entries ?? []).filter((e) => e.kind === "library" && typeof e.id === "string").map((e) => e.id as string);

  const history: RunHistory = { delivery, appLogin: `${input.appSlug}[bot]`, readAt, pullRequests };
  const snapshot: Omit<ReportSnapshot, "coverage"> = {
    history,
    revisionLimit: input.revisionLimit,
    firstCommitAt,
    delivery: { branches: await branchesOf(token, delivery), files: deliveryRead.files },
    targets,
    catalog,
    devkitLibraries,
    planted: input.planted,
  };
  return { snapshot, existing };
}

/** The commits of `ref` in a checkout whose message has a line starting `Improvement:`, with the files each changed; the core reads the trailers. */
export function improvementCommits(checkout: string, ref: string): RepositoryHistory["commits"] {
  const log = execFileSync("git", ["-C", checkout, "log", ref, "--grep=^Improvement:", "--format=%x1e%H%x1f%cI%x1f%B%x1f", "--name-only"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return log
    .split("\x1e")
    .filter((entry) => entry.trim() !== "")
    .map((entry) => {
      const [sha, date, message, files] = entry.split("\x1f");
      return { sha: sha!.trim(), date: date!.trim(), message: message!.trim(), files: (files ?? "").split("\n").map((f) => f.trim()).filter((f) => f !== "") };
    });
}
