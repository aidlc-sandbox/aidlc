// Executor of the product's checks of a Target repository (core: core/target-checks.ts), called
// by the `target-checks` workflow that every Target's `checks` stub calls. Paths are checkouts:
// <home> of the product, <base> of the Target at the pull request's base (or the pushed commit),
// <target> of the Target as checked, <delivery> of the Delivery repository's main (docs/), and
// <reference> of the Reference repository at the pinned tag (catalog/).
//
//   context <home> <base>
//     Prints, as GITHUB_OUTPUT lines, the Delivery repository that the Target's `aidlc` stub at
//     <base> names (never the pull request's own copy), the logins admitted to mark a pull
//     request ready, and whether this event's pull request is one to mark ready.
//   contracts <target> <delivery>
//     The Contract copies equal the approved Contracts.
//   rule-tests <target> <delivery>
//     A test per rule and example of the code stories, from the branch (HEAD_REF) and the `Refs:`
//     trailers of the commits of <target>.
//   operations <target> <delivery> <served openapi.yaml>
//     The OpenAPI operations of the code stories' Tasks are in the document the build stored.
//   catalog-reuse <target> <delivery> <reference>
//     No REST client or topic of a Catalog entry outside the Target's `reuses`.
//   verdict <home> <reports> <out>
//     After the checks of a draft code pull request (core: core/code-work.ts): reads their results
//     from NEEDS (`toJSON(needs)`), the checks each one needs from <home>'s
//     .github/workflows/target-checks.yml, and the output each failed check kept as
//     <reports>/<check>.txt, writes the red-draft comment to <out>/checks.md and prints `red`. HEAD_REF names the branch,
//     HEAD_SHA the commit checked and RUN_URL the run.
//   red <home> <checks.md>
//     With the agent App's token (GH_TOKEN): posts the red-draft comment on pull request NUMBER
//     and asks the teams of its owning Roles (the Approval matrix of KIND) for their review.
//   self-check <work.json>
//     The Code Agent's own run of `contracts`, from its work.json: its working tree, the Delivery
//     repository's files in its view, and its story as the branch's. Then, on a service,
//     `rule-tests` and the first half of `deployment`: `kustomize build` of every overlay under
//     deploy/overlays/, with the binary at tools/kustomize of its view (never one on PATH), all of
//     them built and each failure named; validation with `kubeconform` stays with the CI overlay.
//     On an app, that every template uses the design system's components (FDS-001), which no
//     check of the CI overlay runs: the Devkit's lint rejects Angular Material.
//
// GITHUB_REPOSITORY names the Target; DELIVERY the Delivery repository, for the messages. Each
// check prints every problem and exits non-zero, or prints one line starting with "ok".

import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { parse } from "yaml";
import { frontMatterOf, readArtifacts, readYaml, report } from "./artifacts.ts";
import { readEnvironments, readProduct } from "./configuration.ts";
import { viewPaths } from "./core/agent-work.ts";
import { contractOperations, CONTRACTS, DECISIONS, MANIFEST } from "./core/architecture.ts";
import type { Problem } from "./core/coverage.ts";
import { CONSUMED_CONTRACTS, deliveryNamedBy, OWN_CONTRACT, provisioningActors, STUB } from "./core/provisioning.ts";
import type { SnapshotFile } from "./core/repository-plan.ts";
import { STORIES } from "./core/stories.ts";
import { environmentForOrganization } from "./core/stub-dispatches.ts";
import {
  catalogInterface,
  checkCatalogReuse,
  checkContractCopies,
  checkDeploymentOverlays,
  checkRuleTests,
  checkServedOperations,
  codeStories,
  examplesOfIndex,
  MAIN_SOURCES,
  marksReady,
  OVERLAYS,
  requiredTests,
  RESOURCES,
  reusesOf,
  targetOfRepository,
  TEST_SOURCES,
  type Target,
} from "./core/target-checks.ts";
import { output, required } from "./repository.ts";
import { APP_SOURCES, CHECK_JOBS, checkNeeds, designSystemProblems, FDS_001_ALLOWED, failedChecks, redDraftComment, storyAndCodeOf } from "./core/code-work.ts";
import { OPERATOR, ownersOfPaths, type Ownership } from "./core/ownership.ts";
import { call, paged, summary } from "./github.ts";

