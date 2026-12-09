// The Jira mirror (spec, "Jira mirror"; user stories 60–66): approved epics, stories and Tasks
// are copied into Jira as Epic, Story and Sub-task issues, so that sprints can be planned there.
// Jira is never a source of approval: the mirror only writes what `main` of the Run's
// repositories says, and reads nothing back from Jira but what it needs to write no more than
// what differs.
//
// It keeps no state (ADR-0011). Every run reconciles the whole Run of one Delivery repository:
//
// - each issue is found by its labels, `aidlc-<id>` and `aidlc-run-<code>`; the entity property
//   `aidlc` (identifier, repository, source SHA) is a guard against a label copied by hand or a
//   Run of the same code in another Delivery repository, not a key; Jira keys are never written
//   back to GitHub;
// - it writes only the summary `<id> <title>`, a minimal description, the parent, its own
//   labels, the defaults of required fields at creation, remote links and moves to Done.
//   Sprints, assignees, story points, comments and every other field are never touched;
// - remote links carry a `globalId` (`aidlc:<repo>:<id>:<kind>[:<target>]`, from product.yaml):
//   each issue links its Artifact on `main` and the pull request that approved it; a Story also
//   its code pull requests (resolved once merged) and its decisions, an Epic its design proposal;
// - a Sub-task moves to Done when its story's code pull request is merged on its Target, a Story
//   when all its Tasks are, an Epic when all its stories are. Transitions are chosen by status
//   category, and an issue never moves back;
// - an issue whose identifier left `main` gets the label `aidlc-removed` and is never deleted;
//   so does a second issue for one identifier, which the mirror does not keep in line;
// - Review issues are left out of the run's query and of what it reads.
//
// The executor (jira-mirror.ts) reads `main`, the pull requests and the issues; this core turns
// them into the writes, and a second run over the result writes nothing.

import { adfDocument, type AdfDocument, type AdfNode } from "./adf.ts";
import { parseIdentifier } from "./identifiers.ts";
import { deliveryMain, frontMatter, type MainFiles } from "./run-snapshot.ts";

/** The entity property that guards a mirrored issue. */
export const PROPERTY_KEY = "aidlc";

export type MirroredKind = "epic" | "story" | "task";

/** `jira_mirror` of product.yaml. */
export type MirrorSettings = {
  label_prefix: string;
  global_id: string;
  mirrored_kinds: readonly MirroredKind[];
};

/** The Jira side of the environment file. */
export type MirrorJira = {
  projectKey: string;
  issueTypes: { epic: string; story: string; task: string; review: string | null };
  requiredFieldDefaults: Readonly<Record<string, unknown>>;
};

// ---------------------------------------------------------------------------------------------
// What wakes the mirror and who may wake it.

export type MirrorWake = { delivery: string; dryRun: boolean };

/**
 * The Delivery repository a wake names: a stub's `jira-mirror` dispatch, or the operator's
 * dispatch by hand with a repository and, optionally, a dry run. Nothing it carries is trusted:
 * it only says which repository to read. The `report` workflow is woken the same way (`woken`
 * names it), with no dry run.
 */
export function wakeOfMirror(
  event: { name: string; payload: { repository?: unknown }; inputs: { repository?: string; dry_run?: string | boolean } },
  organization: string,
  woken = "the Jira mirror",
): MirrorWake | { problem: string } {
  let named: unknown;
  let dryRun = false;
  if (event.name === "repository_dispatch") named = event.payload.repository;
  else if (event.name === "workflow_dispatch") {
    named = event.inputs.repository;
    dryRun = event.inputs.dry_run === true || event.inputs.dry_run === "true";
  } else return { problem: `the event ${event.name} does not wake ${woken}` };
  // A stub sends `owner/name`; by hand the name alone is typed. The workflow's queue is keyed
  // on the same two forms.
  // Taken as typed: the workflow's queue is keyed on the same text, so a name with spaces is refused.
  const name = typeof named === "string" ? named : "";
  const full = event.name === "workflow_dispatch" ? `${organization}/${name}` : name;
  const [owner, repo, ...rest] = full.split("/");
  if (owner !== organization || !repo || rest.length > 0 || !/^[A-Za-z0-9._-]+$/.test(repo)) {
    return { problem: `"${name}" is not ${event.name === "workflow_dispatch" ? "the name of a repository" : "a repository"} of ${organization}` };
  }
  return { delivery: full, dryRun };
}

