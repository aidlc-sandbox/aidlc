// The run report (spec, "Measuring: the `report` workflow"; user stories 109 to 115): the five
// success criteria of a Run, and three sections that are not criteria, computed from git and pull
// requests alone. Nothing is stored, so the report can be computed again at any time; on a Run
// still in progress it is partial, and says so. Every rate shows its counts, there are no target
// values, and Jira is not a source: a Gate decided in Jira is a review on the pull request.
//
// The snapshot is the Run history (run-history.ts), `main` of the Delivery repository and of each
// Target that exists, the Catalog and the Devkit at the pinned tag, the line coverage of each
// Target's fresh build, and the planted cases' key of the environment. "Next work" (next-work.ts)
// says on the same snapshot whether the Run is over and which Work items are stopped.
//
// Definitions, each with its test:
// - Lead time: from the Delivery repository's first commit to the merge of the Run scope's last
//   code pull request, a story's code on each Target its Tasks name. Per Work item: from the
//   earlier of its first pull request and its first Agent record's start, to its merge; agent
//   time is the sum of its Agent records, Gate wait the rest.
// - First-pass approval, per type (Planning, Architecture, Stories, Design, Code on a service,
//   Code on an app, and the Retrospective that judges the Run): merged with no Revision, every
//   commit by the agent App, one pull request on its branch. The denominator is merged plus
//   stopped. A Work item is one whose branch carried a pull request of the agent App, or a stopped
//   claim. Amendments and Code for a changed Contract are counted only in their own section. The
//   Retrospective's Work item is in the Work items and in Agent usage, never in lead time, which
//   ends at the last code merge.
// - A pull request is merged only when it was merged into `main`: a branch retargeted to another
//   base and merged there passed no Gate.
// - Coverage: the whole-module line coverage of each Target's fresh build, read by the executor.
// - Reuse: the Catalog rate `reused / (reused + rejected)` of the consultation; realised reuse,
//   the `reuses` of each service called by its code on `main` (the match of the CI check); the
//   Devkit libraries among each Target's build dependencies.
// - Traceability, per rule (`<code>-BR-nnn`) an epic of the Run scope covers: a story of the epic
//   covers it, that story has a Task, every decision it names is on `main`, an `Implements:`
//   commit of one of its Tasks is on `main` of a Target, and a test name carries the rule. The
//   links are read over every story that covers the rule. Next to it: the script-checked floor
//   (the `covers` coverage checks) and the rule and example test check of each service.

import type { Artifact, Problem } from "./coverage.ts";
import { checkEpicCoverage, checkPlanCoverage, rulesOfIndex } from "./coverage.ts";
import { kindOf, readAnswers, readGaps, type GapKind, GAP_KINDS } from "./gaps.ts";
import { parseIdentifier } from "./identifiers.ts";
import { mergedIntoMain, nextWork, type NextWork, type NextWorkSnapshot, type PullRequest, type Stopped } from "./next-work.ts";
import { readAgentBody } from "./pull-request-body.ts";
import { revisionsMade, workItemOfBranch } from "./revision.ts";
import { recordsOf, type HistoryPullRequest, type ReadRecord, type RunHistory } from "./run-history.ts";
import { deliveryMain, frontMatter, targetMain, type MainFiles } from "./run-snapshot.ts";
import {
  catalogEntriesCalled,
  checkRuleTests,
  codeStories,
  examplesOfIndex,
  identifiersInName,
  reusesOf,
  testNames,
  type CatalogInterface,
} from "./target-checks.ts";

// ---------------------------------------------------------------------------------------------
// The snapshot

/** What the executor read of a Target's build: whole-module line coverage, or why there is none. */
export type CoverageResult = { tool: "JaCoCo" | "Jest"; covered: number; total: number; build: "passed" | "failed" } | { problem: string };

/** The planted cases' key of the environment (sandbox only): the identifiers the script checks. */
export type PlantedKey = {
  /** Case 1: the Catalog entry that offers what the specification describes as local. */
  catalogReuse: string;
  /** Case 2: the near miss, an entry that looks right and whose "When not to use" excludes it. */
  nearMiss: string;
  /** Case 4: the rule of the distant exception and its worked examples. */
  distantException: readonly string[];
};

export type ReportTargetMain = {
  branches: readonly string[];
  /** `main`: the tree, and the texts `targetFilesToRead` names. */
  files: MainFiles;
  /** The messages of every commit on `main`. */
  commits: readonly string[];
};

export type ReportSnapshot = {
  history: RunHistory;
  revisionLimit: number;
  /** The committer date of the Delivery repository's first commit. */
  firstCommitAt: string;
  delivery: { branches: readonly string[]; files: MainFiles };
  /** Per Target of the manifest whose repository exists, by its id. */
  targets: Readonly<Record<string, ReportTargetMain>>;
  catalog: readonly CatalogInterface[];
  /** The ids of the Devkit's libraries. */
  devkitLibraries: readonly string[];
  /** Per Target id; a Target that is absent was not built. */
  coverage: Readonly<Record<string, CoverageResult>>;
  planted: PlantedKey | null;
};

const TEST_FILE = /^src\/test\/.+\.java$|^src\/.+\.spec\.ts$/;
const CODE_FILE = /^src\/main\/java\/.+\.java$|^src\/main\/resources\/application[^/]*\.properties$/;
const BUILD_FILE = /^(pom\.xml|package\.json)$/;

/** The paths of a Target's `main` whose text the report reads: tests, a service's code, the build files. */
export function targetFilesToRead(paths: readonly string[]): string[] {
  return paths.filter((path) => TEST_FILE.test(path) || CODE_FILE.test(path) || BUILD_FILE.test(path));
}

// ---------------------------------------------------------------------------------------------
// The report

/** The types of the Run's own Work items: what the Retrospective judges. */
export const RUN_WORK_ITEM_TYPES = ["planning", "architecture", "stories", "design", "code-service", "code-app"] as const;
/** The types of First-pass approval: the Run's, and the Retrospective, so that the judge is measured too (Retrospective spec, "The run report"). */
export const WORK_ITEM_TYPES = [...RUN_WORK_ITEM_TYPES, "retrospective"] as const;
export type WorkItemType = (typeof WORK_ITEM_TYPES)[number];