const INDEX = "docs/specification.index.md";

/** Every file under `folder` of `root` whose name passes `keep`, paths relative to `root`, sorted. */
function files(root: string, folder: string, keep: (name: string) => boolean = () => true): SnapshotFile[] {
  const found: SnapshotFile[] = [];
  const walk = (dir: string): void => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir).sort()) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (keep(name)) found.push({ path: relative(root, path), text: readFileSync(path, "utf8") });
    }
  };
  walk(join(root, folder));
  return found;
}

function finish(problems: Problem[], ok: string): void {
  for (const p of problems) report(p.path, p.message);
  if (problems.length === 0) console.log(`ok   ${ok}`);
}

/** The Target this repository is in the Delivery repository's manifest; reports and returns null when none. */
function targetOf(delivery: string): Target | null {
  const manifest = existsSync(join(delivery, MANIFEST)) ? readYaml(delivery, MANIFEST) : { error: "is missing at main" };
  if ("error" in manifest) {
    report(MANIFEST, manifest.error);
    return null;
  }
  const result = targetOfRepository(manifest.value, required("GITHUB_REPOSITORY").split("/")[1]!);
  if ("problem" in result) {
    report(MANIFEST, result.problem);
    return null;
  }
  return result.target;
}

function context(home: string, base: string): void {
  const stubFile = join(base, STUB);
  const delivery = existsSync(stubFile) ? deliveryNamedBy(readFileSync(stubFile, "utf8")) : null;
  if (delivery === null) throw new Error(`${STUB} at the base of this pull request names no Delivery repository: this is no Target`);
  const { value } = environmentForOrganization(readEnvironments(home), required("GITHUB_REPOSITORY_OWNER"));
  const event = JSON.parse(readFileSync(required("GITHUB_EVENT_PATH"), "utf8")) as { pull_request?: { draft?: boolean; head?: { ref?: string; repo?: { full_name?: string } | null } } };
  const pr = event.pull_request;
  const ready = marksReady({
    eventName: required("GITHUB_EVENT_NAME"),
    repository: required("GITHUB_REPOSITORY"),
    pullRequest: pr === undefined ? null : { draft: pr.draft === true, headRef: pr.head?.ref ?? "", headRepository: pr.head?.repo?.full_name ?? "" },
  });
  output({ delivery, actors: JSON.stringify(provisioningActors(value)), ready: String(ready) });
}

function contracts(target: string, delivery: string): void {
  const t = targetOf(delivery);
  if (t === null) return;
  const copies = [...files(target, OWN_CONTRACT), ...files(target, CONSUMED_CONTRACTS)];
  const problems = checkContractCopies({ target: t, delivery: required("DELIVERY"), approved: files(join(delivery, CONTRACTS), "."), copies });
  finish(problems, `${copies.length} Contract copies of ${t.id} equal the Contracts approved in ${required("DELIVERY")}`);
}

/** The values of the `Refs:` trailers of every commit of the checkout. */
function refsTrailers(target: string): string[] {
  const log = execFileSync("git", ["-C", target, "log", "--format=%(trailers:key=Refs,valueonly,separator=%x2C)"], { encoding: "utf8" });
  return log.split("\n").filter((line) => line.trim() !== "");
}

function stories(target: string, delivery: string, t: Target): ReturnType<typeof codeStories> {
  const headRef = process.env["HEAD_REF"] || null;
  return codeStories({ target: t.id, stories: readArtifacts(delivery, STORIES), headRef, refs: refsTrailers(target) });
}

function ruleTests(target: string, delivery: string): void {
  const t = targetOf(delivery);
  if (t === null) return;
  const index = readFileSync(join(delivery, INDEX), "utf8");
  const code = frontMatterOf(index)?.["code"];
  if (typeof code !== "string") return report(INDEX, "has no `code`: the identifiers are qualified by it");
  const found = stories(target, delivery, t);
  const examples = examplesOfIndex(index);
  const tests = files(target, TEST_SOURCES, (name) => name.endsWith(".java"));
  const problems = [...found.problems, ...checkRuleTests({ code, stories: found.stories, examples, tests })];
  const ids = found.stories.map((s) => String(s.frontMatter?.["id"]));
  const count = requiredTests({ code, stories: found.stories, examples }).length;
  finish(problems, ids.length === 0 ? "no story's code is here yet: no rule or example to test" : `${count} rules and examples of ${ids.join(", ")} each have a test that names them`);
}

