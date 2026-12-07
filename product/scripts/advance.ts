// Executor of an evaluation of the Run (cores: core/advance.ts, core/run-snapshot.ts,
// core/next-work.ts), called by the reusable workflow `evaluate`. Run from the root of a checkout
// of the home repository at the product SHA. The environment file is the one naming the
// organization (GITHUB_REPOSITORY_OWNER).
//
// In the `guard` job, which holds no secret:
//   plan
//     Prints the logins admitted (`actors`): the operator only.
// In the `advance` job, which runs no Agent:
//   evaluate <file>
//     With the agent App's read-only token (GH_TOKEN) and slug (APP_SLUG), reads the snapshot of
//     every repository of the Run of DELIVERY (`owner/name`): `main` of the Delivery repository,
//     the Targets of its manifest that exist, their `aidlc/` branches and pull requests. Calls
//     "next work" and writes the work and the claims to <file>; prints `claim_repositories`, the
//     names of the repositories to claim in (empty for none), for the token that claims.
//   claim <file>
//     With the agent App's token that may write to those repositories (GH_TOKEN, unset when there
//     is nothing to claim), creates each claim's branch; one that fails is left to the next
//     evaluation. Prints the `agent` job's `matrix` and
//     `run_over`, and writes the summary (TRIGGER names what woke the evaluation).

import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { readEnvironments, readProduct } from "./configuration.ts";
import { claimOutcome, claimRepositories, claimsOf, evaluationSummary, isWorkItemPullRequest, matrixOf, type Claim, type ClaimOutcome } from "./core/advance.ts";
import { nextWork, type NextWork, type NextWorkSnapshot, type PullRequest, type RepositorySnapshot } from "./core/next-work.ts";
import { admittedActors } from "./core/revision.ts";
import { deliveryMain, filesToRead, targetMain, type MainFiles } from "./core/run-snapshot.ts";
import { environmentForOrganization } from "./core/stub-dispatches.ts";
import { call, github, paged, summary } from "./github.ts";

function required(name: string): string {
  const value = process.env[name];
  if (value === undefined || value === "") throw new Error(`${name} is not set`);
  return value;
}

function output(values: Record<string, string>): void {
  const lines = Object.entries(values).map(([key, value]) => `${key}=${value}\n`).join("");
  const file = process.env["GITHUB_OUTPUT"];
  if (file) appendFileSync(file, lines);
  else process.stdout.write(lines);
}

function plan(): void {
  const environment = environmentForOrganization(readEnvironments("."), required("GITHUB_REPOSITORY_OWNER")).value as { github: { operator: string } };
  output({ actors: JSON.stringify(admittedActors(environment.github.operator, {}, process.env["GITHUB_EVENT_NAME"] ?? "")) });
}

type User = { login: string } | null;

/**
 * `main` of a repository: its commit, its files with their blob SHAs, and the texts `filesToRead`
 * names; null while the repository has no `main` yet, as just after provisioning created it.
 */
async function readMain(token: string, repository: string): Promise<{ sha: string; files: MainFiles } | null> {
  const ref = await github(token, "GET", `/repos/${repository}/git/ref/heads/main`);
  if (ref.status === 404 || ref.status === 409) return null;
  if (ref.status !== 200) throw new Error(`GET the main branch of ${repository} answered ${ref.status}`);
  const sha = (ref.body as { object: { sha: string } }).object.sha;
  const tree = (await call(token, "GET", `/repos/${repository}/git/trees/${sha}?recursive=1`)) as { truncated: boolean; tree: Array<{ path: string; type: string; sha: string }> };
  if (tree.truncated) throw new Error(`the tree of main of ${repository} is too large to read in one call`);
  const blobs = tree.tree.filter((entry) => entry.type === "blob").map((entry) => ({ path: entry.path, sha: entry.sha }));
  const wanted = filesToRead(blobs.map((b) => b.path));
  const texts = await Promise.all(
    wanted.map(async (path) => {
      const blob = (await call(token, "GET", `/repos/${repository}/git/blobs/${blobs.find((b) => b.path === path)!.sha}`)) as { content: string; encoding: string };
      return [path, Buffer.from(blob.content, blob.encoding === "base64" ? "base64" : "utf8").toString("utf8")] as const;
    }),
  );
  return { sha, files: { tree: blobs, texts: Object.fromEntries(texts) } };
}

/**
 * The `aidlc/` branches and their pull requests. Only an open pull request's reviews, comments and
 * last commit matter to "next work". Gaps and the pull requests an Amendment answers are parsed
 * from the bodies by ticket 65; until then none is read.
 */