/** The logins the mirror admits, and the run report too: the agent App for a dispatch, the operator by hand. */
export function mirrorActors(eventName: string, environment: { operator: string; agentApp: string }): string[] {
  if (eventName === "repository_dispatch") return [`${environment.agentApp}[bot]`];
  if (eventName === "workflow_dispatch") return [environment.operator];
  return [];
}

// ---------------------------------------------------------------------------------------------
// The Run, as `main` and the pull requests say.

export type PullRequestRef = { repository: string; number: number; url: string; title: string; merged: boolean };

export type EpicSource = { id: string; title: string; path: string; sha: string };
export type TaskSource = { id: string; title: string; target: string };
export type StorySource = { id: string; title: string; epic: string; path: string; sha: string; decisions: string[]; tasks: TaskSource[] };

/** What the `read` job hands to the `mirror` job. */
export type MirroredRun = {
  /** `owner/name` of the Delivery repository. */
  delivery: string;
  code: string;
  /** Where links to GitHub point (GITHUB_SERVER_URL). */
  serverUrl: string;
  epics: EpicSource[];
  stories: StorySource[];
  /** The approved design proposal of an epic: epic identifier to path. */
  designs: Record<string, string>;
  /** Approved architecture decisions: identifier to path. */
  decisions: Record<string, string>;
  /** The Targets of the manifest: identifier to `owner/name`. */
  targets: Record<string, string>;
  /** Per Artifact path, the pull request that merged its last change into `main`; null when none did. */
  approvals: Record<string, PullRequestRef | null>;
  /** Per story, per Target identifier, its code pull request. */
  codePullRequests: Record<string, Record<string, PullRequestRef>>;
};

const EPIC = /^docs\/epics\/[^/]+\.md$/;
const STORY = /^docs\/stories\/[^/]+\.md$/;
const DESIGN = /^docs\/designs\/([^/]+)\/design\.md$/;
const DECISION = /^docs\/adr\/[^/]+\.md$/;

/**
 * The Artifacts the mirror copies, from `main` of the Delivery repository: the epics, the
 * stories with their Tasks (a Task's title is its heading in the story), the design proposals
 * and the decisions; and the Targets of the manifest.
 */
export function runOfMain(delivery: string, serverUrl: string, files: MainFiles): Omit<MirroredRun, "approvals" | "codePullRequests"> {
  const owner = delivery.split("/")[0]!;
  const { code, main } = deliveryMain(owner, files);
  const sha = (path: string): string => files.tree.find((entry) => entry.path === path)!.sha;
  const paths = files.tree.map((entry) => entry.path).sort();
  const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
  const epics = paths
    .filter((path) => EPIC.test(path))
    .map((path) => {
      const front = frontMatter(files, path)!;
      return { id: String(front["id"]), title: text(front["title"]), path, sha: sha(path) };
    });
  const stories = paths
    .filter((path) => STORY.test(path))
    .map((path): StorySource => {
      const front = frontMatter(files, path)!;
      const story = main.stories.find((s) => s.id === front["id"])!;
      const body = files.texts[path] ?? "";
      return {
        id: story.id,
        title: text(front["title"]),
        // The identifier says which epic a story belongs to; the Artifact checks keep `epic` equal to it.
        epic: (parseIdentifier(story.id) as { epic?: string } | null)?.epic ?? text(front["epic"]),
        path,
        sha: sha(path),
        decisions: [...story.decisions],
        tasks: story.tasks.map((task) => ({ id: task.id, target: task.target, title: taskTitle(body, task.id) })),
      };
    });
  const designs: Record<string, string> = {};
  for (const path of paths) {
    const epic = path.match(DESIGN)?.[1];
    if (epic) designs[epic] = path;
  }
  const decisions: Record<string, string> = {};
  for (const path of paths.filter((p) => DECISION.test(p))) {
    const id = frontMatter(files, path)?.["id"];
    if (typeof id === "string") decisions[id] = path;
  }
  const targets: Record<string, string> = {};
  for (const target of main.manifest?.targets ?? []) targets[target.id] = target.repository;
  return { delivery, code, serverUrl: serverUrl.replace(/\/+$/, ""), epics, stories, designs, decisions, targets };
}

