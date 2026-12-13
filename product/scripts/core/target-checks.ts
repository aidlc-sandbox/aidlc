// The product's checks of a Target repository (spec, "Code stage quality bar"): required on every
// pull request of a Target through the CI overlay that provisioning writes (ADR-0008), next to the
// Devkit template's own checks. They hold nothing that a Standard says, so they do not change when
// the Standards are replaced. Each reads the Delivery repository's protected `main`:
//
// - contract copies (both kinds): `src/main/contracts/` holds exactly a service's own approved
//   Contract and `contracts/<provider>/` exactly the Contracts the Target consumes, byte for byte.
//   This check, not code ownership, stops a code pull request from changing a Contract;
// - the code's stories: the stories with a Task on this Target that the pull request's branch
//   (`aidlc/code/<story>`) or a `Refs:` trailer of a commit names. So a later pull request that
//   drops the tests of an earlier story fails too;
// - rule and example tests (service): every rule in a code story's `covers`, and every example
//   named there or of a section named there (its subsections included), has a test that carries
//   the identifier in its method name, its `@ParameterizedTest` name or a `@DisplayName`;
// - served operations (service): every OpenAPI operation of a code story's Tasks on this Target is
//   in the document the build stored. The Devkit's OpenAPI match test checks the other direction,
//   that every served operation is in the Contract as the Contract declares it;
// - Catalog reuse (service): no REST client and no topic of the code matches a Catalog entry
//   outside the `reuses` of the accepted architecture decisions for this Target. The entries are
//   read from every entry's `integration.md`, which the Code Agent never sees;
// - deployment overlays (service, the Code Agent's self-check only): every overlay under
//   `deploy/overlays/` builds with `kustomize build`, each failure named with the first line of
//   its error. `checks / deployment` runs the same build and validates with `kubeconform`;
// - which draft the last job marks ready: a code pull request of this repository, still a draft.
//
// Every snapshot is already read; each core reports every problem, and an empty list means the
// check passes.

import { contractCopies, CONSUMED_CONTRACTS, OWN_CONTRACT } from "./provisioning.ts";
import type { Artifact, Problem } from "./coverage.ts";
import { parseIdentifier } from "./identifiers.ts";
import type { SnapshotFile } from "./repository-plan.ts";

export const TEST_SOURCES = "src/test/java";
export const MAIN_SOURCES = "src/main/java";
export const RESOURCES = "src/main/resources";
const CODE_BRANCH = "aidlc/code/";

/** A Target of the repository manifest, as these checks need it. */
export type Target = { id: string; kind: string; repository: string; consumes: readonly string[] };

/** The Target of the manifest that lives in `repository` (its name, without the owner). */
export function targetOfRepository(manifest: unknown, repository: string): { target: Target } | { problem: string } {
  const targets = isRecord(manifest) ? manifest["targets"] : undefined;
  if (!Array.isArray(targets)) return { problem: "the repository manifest has no `targets` list" };
  for (const t of targets) {
    if (!isRecord(t) || t["repository"] !== repository) continue;
    if (typeof t["id"] !== "string" || typeof t["kind"] !== "string") return { problem: `the manifest's Target in ${repository} has no \`id\` and \`kind\`` };
    const consumes = Array.isArray(t["consumes"]) ? t["consumes"].filter((c): c is string => typeof c === "string") : [];
    return { target: { id: t["id"], kind: t["kind"], repository, consumes } };
  }
  return { problem: `the repository manifest names no Target in ${repository}` };
}

// ---------------------------------------------------------------------------------------------
// Contract copies

export type ContractCopiesSnapshot = {
  target: Target;
  /** `owner/name` of the Delivery repository, for the messages. */
  delivery: string;
  /** Every file under the Delivery repository's `docs/contracts/`, paths relative to it (`<target>/<file>`). */
  approved: readonly SnapshotFile[];
  /** Every file of the Target under `src/main/contracts/` and `contracts/`, paths from its root. */
  copies: readonly SnapshotFile[];
};