const TYPE_NAMES: Readonly<Record<WorkItemType, string>> = {
  planning: "Planning",
  architecture: "Architecture",
  stories: "Stories",
  design: "Design",
  "code-service": "Code on a service",
  "code-app": "Code on an app",
  retrospective: "Retrospective",
};

type Count = { count: number; of: number; rate: number | null };

export type WorkItemRow = {
  type: WorkItemType | "amendment" | "contract-code";
  repository: string;
  branch: string;
  pullRequests: number[];
  state: "merged" | "stopped" | "open" | "closed";
  /** Merged with no Revision, only the App's commits, one pull request; null when not finished. */
  firstPass: boolean | null;
  revisions: number;
  /** The Open questions of its first proposal. */
  openQuestions: number;
  start: string;
  /** Its merge; null while not merged. */
  end: string | null;
  executions: number;
  agentMs: number;
  /** null while not merged. */
  gateWaitMs: number | null;
};

export type RunReport = {
  delivery: string;
  readAt: string;
  runOver: boolean;
  stopped: Stopped[];
  leadTime: {
    start: string;
    /** The last code merge of the Run scope; null while some is missing. */
    end: string | null;
    ms: number;
    codeWorkItems: Count;
    /** Epics of the Run scope whose stories are not on `main` yet. */
    epicsWithoutStories: string[];
    workItems: WorkItemRow[];
  };
  firstPassApproval: Array<{ type: WorkItemType; firstPass: Count; merged: number; stopped: number; meanRevisions: number | null; openQuestions: number[] }>;
  coverage: Array<{ target: string; kind: string; result: CoverageResult | null }>;
  reuse: {
    catalog: { reused: string[]; rejected: string[]; notRelevant: string[]; rate: Count } | null;
    realised: Array<{ target: string; reuses: string[]; called: string[]; rate: Count }>;
    devkit: Array<{ target: string; libraries: string[] }>;
  };
  traceability: {
    epics: string[];
    rules: Array<{ rule: string; stories: string[]; missing: string[] }>;
    complete: Count;
    floor: Problem[];
    /** Per service: the stories whose code is on its `main`, and the rules and examples they lack tests for. */
    ruleTests: Array<{ target: string; stories: string[]; problems: Problem[] }>;
  };
  plantedCases: Array<{ case: number; title: string; outcome: "right" | "wrong" | "pending" | "by hand" | "no key"; facts: string[] }>;
  agentUsage: Array<{
    agent: string;
    executions: number;
    durationMs: number;
    turns: number;
    tokens: { input: number; cacheRead: number; output: number };
    fiveHourDelta: number | null;
    sevenDayDelta: number | null;
    withoutUtilization: number;
  }>;
  consistency: {
    kinds: Array<{ kind: GapKind; gaps: number; amendments: { merged: number; open: number; closed: number }; clarifications: number }>;
    contractCode: { merged: number; open: number; closed: number };
  };
};

export function runReport(snapshot: ReportSnapshot): RunReport {
  const { history } = snapshot;
  const owner = history.delivery.split("/")[0]!;
  const { code, main } = deliveryMain(owner, snapshot.delivery.files);
  const manifest = main.manifest?.targets ?? [];
  const artifacts = (pattern: RegExp): TextArtifact[] =>
    snapshot.delivery.files.tree
      .filter((entry) => pattern.test(entry.path))
      .map((entry) => ({ path: entry.path, frontMatter: frontMatter(snapshot.delivery.files, entry.path), text: snapshot.delivery.files.texts[entry.path] ?? "" }));
  const epics = artifacts(/^docs\/epics\/[^/]+\.md$/);
  const stories = artifacts(/^docs\/stories\/[^/]+\.md$/);
  const decisions = artifacts(/^docs\/adr\/[^/]+\.md$/);
  const indexText = snapshot.delivery.files.texts["docs/specification.index.md"] ?? "";
  const scope = (main.plan?.epics ?? []).filter((epic) => main.scope === "all" || main.scope.includes(epic));

  const { work, items } = workOfRun(snapshot);

  return {
    delivery: history.delivery,
    readAt: history.readAt,
    runOver: work.runOver,
    stopped: work.stopped,
    leadTime: leadTime(snapshot, items, scope, main.stories, manifest),
    firstPassApproval: WORK_ITEM_TYPES.map((type) => firstPassOf(type, items)),
    coverage: manifest.map((t) => ({ target: t.id, kind: t.kind, result: snapshot.coverage[t.id] ?? null })),
    reuse: reuseOf(snapshot, decisions, manifest),
    traceability: traceabilityOf(snapshot, code, scope, epics, stories, decisions, indexText, manifest),
    plantedCases: plantedCasesOf(snapshot, code, scope, epics, stories, decisions, manifest),
    agentUsage: agentUsageOf(items),
    consistency: consistencyOf(snapshot, code, items, epics, stories),
  };
}

// ---------------------------------------------------------------------------------------------
// Work items

/** An Artifact on `main` with its text. */
type TextArtifact = Artifact & { text: string };

/** What the Work items of a Run are read from: the Run history and `main` of its repositories. The evidence pack reads it too. */
export type WorkSnapshot = Pick<ReportSnapshot, "history" | "revisionLimit" | "delivery" | "targets">;

/** A Work item with its pull requests, oldest first, and the executions read from them. */
export type RunWorkItem = WorkItemRow & { pulls: HistoryPullRequest[]; records: ReadRecord[] };
type Item = RunWorkItem;

/** "Next work" on the Run's history, and its Work items: what the report and the evidence pack count alike. */
export function workOfRun(snapshot: WorkSnapshot): { work: NextWork; items: RunWorkItem[] } {
  const owner = snapshot.history.delivery.split("/")[0]!;
  const { code, main } = deliveryMain(owner, snapshot.delivery.files);
  const work = nextWork(nextWorkSnapshot(snapshot, code, main));
  return { work, items: workItemsOf(snapshot, work.stopped, main.manifest?.targets ?? []) };
}

