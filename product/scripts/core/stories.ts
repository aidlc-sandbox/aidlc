// The checks of an epic's stories (ADR-0009; spec, "Artifacts, identifiers and formats"): a
// required check of a Delivery repository and the self-check of the Skill `story-with-tasks`.
//
// A story, `docs/stories/<code>-Enn-Smm-<slug>.md`:
// - `id` is `<epic>-Smm`, unique, and the file name starts with it; `epic` is the epic its
//   identifier names, and an epic of the Plan;
// - `covers` cites only identifiers of the Specification index, and `decisions` only
//   architecture decisions;
// - `tasks` lists at least one Task, numbered `<story>-T1`, `<story>-T2`, ... Each names one
//   Target of the manifest and the Contract operations it touches, as `<target>#<operationId>`:
//   operations of its own Contract or of a Target it consumes, that exist in that Contract;
// - the body has the sections Story, Acceptance criteria (Given/When/Then) and Tasks, in order,
//   one `### <task id>` heading per Task, and names no file of a Target.
// Epic level, the coverage check of core/coverage.ts: every rule of the epic's `covers` is in one
// of its stories' `covers`.
//
// The snapshot is already read and parsed; the core reports every problem, and an empty list
// means the check passes.

import { checkEpicCoverage, type Artifact, type Problem } from "./coverage.ts";
import { parseIdentifier } from "./identifiers.ts";

export const STORIES = "docs/stories";
export const SECTIONS = ["Story", "Acceptance criteria", "Tasks"] as const;

/** One story file: its path, parsed front matter and body. */
export type StoryFile = Artifact & { body: string };