export function checkContractCopies(snapshot: ContractCopiesSnapshot): Problem[] {
  const problems: Problem[] = [];
  const expected = contractCopies(snapshot.target, snapshot.approved);
  const copies = new Map(snapshot.copies.map((f) => [f.path, f.text]));
  for (const file of expected) {
    const copy = copies.get(file.path);
    const source = `docs/contracts/${file.source}`;
    if (copy === undefined) problems.push({ path: file.path, message: `is missing: it is the copy of ${source}, approved in ${snapshot.delivery}` });
    else if (copy !== file.text) problems.push({ path: file.path, message: `differs from ${source} approved in ${snapshot.delivery}: a Contract changes only through an Architecture pull request there` });
  }
  const known = new Set(expected.map((f) => f.path));
  for (const file of snapshot.copies) {
    if (!known.has(file.path)) {
      problems.push({ path: file.path, message: `is no approved Contract of ${snapshot.target.id} in ${snapshot.delivery}: ${OWN_CONTRACT}/ and ${CONSUMED_CONTRACTS}/ hold only copies of them` });
    }
  }
  return problems;
}

// ---------------------------------------------------------------------------------------------
// The stories whose code is in the Target

export type CodeStoriesInput = {
  target: string;
  /** Every story of the Delivery repository, `docs/stories/*.md`. */
  stories: readonly Artifact[];
  /** The pull request's head branch; null on a push. */
  headRef: string | null;
  /** The values of every `Refs:` trailer of the commits checked, as git prints them. */
  refs: readonly string[];
};

/** The story a code branch names (`aidlc/code/<story>`); null for any other branch, a Contract change's included. */
export function storyOfBranch(headRef: string | null): string | null {
  if (headRef === null || !headRef.startsWith(CODE_BRANCH)) return null;
  const subject = headRef.slice(CODE_BRANCH.length);
  return parseIdentifier(subject)?.kind === "story" ? subject : null;
}

/** The stories with a Task on this Target whose code the checked commits hold or the branch brings. */
export function codeStories(input: CodeStoriesInput): { stories: Artifact[]; problems: Problem[] } {
  const problems: Problem[] = [];
  const byId = new Map<string, Artifact>();
  for (const story of input.stories) {
    const id = story.frontMatter?.["id"];
    if (typeof id === "string") byId.set(id, story);
  }
  const hasTask = (story: Artifact): boolean =>
    Array.isArray(story.frontMatter?.["tasks"]) && (story.frontMatter["tasks"] as unknown[]).some((t) => isRecord(t) && t["target"] === input.target);

  const named = new Map<string, string>();
  const branch = storyOfBranch(input.headRef);
  if (branch !== null) named.set(branch, `the branch ${input.headRef}`);
  for (const value of input.refs) {
    for (const id of value.split(/[\s,]+/).filter((v) => parseIdentifier(v)?.kind === "story")) {
      if (!named.has(id)) named.set(id, `a \`Refs: ${id}\` trailer`);
    }
  }

  const stories: Artifact[] = [];
  for (const [id, where] of [...named].sort(([a], [b]) => a.localeCompare(b))) {
    const story = byId.get(id);
    if (story === undefined) problems.push({ path: ".", message: `${where} names ${id}, which is no story of the Delivery repository` });
    else if (hasTask(story)) stories.push(story);
    else if (where.startsWith("the branch")) problems.push({ path: ".", message: `${where} names ${id}, which has no Task on ${input.target}` });
  }
  return { stories, problems };
}

// ---------------------------------------------------------------------------------------------
// Rule and example tests

export type ExampleOfIndex = { id: string; section: string };

/** The examples of a Specification index with the section each is in: the Examples table. */
export function examplesOfIndex(indexText: string): ExampleOfIndex[] {
  const examples: ExampleOfIndex[] = [];
  let inExamples = false;
  for (const line of indexText.split(/\r?\n/)) {
    if (line.startsWith("## ")) inExamples = line.trim() === "## Examples";
    else if (inExamples) {
      const match = line.match(/^\|\s*([A-Z][A-Z0-9]*-EX-\d+)\s*\|[^|]*\|\s*([A-Z][A-Z0-9]*-[\d.]+)\s*\|/);
      if (match) examples.push({ id: match[1]!, section: match[2]! });
    }
  }
  return examples;
}