/** The title a story gives its Task: the text after the identifier in `### <task> <title>`. */
function taskTitle(body: string, id: string): string {
  const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return body.match(new RegExp(`^###\\s+${escaped}\\s+(.+?)\\s*$`, "m"))?.[1] ?? "";
}

type PullRequestFacts = {
  number: number;
  state: "open" | "closed";
  mergedAt: string | null;
  baseRef: string;
  headRef: string;
  /** `owner/name` of the head's repository; null for a deleted fork. */
  headRepository: string | null;
  url: string;
  title: string;
};

/**
 * The pull request that approved an Artifact: of the pull requests GitHub associates with the
 * last commit of `main` that changed its file, the one merged into `main`. A commit pushed to
 * `main` without a pull request approved nothing, and gets no link.
 */
export function approvalOf(repository: string, pulls: readonly PullRequestFacts[]): PullRequestRef | null {
  const merged = pulls.filter((p) => p.mergedAt !== null && p.baseRef === "main").sort((a, b) => b.mergedAt!.localeCompare(a.mergedAt!));
  const pull = merged[0];
  return pull ? { repository, number: pull.number, url: pull.url, title: pull.title, merged: true } : null;
}

/**
 * A story's code pull request on a Target: on its `aidlc/code/<story>` branch, in the Target
 * itself, into `main`; the merged one when one is, else the latest open one. A pull request
 * closed without a merge is not linked, nor one into another branch, which passed no Gate.
 */
export function codePullRequestOf(repository: string, story: string, pulls: readonly PullRequestFacts[]): PullRequestRef | null {
  const own = pulls.filter((p) => p.headRef === `aidlc/code/${story}` && p.headRepository === repository && p.baseRef === "main");
  const merged = own.filter((p) => p.mergedAt !== null).sort((a, b) => b.mergedAt!.localeCompare(a.mergedAt!))[0];
  const open = own.filter((p) => p.state === "open").sort((a, b) => b.number - a.number)[0];
  const pull = merged ?? open;
  return pull ? { repository, number: pull.number, url: pull.url, title: pull.title, merged: merged !== undefined } : null;
}

// ---------------------------------------------------------------------------------------------
// Jira: the issues of the Run, as read by key.

export type MirrorRemoteLink = { id: number; globalId: string | null; url: string; title: string; resolved: boolean };

export type MirrorIssue = {
  key: string;
  issueTypeId: string;
  created: string;
  summary: string;
  description: AdfDocument | null;
  labels: string[];
  parentKey: string | null;
  /** The key of the status category: `new`, `indeterminate` or `done`. */
  statusCategory: string;
  /** The entity property `aidlc`; null when the issue has none. */
  property: unknown;
  remoteLinks: MirrorRemoteLink[];
};

export type MirrorProperty = { identifier: string; repository: string; source: string };

export type RemoteLink = { globalId: string; url: string; title: string; resolved: boolean };

export type Labels = { issue: (id: string) => string; run: string; removed: string };

export function labelsOf(settings: MirrorSettings, code: string): Labels {
  const prefix = settings.label_prefix;
  return { issue: (id) => `${prefix}${id}`, run: `${prefix}run-${code}`, removed: `${prefix}removed` };
}

/**
 * The run's query: every issue of the project with the run's label, of the three mirrored types
 * only, so that the run's Review issues are never read. Only keys are taken from it: Jira's
 * search can lag behind a write, so every field is read from the issue itself.
 */
export function runQuery(jira: MirrorJira, settings: MirrorSettings, code: string): string {
  const types = [jira.issueTypes.epic, jira.issueTypes.story, jira.issueTypes.task].filter((id) => id !== jira.issueTypes.review);
  return `project = "${jira.projectKey}" AND labels = "${labelsOf(settings, code).run}" AND issuetype in (${types.join(", ")}) ORDER BY created ASC`;
}

/** A remote link's `globalId`, from the template of product.yaml. */
export function globalIdOf(template: string, parts: { repo: string; id: string; kind: string; target?: string }): string {
  return template
    .replace("<repo>", parts.repo)
    .replace("<id>", parts.id)
    .replace("<kind>", parts.kind)
    .replace("[:<target>]", parts.target === undefined ? "" : `:${parts.target}`);
}