export type StoriesSnapshot = {
  /** The Bounded context code, from the Specification index. */
  code: string;
  /** Every identifier of the Specification index: sections, rules, examples and user functions. */
  identifiers: readonly string[];
  epics: readonly Artifact[];
  stories: readonly StoryFile[];
  /** The `id` of every architecture decision. */
  decisions: readonly string[];
  /** The Targets of `docs/repositories.yaml`; null when it is missing or does not parse. */
  targets: ReadonlyArray<{ id: string; consumes: readonly string[] }> | null;
  /** Per Target with a Contract, the identifiers of its operations, OpenAPI and AsyncAPI. */
  operations: Readonly<Record<string, readonly string[]>>;
  /** Check this epic, which must have stories; null to check every epic that has some. */
  epic: string | null;
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const OPERATION = /^([a-z0-9]+(?:-[a-z0-9]+)*)#([^#\s]+)$/;
// A path into a Target's code: a folder and a file with a source or configuration extension, or
// anything under `src/`. Links to the Delivery repository's Markdown Artifacts are not files of a
// Target.
const FILE_PATH = /(?:^|[\s`'"(\[])(?:src\/[^\s`'")\],;]*|(?:[\w.-]+\/)+[\w.-]+\.(?:java|kt|ts|tsx|js|mjs|html|scss|css|sql|xml|properties|sh))(?=$|[\s`'")\],.;:])/m;

export function checkStories(snapshot: StoriesSnapshot): Problem[] {
  const problems: Problem[] = [];
  const at = (path: string, message: string): void => {
    problems.push({ path, message });
  };
  const epicIds = new Set(snapshot.epics.map((e) => e.frontMatter?.["id"]).filter((id): id is string => typeof id === "string"));
  const known = new Set(snapshot.identifiers);
  const decisions = new Set(snapshot.decisions);
  const targets = snapshot.targets === null ? null : new Map(snapshot.targets.map((t) => [t.id, t]));
  if (snapshot.targets === null) at("docs/repositories.yaml", "is missing or does not parse: every Task names a Target of the manifest");

  if (snapshot.epic !== null && !epicIds.has(snapshot.epic)) {
    at("docs/epics", `holds no epic with id ${snapshot.epic}`);
    return problems;
  }
  const epicOfPath = (story: StoryFile): string | null => {
    const id = story.frontMatter?.["id"];
    const parsed = typeof id === "string" ? parseIdentifier(id) : null;
    return parsed?.kind === "story" ? parsed.epic : null;
  };
  const stories = snapshot.epic === null ? snapshot.stories : snapshot.stories.filter((s) => epicOfPath(s) === snapshot.epic || s.frontMatter?.["epic"] === snapshot.epic);
  if (snapshot.epic !== null && stories.length === 0) at(STORIES, `holds no story of ${snapshot.epic}`);

  const seen = new Map<string, string>();
  for (const story of stories) {
    const front = story.frontMatter;
    if (front === null) {
      at(story.path, "has no YAML front matter");
      continue;
    }
    const id = front["id"];
    const parsed = typeof id === "string" ? parseIdentifier(id) : null;
    if (typeof id !== "string" || parsed?.kind !== "story" || parsed.context !== snapshot.code) {
      at(story.path, `\`id\` must be a story identifier \`${snapshot.code}-Enn-Smm\`, not ${JSON.stringify(id ?? null)}`);
      continue;
    }
    const other = seen.get(id);
    if (other !== undefined) at(story.path, `the id ${id} is also the id of ${other}`);
    seen.set(id, story.path);
    const name = story.path.split("/").at(-1)!.replace(/\.md$/, "");
    if (!name.startsWith(`${id}-`) || !SLUG.test(name.slice(id.length + 1))) at(story.path, `the file name must be \`${id}-<slug>.md\` with a kebab-case slug`);
    if (front["epic"] !== parsed.epic) at(story.path, `\`epic\` must be ${parsed.epic}, the epic its id names`);
    if (!epicIds.has(parsed.epic)) at(story.path, `${parsed.epic} is not an epic under docs/epics/`);

    for (const c of listOf(front, "covers", story.path, at)) if (!known.has(c)) at(story.path, `\`covers\` cites ${c}, which is not in the Specification index`);
    for (const d of listOf(front, "decisions", story.path, at)) if (!decisions.has(d)) at(story.path, `\`decisions\` cites ${d}, which is not an architecture decision under docs/adr/`);

    const tasks = front["tasks"];
    if (!Array.isArray(tasks) || tasks.length === 0) {
      at(story.path, "`tasks` must list at least one Task, each with `id`, `target` and `operations`");
      continue;
    }
    const taskIds: string[] = [];
    tasks.forEach((task: unknown, i) => {
      const where = `Task ${i + 1}`;
      if (!isRecord(task)) {
        at(story.path, `${where} is not a mapping of \`id\`, \`target\` and \`operations\``);
        return;
      }
      const extra = Object.keys(task).filter((k) => !["id", "target", "operations"].includes(k));
      if (extra.length > 0) at(story.path, `${where} has keys a Task does not carry: ${extra.join(", ")}`);
      const taskId = `${id}-T${i + 1}`;
      if (task["id"] !== taskId) at(story.path, `${where} must have the id ${taskId}: Tasks are numbered from T1 in order`);
      taskIds.push(typeof task["id"] === "string" ? task["id"] : taskId);
      const target = task["target"];
      const named = typeof target === "string" ? targets?.get(target) : undefined;
      if (typeof target !== "string") at(story.path, `${taskId} names no \`target\``);
      else if (targets !== null && named === undefined) at(story.path, `${taskId} names ${target}, which is not a Target of the manifest`);
      const operations = task["operations"];
      if (!Array.isArray(operations) || !operations.every((o) => typeof o === "string")) {
        at(story.path, `${taskId}: \`operations\` must be a list of \`<target>#<operationId>\`, empty when it touches none`);
        return;
      }
      for (const operation of operations as string[]) {
        const match = operation.match(OPERATION);
        if (!match) {
          at(story.path, `${taskId}: ${operation} is not \`<target>#<operationId>\``);
          continue;
        }
        const [, provider, operationId] = match as unknown as [string, string, string];
        if (named !== undefined && provider !== named.id && !named.consumes.includes(provider)) {
          at(story.path, `${taskId}: ${operation} belongs to ${provider}, which ${named.id} neither is nor consumes`);
        } else if (!(snapshot.operations[provider] ?? []).includes(operationId)) {
          at(story.path, `${taskId}: ${operation} is not an operation of the Contract of ${provider} under docs/contracts/${provider}/`);
        }
      }
    });

    checkBody(story, taskIds, at);
  }

  const epics = snapshot.epic !== null ? [snapshot.epic] : [...new Set(stories.map(epicOfPath).filter((e): e is string => e !== null && epicIds.has(e)))];
  for (const epicId of epics) {
    const epic = snapshot.epics.find((e) => e.frontMatter?.["id"] === epicId)!;
    problems.push(...checkEpicCoverage({ epic, stories: snapshot.stories }));
  }
  return problems;
}

function checkBody(story: StoryFile, taskIds: readonly string[], at: (path: string, message: string) => void): void {
  const headings = [...story.body.matchAll(/^## (.+?)\s*$/gm)].map((m) => m[1]!);
  const found = SECTIONS.filter((s) => headings.includes(s));
  const missing = SECTIONS.filter((s) => !headings.includes(s));
  if (missing.length > 0) at(story.path, `the body lacks the section${missing.length === 1 ? "" : "s"} ${missing.map((s) => `"## ${s}"`).join(", ")}`);
  else if (found.map((s) => headings.indexOf(s)).some((v, i, all) => i > 0 && v < all[i - 1]!)) at(story.path, `the sections must come in the order ${SECTIONS.join(", ")}`);

  const criteria = sectionOf(story.body, "Acceptance criteria");
  if (criteria !== null && !(/\bgiven\b/i.test(criteria) && /\bwhen\b/i.test(criteria) && /\bthen\b/i.test(criteria))) {
    at(story.path, "the acceptance criteria must be written as Given/When/Then");
  }
  const tasks = sectionOf(story.body, "Tasks") ?? "";
  for (const taskId of taskIds) if (!new RegExp(`^### ${taskId}\\b`, "m").test(tasks)) at(story.path, `the Tasks section has no \`### ${taskId}\` heading`);

  const path = story.body.match(FILE_PATH);
  if (path) at(story.path, `names the file ${path[0].trim().replace(/^[`'"(\[]/, "")}: a story names Targets and Contract operations, never files`);
}

/** The text of a `## <name>` section, up to the next `## ` heading; null when there is none. */
function sectionOf(body: string, name: string): string | null {
  const lines = body.split(/\r?\n/);
  const start = lines.findIndex((l) => l.trim() === `## ${name}`);
  if (start < 0) return null;
  const end = lines.findIndex((l, i) => i > start && l.startsWith("## "));
  return lines.slice(start + 1, end < 0 ? undefined : end).join("\n");
}

function listOf(front: Record<string, unknown>, key: string, path: string, at: (path: string, message: string) => void): string[] {
  const value = front[key];
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || !value.every((v) => typeof v === "string")) {
    at(path, `\`${key}\` is not a list of identifiers`);
    return [];
  }
  return value as string[];
}

/**
 * Every identifier of a Specification index (`docs/specification.index.md`): the first column of
 * the rows of its Sections, Rules, Examples and User functions tables.
 */
export function identifiersOfIndex(indexText: string): string[] {
  const identifiers: string[] = [];
  let inTable = false;
  for (const line of indexText.split(/\r?\n/)) {
    if (line.startsWith("## ")) inTable = ["## Sections", "## Rules", "## Examples", "## User functions"].includes(line.trim());
    else if (inTable) {
      const match = line.match(/^\|\s*([A-Z][A-Z0-9]*-[A-Z0-9.-]+)\s*\|/);
      if (match) identifiers.push(match[1]!);
    }
  }
  return identifiers;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