const TEST_ANNOTATION = /@(?:org\.junit\.jupiter\.api\.)?(?:Test|ParameterizedTest|RepeatedTest|TestFactory|TestTemplate)\b/g;
const ANNOTATION = /@[\w.]+\s*(?:\((?:[^()"]|"(?:[^"\\]|\\.)*")*\))?/g;
const STRING = /"((?:[^"\\]|\\.)*)"/;

/**
 * The names a test source gives its tests: every `@DisplayName` (of a method or a class), every
 * `name` of a `@ParameterizedTest` or `@RepeatedTest`, and the name of every method annotated as a
 * JUnit test.
 */
export function testNames(source: string): string[] {
  const names: string[] = [];
  for (const match of source.matchAll(/@(?:org\.junit\.jupiter\.api\.)?DisplayName\s*\(\s*"((?:[^"\\]|\\.)*)"\s*\)/g)) names.push(match[1]!);
  for (const match of source.matchAll(/@(?:ParameterizedTest|RepeatedTest)\s*\(([^)]*)\)/g)) {
    const name = match[1]!.match(new RegExp(`\\bname\\s*=\\s*${STRING.source}`));
    if (name) names.push(name[1]!);
  }
  for (const match of source.matchAll(TEST_ANNOTATION)) {
    const rest = source.slice(match.index, match.index + 4000).replace(ANNOTATION, " ");
    const end = rest.search(/[{;]/);
    const declaration = end < 0 ? rest : rest.slice(0, end);
    const method = declaration.match(/(\w+)\s*\(/);
    if (method) names.push(method[1]!);
  }
  return names;
}

/** The rule and example identifiers a test name carries, as `BR-<n>` and `EX-<n>`; `-` or `_` between parts, the code optional. */
export function identifiersInName(name: string, code: string): string[] {
  const found: string[] = [];
  const pattern = /(?<![A-Za-z0-9])(?:([A-Za-z][A-Za-z0-9]*)[-_])?(BR|EX)[-_](\d+)(?![0-9])/gi;
  for (const match of name.matchAll(pattern)) {
    if (match[1] !== undefined && match[1].toUpperCase() !== code.toUpperCase()) continue;
    found.push(`${match[2]!.toUpperCase()}-${Number(match[3])}`);
  }
  return found;
}

export type RuleTestsSnapshot = {
  /** The Bounded context code of the specification, `DEP`. */
  code: string;
  /** The code stories, from codeStories. */
  stories: readonly Artifact[];
  examples: readonly ExampleOfIndex[];
  /** Every Java file under `src/test/java/`, paths from the Target's root. */
  tests: readonly SnapshotFile[];
};

/** A rule or example the code stories require a test for: `key` is `BR-<n>` or `EX-<n>`. */
export type RequiredTest = { key: string; id: string; stories: string[] };

/** The rules and examples the code stories require tests for, in identifier order. */
export function requiredTests(snapshot: Omit<RuleTestsSnapshot, "tests">): RequiredTest[] {
  const { code } = snapshot;
  const cited = new RegExp(`^${code}-(BR|EX)-(\\d+)$`);
  const section = new RegExp(`^${code}-\\d+(?:\\.\\d+)*$`);
  const required = new Map<string, RequiredTest>();
  const require = (id: string, story: string): void => {
    const match = id.match(cited)!;
    const key = `${match[1]}-${Number(match[2])}`;
    const entry = required.get(key) ?? { key, id, stories: [] };
    if (!entry.stories.includes(story)) entry.stories.push(story);
    required.set(key, entry);
  };
  for (const story of snapshot.stories) {
    const id = String(story.frontMatter?.["id"]);
    const covers = Array.isArray(story.frontMatter?.["covers"]) ? (story.frontMatter["covers"] as unknown[]).filter((c): c is string => typeof c === "string") : [];
    for (const identifier of covers) {
      if (cited.test(identifier)) require(identifier, id);
      else if (section.test(identifier)) {
        for (const example of snapshot.examples) {
          if (example.section === identifier || example.section.startsWith(`${identifier}.`)) require(example.id, id);
        }
      }
    }
  }
  return [...required.values()].sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));
}