/** The minimal description: where the issue comes from, and how to change it. */
export function mirrorDescription(url: string): AdfDocument {
  return adfDocument([
    {
      type: "paragraph",
      content: [
        { type: "text", text: "Mirrored from " },
        { type: "text", text: url, marks: [{ type: "link", attrs: { href: url } }] },
        { type: "text", text: ". Change it by pull request." },
      ],
    },
  ]);
}

/** What a description says and links to, so that Jira's own normalisation of it is not a difference. */
export function descriptionSignature(document: AdfDocument | null): string {
  const parts: string[] = [];
  const walk = (nodes: readonly AdfNode[]): void => {
    for (const node of nodes) {
      if (node.text !== undefined) parts.push(node.text);
      for (const mark of node.marks ?? []) if (mark.type === "link" && mark.attrs?.href) parts.push(`<${mark.attrs.href}>`);
      walk(node.content ?? []);
      if (node.type === "paragraph") parts.push("\n");
    }
  };
  walk(document?.content ?? []);
  return parts.join("").replace(/\s+/g, " ").trim();
}

// ---------------------------------------------------------------------------------------------
// The writes.

/** Every write names its issue by identifier; the executor knows the key of each (`keys`, then each creation). */
export type MirrorAction =
  | {
      kind: "create";
      id: string;
      type: MirroredKind;
      /** The identifier of the parent issue; null for an Epic. */
      parent: string | null;
      fields: Record<string, unknown>;
      property: MirrorProperty;
    }
  | {
      kind: "edit";
      id: string;
      /** The issue, when it is not the one kept for `id`: a second issue for it. */
      key?: string;
      fields: Record<string, unknown>;
      /** The identifier of the parent to set, when it differs. */
      parent?: string;
      addLabels: string[];
      removeLabels: string[];
    }
  | { kind: "property"; id: string; value: MirrorProperty }
  | { kind: "link"; id: string; link: RemoteLink }
  | { kind: "unlink"; id: string; linkId: number; globalId: string }
  | { kind: "done"; id: string };

export type MirrorPlan = {
  /** The key of each issue of the Run already in Jira, by identifier. */
  keys: Record<string, string>;
  actions: MirrorAction[];
  /** What the run left alone and why, for its summary. */
  notes: string[];
};

type Wanted = {
  id: string;
  type: MirroredKind;
  summary: string;
  parent: string | null;
  path: string;
  sha: string;
  done: boolean;
  links: RemoteLink[];
};

const SUMMARY_LIMIT = 255;
const LINK_TITLE_LIMIT = 255;

function blobUrl(run: Pick<MirroredRun, "serverUrl" | "delivery">, path: string): string {
  return `${run.serverUrl}/${run.delivery}/blob/main/${path.split("/").map(encodeURIComponent).join("/")}`;
}

function cut(text: string, limit: number): string {
  return text.length <= limit ? text : `${text.slice(0, limit - 1)}…`;
}

function repositoryName(repository: string): string {
  return repository.split("/").pop()!;
}

