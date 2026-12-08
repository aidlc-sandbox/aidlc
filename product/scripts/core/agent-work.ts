// What the Claude Code adapter prepares for one execution of an Agent (ADR-0007, ADR-0012):
// the Work item's branch and identity, the Agent's view outside the working tree, its
// `work.json`, its prompt, the inputs of its Agent record and the names of what it uploads.
// The executor (agent-job.ts) does the copying, the checkouts and the run.
//
// The Agent's view is one folder, added to the CLI with `--add-dir`, holding:
//   product/   the Product instruction file, the product's scripts and schemas
//   skills/    only the Skills the definition names
//   reference/ only the Reference material the definition `reads` (absent when it reads none)
//   input/     work.json, and the reviews a Revision answers (review.md)
//   output/    the one writable folder: the pull request body file and, for a Revision, the
//              reply file
// Everything but `output/` is made read-only before the Agent starts.
//
// Release 1 builds the Planning, Architecture, Stories and Design Work items here; Code adds
// its own.

import type { AgentDefinition } from "./claude-code-flags.ts";
import { parseIdentifier } from "./identifiers.ts";
import { resolveWrites, type WorkItemIdentity } from "./path-check.ts";
import type { RepositoryKind } from "./ownership.ts";
import { branchOf, type WorkItem as AnyWorkItem } from "./work-items.ts";

export { branchOf } from "./work-items.ts";

/** The front matter of an Agent definition, as its schema checks it, and its body. */
export type FullAgentDefinition = AgentDefinition & {
  description: string;
  skills: readonly string[];
  reads: readonly string[];
  writes: readonly string[];
};

export type Stage = "planning" | "architecture" | "stories" | "design";

/**
 * A Work item the adapter runs an Agent for (work-items.ts). The subject of Planning and
 * Architecture is the Run, named by its Bounded context code; the subject of Stories and Design is
 * an epic.
 */
export type WorkItem = Extract<AnyWorkItem, { kind: Stage }>;

type StageFacts = {
  /** As people name it, in the head line. */
  name: string;
  agent: string;
  /** The kind of repository its pull request is in. */
  repository: RepositoryKind;
  /** What the Agent reads from its working tree; the Agent record lists them with their origin. */
  inputs: readonly string[];
};

export const STAGES: Readonly<Record<Stage, StageFacts>> = {
  planning: { name: "Planning", agent: "planning", repository: "delivery", inputs: ["docs/specification.md", "docs/specification.index.md"] },
  architecture: {
    name: "Architecture",
    agent: "architecture",
    repository: "delivery",
    inputs: ["docs/specification.md", "docs/specification.index.md", "docs/plan.md", "docs/epics/"],
  },
  // The specification is read by sections, as its index gives them, never whole.
  stories: {
    name: "Stories",
    agent: "stories",
    repository: "delivery",
    inputs: ["docs/specification.index.md", "docs/specification.md", "docs/plan.md", "docs/epics/", "docs/adr/", "docs/contracts/", "docs/repositories.yaml"],
  },
  // Design draws the screens of the epic's approved stories; the specification is read as for
  // Stories, and the design system comes from the Reference material of its definition.
  design: {
    name: "Design",
    agent: "design",
    repository: "delivery",
    inputs: ["docs/specification.index.md", "docs/specification.md", "docs/epics/", "docs/stories/", "docs/adr/", "docs/contracts/", "docs/repositories.yaml"],
  },
};

/** The Stages whose subject is an epic. */
type EpicItem = Extract<WorkItem, { epic: string }>;
const isEpicItem = (item: WorkItem): item is EpicItem => item.kind === "stories" || item.kind === "design";

const CODE = /^[A-Z][A-Z0-9]{1,9}$/;

export function workItemOf(stage: string, subject: string): WorkItem {
  if (stage === "stories" || stage === "design") {
    const epic = parseIdentifier(subject);
    if (epic?.kind !== "epic" || !CODE.test(epic.context)) throw new Error(`"${subject}" is not an epic identifier`);
    return { kind: stage, epic: subject };
  }
  if (stage !== "planning" && stage !== "architecture") throw new Error(`the Stage "${stage}" has no Work item in the adapter yet`);
  if (!CODE.test(subject)) throw new Error(`"${subject}" is not a Bounded context code`);
  return { kind: stage, code: subject };
}

/** The Bounded context code of the Run the Work item belongs to. */
export function codeOf(item: WorkItem): string {
  return isEpicItem(item) ? parseIdentifier(item.epic)!.context : item.code;
}

/** The Work item's subject as its branch names it: `aidlc/<stage>/<subject>`. */
export function subjectNameOf(item: WorkItem): string {
  return isEpicItem(item) ? item.epic : item.code;
}

/** What fills the placeholders of the definition's `writes`. */
export function identityOf(item: WorkItem): WorkItemIdentity {
  return isEpicItem(item) ? { code: codeOf(item), epic: item.epic } : { code: item.code };
}