export function checkRuleTests(snapshot: RuleTestsSnapshot): Problem[] {
  const tested = new Set(snapshot.tests.flatMap((file) => testNames(file.text).flatMap((name) => identifiersInName(name, snapshot.code))));
  return requiredTests(snapshot)
    .filter((r) => !tested.has(r.key))
    .map(({ key, id, stories }) => {
      const what = key.startsWith("BR-") ? "rule" : "worked example";
      const figures = what === "rule" ? "" : ", reproducing its exact figures";
      return { path: TEST_SOURCES, message: `the ${what} ${id} of ${stories.join(", ")} has no test with ${id} in its method name, parameterized name or @DisplayName${figures}` };
    });
}

// ---------------------------------------------------------------------------------------------
// Served operations

export type ServedOperationsSnapshot = {
  target: string;
  /** The code stories, from codeStories. */
  stories: readonly Artifact[];
  /** The `operationId` of every operation of the Target's own OpenAPI Contract. */
  contract: readonly string[];
  /** The OpenAPI document the build stored, parsed; null when it stored none. */
  served: unknown;
};

/** The `operationId` of every operation of an OpenAPI document, of any 3.x version. */
export function servedOperations(document: unknown): string[] {
  const paths = isRecord(document) && isRecord(document["paths"]) ? document["paths"] : {};
  const ids: string[] = [];
  for (const item of Object.values(paths)) {
    if (!isRecord(item)) continue;
    for (const operation of Object.values(item)) {
      if (isRecord(operation) && typeof operation["operationId"] === "string") ids.push(operation["operationId"]);
    }
  }
  return ids;
}

export function checkServedOperations(snapshot: ServedOperationsSnapshot): Problem[] {
  const contract = new Set(snapshot.contract);
  const expected = new Map<string, string[]>();
  for (const story of snapshot.stories) {
    const tasks = Array.isArray(story.frontMatter?.["tasks"]) ? (story.frontMatter["tasks"] as unknown[]) : [];
    for (const task of tasks) {
      if (!isRecord(task) || task["target"] !== snapshot.target || !Array.isArray(task["operations"])) continue;
      for (const operation of task["operations"]) {
        if (typeof operation !== "string" || !operation.startsWith(`${snapshot.target}#`)) continue;
        const id = operation.slice(snapshot.target.length + 1);
        if (contract.has(id)) expected.set(id, [...new Set([...(expected.get(id) ?? []), String(task["id"])])]);
      }
    }
  }
  if (expected.size === 0) return [];
  if (snapshot.served === null) return [{ path: "src/main/contracts/openapi.yaml", message: "the build stored no OpenAPI document, so no operation of the code stories' Tasks is served" }];
  const served = new Set(servedOperations(snapshot.served));
  return [...expected]
    .filter(([id]) => !served.has(id))
    .map(([id, tasks]) => ({ path: "src/main/contracts/openapi.yaml", message: `${snapshot.target}#${id}, an operation of ${tasks.join(", ")}, is not served: no endpoint has the operationId ${id}` }));
}

// ---------------------------------------------------------------------------------------------
// Catalog reuse

/** What identifies a Catalog entry in code: its service name and the topics it owns. */
export type CatalogInterface = { id: string; service: string; topics: string[] };

const TOPIC = /`([a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*\.v\d+)`/g;

/**
 * Reads an entry's `integration.md`: the service name and the topics of its Overview table that
 * the entry owns, those it publishes and its command topics. Topics it only consumes belong to
 * other services.
 */
