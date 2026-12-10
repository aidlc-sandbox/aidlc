// Executor of the retrospective dispatch (core: core/retrospective-dispatch.ts), called by the home
// repository's `retrospective` workflow. Run from the root of a checkout of the home repository.
//
//   plan <plan file>
//     Prints the operator (`operator`), then reads the dispatch (CONTEXT, ACTOR,
//     TRIGGERING_ACTOR, GITHUB_REF) and, with GH_TOKEN, the Delivery repository it names: its
//     stub, `main`, its branches under `aidlc/retrospective/` and every pull request from them.
//     Prints every refusal and exits non-zero, or writes the claim and prints the repository's
//     name (`delivery`).
//   claim <plan file>
//     With an agent App token that may write to the Delivery repository's contents (GH_TOKEN):
//     creates the Retrospective's branch at the `main` commit read, and prints the adapter's
//     inputs (`repository`, `subject`). A branch another dispatch or evaluation created first is
//     a refusal: that one runs the Agent.

import { readFileSync, writeFileSync } from "node:fs";
import { readEnvironment } from "./configuration.ts";
import { claimOutcome } from "./core/advance.ts";
import { planRetrospective, RETROSPECTIVE_BRANCH_PREFIX, retrospectiveDispatch, type RetrospectiveClaim } from "./core/retrospective-dispatch.ts";
import { call, github, paged, summary } from "./github.ts";
import { readMain, textOnMain } from "./main-files.ts";
import { output, required } from "./repository.ts";

const STUB = ".github/workflows/aidlc.yml";

async function refuse(refusals: readonly string[]): Promise<void> {
  await summary(["### The Retrospective is refused", "", "Nothing was claimed.", "", ...refusals.map((r) => `- ${r}`)].join("\n"));
  for (const refusal of refusals) console.log(`::error title=retrospective refused::${refusal.replace(/\n/g, " ")}`);
  process.exitCode = 1;
}

async function plan(planFile: string): Promise<void> {
  const environment = readEnvironment(".", process.env["AIDLC_ENVIRONMENT"]) as { github?: { operator?: unknown } };
  output({ operator: String(environment.github?.operator ?? "") });

  const step1 = retrospectiveDispatch({
    context: required("CONTEXT"),
    actor: required("ACTOR"),
    triggeringActor: required("TRIGGERING_ACTOR"),
    ref: required("GITHUB_REF"),
    environment,
  });
  if ("refusals" in step1) return refuse(step1.refusals);

  const token = required("GH_TOKEN");
  const { delivery } = step1;
  const deliveryStub = await textOnMain(token, delivery, STUB);
  const known = deliveryStub !== null;
  const refs = known ? ((await call(token, "GET", `/repos/${delivery}/git/matching-refs/heads/${RETROSPECTIVE_BRANCH_PREFIX}`)) as Array<{ ref: string }>) : [];
  const pulls = known
    ? await paged<{ number: number; merged_at: string | null; base: { ref: string }; head: { ref: string; repo: { full_name: string } | null } }>(token, `/repos/${delivery}/pulls?state=all`)
    : [];

  const result = planRetrospective({
    homeRepository: required("GITHUB_REPOSITORY"),
    delivery,
    deliveryStub,
    main: known ? await readMain(token, delivery) : null,
    branches: refs.map((r) => r.ref.slice("refs/heads/".length)),
    pullRequests: pulls
      .filter((p) => p.head.repo?.full_name === delivery && p.head.ref.startsWith(RETROSPECTIVE_BRANCH_PREFIX))
      .map((p) => ({ number: p.number, headRef: p.head.ref, baseRef: p.base.ref, mergedAt: p.merged_at })),
  });
  if ("refusals" in result) return refuse(result.refusals);
  writeFileSync(planFile, `${JSON.stringify(result.claim, null, 2)}\n`);
  console.log(`planned ${result.claim.branch} in ${result.claim.repository} at ${result.claim.sha}: ${planFile}`);
  output({ delivery: delivery.split("/")[1]! });
}

async function claim(planFile: string): Promise<void> {
  const c = JSON.parse(readFileSync(planFile, "utf8")) as RetrospectiveClaim;
  const answer = await github(required("GH_TOKEN"), "POST", `/repos/${c.repository}/git/refs`, { ref: `refs/heads/${c.branch}`, sha: c.sha });
  const outcome = claimOutcome(c, answer.status, answer.body);
  if (!outcome.created) {
    return refuse([outcome.failed ?? `the Retrospective of ${c.code} has started: ${c.branch} was created in ${c.repository} after this dispatch read it, and whoever created it runs its Agent`]);
  }
  output({ repository: c.repository, subject: c.code });
  await summary(`### Retrospective claimed\n\n- \`${c.branch}\` in \`${c.repository}\` at \`${c.sha.slice(0, 7)}\`: its Agent starts`);
}

const [command, ...args] = process.argv.slice(2);
try {
  if (command === "plan" && args.length === 1) await plan(args[0]!);
  else if (command === "claim" && args.length === 1) await claim(args[0]!);
  else {
    console.error("usage: retrospective.ts plan <plan file> | claim <plan file>");
    process.exitCode = 2;
  }
} catch (error) {
  console.log(`::error title=retrospective::${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