/** What `main` says each mirrored issue should be, parents before children. */
export function wantedIssues(run: MirroredRun, settings: MirrorSettings): Wanted[] {
  const kinds = new Set(settings.mirrored_kinds);
  const id = (parts: { id: string; kind: string; target?: string }) => globalIdOf(settings.global_id, { repo: run.delivery, ...parts });
  const artifactLink = (owner: string, path: string): RemoteLink => ({ globalId: id({ id: owner, kind: "artifact" }), url: blobUrl(run, path), title: cut(`${path} on main`, LINK_TITLE_LIMIT), resolved: false });
  const approvalLink = (owner: string, path: string): RemoteLink[] => {
    const pull = run.approvals[path];
    if (!pull) return [];
    // Jira strikes a resolved link through: only a merged code pull request is marked so.
    return [{ globalId: id({ id: owner, kind: "approval" }), url: pull.url, title: cut(`Approved in ${repositoryName(pull.repository)}#${pull.number}: ${pull.title}`, LINK_TITLE_LIMIT), resolved: false }];
  };
  const taskDone = (story: StorySource, task: TaskSource): boolean => run.codePullRequests[story.id]?.[task.target]?.merged === true;
  const storyDone = (story: StorySource): boolean => story.tasks.length > 0 && story.tasks.every((task) => taskDone(story, task));
  const storiesOf = (epic: string): StorySource[] => run.stories.filter((s) => s.epic === epic);

  const wanted: Wanted[] = [];
  if (kinds.has("epic")) {
    for (const epic of run.epics) {
      const stories = storiesOf(epic.id);
      const design = run.designs[epic.id];
      wanted.push({
        id: epic.id,
        type: "epic",
        summary: cut(`${epic.id} ${epic.title}`.trim(), SUMMARY_LIMIT),
        parent: null,
        path: epic.path,
        sha: epic.sha,
        done: stories.length > 0 && stories.every(storyDone),
        links: [
          artifactLink(epic.id, epic.path),
          ...approvalLink(epic.id, epic.path),
          ...(design ? [{ globalId: id({ id: epic.id, kind: "design" }), url: blobUrl(run, design), title: cut(`Design proposal of ${epic.id} on main`, LINK_TITLE_LIMIT), resolved: false }] : []),
        ],
      });
    }
  }
  if (kinds.has("story")) {
    const epics = new Set(kinds.has("epic") ? run.epics.map((e) => e.id) : []);
    for (const story of run.stories) {
      const code = run.codePullRequests[story.id] ?? {};
      wanted.push({
        id: story.id,
        type: "story",
        summary: cut(`${story.id} ${story.title}`.trim(), SUMMARY_LIMIT),
        parent: epics.has(story.epic) ? story.epic : null,
        path: story.path,
        sha: story.sha,
        done: storyDone(story),
        links: [
          artifactLink(story.id, story.path),
          ...approvalLink(story.id, story.path),
          ...story.tasks.flatMap((task) => {
            const pull = code[task.target];
            if (!pull) return [];
            return [{ globalId: id({ id: story.id, kind: "code", target: task.target }), url: pull.url, title: cut(`Code on ${task.target}: ${repositoryName(pull.repository)}#${pull.number}`, LINK_TITLE_LIMIT), resolved: pull.merged }];
          }),
          ...story.decisions.flatMap((decision) => {
            const path = run.decisions[decision];
            return path ? [{ globalId: id({ id: story.id, kind: "decision", target: decision }), url: blobUrl(run, path), title: cut(`${decision} on main`, LINK_TITLE_LIMIT), resolved: false }] : [];
          }),
        ],
      });
    }
    // A Sub-task lives under its story, so Tasks are mirrored only with stories.
    if (kinds.has("task")) {
      for (const story of run.stories) {
        for (const task of story.tasks) {
          wanted.push({
            id: task.id,
            type: "task",
            summary: cut(`${task.id} ${task.title || `on ${task.target}`}`, SUMMARY_LIMIT),
            parent: story.id,
            path: story.path,
            sha: story.sha,
            done: taskDone(story, task),
            links: [artifactLink(task.id, story.path), ...approvalLink(task.id, story.path)],
          });
        }
      }
    }
  }
  return wanted;
}

/** The identifier an issue's own label names, of the Run's code and a mirrored kind; null when not exactly one. */
function identifierOfLabels(labels: readonly string[], settings: MirrorSettings, code: string): string | null {
  const own = labelsOf(settings, code);
  const found = labels
    .filter((label) => label.startsWith(settings.label_prefix) && label !== own.run && label !== own.removed)
    .map((label) => label.slice(settings.label_prefix.length))
    .filter((id) => {
      const parsed = parseIdentifier(id);
      return parsed !== null && parsed.context === code && (parsed.kind === "epic" || parsed.kind === "story" || parsed.kind === "task");
    });
  return found.length === 1 ? found[0]! : null;
}

function kindOfIdentifier(id: string): MirroredKind {
  return parseIdentifier(id)!.kind as MirroredKind;
}

function isProperty(value: unknown): value is MirrorProperty {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return typeof record["identifier"] === "string" && typeof record["repository"] === "string" && typeof record["source"] === "string";
}

function keyNumber(key: string): number {
  return Number(key.split("-").pop());
}

/**
 * The writes that bring the Run's issues in line with `main`. `issues` are what the run's query
 * found, each read by key.
 */