export function catalogInterface(id: string, integration: string): CatalogInterface {
  let service = id;
  const topics: string[] = [];
  let inOverview = false;
  for (const line of integration.split(/\r?\n/)) {
    if (line.startsWith("## ")) inOverview = /^##\s+(?:\d+\.\s+)?Overview\b/.test(line);
    else if (inOverview && line.startsWith("|")) {
      const cells = line.split("|").map((c) => c.trim());
      const label = cells[1] ?? "";
      const value = cells.slice(2).join("|");
      if (/^service name/i.test(label)) service = value.match(/`([^`]+)`/)?.[1] ?? service;
      else if (/published|^command topic/i.test(label)) topics.push(...[...value.matchAll(TOPIC)].map((m) => m[1]!));
    }
  }
  return { id, service, topics };
}

export type CodeInterface = { kind: "client" | "topic"; name: string; path: string };

/**
 * The REST clients and topics of a service's code: `quarkus.rest-client.<key>.url|uri`,
 * `<interface>/mp-rest/url|uri` and `mp.messaging.<direction>.<channel>.topic|topics` of every
 * `application*.properties` (any profile); `configKey` and `baseUri` of `@RegisterRestClient`;
 * and the channels of `@Incoming`, `@Outgoing` and `@Channel`, whose topic is the channel's name
 * unless configured.
 */
export function interfacesOfCode(files: readonly SnapshotFile[]): CodeInterface[] {
  const found: CodeInterface[] = [];
  const channels = new Map<string, string>();
  const configured = new Set<string>();
  for (const file of files.filter((f) => /(^|\/)application[^/]*\.properties$/.test(f.path))) {
    for (const [rawKey, value] of properties(file.text)) {
      const key = rawKey.replace(/^%[\w,-]+\./, "");
      const client = key.match(/^quarkus\.rest-client\.(?:"([^"]+)"|([^.]+))\.(?:url|uri)$/) ?? key.match(/^(.+)\/mp-rest\/(?:url|uri)$/);
      if (client) {
        found.push({ kind: "client", name: `${client[1] ?? client[2] ?? ""} ${value}`.trim(), path: file.path });
        continue;
      }
      const messaging = key.match(/^mp\.messaging\.(?:incoming|outgoing)\.([^.]+)\.(topic|topics|connector)$/);
      if (!messaging) continue;
      channels.set(messaging[1]!, file.path);
      if (messaging[2] === "connector") continue;
      configured.add(messaging[1]!);
      for (const topic of value.split(",").map((t) => t.trim()).filter((t) => t !== "")) found.push({ kind: "topic", name: topic, path: file.path });
    }
  }
  for (const file of files.filter((f) => f.path.endsWith(".java"))) {
    for (const match of file.text.matchAll(/@RegisterRestClient\s*\(([^)]*)\)/g)) {
      for (const attribute of match[1]!.matchAll(/\b(?:configKey|baseUri)\s*=\s*"([^"]*)"/g)) found.push({ kind: "client", name: attribute[1]!, path: file.path });
    }
    for (const match of file.text.matchAll(/@(?:Incoming|Outgoing|Channel)\s*\(\s*"([^"]+)"\s*\)/g)) {
      if (!channels.has(match[1]!)) channels.set(match[1]!, file.path);
    }
  }
  for (const [channel, path] of channels) {
    if (!configured.has(channel)) found.push({ kind: "topic", name: channel, path });
  }
  return found;
}

export type CatalogReuseSnapshot = {
  target: string;
  /** The Run's architecture decisions, `docs/adr/*.md`. */
  decisions: readonly Artifact[];
  /** Every entry of the Catalog index at the pinned tag, read from its `integration.md`. */
  catalog: readonly CatalogInterface[];
  /** `application*.properties` under `src/main/resources/` and the Java files under `src/main/java/`. */
  code: readonly SnapshotFile[];
};

/** The Catalog entries this Target may integrate: the `reuses` of the accepted decisions whose `targets` name it. */
export function reusesOf(target: string, decisions: readonly Artifact[]): string[] {
  const reuses = new Set<string>();
  for (const decision of decisions) {
    const fm = decision.frontMatter;
    if (fm === null || fm["status"] !== "accepted" || !Array.isArray(fm["targets"]) || !fm["targets"].includes(target)) continue;
    if (Array.isArray(fm["reuses"])) for (const entry of fm["reuses"]) if (typeof entry === "string") reuses.add(entry);
  }
  return [...reuses].sort();
}

/**
 * The Catalog entries the code calls: each REST client and topic of the code (interfacesOfCode)
 * with the entry it matches. A topic matches the entry that owns it; a client's key or URL
 * matches an entry it names by service name or id. The run report measures realised reuse with
 * the same match.
 */
export function catalogEntriesCalled(code: readonly SnapshotFile[], catalog: readonly CatalogInterface[]): Array<{ entry: string; item: CodeInterface }> {
  return interfacesOfCode(code).flatMap((item) =>
    catalog
      .filter((entry) => (item.kind === "topic" ? entry.topics.includes(item.name) : [entry.service, entry.id].some((name) => mentions(item.name, name))))
      .map((entry) => ({ entry: entry.id, item })),
  );
}

export function checkCatalogReuse(snapshot: CatalogReuseSnapshot): Problem[] {
  const allowed = new Set(reusesOf(snapshot.target, snapshot.decisions));
  return catalogEntriesCalled(snapshot.code, snapshot.catalog)
    .filter(({ entry }) => !allowed.has(entry))
    .map(({ entry, item }) => {
      const what = item.kind === "topic" ? `the topic ${item.name}` : `the REST client ${JSON.stringify(item.name)}`;
      return {
        path: item.path,
        message: `${what} matches the Catalog entry ${entry}, which no accepted decision for ${snapshot.target} reuses: an entry outside \`reuses\` is a Gap to report, not an integration`,
      };
    });
}

/** Whether a client's key or URL names a service, as a whole word: `fiscalCalendar`, `fiscal-calendar.svc` and `FISCAL_CALENDAR_URL` all name `fiscal-calendar`. */
function mentions(text: string, service: string): boolean {
  const words = text
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
  return `-${words}-`.includes(`-${service.toLowerCase()}-`);
}

/** The key and value of every entry of a `.properties` file; comments skipped, continuation lines joined. */
function properties(text: string): Array<[string, string]> {
  const entries: Array<[string, string]> = [];
  const lines = text.replace(/\\\r?\n\s*/g, "").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed === "" || trimmed.startsWith("#") || trimmed.startsWith("!")) continue;
    const match = trimmed.match(/^((?:\\.|[^=:\s])+)\s*[=:\s]\s*(.*)$/);
    if (match) entries.push([match[1]!.replace(/\\(.)/g, "$1"), match[2]!.trim()]);
  }
  return entries;
}