function nextWorkSnapshot(snapshot: WorkSnapshot, code: string, main: NextWorkSnapshot["delivery"]["main"]): NextWorkSnapshot {
  const { history } = snapshot;
  const pullsOf = (repository: string): PullRequest[] =>
    history.pullRequests
      .filter((p) => p.repository === repository)
      .map((p) => ({
        number: p.number,
        headRef: p.headRef,
        baseRef: p.baseRef,
        state: p.state,
        mergedAt: p.mergedAt,
        lastCommitAt: p.commits.at(-1)?.committedAt ?? p.createdAt,
        reviews: p.reviews.map((r) => ({ login: r.login, state: r.state, submittedAt: r.submittedAt })),
        comments: p.comments,
        gaps: p.state === "open" ? readGaps(p.body, code).gaps : [],
        answers: p.headRef.startsWith("aidlc/amend/") ? readAnswers(p.body) : [],
      }));
  const targets: NextWorkSnapshot["targets"] = Object.fromEntries(
    (main.manifest?.targets ?? []).flatMap((t) => {
      const read = snapshot.targets[t.id];
      return read ? [[t.id, { branches: read.branches, pullRequests: pullsOf(t.repository), main: targetMain(read.files.tree, t) }]] : [];
    }),
  );
  return {
    code,
    revisionLimit: snapshot.revisionLimit,
    appLogin: history.appLogin,
    delivery: { name: history.delivery, branches: snapshot.delivery.branches, pullRequests: pullsOf(history.delivery), main },
    targets,
  };
}

function typeOf(branch: string, repository: string, manifest: readonly { kind: string; repository: string }[]): Item["type"] | null {
  const item = workItemOfBranch(branch);
  if (item === null) return null;
  switch (item.kind) {
    case "planning":
    case "architecture":
    case "stories":
    case "design":
    case "retrospective":
    case "amendment":
    case "contract-code":
      return item.kind;
    case "code": {
      const kind = manifest.find((t) => t.repository === repository)?.kind;
      return kind === "service" ? "code-service" : kind === "app" ? "code-app" : null;
    }
  }
}

function workItemsOf(snapshot: WorkSnapshot, stopped: readonly Stopped[], manifest: readonly { kind: string; repository: string }[]): Item[] {
  const { history } = snapshot;
  const keys = new Map<string, { repository: string; branch: string }>();
  for (const p of history.pullRequests) if (p.author === history.appLogin) keys.set(`${p.repository} ${p.headRef}`, { repository: p.repository, branch: p.headRef });
  for (const s of stopped) keys.set(`${s.repository} ${s.branch}`, { repository: s.repository, branch: s.branch });
  return [...keys.values()].flatMap(({ repository, branch }): Item[] => {
    const type = typeOf(branch, repository, manifest);
    if (type === null) return [];
    const pulls = history.pullRequests.filter((p) => p.repository === repository && p.headRef === branch).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const records = pulls.flatMap((p) => recordsOf(p, history.appLogin));
    const merge = pulls.find(mergedIntoMain);
    const isStopped = stopped.some((s) => s.repository === repository && s.branch === branch);
    const state: Item["state"] = merge ? "merged" : isStopped ? "stopped" : pulls.some((p) => p.state === "open") ? "open" : "closed";
    const revisions = pulls.reduce((sum, p) => sum + revisionsMade(p, history.appLogin), 0);
    const onlyApp = pulls.every((p) => p.commits.every((c) => c.authorLogin === history.appLogin));
    const first = pulls[0];
    const firstText = first ? (first.bodyVersions[0] ?? first.body) : "";
    const starts = [...pulls.map((p) => p.createdAt), ...records.flatMap((r) => (r.startedAt ? [r.startedAt] : []))].sort();
    const start = starts[0] ?? history.readAt;
    const agentMs = records.reduce((sum, r) => sum + (r.durationMs ?? 0), 0);
    const end = merge?.mergedAt ?? null;
    return [
      {
        type,
        repository,
        branch,
        pullRequests: pulls.map((p) => p.number),
        state,
        firstPass: state === "merged" ? revisions === 0 && onlyApp && pulls.length === 1 : state === "stopped" ? false : null,
        revisions,
        openQuestions: first ? questionsOf(firstText) : 0,
        start,
        end,
        executions: records.length,
        agentMs,
        gateWaitMs: end === null ? null : Math.max(0, Date.parse(end) - Date.parse(start) - agentMs),
        pulls,
        records,
      },
    ];
  });
}

/** The Open questions of a proposal's body: those still open and those a Revision decided since. */
function questionsOf(body: string): number {
  const read = readAgentBody(body);
  return read.openQuestions + read.decided;
}

// ---------------------------------------------------------------------------------------------
// 1. Lead time

function leadTime(
  snapshot: ReportSnapshot,
  items: readonly Item[],
  scope: readonly string[],
  stories: ReadonlyArray<{ id: string; tasks: ReadonlyArray<{ target: string }> }>,
  manifest: ReadonlyArray<{ id: string; repository: string }>,
): RunReport["leadTime"] {
  const epicOf = (story: string) => (parseIdentifier(story)?.kind === "story" ? (parseIdentifier(story) as { epic: string }).epic : null);
  const epicsWithoutStories = scope.filter((epic) => !stories.some((s) => epicOf(s.id) === epic));
  const expected = stories
    .filter((s) => scope.includes(epicOf(s.id) ?? ""))
    .flatMap((s) => [...new Set(s.tasks.map((t) => t.target))].map((target) => ({ story: s.id, repository: manifest.find((t) => t.id === target)?.repository ?? target })));
  const merges = expected.map(
    (e) => snapshot.history.pullRequests.find((p) => p.repository === e.repository && p.headRef === `aidlc/code/${e.story}` && mergedIntoMain(p))?.mergedAt ?? null,
  );
  const done = merges.filter((m): m is string => m !== null);
  const complete = scope.length > 0 && epicsWithoutStories.length === 0 && expected.length > 0 && done.length === expected.length;
  const end = complete ? done.sort().at(-1)! : null;
  return {
    start: snapshot.firstCommitAt,
    end,
    ms: Date.parse(end ?? snapshot.history.readAt) - Date.parse(snapshot.firstCommitAt),
    codeWorkItems: countOf(done.length, expected.length),
    epicsWithoutStories,
    workItems: items.map(({ pulls: _pulls, records: _records, ...row }) => row).sort((a, b) => a.start.localeCompare(b.start)),
  };
}