export function mirrorPlan(run: MirroredRun, issues: readonly MirrorIssue[], jira: MirrorJira, settings: MirrorSettings): MirrorPlan {
  const labels = labelsOf(settings, run.code);
  const typeOf: Record<MirroredKind, string> = { epic: jira.issueTypes.epic, story: jira.issueTypes.story, task: jira.issueTypes.task };
  const notes: string[] = [];

  // Which issues are the mirror's own: the label names one identifier of the Run, the type
  // is that identifier's, and the property names the same identifier and Delivery repository.
  const ours = new Map<string, MirrorIssue>();
  const ordered = [...issues].sort((a, b) => Date.parse(a.created) - Date.parse(b.created) || keyNumber(a.key) - keyNumber(b.key));
  const seconds: MirrorIssue[] = [];
  for (const issue of ordered) {
    if (issue.issueTypeId === jira.issueTypes.review || !Object.values(typeOf).includes(issue.issueTypeId)) continue;
    const id = identifierOfLabels(issue.labels, settings, run.code);
    if (id === null) {
      notes.push(`${issue.key} carries ${labels.run} but no single label of an epic, story or Task of the Run: left alone.`);
      continue;
    }
    const property = issue.property;
    if (!isProperty(property) || property.identifier !== id || property.repository !== run.delivery) {
      notes.push(`${issue.key} carries ${labels.issue(id)}, but its property ${PROPERTY_KEY} does not name ${id} of ${run.delivery}: left alone.`);
      continue;
    }
    if (issue.issueTypeId !== typeOf[kindOfIdentifier(id)]) {
      notes.push(`${issue.key} carries ${labels.issue(id)} but is not of the type of a ${kindOfIdentifier(id) === "task" ? "Sub-task" : kindOfIdentifier(id)}: left alone.`);
      continue;
    }
    const first = ours.get(id);
    if (first) {
      // A run that started before Jira's search showed what another had just created. The
      // second issue is labelled like a removed one, so nobody plans on an issue never kept in line.
      notes.push(`${issue.key} is a second issue for ${id}; ${first.key} is the one kept in line, and ${issue.key} is labelled ${labels.removed}.`);
      seconds.push(issue);
      continue;
    }
    ours.set(id, issue);
  }

  const keys: Record<string, string> = {};
  for (const [id, issue] of ours) keys[id] = issue.key;
  const wanted = wantedIssues(run, settings);
  const wantedIds = new Set(wanted.map((w) => w.id));
  const keyOfId = (id: string): string | null => ours.get(id)?.key ?? null;

  const fieldActions: MirrorAction[] = [];
  const linkActions: MirrorAction[] = [];
  const doneActions: MirrorAction[] = [];
  const created = new Set<string>();

  for (const item of wanted) {
    const property: MirrorProperty = { identifier: item.id, repository: run.delivery, source: item.sha };
    const description = mirrorDescription(blobUrl(run, item.path));
    const issue = ours.get(item.id);
    // A child is created only under a parent that exists or is created in this run.
    if (item.parent !== null && !ours.has(item.parent) && !created.has(item.parent)) {
      notes.push(`${item.id} is not mirrored: its parent ${item.parent} has no issue.`);
      continue;
    }
    if (!issue) {
      created.add(item.id);
      fieldActions.push({
        kind: "create",
        id: item.id,
        type: item.type,
        parent: item.parent,
        fields: {
          project: { key: jira.projectKey },
          issuetype: { id: typeOf[item.type] },
          summary: item.summary,
          description,
          labels: [labels.issue(item.id), labels.run],
          ...jira.requiredFieldDefaults,
        },
        property,
      });
      for (const link of item.links) linkActions.push({ kind: "link", id: item.id, link });
      if (item.done) doneActions.push({ kind: "done", id: item.id });
      continue;
    }

    const fields: Record<string, unknown> = {};
    if (issue.summary !== item.summary) fields["summary"] = item.summary;
    if (descriptionSignature(issue.description) !== descriptionSignature(description)) fields["description"] = description;
    let parent: string | undefined;
    if (item.parent !== null && issue.parentKey !== keyOfId(item.parent)) {
      // Jira moves a Sub-task to another parent only through its "Move" screen.
      if (item.type === "task") notes.push(`${issue.key} (${item.id}) is under ${issue.parentKey ?? "no issue"}, not under the issue of ${item.parent}: left there.`);
      else parent = item.parent;
    }
    const addLabels = [labels.issue(item.id), labels.run].filter((label) => !issue.labels.includes(label));
    const removeLabels = issue.labels.includes(labels.removed) ? [labels.removed] : [];
    if (Object.keys(fields).length > 0 || parent !== undefined || addLabels.length > 0 || removeLabels.length > 0) {
      fieldActions.push({ kind: "edit", id: item.id, fields, ...(parent === undefined ? {} : { parent }), addLabels, removeLabels });
    }
    const current = issue.property as MirrorProperty;
    if (current.source !== property.source) fieldActions.push({ kind: "property", id: item.id, value: property });

    const prefix = ownLinkPrefix(settings.global_id, run.delivery, item.id);
    for (const link of item.links) {
      const existing = issue.remoteLinks.find((l) => l.globalId === link.globalId);
      if (!existing || existing.url !== link.url || existing.title !== link.title || existing.resolved !== link.resolved) {
        linkActions.push({ kind: "link", id: item.id, link });
      }
    }
    for (const existing of issue.remoteLinks) {
      if (existing.globalId !== null && existing.globalId.startsWith(prefix) && !item.links.some((l) => l.globalId === existing.globalId)) {
        linkActions.push({ kind: "unlink", id: item.id, linkId: existing.id, globalId: existing.globalId });
      }
    }
    // Never back: an issue already in a status of the category Done stays where it is.
    if (item.done && issue.statusCategory !== "done") doneActions.push({ kind: "done", id: item.id });
  }

  // An issue whose identifier left `main` is labelled, never deleted and never moved.
  for (const [id, issue] of ours) {
    if (wantedIds.has(id)) continue;
    if (!issue.labels.includes(labels.removed)) fieldActions.push({ kind: "edit", id, fields: {}, addLabels: [labels.removed], removeLabels: [] });
  }
  for (const issue of seconds) {
    const id = identifierOfLabels(issue.labels, settings, run.code)!;
    if (!issue.labels.includes(labels.removed)) fieldActions.push({ kind: "edit", id, key: issue.key, fields: {}, addLabels: [labels.removed], removeLabels: [] });
  }

  // Sub-tasks before their story, stories before their epic: Jira may refuse to close a parent first.
  const order: Record<MirroredKind, number> = { task: 0, story: 1, epic: 2 };
  doneActions.sort((a, b) => order[kindOfIdentifier(a.id)] - order[kindOfIdentifier(b.id)]);
  return { keys, actions: [...fieldActions, ...linkActions, ...doneActions], notes };
}

