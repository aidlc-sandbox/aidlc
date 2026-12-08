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
//
// GITHUB_REPOSITORY names the Target; DELIVERY the Delivery repository, for the messages. Each
// check prints every problem and exits non-zero, or prints one line starting with "ok".

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { parse } from "yaml";
import { frontMatterOf, readArtifacts, readYaml, report } from "./artifacts.ts";
import { readEnvironments } from "./configuration.ts";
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
  checkRuleTests,
  checkServedOperations,
  codeStories,
  examplesOfIndex,
  MAIN_SOURCES,
  marksReady,
  requiredTests,
  RESOURCES,
  reusesOf,
  targetOfRepository,
  TEST_SOURCES,
  type Target,
} from "./core/target-checks.ts";
import { output, required } from "./repository.ts";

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

const [command, ...args] = process.argv.slice(2);
try {
  if (command === "context" && args.length === 2) context(args[0]!, args[1]!);
  else if (command === "contracts" && args.length === 2) contracts(args[0]!, args[1]!);
  else if (command === "rule-tests" && args.length === 2) ruleTests(args[0]!, args[1]!);
  else if (command === "operations" && args.length === 3) operations(args[0]!, args[1]!, args[2]!);
  else if (command === "catalog-reuse" && args.length === 3) catalogReuse(args[0]!, args[1]!, args[2]!);
  else {
    console.error(
      "usage: target-checks.ts context <home> <base> | contracts <target> <delivery> | rule-tests <target> <delivery> | operations <target> <delivery> <served openapi.yaml> | catalog-reuse <target> <delivery> <reference>",
    );
    process.exitCode = 2;
  }
} catch (error) {
  console.log(`::error title=target checks::${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