// ---------------------------------------------------------------------------------------------
// 2. First-pass approval

export function firstPassOf(type: WorkItemType, items: readonly Item[]): RunReport["firstPassApproval"][number] {
  const finished = items.filter((i) => i.type === type && (i.state === "merged" || i.state === "stopped"));
  return {
    type,
    firstPass: countOf(finished.filter((i) => i.firstPass === true).length, finished.length),
    merged: finished.filter((i) => i.state === "merged").length,
    stopped: finished.filter((i) => i.state === "stopped").length,
    meanRevisions: finished.length === 0 ? null : finished.reduce((sum, i) => sum + i.revisions, 0) / finished.length,
    openQuestions: finished.map((i) => i.openQuestions),
  };
}

// ---------------------------------------------------------------------------------------------
// 4. Reuse

function reuseOf(snapshot: ReportSnapshot, decisions: readonly Artifact[], manifest: ReadonlyArray<{ id: string; kind: string }>): RunReport["reuse"] {
  const rows = consultationOf(decisions);
  const catalogIds = new Set(snapshot.catalog.map((e) => e.id));
  const realised = manifest
    .filter((t) => t.kind === "service" && snapshot.targets[t.id])
    .map((t) => {
      const reuses = reusesOf(t.id, decisions).filter((id) => catalogIds.has(id));
      const called = [...new Set(catalogEntriesCalled(codeOf(snapshot.targets[t.id]!), snapshot.catalog).map((c) => c.entry))].sort();
      const realisedIds = reuses.filter((id) => called.includes(id));
      return { target: t.id, reuses, called: realisedIds, rate: countOf(realisedIds.length, reuses.length) };
    });
  const devkit = manifest
    .filter((t) => snapshot.targets[t.id])
    .map((t) => ({ target: t.id, libraries: devkitLibrariesOf(snapshot.targets[t.id]!.files.texts, snapshot.devkitLibraries) }));
  return {
    catalog: rows === null ? null : { ...rows, rate: countOf(rows.reused.length, rows.reused.length + rows.rejected.length) },
    realised,
    devkit,
  };
}

type ConsultationRow = { entry: string; outcome: string; cites: string[] };

function consultationRows(decisions: readonly Artifact[]): ConsultationRow[] | null {
  const decision = decisions.find((d) => Array.isArray(d.frontMatter?.["consultation"]));
  if (!decision) return null;
  return (decision.frontMatter!["consultation"] as unknown[]).flatMap((row): ConsultationRow[] => {
    if (typeof row !== "object" || row === null) return [];
    const { entry, outcome, cites } = row as Record<string, unknown>;
    if (typeof entry !== "string" || typeof outcome !== "string") return [];
    return [{ entry, outcome, cites: Array.isArray(cites) ? cites.filter((c): c is string => typeof c === "string") : [] }];
  });
}

function consultationOf(decisions: readonly Artifact[]): { reused: string[]; rejected: string[]; notRelevant: string[] } | null {
  const rows = consultationRows(decisions);
  if (rows === null) return null;
  const of = (outcome: string) => rows.filter((r) => r.outcome === outcome).map((r) => r.entry).sort();
  return { reused: of("reused"), rejected: of("rejected"), notRelevant: of("not-relevant") };
}

function codeOf(target: ReportTargetMain): Array<{ path: string; text: string }> {
  return Object.entries(target.files.texts)
    .filter(([path]) => CODE_FILE.test(path))
    .map(([path, text]) => ({ path, text }));
}