function operations(target: string, delivery: string, servedFile: string): void {
  const t = targetOf(delivery);
  if (t === null) return;
  const found = stories(target, delivery, t);
  const contractFile = join(delivery, CONTRACTS, t.id, "openapi.yaml");
  const contract = existsSync(contractFile) ? contractOperations("openapi.yaml", parse(readFileSync(contractFile, "utf8"))) : [];
  const served: unknown = existsSync(servedFile) ? parse(readFileSync(servedFile, "utf8")) : null;
  const problems = [...found.problems, ...checkServedOperations({ target: t.id, stories: found.stories, contract, served })];
  const ids = found.stories.map((s) => String(s.frontMatter?.["id"]));
  finish(problems, ids.length === 0 ? "no story's code is here yet: no operation to serve" : `every OpenAPI operation of the Tasks of ${ids.join(", ")} on ${t.id} is served`);
}

function catalogReuse(target: string, delivery: string, reference: string): void {
  const t = targetOf(delivery);
  if (t === null) return;
  const index = parse(readFileSync(join(reference, "catalog/index.yaml"), "utf8")) as { entries?: Array<{ id?: unknown; integration?: unknown }> } | null;
  const catalog = (index?.entries ?? []).map((e) => {
    if (typeof e.id !== "string" || typeof e.integration !== "string") throw new Error("catalog/index.yaml: an entry has no `id` and `integration`");
    return catalogInterface(e.id, readFileSync(join(reference, e.integration), "utf8"));
  });
  const decisions = readArtifacts(delivery, DECISIONS);
  const code = [...files(target, RESOURCES, (name) => /^application.*\.properties$/.test(name)), ...files(target, MAIN_SOURCES, (name) => name.endsWith(".java"))];
  const problems = checkCatalogReuse({ target: t.id, decisions, catalog, code });
  const reuses = reusesOf(t.id, decisions).filter((id) => catalog.some((e) => e.id === id));
  finish(problems, `no REST client or topic of ${t.id} matches a Catalog entry outside its reuses (${reuses.join(", ") || "none"}); ${catalog.length} entries read`);
}

function verdict(home: string, reports: string, out: string): void {
  const workflow: unknown = parse(readFileSync(join(home, ".github/workflows/target-checks.yml"), "utf8"));
  const failed = failedChecks(JSON.parse(required("NEEDS")) as unknown, checkNeeds(workflow));
  if (failed.length === 0) {
    output({ red: "false" });
    console.log("ok   every required check passed");
    return;
  }
  const { story, code } = storyAndCodeOf(process.env["HEAD_REF"] ?? "");
  const comment = redDraftComment({
    story,
    code,
    failed: failed.map((f) => {
      const file = join(reports, `${f.check}.txt`);
      return { ...f, output: existsSync(file) ? readFileSync(file, "utf8") : null };
    }),
    runUrl: required("RUN_URL"),
    commit: required("HEAD_SHA"),
  });
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "checks.md"), comment);
  output({ red: "true" });
  console.log(`red: ${failed.map((f) => `checks / ${f.check}${f.skipped ? " (skipped)" : ""}`).join(", ")}`);
}