/** The start of every `globalId` the mirror writes on an issue, so that it removes only its own links. */
function ownLinkPrefix(template: string, repo: string, id: string): string {
  const marker = "\u0000";
  const probe = globalIdOf(template, { repo, id, kind: marker });
  return probe.slice(0, probe.indexOf(marker));
}

/**
 * The transition that moves an issue to Done: the first one offered whose target status is in
 * the category Done. Names and ids of statuses differ between projects; their category does not.
 */
export function doneTransition(transitions: ReadonlyArray<{ id: string; isAvailable?: boolean; to: { statusCategory?: { key?: string } } }>): string | null {
  return transitions.find((t) => t.isAvailable !== false && t.to.statusCategory?.key === "done")?.id ?? null;
}

/** One line per write, for the summary and the dry run. */
export function describeAction(action: MirrorAction, keys: Readonly<Record<string, string>>): string {
  const who = (id: string) => (keys[id] ? `${keys[id]} (${id})` : id);
  switch (action.kind) {
    case "create":
      return `create the ${action.type === "task" ? "Sub-task" : action.type === "epic" ? "Epic" : "Story"} ${who(action.id)}${action.parent ? ` under ${who(action.parent)}` : ""}: "${String(action.fields["summary"])}"`;
    case "edit": {
      const parts = [
        ...Object.keys(action.fields).map((field) => `set ${field}`),
        ...(action.parent ? [`set the parent to ${who(action.parent)}`] : []),
        ...action.addLabels.map((label) => `add the label ${label}`),
        ...action.removeLabels.map((label) => `remove the label ${label}`),
      ];
      return `${action.key ? `${action.key} (a second issue for ${action.id})` : who(action.id)}: ${parts.join(", ")}`;
    }
    case "property":
      return `${who(action.id)}: set the property ${PROPERTY_KEY} to the source ${action.value.source.slice(0, 7)}`;
    case "link":
      return `${who(action.id)}: link ${action.link.globalId} to ${action.link.url}${action.link.resolved ? " (resolved)" : ""}`;
    case "unlink":
      return `${who(action.id)}: remove the link ${action.globalId}`;
    case "done":
      return `${who(action.id)}: move to Done`;
  }
}