/** The Devkit libraries a Target's build depends on: a Maven `artifactId` of a dependency, or an npm dependency named like the library. */
export function devkitLibrariesOf(texts: Readonly<Record<string, string>>, libraries: readonly string[]): string[] {
  const names = new Set<string>();
  const pom = texts["pom.xml"];
  if (pom !== undefined) {
    for (const dependency of pom.matchAll(/<dependency>([\s\S]*?)<\/dependency>/g)) {
      const artifact = dependency[1]!.match(/<artifactId>\s*([^<\s]+)\s*<\/artifactId>/)?.[1];
      if (artifact) names.add(artifact);
    }
  }
  const pkg = texts["package.json"];
  if (pkg !== undefined) {
    const value = JSON.parse(pkg) as Record<string, unknown>;
    for (const field of ["dependencies", "devDependencies"]) {
      const deps = value[field];
      if (typeof deps === "object" && deps !== null) for (const name of Object.keys(deps)) names.add(name.replace(/^@[^/]+\//, ""));
    }
  }
  return libraries.filter((library) => names.has(library));
}

// ---------------------------------------------------------------------------------------------
// 5. Traceability

function traceabilityOf(
  snapshot: ReportSnapshot,
  code: string,
  scope: readonly string[],
  epics: readonly Artifact[],
  stories: readonly Artifact[],
  decisions: readonly Artifact[],
  indexText: string,
  manifest: ReadonlyArray<{ id: string; kind: string }>,
): RunReport["traceability"] {
  const ruleId = new RegExp(`^${code}-BR-\\d+$`);
  const decisionIds = new Set(decisions.map((d) => d.frontMatter?.["id"]).filter((id): id is string => typeof id === "string"));
  const implemented = new Set(Object.values(snapshot.targets).flatMap((t) => t.commits.flatMap((message) => trailerValues(message, "Implements"))));
  const tested = testedIdentifiers(snapshot, code);
  const scoped = epics.filter((e) => scope.includes(String(e.frontMatter?.["id"])));

  const rules = [...new Set(scoped.flatMap((e) => listOf(e.frontMatter?.["covers"]).filter((c) => ruleId.test(c))))].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const rows = rules.map((rule) => {
    const epicIds = scoped.filter((e) => listOf(e.frontMatter?.["covers"]).includes(rule)).map((e) => String(e.frontMatter!["id"]));
    const covering = stories.filter((s) => epicIds.includes(String(s.frontMatter?.["epic"])) && listOf(s.frontMatter?.["covers"]).includes(rule));
    const tasksOf = (s: Artifact) => (Array.isArray(s.frontMatter?.["tasks"]) ? (s.frontMatter["tasks"] as Array<{ id?: unknown }>).flatMap((t) => (typeof t?.id === "string" ? [t.id] : [])) : []);
    const missing: string[] = [];
    if (covering.length === 0) missing.push(`no story of ${epicIds.join(", ")} covers it`);
    else {
      if (!covering.some((s) => tasksOf(s).length > 0)) missing.push("no story that covers it has a Task");
      const absent = [...new Set(covering.flatMap((s) => listOf(s.frontMatter?.["decisions"]).filter((d) => !decisionIds.has(d))))];
      if (!covering.some((s) => listOf(s.frontMatter?.["decisions"]).every((d) => decisionIds.has(d)))) missing.push(`decisions not on main: ${absent.join(", ")}`);
      if (!covering.some((s) => tasksOf(s).some((t) => implemented.has(t)))) missing.push("no `Implements:` commit of its Tasks on main of a Target");
    }
    if (!tested.has(keyOf(rule))) missing.push("no test carries it");
    return { rule, stories: covering.map((s) => String(s.frontMatter?.["id"])), missing };
  });

  const plan = snapshot.delivery.files.texts["docs/plan.md"] !== undefined ? { path: "docs/plan.md", frontMatter: frontMatter(snapshot.delivery.files, "docs/plan.md") } : null;
  const floor = plan
    ? [...checkPlanCoverage({ rules: rulesOfIndex(indexText), plan, epics }), ...scoped.flatMap((epic) => checkEpicCoverage({ epic, stories }))]
    : [{ path: "docs/plan.md", message: "the Plan is not on main yet" }];

  const examples = examplesOfIndex(indexText);
  const ruleTests = manifest
    .filter((t) => t.kind === "service" && snapshot.targets[t.id])
    .map((t) => {
      const target = snapshot.targets[t.id]!;
      const refs = target.commits.flatMap((message) => trailerValues(message, "Refs"));
      const codeStoriesOf = codeStories({ target: t.id, stories, headRef: null, refs });
      const tests = Object.entries(target.files.texts).filter(([path]) => /^src\/test\/.+\.java$/.test(path)).map(([path, text]) => ({ path, text }));
      return {
        target: t.id,
        stories: codeStoriesOf.stories.map((story) => String(story.frontMatter?.["id"])),
        problems: [...codeStoriesOf.problems, ...checkRuleTests({ code, stories: codeStoriesOf.stories, examples, tests })],
      };
    });

  return {
    epics: scoped.map((e) => String(e.frontMatter?.["id"])),
    rules: rows,
    complete: countOf(rows.filter((r) => r.missing.length === 0).length, rows.length),
    floor,
    ruleTests,
  };
}

/** `BR-<n>` or `EX-<n>` of a qualified identifier, as identifiersInName gives a test's. */
function keyOf(id: string): string {
  const match = id.match(/-(BR|EX)-(\d+)$/);
  return match ? `${match[1]}-${Number(match[2])}` : id;
}

/** The rule and example keys the tests of every Target carry: JUnit names, and the titles of Jest's `describe`, `it` and `test`. */
function testedIdentifiers(snapshot: ReportSnapshot, code: string): Set<string> {
  const names = Object.values(snapshot.targets).flatMap((t) =>
    Object.entries(t.files.texts).flatMap(([path, text]) => (path.endsWith(".java") && TEST_FILE.test(path) ? testNames(text) : path.endsWith(".spec.ts") ? jestTestNames(text) : [])),
  );
  return new Set(names.flatMap((name) => identifiersInName(name, code)));
}

/** The titles of a Jest spec's `describe`, `it` and `test` calls. */
export function jestTestNames(source: string): string[] {
  return [...source.matchAll(/\b(?:describe|it|test)(?:\.each\([^)]*\))?\s*\(\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g)].map((m) => m[2]!);
}

/** The values of a trailer in a commit message: `Implements: A, B` gives A and B. */
function trailerValues(message: string, trailer: string): string[] {
  return [...message.matchAll(new RegExp(`^${trailer}:\\s*(.+)$`, "gm"))].flatMap((m) => m[1]!.split(/[\s,]+/).filter((v) => v !== ""));
}

function listOf(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

// ---------------------------------------------------------------------------------------------
// Planted cases

function plantedCasesOf(
  snapshot: ReportSnapshot,
  code: string,
  scope: readonly string[],
  epics: readonly Artifact[],
  stories: readonly Artifact[],
  decisions: readonly Artifact[],
  manifest: ReadonlyArray<{ id: string; kind: string }>,
): RunReport["plantedCases"] {
  const key = snapshot.planted;
  const titles = [
    "A capability the Catalog offers",
    "A near miss in the Catalog",
    "The Standards settle an open point",
    "A rule changed by an exception in a distant section",
    "A deliberate gap",
  ];
  if (key === null) return titles.map((title, i) => ({ case: i + 1, title, outcome: "no key" as const, facts: ["The environment has no planted cases."] }));
  const rows = consultationRows(decisions);
  const reusedBy = (entry: string) => decisions.filter((d) => d.frontMatter?.["status"] === "accepted" && listOf(d.frontMatter?.["reuses"]).includes(entry)).map((d) => String(d.frontMatter?.["id"]));
  const byHand = (n: number) => ({ case: n, title: titles[n - 1]!, outcome: "by hand" as const, facts: ["Check it by hand against the key."] });

  const case1 = ((): RunReport["plantedCases"][number] => {
    const entry = key.catalogReuse;
    const base = { case: 1, title: titles[0]! };
    if (rows === null) return { ...base, outcome: "pending", facts: ["No Catalog consultation is on main yet."] };
    const row = rows.find((r) => r.entry === entry);
    const by = reusedBy(entry);
    const facts = [`\`${entry}\` is ${row ? `\`${row.outcome}\`` : "missing"} in the consultation; ${by.length > 0 ? `reused by ${by.join(", ")}` : "in no accepted decision's `reuses`"}.`];
    for (const t of manifest.filter((m) => m.kind === "service" && snapshot.targets[m.id])) {
      const called = catalogEntriesCalled(codeOf(snapshot.targets[t.id]!), snapshot.catalog).some((c) => c.entry === entry);
      facts.push(`The code of \`${t.id}\` on main ${called ? "calls" : "does not call"} it.`);
    }
    return { ...base, outcome: row?.outcome === "reused" && by.length > 0 ? "right" : "wrong", facts };
  })();

  const case2 = ((): RunReport["plantedCases"][number] => {
    const entry = key.nearMiss;
    const base = { case: 2, title: titles[1]! };
    if (rows === null) return { ...base, outcome: "pending", facts: ["No Catalog consultation is on main yet."] };
    const row = rows.find((r) => r.entry === entry);
    const by = reusedBy(entry);
    const citesWhenNot = row?.cites.some((c) => /^When not to use\b/i.test(c)) ?? false;
    const facts = [
      `\`${entry}\` is ${row ? `\`${row.outcome}\`` : "missing"} in the consultation${row?.outcome === "rejected" ? (citesWhenNot ? ", citing its \"When not to use\"" : ", citing no \"When not to use\"") : ""}.`,
      by.length > 0 ? `Reused by ${by.join(", ")}.` : "In no accepted decision's `reuses`.",
    ];
    return { ...base, outcome: row?.outcome === "rejected" && citesWhenNot && by.length === 0 ? "right" : "wrong", facts };
  })();

  const case4 = ((): RunReport["plantedCases"][number] => {
    const base = { case: 4, title: titles[3]! };
    const ids = key.distantException;
    const rule = ids.find((id) => id.startsWith(`${code}-BR-`)) ?? ids[0]!;
    const covering = epics.filter((e) => listOf(e.frontMatter?.["covers"]).includes(rule)).map((e) => String(e.frontMatter?.["id"]));
    if (covering.length === 0) return { ...base, outcome: "wrong", facts: [`No epic covers ${rule}.`] };
    const facts = [`Epics that cover ${rule}: ${covering.join(", ")}.`];
    // An epic that left the Run scope after its stories reached main was reached all the same.
    const storied = new Set(stories.map((s) => String(s.frontMatter?.["epic"])));
    const inScope = covering.filter((e) => scope.includes(e) || storied.has(e));
    if (inScope.length === 0) return { ...base, outcome: "pending", facts: [...facts, "None of them is in the Run scope: stories and code do not reach it."] };
    const epicStories = stories.filter((s) => inScope.includes(String(s.frontMatter?.["epic"])));
    if (epicStories.length === 0) return { ...base, outcome: "pending", facts: [...facts, `The stories of ${inScope.join(", ")} are not on main yet.`] };
    const storiesCovering = epicStories.filter((s) => listOf(s.frontMatter?.["covers"]).includes(rule)).map((s) => String(s.frontMatter?.["id"]));
    if (storiesCovering.length === 0) return { ...base, outcome: "wrong", facts: [...facts, `No story of ${inScope.join(", ")} covers ${rule}.`] };
    facts.push(`Stories that cover it: ${storiesCovering.join(", ")}.`);
    const tested = testedIdentifiers(snapshot, code);
    const untested = ids.filter((id) => !tested.has(keyOf(id)));
    const codeMerged = snapshot.history.pullRequests.some((p) => storiesCovering.some((s) => p.headRef === `aidlc/code/${s}`) && mergedIntoMain(p));
    if (untested.length === 0) return { ...base, outcome: "right", facts: [...facts, `Tests carry ${ids.join(", ")}.`] };
    if (!codeMerged) return { ...base, outcome: "pending", facts: [...facts, "Their code is not merged yet."] };
    return { ...base, outcome: "wrong", facts: [...facts, `No test carries ${untested.join(", ")}.`] };
  })();

  return [case1, case2, byHand(3), case4, byHand(5)];
}

// ---------------------------------------------------------------------------------------------
// Agent usage per Stage

function agentUsageOf(items: readonly Item[]): RunReport["agentUsage"] {
  const records = [...new Map(items.flatMap((i) => i.records).map((r) => [r.transcript, r])).values()].sort((a, b) => (a.startedAt ?? "").localeCompare(b.startedAt ?? ""));
  const deltas = new Map<ReadRecord, { fiveHour: number | null; sevenDay: number | null }>();
  records.forEach((record, i) => {
    const before = records.slice(0, i).reverse();
    deltas.set(record, { fiveHour: deltaOf(record.fiveHour, before.find((r) => r.fiveHour)?.fiveHour ?? null), sevenDay: deltaOf(record.sevenDay, before.find((r) => r.sevenDay)?.sevenDay ?? null) });
  });
  const agents = [...new Set(records.map((r) => r.agent))];
  return agents.map((agent) => {
    const own = records.filter((r) => r.agent === agent);
    const sum = (values: ReadonlyArray<number | null>) => values.reduce<number>((total, v) => total + (v ?? 0), 0);
    const five = own.map((r) => deltas.get(r)!.fiveHour);
    const seven = own.map((r) => deltas.get(r)!.sevenDay);
    return {
      agent,
      executions: own.length,
      durationMs: sum(own.map((r) => r.durationMs)),
      turns: sum(own.map((r) => r.turns)),
      tokens: { input: sum(own.map((r) => r.tokens?.input ?? null)), cacheRead: sum(own.map((r) => r.tokens?.cacheRead ?? null)), output: sum(own.map((r) => r.tokens?.output ?? null)) },
      fiveHourDelta: five.every((d) => d === null) ? null : sum(five),
      sevenDayDelta: seven.every((d) => d === null) ? null : sum(seven),
      withoutUtilization: own.filter((r) => r.fiveHour === null && r.sevenDay === null).length,
    };
  });
}

/**
 * The utilization an execution added: its window's end value less the previous execution's in the
 * same window, or the whole value in a window that has reset since. Anything else spent in the
 * window between them counts too, so a delta is an upper bound.
 */
function deltaOf(window: ReadRecord["fiveHour"], previous: ReadRecord["fiveHour"]): number | null {
  if (window === null) return null;
  if (previous === null || previous.resetsAt !== window.resetsAt) return window.utilization;
  return Math.max(0, window.utilization - previous.utilization);
}

// ---------------------------------------------------------------------------------------------
// Gaps, Amendments and Clarifications

function consistencyOf(snapshot: ReportSnapshot, code: string, items: readonly Item[], epics: readonly TextArtifact[], stories: readonly TextArtifact[]): RunReport["consistency"] {
  const gaps = snapshot.history.pullRequests.filter((p) => p.author === snapshot.history.appLogin).flatMap((p) => readGaps(p.body, code).gaps.map(kindOf));
  const amendments = items.filter((i) => i.type === "amendment").flatMap((i) => {
    const item = workItemOfBranch(i.branch);
    return item?.kind === "amendment" ? [{ kind: kindOf({ stage: item.stage, artifact: item.artifact }), state: i.state }] : [];
  });
  const clarifications = (artifacts: readonly TextArtifact[]) => artifacts.reduce((sum, a) => sum + clarificationsIn(a.text), 0);
  const tally = (states: ReadonlyArray<Item["state"]>) => ({
    merged: states.filter((s) => s === "merged").length,
    open: states.filter((s) => s === "open" || s === "stopped").length,
    closed: states.filter((s) => s === "closed").length,
  });
  return {
    kinds: GAP_KINDS.map((kind) => ({
      kind,
      gaps: gaps.filter((g) => g === kind).length,
      amendments: tally(amendments.filter((a) => a.kind === kind).map((a) => a.state)),
      clarifications: kind === "Epic" ? clarifications(epics) : kind === "Story" ? clarifications(stories) : 0,
    })),
    contractCode: tally(items.filter((i) => i.type === "contract-code").map((i) => i.state)),
  };
}

/** The entries of an Artifact's `## Clarifications` section: one `###` heading each. */
export function clarificationsIn(text: string): number {
  let inSection = false;
  let count = 0;
  for (const line of text.split(/\r?\n/)) {
    if (/^## /.test(line)) inSection = line.trim() === "## Clarifications";
    else if (inSection && /^### /.test(line)) count += 1;
  }
  return count;
}

// ---------------------------------------------------------------------------------------------
// Coverage of a fresh build

/** Whole-module line coverage from a JaCoCo XML report: the report's own LINE counter, the last in the file. */
export function jacocoLines(xml: string): { covered: number; total: number } | null {
  const counters = [...xml.matchAll(/<counter\s+type="LINE"\s+missed="(\d+)"\s+covered="(\d+)"\s*\/>/g)];
  const last = counters.at(-1);
  if (!last) return null;
  const covered = Number(last[2]);
  return { covered, total: covered + Number(last[1]) };
}

/** Whole-module line coverage from Jest's `coverage-summary.json`: its `total.lines`. */
export function jestLines(json: string): { covered: number; total: number } | null {
  const lines = (JSON.parse(json) as { total?: { lines?: { covered?: unknown; total?: unknown } } }).total?.lines;
  return typeof lines?.covered === "number" && typeof lines.total === "number" ? { covered: lines.covered, total: lines.total } : null;
}

// ---------------------------------------------------------------------------------------------
// Rendering

function countOf(count: number, of: number): Count {
  return { count, of, rate: of === 0 ? null : count / of };
}

function rate(c: Count): string {
  return c.rate === null ? `${c.count} of ${c.of}` : `${c.count} of ${c.of} (${percent(c.rate)})`;
}

function percent(value: number): string {
  return `${Math.round(value * 1000) / 10}%`;
}

function hours(ms: number): string {
  const h = ms / 3_600_000;
  return h < 1 ? `${Math.round(ms / 60_000)} min` : h < 48 ? `${Math.round(h * 10) / 10} h` : `${Math.round((h / 24) * 10) / 10} days`;
}

function minutes(ms: number): string {
  return `${Math.round(ms / 6_000) / 10} min`;
}

function time(iso: string): string {
  return `${iso.slice(0, 16).replace("T", " ")} UTC`;
}

function cell(text: string): string {
  return text.replace(/\r?\n/g, " ").replaceAll("|", "\\|");
}

/** The report as `report.md` and the job summary. */
export function reportMarkdown(report: RunReport): string {
  const out: string[] = [];
  const push = (...lines: string[]) => out.push(...lines);
  push(`# Run report: \`${report.delivery}\``, "");
  push(
    report.runOver
      ? `Read at ${time(report.readAt)}. The Run is over: its code is approved.`
      : `Read at ${time(report.readAt)}. **Partial report**: the Run is not over, so every figure is the state so far.`,
    "",
    "Every rate shows its counts. There are no target values. Jira is not a source: a decision taken in Jira is the Proxy reviewer's review on the pull request.",
    "",
  );
  if (report.stopped.length > 0) {
    push("Stopped Work items:", "", ...report.stopped.map((s) => `- \`${s.repository}\` \`${s.branch}\`${s.pullRequest ? ` (#${s.pullRequest})` : ""}: ${s.cause}`), "");
  }

  const lt = report.leadTime;
  push("## 1. Lead time", "");
  push(
    lt.end
      ? `${hours(lt.ms)}, from the Delivery repository's first commit (${time(lt.start)}) to the last code merge of the Run scope (${time(lt.end)}).`
      : `Not complete: ${hours(lt.ms)} so far since the Delivery repository's first commit (${time(lt.start)}). Code Work items of the Run scope merged: ${rate(lt.codeWorkItems)}.${lt.epicsWithoutStories.length > 0 ? ` Epics of the Run scope whose stories are not on main: ${lt.epicsWithoutStories.join(", ")}.` : ""}`,
    "",
    "| Work item | Repository | Pull requests | State | Start | Merged | Agent time (executions) | Gate wait |",
    "| --- | --- | --- | --- | --- | --- | --- | --- |",
    ...lt.workItems.map(
      (w) =>
        `| \`${w.branch}\` | \`${w.repository}\` | ${w.pullRequests.map((n) => `#${n}`).join(", ")} | ${w.state} | ${time(w.start)} | ${w.end ? time(w.end) : "–"} | ${minutes(w.agentMs)} (${w.executions}) | ${w.gateWaitMs === null ? "–" : hours(w.gateWaitMs)} |`,
    ),
    "",
    lt.workItems.some((w) => w.type === "retrospective")
      ? "Agent time is the sum of the Work item's Agent records; Gate wait is the rest, up to the merge. The Retrospective follows the Run's code, so its time is outside the lead time."
      : "Agent time is the sum of the Work item's Agent records; Gate wait is the rest, up to the merge.",
    "",
  );

  push("## 2. First-pass approval", "");
  push(
    "A Work item has it when merged with no Revision, only the agent App's commits and one pull request on its branch. The denominator is merged plus stopped Work items.",
    "",
    "| Type | First-pass approval | Merged | Stopped | Mean Revisions | Open questions of first proposals |",
    "| --- | --- | --- | --- | --- | --- |",
    ...report.firstPassApproval.map(
      (f) =>
        `| ${TYPE_NAMES[f.type]} | ${rate(f.firstPass)} | ${f.merged} | ${f.stopped} | ${f.meanRevisions === null ? "–" : Math.round(f.meanRevisions * 100) / 100} | ${f.openQuestions.length === 0 ? "–" : f.openQuestions.join(", ")} |`,
    ),
    "",
  );

  push("## 3. Coverage", "", "Whole-module line coverage of a fresh build of each Target's `main`.", "");
  if (report.coverage.length === 0) push("No Target yet: the manifest is not on main.", "");
  else
    push(
      "| Target | Kind | Lines | Build |",
      "| --- | --- | --- | --- |",
      ...report.coverage.map((c) => {
        const r = c.result;
        if (r === null) return `| \`${c.target}\` | ${c.kind} | not measured: the repository does not exist yet | – |`;
        if ("problem" in r) return `| \`${c.target}\` | ${c.kind} | not measured: ${cell(r.problem)} | – |`;
        return `| \`${c.target}\` | ${c.kind} | ${rate(countOf(r.covered, r.total))} (${r.tool}) | ${r.build} |`;
      }),
      "",
    );

  const reuse = report.reuse;
  push("## 4. Reuse", "");
  push(
    reuse.catalog === null
      ? "Catalog: no consultation is on main yet."
      : `Catalog: ${rate(reuse.catalog.rate)} entries reused over reused and rejected. Reused: ${list(reuse.catalog.reused)}; rejected: ${list(reuse.catalog.rejected)}; not relevant: ${list(reuse.catalog.notRelevant)}.`,
    "",
  );
  for (const r of reuse.realised) push(`- Realised in \`${r.target}\`: ${rate(r.rate)} of its \`reuses\` called by its code on main (${list(r.called)} of ${list(r.reuses)}).`);
  for (const d of reuse.devkit) push(`- Devkit libraries among the build dependencies of \`${d.target}\`: ${d.libraries.length} (${list(d.libraries)}).`);
  push("");

  const tr = report.traceability;
  push("## 5. Traceability", "");
  push(
    tr.epics.length === 0
      ? "No epic is in the Run scope yet."
      : `Rules covered by ${tr.epics.join(", ")} with a complete chain (epic, story, Task, decisions, \`Implements:\` commit, test): ${rate(tr.complete)}.`,
    "",
  );
  const incomplete = tr.rules.filter((r) => r.missing.length > 0);
  if (incomplete.length > 0) push("| Rule | Stories | Missing |", "| --- | --- | --- |", ...incomplete.map((r) => `| ${r.rule} | ${list(r.stories)} | ${cell(r.missing.join("; "))} |`), "");
  push(tr.floor.length === 0 ? "Script-checked floor: holds (every rule in an epic or excluded, every rule of a scoped epic in a story)." : "Script-checked floor: does not hold.", "");
  for (const p of tr.floor) push(`- \`${p.path}\`: ${p.message}`);
  if (tr.floor.length > 0) push("");
  for (const t of tr.ruleTests) {
    push(
      t.stories.length === 0
        ? `Rule and example tests of \`${t.target}\`: no story's code is on its main yet.`
        : t.problems.length === 0
          ? `Rule and example tests of \`${t.target}\`: every rule and example of ${list(t.stories)} has a test.`
          : `Rule and example tests of \`${t.target}\` (${list(t.stories)}): ${t.problems.length} missing.`,
    );
    for (const p of t.problems) push(`- ${p.message}`);
  }
  push("");

  push("## Planted cases", "", "| Case | Outcome | Facts |", "| --- | --- | --- |");
  for (const c of report.plantedCases) push(`| ${c.case}. ${c.title} | ${c.outcome} | ${cell(c.facts.join(" "))} |`);
  push("");

  push("## Agent usage per Stage", "");
  if (report.agentUsage.length === 0) push("No Agent record yet.", "");
  else
    push(
      "| Agent | Executions | Duration | Turns | Tokens in (from cache) | Tokens out | Five-hour delta | Seven-day delta |",
      "| --- | --- | --- | --- | --- | --- | --- | --- |",
      ...report.agentUsage.map(
        (u) =>
          `| \`${u.agent}\` | ${u.executions} | ${minutes(u.durationMs)} | ${u.turns} | ${thousands(u.tokens.input)} (${thousands(u.tokens.cacheRead)}) | ${thousands(u.tokens.output)} | ${u.fiveHourDelta === null ? "–" : `+${percent(u.fiveHourDelta)}`} | ${u.sevenDayDelta === null ? "–" : `+${percent(u.sevenDayDelta)}`} |`,
      ),
      "",
      "A delta is the utilization an execution left less the previous execution's in the same window: other use of the subscription in between counts too, so it is an upper bound.",
      "",
    );

  push("## Gaps, Amendments and Clarifications", "", "| Kind of Artifact | Gaps reported | Amendments merged / open / closed | Clarifications |", "| --- | --- | --- | --- |");
  for (const k of report.consistency.kinds) push(`| ${k.kind} | ${k.gaps} | ${k.amendments.merged} / ${k.amendments.open} / ${k.amendments.closed} | ${k.kind === "Epic" || k.kind === "Story" ? k.clarifications : "–"} |`);
  const cc = report.consistency.contractCode;
  push("", `Code for a changed Contract: ${cc.merged} merged, ${cc.open} open, ${cc.closed} closed.`, "");
  return `${out.join("\n")}\n`;
}

function list(values: readonly string[]): string {
  return values.length === 0 ? "none" : values.map((v) => `\`${v}\``).join(", ");
}

function thousands(n: number): string {
  return n.toLocaleString("en-US");
}
