// Executor of the scope dispatch (core: core/scope.ts), called by the home repository's `scope`
// workflow. Run from the root of a checkout of the home repository.
//
//   plan <plan file>
//     Prints the operator (`operator`), then reads the dispatch (CONTEXT, EPICS, ACTOR,
//     TRIGGERING_ACTOR, GITHUB_REF) and, with GH_TOKEN, the Delivery repository it names: its
//     stub, `main`, its branches under `aidlc/scope/` and its open pull requests from them.
//     Prints every refusal and exits non-zero, or writes the plan.
//   open <plan file>
//     With an agent App token that may write to the Delivery repository's contents and pull
//     requests (GH_TOKEN): writes one commit on the `main` commit read, changing only
//     docs/run.yaml, points the branch at it and opens the pull request.

import { readFileSync, writeFileSync } from "node:fs";
import { readEnvironment } from "./configuration.ts";
import { planScope, SCOPE_BRANCH_PREFIX, scopeDispatch, type ScopePlan } from "./core/scope.ts";
import { call, github, paged, summary } from "./github.ts";
import { readMain } from "./main-files.ts";
import { output, required } from "./repository.ts";

const STUB = ".github/workflows/aidlc.yml";

async function refuse(refusals: readonly string[]): Promise<void> {
  await summary(["### The Run scope is refused", "", "Nothing was opened.", "", ...refusals.map((r) => `- ${r}`)].join("\n"));
  for (const refusal of refusals) console.log(`::error title=scope refused::${refusal.replace(/\n/g, " ")}`);
  process.exitCode = 1;
}

/** The repository's stub at `main`; null when it has none or the token cannot see the repository. */
async function readStub(token: string, repository: string): Promise<string | null> {
  const response = await github(token, "GET", `/repos/${repository}/contents/${STUB}?ref=main`);
  if (response.status === 404) return null;
  if (response.status !== 200) throw new Error(`GET ${STUB} of ${repository} answered ${response.status}`);
  const file = response.body as { content: string; encoding: string };
  return Buffer.from(file.content, file.encoding === "base64" ? "base64" : "utf8").toString("utf8");
}

async function plan(planFile: string): Promise<void> {
  const environment = readEnvironment(".", process.env["AIDLC_ENVIRONMENT"]) as { github?: { operator?: unknown } };
  output({ operator: String(environment.github?.operator ?? "") });

  const step1 = scopeDispatch({
    request: { context: required("CONTEXT"), epics: process.env["EPICS"] ?? "" },
    actor: required("ACTOR"),
    triggeringActor: required("TRIGGERING_ACTOR"),
    ref: required("GITHUB_REF"),
    environment,
  });
  if ("refusals" in step1) return refuse(step1.refusals);

  const token = required("GH_TOKEN");
  const { delivery } = step1;
  const deliveryStub = await readStub(token, delivery);
  const known = deliveryStub !== null;
  const refs = known ? ((await call(token, "GET", `/repos/${delivery}/git/matching-refs/heads/${SCOPE_BRANCH_PREFIX}`)) as Array<{ ref: string }>) : [];
  const pulls = known ? await paged<{ number: number; head: { ref: string; repo: { full_name: string } | null } }>(token, `/repos/${delivery}/pulls?state=open`) : [];
  const home = required("GITHUB_REPOSITORY");

  const result = planScope({
    homeRepository: home,
    delivery,
    scope: step1.scope,
    deliveryStub,
    main: known ? await readMain(token, delivery) : null,
    scopeBranches: refs.map((r) => r.ref.slice("refs/heads/".length)),
    openScopePullRequests: pulls
      .filter((p) => p.head.repo?.full_name === delivery && p.head.ref.startsWith(SCOPE_BRANCH_PREFIX))
      .map((p) => ({ number: p.number, headRef: p.head.ref })),
    product: `${home}@${required("GITHUB_SHA")}`,
    runUrl: `${process.env["GITHUB_SERVER_URL"] ?? "https://github.com"}/${home}/actions/runs/${required("GITHUB_RUN_ID")}`,
    actor: required("ACTOR"),
  });
  if ("refusals" in result) return refuse(result.refusals);
  writeFileSync(planFile, `${JSON.stringify(result.plan, null, 2)}\n`);
  console.log(`planned ${result.plan.branch} in ${result.plan.repository}: ${planFile}`);
  output({ delivery: result.plan.repository.split("/")[1]! });
}

async function open(planFile: string): Promise<void> {
  const token = required("GH_TOKEN");
  const p = JSON.parse(readFileSync(planFile, "utf8")) as ScopePlan;
  const repo = `/repos/${p.repository}`;
  const base = (await call(token, "GET", `${repo}/git/commits/${p.base}`)) as { tree: { sha: string } };
  const tree = (await call(token, "POST", `${repo}/git/trees`, { base_tree: base.tree.sha, tree: [{ path: p.path, mode: "100644", type: "blob", content: p.content }] })) as { sha: string };
  const commit = (await call(token, "POST", `${repo}/git/commits`, { message: p.commitMessage, tree: tree.sha, parents: [p.base] })) as { sha: string };
  if (p.moveBranch) await call(token, "PATCH", `${repo}/git/refs/heads/${p.branch}`, { sha: commit.sha, force: true });
  else await call(token, "POST", `${repo}/git/refs`, { ref: `refs/heads/${p.branch}`, sha: commit.sha });
  const pull = (await call(token, "POST", `${repo}/pulls`, { title: p.title, head: p.branch, base: "main", body: p.body })) as { number: number; html_url: string };
  await summary(`### Pull request of the Run scope opened\n\n- [${p.repository}#${pull.number}](${pull.html_url}): ${p.title}, on \`${p.branch}\` at \`${commit.sha.slice(0, 7)}\``);
}

const [command, ...args] = process.argv.slice(2);
try {
  if (command === "plan" && args.length === 1) await plan(args[0]!);
  else if (command === "open" && args.length === 1) await open(args[0]!);
  else {
    console.error("usage: scope.ts plan <plan file> | open <plan file>");
    process.exitCode = 2;
  }
} catch (error) {
  console.log(`::error title=scope::${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