// ---------------------------------------------------------------------------------------------
// Deployment overlays

export const OVERLAYS = "deploy/overlays";

export type DeploymentOverlaysSnapshot = {
  /** Every folder under `deploy/overlays/`, as `deploy/overlays/<environment>`. */
  overlays: readonly string[];
  /** Where the self-check looks for `kustomize`, and whether it is there. */
  kustomize: { path: string; found: boolean };
  /** The error output of each overlay whose `kustomize build` failed, by overlay; the others built. */
  failed: Readonly<Record<string, string>>;
};

/** The Code Agent's early copy of half of `checks / deployment`: every overlay builds. */
export function checkDeploymentOverlays(snapshot: DeploymentOverlaysSnapshot): Problem[] {
  const problems: Problem[] = [];
  if (!snapshot.kustomize.found) problems.push({ path: snapshot.kustomize.path, message: "kustomize is not installed here, so no overlay was built: the agent job installs it into the view before the lock, for a service" });
  if (snapshot.overlays.length === 0) problems.push({ path: OVERLAYS, message: `a service keeps its deployment descriptors in ${OVERLAYS}/<environment>, and it has none` });
  for (const overlay of snapshot.overlays) {
    const error = snapshot.failed[overlay];
    if (error !== undefined) problems.push({ path: overlay, message: firstLine(error) ?? "kustomize build failed and printed no error" });
  }
  return problems;
}

function firstLine(text: string): string | null {
  return text.split("\n").map((line) => line.trim()).find((line) => line !== "") ?? null;
}

// ---------------------------------------------------------------------------------------------
// Marking a draft ready

export type ReadyInput = {
  eventName: string;
  /** `owner/name` of the repository the checks ran in. */
  repository: string;
  /** The pull request of a `pull_request` event; null otherwise. */
  pullRequest: { draft: boolean; headRef: string; headRepository: string } | null;
};

/**
 * Whether the last job marks the pull request ready once every check passed: a draft code pull
 * request (`aidlc/code/...`) from a branch of this repository. A person's own draft stays a draft.
 */
export function marksReady(input: ReadyInput): boolean {
  const pr = input.pullRequest;
  return input.eventName === "pull_request" && pr !== null && pr.draft && pr.headRef.startsWith(CODE_BRANCH) && pr.headRepository === input.repository;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