async function red(home: string, checksFile: string): Promise<void> {
  const token = required("GH_TOKEN");
  const repository = required("GITHUB_REPOSITORY");
  const number = Number(required("NUMBER"));
  const kind = required("KIND");
  const { value } = environmentForOrganization(readEnvironments(home), required("GITHUB_REPOSITORY_OWNER"));
  const roles = (value as { roles: Record<string, { team: string }> }).roles;
  const ownership = (readProduct(home) as { approval_matrix: Record<string, Ownership> }).approval_matrix[kind];
  if (!ownership) throw new Error(`the Approval matrix has no kind "${kind}"`);
  const files = await paged<{ filename: string }>(token, `/repos/${repository}/pulls/${number}/files`);
  const teams = [...new Set(ownersOfPaths(files.map((f) => f.filename), ownership).filter((o) => o !== OPERATOR).map((role) => roles[role]?.team).filter((t): t is string => typeof t === "string"))];
  const comment = (await call(token, "POST", `/repos/${repository}/issues/${number}/comments`, { body: readFileSync(checksFile, "utf8") })) as { html_url: string };
  if (teams.length > 0) await call(token, "POST", `/repos/${repository}/pulls/${number}/requested_reviewers`, { team_reviewers: teams });
  const lines = [`- #${number} is a red draft: [the failed checks](${comment.html_url})`, `- review requested from ${teams.length > 0 ? teams.map((t) => `the team \`${t}\``).join(", ") : "no team: no Role owns its files"}`];
  await summary(lines.join("\n"));
}

/** The Code Agent's self-check: the checks it can run itself, as the CI overlay runs them on its branch. */
function selfCheck(workFile: string): void {
  const work = JSON.parse(readFileSync(workFile, "utf8")) as { stage: string; work_item: string; repository: string; folders: { working_tree: string; view: string }; delivery: { repository: string; folder: string } | null };
  if (work.stage !== "code" || work.delivery === null) throw new Error(`${workFile} is not a Code Work item`);
  // The values the CI overlay takes from its event, here from the Work item.
  process.env["GITHUB_REPOSITORY"] = work.repository;
  process.env["DELIVERY"] = work.delivery.repository;
  process.env["HEAD_REF"] = work.work_item;
  const tree = work.folders.working_tree;
  contracts(tree, work.delivery.folder);
  const t = targetOf(work.delivery.folder);
  if (t === null) return;
  if (t.kind === "app") designSystem(tree);
  else {
    ruleTests(tree, work.delivery.folder);
    deploymentOverlays(tree, viewPaths(work.folders.view).kustomize);
  }
}

/** A service's deployment overlays each build with `kustomize build`, all of them, from the working tree. */
function deploymentOverlays(tree: string, kustomize: string): void {
  const folder = join(tree, OVERLAYS);
  const overlays = existsSync(folder) ? readdirSync(folder, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => `${OVERLAYS}/${e.name}`).sort() : [];
  const found = existsSync(kustomize);
  const failed: Record<string, string> = {};
  if (found) {
    for (const overlay of overlays) {
      const build = spawnSync(kustomize, ["build", overlay], { cwd: tree, encoding: "utf8", stdio: ["ignore", "ignore", "pipe"] });
      if (build.error) failed[overlay] = build.error.message;
      else if (build.status !== 0) failed[overlay] = build.stderr;
    }
  }
  const problems = checkDeploymentOverlays({ overlays, kustomize: { path: kustomize, found }, failed });
  finish(problems, `${overlays.length} deployment overlays build with kustomize (${overlays.map((o) => o.slice(OVERLAYS.length + 1)).join(", ")}); kubeconform validates them in checks / deployment`);
}

/** An app's templates use the design system's components (FDS-001): the Code Agent's own check. */
function designSystem(tree: string): void {
  const sources = files(tree, APP_SOURCES, (name) => name.endsWith(".ts") || name.endsWith(".html"));
  finish(designSystemProblems(sources), `${sources.filter((f) => f.path.endsWith(".html")).length} templates use only ${FDS_001_ALLOWED}`);
}

const [command, ...args] = process.argv.slice(2);
try {
  if (command === "context" && args.length === 2) context(args[0]!, args[1]!);
  else if (command === "contracts" && args.length === 2) contracts(args[0]!, args[1]!);
  else if (command === "rule-tests" && args.length === 2) ruleTests(args[0]!, args[1]!);
  else if (command === "operations" && args.length === 3) operations(args[0]!, args[1]!, args[2]!);
  else if (command === "catalog-reuse" && args.length === 3) catalogReuse(args[0]!, args[1]!, args[2]!);
  else if (command === "verdict" && args.length === 3) verdict(args[0]!, args[1]!, args[2]!);
  else if (command === "red" && args.length === 2) await red(args[0]!, args[1]!);
  else if (command === "self-check" && args.length === 1) selfCheck(args[0]!);
  else {
    console.error(
      `usage: target-checks.ts context <home> <base> | contracts <target> <delivery> | rule-tests <target> <delivery> | operations <target> <delivery> <served openapi.yaml> | catalog-reuse <target> <delivery> <reference> | verdict <home> <reports> <out> | red <home> <checks.md> | self-check <work.json>; the checks are ${CHECK_JOBS.join(", ")}`,
    );
    process.exitCode = 2;
  }
} catch (error) {
  console.log(`::error title=target checks::${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