async function readWork(token: string, repository: string): Promise<RepositorySnapshot> {
  const refs = (await call(token, "GET", `/repos/${repository}/git/matching-refs/heads/aidlc/`)) as Array<{ ref: string }>;
  const pulls = (
    await paged<{ number: number; state: "open" | "closed"; merged_at: string | null; head: { ref: string; sha: string; repo: { full_name: string } | null } }>(token, `/repos/${repository}/pulls?state=all`)
  ).filter((p) => isWorkItemPullRequest({ headRef: p.head.ref, headRepository: p.head.repo?.full_name ?? null }, repository));
  const pullRequests = await Promise.all(
    pulls.map(async (p): Promise<PullRequest> => {
      const closed = { number: p.number, headRef: p.head.ref, state: p.state, mergedAt: p.merged_at, lastCommitAt: "", reviews: [], comments: [], gaps: [], answers: [] };
      if (p.state !== "open") return closed;
      const [reviews, comments, head] = await Promise.all([
        paged<{ user: User; state: string; submitted_at: string | null }>(token, `/repos/${repository}/pulls/${p.number}/reviews`),
        paged<{ user: User; body: string | null; created_at: string }>(token, `/repos/${repository}/issues/${p.number}/comments`),
        call(token, "GET", `/repos/${repository}/commits/${p.head.sha}`) as Promise<{ commit: { committer: { date: string } } }>,
      ]);
      return {
        ...closed,
        lastCommitAt: head.commit.committer.date,
        reviews: reviews.filter((r) => r.submitted_at !== null).map((r) => ({ login: r.user?.login ?? "", state: r.state, submittedAt: r.submitted_at! })),
        comments: comments.map((c) => ({ login: c.user?.login ?? "", body: c.body ?? "", createdAt: c.created_at })),
      };
    }),
  );
  return { branches: refs.map((r) => r.ref.slice("refs/heads/".length)), pullRequests };
}

type Evaluation = { delivery: string; work: NextWork; claims: Claim[] };

async function evaluate(file: string): Promise<void> {
  const token = required("GH_TOKEN");
  const delivery = required("DELIVERY");
  const owner = delivery.split("/")[0]!;
  const product = readProduct(".") as { revision_limit: number };

  const deliveryRead = await readMain(token, delivery);
  if (!deliveryRead) throw new Error(`${delivery} has no main branch`);
  const { code, main } = deliveryMain(owner, deliveryRead.files);
  const mainShas: Record<string, string> = { [delivery]: deliveryRead.sha };
  const targets: Record<string, NextWorkSnapshot["targets"][string]> = {};
  for (const target of main.manifest?.targets ?? []) {
    // A repository the agent App cannot see, or one with no main yet, is a Target that does not exist yet.
    const read = await readMain(token, target.repository);
    if (!read) continue;
    mainShas[target.repository] = read.sha;
    targets[target.id] = { ...(await readWork(token, target.repository)), main: targetMain(read.files.tree, target) };
  }
  const snapshot: NextWorkSnapshot = {
    code,
    revisionLimit: product.revision_limit,
    appLogin: `${required("APP_SLUG")}[bot]`,
    delivery: { name: delivery, ...(await readWork(token, delivery)), main },
    targets,
  };

  const work = nextWork(snapshot);
  const claims = claimsOf(work, mainShas);
  const evaluation: Evaluation = { delivery, work, claims };
  writeFileSync(file, `${JSON.stringify(evaluation, null, 2)}\n`);
  output({ claim_repositories: claimRepositories(claims).join(",") });
}

/** Creates each claim's branch; GitHub creates a ref atomically, so a racing evaluation finds it there. */
async function claim(file: string): Promise<void> {
  const { delivery, work, claims } = JSON.parse(readFileSync(file, "utf8")) as Evaluation;
  const outcomes: ClaimOutcome[] = [];
  // A claim that fails leaves its Work item unclaimed for the next evaluation; the others still start.
  for (const c of claims) {
    try {
      const answer = await github(required("GH_TOKEN"), "POST", `/repos/${c.repository}/git/refs`, { ref: `refs/heads/${c.branch}`, sha: c.sha });
      outcomes.push(claimOutcome(c, answer.status, answer.body));
    } catch (error) {
      outcomes.push({ repository: c.repository, branch: c.branch, created: false, failed: error instanceof Error ? error.message : String(error) });
    }
  }
  const matrix = matrixOf(work, outcomes);
  output({ matrix: JSON.stringify(matrix), run_over: String(work.runOver) });
  await summary(evaluationSummary({ delivery, trigger: required("TRIGGER"), work, outcomes, matrix }));
}

const [command, ...args] = process.argv.slice(2);
try {
  if (command === "plan" && args.length === 0) plan();
  else if (command === "evaluate" && args.length === 1) await evaluate(args[0]!);
  else if (command === "claim" && args.length === 1) await claim(args[0]!);
  else {
    console.error("usage: advance.ts plan | evaluate <file> | claim <file>");
    process.exitCode = 2;
  }
} catch (error) {
  console.log(`::error title=evaluation::${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