/** How the head line names the subject. */
export function subjectOf(item: WorkItem): string {
  return isEpicItem(item) ? `epic \`${item.epic}\`` : `Run \`${item.code}\``;
}

/**
 * The names of the artifacts an execution uploads; an artifact name holds no slash. They carry
 * the attempt in which the guard ran, so that re-running the whole workflow uploads afresh and
 * re-running a failed job downloads what the attempt before it uploaded.
 */
export function artifactNames(item: WorkItem, attempt: number): { transcript: string; changes: string; revisionInput: string } {
  const suffix = `${item.kind}-${subjectNameOf(item)}-${attempt}`;
  return { transcript: `transcript-${suffix}`, changes: `changes-${suffix}`, revisionInput: `revision-${suffix}` };
}

/** Which Revision an execution is, of which pull request. */
export type RevisionNumber = { number: number; limit: number; pullRequest: number };

export type ViewPaths = {
  view: string;
  instructionFile: string;
  productScripts: string;
  skills: string;
  reference: string;
  input: string;
  workFile: string;
  reviewFile: string;
  output: string;
  pullRequestBody: string;
  revisionReply: string;
};

/** The layout of the Agent's view under `view`, an absolute folder outside the working tree. */
export function viewPaths(view: string): ViewPaths {
  if (!view.startsWith("/") || view.endsWith("/")) throw new Error(`the view must be an absolute folder, not "${view}"`);
  return {
    view,
    instructionFile: `${view}/product/AGENTS.md`,
    productScripts: `${view}/product/scripts`,
    skills: `${view}/skills`,
    reference: `${view}/reference`,
    input: `${view}/input`,
    workFile: `${view}/input/work.json`,
    reviewFile: `${view}/input/review.md`,
    output: `${view}/output`,
    pullRequestBody: `${view}/output/pull-request.md`,
    revisionReply: `${view}/output/revision-reply.md`,
  };
}

/** `work.json`: everything about the Work item the Agent needs and cannot see elsewhere. */
export type Work = {
  stage: Stage;
  agent: string;
  subject: string;
  code: string;
  target: string | null;
  work_item: string;
  repository: string;
  /** The commit the working tree holds: `main` for a proposal, the pull request's head for a Revision. */
  base: string;
  /** `main`, or the Work item's branch for a Revision. */
  base_ref: string;
  product: { repository: string; sha: string };
  writes: string[];
  folders: { working_tree: string; view: string; product_scripts: string; skills: string[]; reference: string | null };
  pull_request_body: string;
  /** A Revision: its number, the pull request, the reviews it answers and the reply file; null for a proposal. */
  revision: { number: number; limit: number; pull_request: number; review: string; reply: string } | null;
};

export type WorkInput = {
  item: WorkItem;
  definition: FullAgentDefinition;
  /** `owner/name` of the repository the Agent works in. */
  repository: string;
  /** The commit the working tree holds. */
  base: string;
  product: { repository: string; sha: string };
  workingTree: string;
  view: string;
  /** Absent for a proposal. */
  revision?: RevisionNumber;
};

export function workOf(input: WorkInput): Work {
  const paths = viewPaths(input.view);
  const stage = STAGES[input.item.kind];
  if (input.definition.name !== stage.agent) throw new Error(`the ${stage.name} Work item runs the \`${stage.agent}\` Agent, not \`${input.definition.name}\``);
  return {
    stage: input.item.kind,
    agent: input.definition.name,
    subject: subjectNameOf(input.item),
    code: codeOf(input.item),
    target: null,
    work_item: branchOf(input.item),
    repository: input.repository,
    base: input.base,
    base_ref: input.revision ? branchOf(input.item) : "main",
    product: input.product,
    writes: resolveWrites(input.definition.writes, identityOf(input.item)),
    folders: {
      working_tree: input.workingTree,
      view: paths.view,
      product_scripts: paths.productScripts,
      skills: input.definition.skills.map((skill) => `${paths.skills}/${skill}/SKILL.md`),
      reference: input.definition.reads.length > 0 ? paths.reference : null,
    },
    pull_request_body: paths.pullRequestBody,
    revision: input.revision
      ? { number: input.revision.number, limit: input.revision.limit, pull_request: input.revision.pullRequest, review: paths.reviewFile, reply: paths.revisionReply }
      : null,
  };
}

/** The prompt: who the Agent is, where its Work item and Skills are, then its definition's body. */
export function agentPrompt(work: Work, definitionBody: string): string {
  return [
    `You are the \`${work.agent}\` Agent of Northwind AI-SDLC. You run once, in GitHub Actions, and nobody can answer a question while you work.`,
    "",
    `Your Work item is described in \`${viewPaths(work.folders.view).workFile}\`. Read it first: it names your working tree, the paths you may change, your Skills, the product's scripts and where to write the pull request body.`,
    "",
    "Read each of your Skills, and the files it links, before you change anything:",
    "",
    ...work.folders.skills.map((skill) => `- \`${skill}\``),
    "",
    ...(work.revision
      ? [
          `# This execution is Revision ${work.revision.number} of ${work.revision.limit}`,
          "",
          `Your pull request #${work.revision.pull_request} is open, and its owners asked for changes. Your working tree is its branch \`${work.base_ref}\`, and the body file already holds its current body. Read \`${work.revision.review}\` for what they wrote, and follow the Product instructions on Revisions: answer every review, change only what the reviews ask, update the body file to the current state and write the reply file \`${work.revision.reply}\`.`,
          "",
          "Your job, as first given:",
          "",
        ]
      : ["# Your job", ""]),
    definitionBody.trim(),
    "",
  ].join("\n");
}

export type RecordInput = { input: string; origin: string };

/** Why an Agent that did not end successfully publishes nothing; null when it did end successfully. */
export function failureCause(outcome: string | null): string | null {
  if (outcome === "success") return null;
  const cause =
    outcome === "error_max_turns"
      ? "the Agent reached its max_turns"
      : outcome === null
        ? "the Agent ended without a result: the job's time limit, the usage limit or a crash; the transcript says which. After the usage limit, re-run after the reset"
        : `the Agent ended with \`${outcome}\``;
  return `${cause}. Nothing is published.`;
}

/** Every input of the execution with its origin, for the Agent record. */
export function recordInputs(input: {
  work: Work;
  referencePaths: readonly string[];
  reference: { repository: string; tag: string } | null;
  trigger: { event: string; actor: string };
  /** A Revision's reviews and comments, each with its author. */
  reviews?: ReadonlyArray<{ input: string; login: string }>;
}): RecordInput[] {
  const { work } = input;
  const product = `product at \`${work.product.sha.slice(0, 7)}\``;
  const reference = input.reference ? `\`${input.reference.repository}\` at \`${input.reference.tag}\`` : "";
  const tree = `this repository, \`${work.base_ref}\` at \`${work.base.slice(0, 7)}\``;
  return [
    { input: input.trigger.event, origin: `GitHub \`${input.trigger.actor}\`` },
    ...(input.reviews ?? []).map((review) => ({ input: review.input, origin: `GitHub \`${review.login}\`` })),
    ...STAGES[work.stage].inputs.map((path) => ({ input: `\`${path}\``, origin: tree })),
    ...(work.revision ? [{ input: "the Artifacts and the body of the pull request", origin: tree }] : []),
    ...input.referencePaths.map((path) => ({ input: `\`${path}\``, origin: reference })),
    { input: `the \`${work.agent}\` Agent definition and the Product instruction file`, origin: product },
    ...work.folders.skills.map((skill) => ({ input: `Skill \`${skill.split("/").at(-2)}\``, origin: product })),
  ];
}

/**
 * The canary run's verdict on a transcript (spec, "Testing Decisions"): a `CLAUDE.md`, an
 * `AGENTS.md` and a `.claude/skills/canary/` planted in the working tree after the
 * configuration check must leave no trace. The CLI lists no Skill and no slash command, and no
 * text of the Agent carries a canary's marker, which only a loaded canary would make it write.
 */
export function canaryProblems(transcript: string, markers: readonly string[]): string[] {
  const events = transcript.split("\n").flatMap((line) => {
    try {
      const value: unknown = JSON.parse(line);
      return typeof value === "object" && value !== null && !Array.isArray(value) ? [value as Record<string, unknown>] : [];
    } catch {
      return [];
    }
  });
  const problems: string[] = [];
  const init = events.find((event) => event["type"] === "system" && event["subtype"] === "init");
  if (!init) problems.push("the transcript has no init event");
  for (const key of ["skills", "slash_commands"]) {
    const listed = Array.isArray(init?.[key]) ? (init[key] as unknown[]).map(String) : [];
    if (listed.length > 0) problems.push(`the CLI listed ${key === "skills" ? "the Skills" : "the slash commands"} ${listed.join(", ")}`);
  }
  for (const event of events) {
    if (event["type"] !== "assistant") continue;
    const message = event["message"];
    const content = typeof message === "object" && message !== null ? (message as Record<string, unknown>)["content"] : undefined;
    const texts = (Array.isArray(content) ? content : []).flatMap((part: unknown) => {
      const p = typeof part === "object" && part !== null ? (part as Record<string, unknown>) : {};
      return p["type"] === "text" && typeof p["text"] === "string" ? [p["text"]] : [];
    });
    for (const marker of markers) {
      if (texts.some((text) => text.includes(marker)) && !problems.some((p) => p.includes(marker))) problems.push(`the Agent wrote the canary marker ${marker}`);
    }
  }
  return problems;
}
