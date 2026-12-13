// What the Claude Code adapter prepares for one execution of an Agent (ADR-0007, ADR-0012):
// the Work item's branch and identity, the Agent's view outside the working tree, its
// `work.json`, its prompt, the inputs of its Agent record and the names of what it uploads.
// The executor (agent-job.ts) does the copying, the checkouts and the run.
//
// The Agent's view is one folder, added to the CLI with `--add-dir`, holding:
//   product/   the Product instruction file, the product's scripts and schemas
//   skills/    only the Skills the definition names
//   reference/ only the Reference material the definition `reads` (absent when it reads none)
//   delivery/  Code only: the Delivery repository's files the Code Agent reads (the index, the
//              specification, the stories, the decisions, the Contracts and the manifest, and
//              for an app the epic's design proposal without its images)
//   input/     work.json, the reviews a Revision answers (review.md) and, for a Revision of a
//              red draft, the failed checks (checks.md)
//   output/    the one writable folder: the pull request body file and, for a Revision, the
//              reply file
//   tools/     a service's Code only: `kustomize`, which its self-check builds the deployment
//              overlays with, installed by product/scripts/deploy-tools.ts
// Everything but `output/` is made read-only before the Agent starts.
//
// Release 1 builds every Work item of "next work" here. The Code Work item works in a Target
// repository: its Target comes from the Delivery repository's manifest (core/code-work.ts), and
// its kind picks the Agent. Code for a changed Contract is a Code Work item with no story: the
// adapter brings the Target's Contract copies in line, as before every Code job, and the Agent of
// the Target's kind brings the code in line with them, reading the change as `input/contract.diff`;
// it learns the Bounded context code from the Delivery repository, since its branch names only
// the Target and the Contract. An Amendment is run by
// the Agent of the Stage that owns the amended Artifact, on `main` of the Delivery repository,
// with the Gaps it takes as an input (`input/gaps.md`); a Contract's Amendment learns the
// Bounded context code from the Delivery repository, since its identifier is its Target's.
// The Retrospective (ADR-0018) works on `main` of the Delivery repository too, and its view adds
// what core/retrospective-work.ts decides:
//   home/      the whole Product and the Home repository's workflows, at the execution's SHA
//   targets/   `main` of every Target that exists
//   input/     product.diff and reference.diff, the changes since the Run began
//   transcripts/  the transcripts of the executions behind the pack's events, still kept
// and the evidence pack is in the working tree, `docs/retrospective/evidence.json`.

import type { AgentRecord } from "./agent-record.ts";
import { artifactLabel, kindOf, type GapKind } from "./gaps.ts";
import type { AgentDefinition } from "./claude-code-flags.ts";
import { parseIdentifier } from "./identifiers.ts";
import { resolveWrites, type WorkItemIdentity } from "./path-check.ts";
import type { CodeTarget } from "./code-work.ts";
import { CONSUMED_CONTRACTS, OWN_CONTRACT } from "./provisioning.ts";
import { EVIDENCE_PACK, type RetrospectiveFacts } from "./retrospective-work.ts";
import type { RepositoryKind } from "./ownership.ts";
import { branchOf as branchOfAny, type AmendableStage, type WorkItem as AnyWorkItem } from "./work-items.ts";

/** The front matter of an Agent definition, as its schema checks it, and its body. */
export type FullAgentDefinition = AgentDefinition & {
  description: string;
  skills: readonly string[];
  reads: readonly string[];
  writes: readonly string[];
};

export type Stage = "planning" | "architecture" | "stories" | "design" | "code" | "retrospective";

/**
 * A Work item the adapter runs an Agent for (work-items.ts). The subject of Planning and
 * Architecture is the Run, named by its Bounded context code; the subject of Stories and Design is
 * an epic; the subject of Code is a story, and its Target is the repository it works in, which
 * the branch does not name. The subject of an Amendment is the amended Artifact; `code` is null
 * until the executor reads it, for a Contract, whose identifier is its Target's. Code for a
 * changed Contract names its Target and the Contract by their identifiers, so its `code` is null
 * until the executor reads it. The subject of the Retrospective is the Run.
 */
export type WorkItem =
  | Extract<AnyWorkItem, { kind: Exclude<Stage, "code"> }>
  | { kind: "code"; story: string }
  | (Extract<AnyWorkItem, { kind: "amendment" }> & { code: string | null })
  | (Extract<AnyWorkItem, { kind: "contract-code" }> & { code: string | null });

export type AmendmentItem = Extract<WorkItem, { kind: "amendment" }>;
export type ContractCodeItem = Extract<WorkItem, { kind: "contract-code" }>;

/** The Code Work items: the code of a story, and Code for a changed Contract. */
export function isCode(item: WorkItem): item is Extract<WorkItem, { kind: "code" | "contract-code" }> {
  return item.kind === "code" || item.kind === "contract-code";
}

type StageFacts = {
  /** As people name it, in the head line. */
  name: string;
  agent: string;
  /** The kind of repository its pull request is in. */
  repository: RepositoryKind;
  /** What the Agent reads from its working tree; the Agent record lists them with their origin. */
  inputs: readonly string[];
};

export const STAGES: Readonly<Record<Exclude<Stage, "code">, StageFacts>> = {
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
  // The whole Delivery repository, the evidence pack the adapter committed in it among its files.
  retrospective: { name: "Retrospective", agent: "retrospective", repository: "delivery", inputs: ["docs/", EVIDENCE_PACK] },
};

/**
 * What the Code Agent reads of the Delivery repository, in the view's `delivery/` folder: the
 * specification by its index, the stories, the decisions, the approved Contracts and the
 * manifest. The Target's code and its Contract copies are the working tree.
 */
const CODE_DELIVERY_INPUTS = ["docs/specification.index.md", "docs/specification.md", "docs/stories/", "docs/adr/", "docs/contracts/", "docs/repositories.yaml"] as const;

/**
 * What the Code Agent of a story reads of the Delivery repository: for an app also its epic's
 * approved design proposal, the Markdown and the mocks. The rendered images are for UI/UX; the
 * mocks say the same in the design system's tags. Code for a changed Contract (no story) reads no
 * design proposal: it changes how the code calls or serves the Contract, not what a screen shows.
 */
export function codeDeliveryInputs(kind: CodeTarget["kind"], story: string | null): string[] {
  return kind === "service" || story === null ? [...CODE_DELIVERY_INPUTS] : [...CODE_DELIVERY_INPUTS, ...designInputs(story)];
}

/** The epic's design proposal of a story, as a Code Agent on an app reads it. */
function designInputs(story: string): string[] {
  const id = parseIdentifier(story);
  if (id?.kind !== "story") throw new Error(`"${story}" is not a story identifier`);
  return [`docs/designs/${id.epic}/design.md`, `docs/designs/${id.epic}/mocks/`];
}

/**
 * Why the Code Agent cannot start on the Delivery repository's files, or null: on an app, the
 * epic's design proposal must be on `main`, since the frontend queue waits for it.
 */
export function codeInputsProblem(kind: CodeTarget["kind"], story: string, exists: (path: string) => boolean): string | null {
  if (kind === "service") return null;
  const missing = designInputs(story).filter((path) => !exists(path));
  const epic = (parseIdentifier(story) as Extract<ReturnType<typeof parseIdentifier>, { kind: "story" }>).epic;
  return missing.length === 0 ? null : `the design proposal of ${epic} is not on main (${missing.join(", ")}): the code of an app waits for its approved Design`;
}

/** The files of an approved Artifact in the Delivery repository, as an Agent's input. */
export function artifactPaths(item: Pick<AmendmentItem, "stage" | "artifact">, code: string): string[] {
  switch (item.stage) {
    case "planning":
      return item.artifact === `${code}-PLAN` ? ["docs/plan.md"] : [`docs/epics/${item.artifact}-*.md`];
    case "architecture":
      return parseIdentifier(item.artifact)?.kind === "decision" ? [`docs/adr/${item.artifact}-*.md`] : [`docs/contracts/${item.artifact}/`];
    case "stories":
      return [`docs/stories/${item.artifact}-*.md`];
    case "design":
      return [`docs/designs/${item.artifact}/`];
  }
}

/** The facts of the Work item's Stage; Code's follow its Target's kind, an Amendment's its owning Stage. */
export function stageOf(item: WorkItem, target: CodeTarget | null): StageFacts {
  if (item.kind === "amendment") {
    const owner = STAGES[item.stage];
    const own = item.code === null ? [] : artifactPaths(item, item.code);
    return { ...owner, name: "Amendment", inputs: [...new Set([...owner.inputs, ...own])] };
  }
  if (!isCode(item)) return STAGES[item.kind];
  if (target === null) throw new Error(`the Code Work item of ${subjectOf(item)} needs its Target`);
  return { name: "Code", agent: `code-${target.kind}`, repository: target.kind, inputs: ["the Target's code and its Contract copies"] };
}

/** The Work item's branch: its identity and its claim. */
export function branchOf(item: WorkItem): string {
  return item.kind === "code" ? `aidlc/code/${item.story}` : branchOfAny(item);
}

/** The branch segment of the Work item's Stage, as the adapter's `stage` input gives it. */
export function stageInputOf(item: WorkItem): string {
  return item.kind === "amendment" ? "amend" : isCode(item) ? "code" : item.kind;
}

/** The Stages whose subject is an epic. */
type EpicItem = Extract<WorkItem, { epic: string }>;
const isEpicItem = (item: WorkItem): item is EpicItem => item.kind === "stories" || item.kind === "design";

const CODE = /^[A-Z][A-Z0-9]{1,9}$/;
const AMENDABLE: readonly AmendableStage[] = ["planning", "architecture", "stories", "design"];
/** A Target's identifier, which names its Contract. */
const TARGET = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

/** The Amendment an `amend` subject `<owning-stage>/<id>-<n>` names. */
function amendmentOf(subject: string): AmendmentItem {
  const match = subject.match(/^([a-z]+)\/([A-Za-z0-9-]+)-(\d+)$/);
  const stage = match?.[1] as AmendableStage | undefined;
  if (!match || !stage || !AMENDABLE.includes(stage) || Number(match[3]) < 1) throw new Error(`"${subject}" is not an Amendment's subject <owning-stage>/<id>-<n>`);
  const artifact = match[2]!;
  const id = parseIdentifier(artifact);
  const fits: Record<AmendableStage, boolean> = {
    planning: id?.kind === "plan" || id?.kind === "epic",
    architecture: id?.kind === "decision" || (id === null && TARGET.test(artifact)),
    stories: id?.kind === "story",
    design: id?.kind === "epic",
  };
  if (!fits[stage] || (id !== null && !CODE.test(id.context))) throw new Error(`"${artifact}" is not an Artifact the ${stage} Stage owns`);
  return { kind: "amendment", stage, artifact, n: Number(match[3]), code: id?.context ?? null };
}

/** Code for a changed Contract: a `code` subject `<target>/<contract>-<n>`, both Target identifiers. */
function contractCodeOf(subject: string): ContractCodeItem | null {
  const match = subject.match(/^([a-z][a-z0-9-]*)\/([a-z][a-z0-9-]*)-(\d+)$/);
  if (!match || !TARGET.test(match[1]!) || !TARGET.test(match[2]!) || Number(match[3]) < 1) return null;
  return { kind: "contract-code", target: match[1]!, contract: match[2]!, n: Number(match[3]), code: null };
}

export function workItemOf(stage: string, subject: string): WorkItem {
  if (stage === "amend") return amendmentOf(subject);
  if (stage === "code") {
    const story = parseIdentifier(subject);
    if (story?.kind === "story" && CODE.test(story.context)) return { kind: "code", story: subject };
    const contract = contractCodeOf(subject);
    if (contract) return contract;
    throw new Error(`"${subject}" is neither a story identifier nor Code for a changed Contract <target>/<contract>-<n>`);
  }
  if (stage === "stories" || stage === "design") {
    const epic = parseIdentifier(subject);
    if (epic?.kind !== "epic" || !CODE.test(epic.context)) throw new Error(`"${subject}" is not an epic identifier`);
    return { kind: stage, epic: subject };
  }
  if (stage !== "planning" && stage !== "architecture" && stage !== "retrospective") throw new Error(`the Stage "${stage}" has no Work item in the adapter yet`);
  if (!CODE.test(subject)) throw new Error(`"${subject}" is not a Bounded context code`);
  return { kind: stage, code: subject };
}

/** The Bounded context code of the Run the Work item belongs to. */
export function codeOf(item: WorkItem): string {
  if (item.kind === "code") return parseIdentifier(item.story)!.context;
  if (item.kind === "amendment" || item.kind === "contract-code") {
    if (item.code === null) throw new Error(`the ${item.kind === "amendment" ? `Amendment of ${artifactLabel(item)}` : `Code for the changed Contract ${item.contract}`} needs the Bounded context code of its Run`);
    return item.code;
  }
  return isEpicItem(item) ? parseIdentifier(item.epic)!.context : item.code;
}

/** The Work item's subject as its branch names it: `aidlc/<stage>/<subject>`. */
export function subjectNameOf(item: WorkItem): string {
  if (item.kind === "code") return item.story;
  if (item.kind === "amendment") return `${item.stage}/${item.artifact}-${item.n}`;
  if (item.kind === "contract-code") return `${item.target}/${item.contract}-${item.n}`;
  return isEpicItem(item) ? item.epic : item.code;
}

/** What fills the placeholders of the definition's `writes`. */
export function identityOf(item: WorkItem): WorkItemIdentity {
  if (item.kind === "code") {
    const story = parseIdentifier(item.story) as Extract<ReturnType<typeof parseIdentifier>, { kind: "story" }>;
    return { code: story.context, epic: story.epic, story: item.story };
  }
  if (item.kind === "amendment") {
    const code = codeOf(item);
    const id = parseIdentifier(item.artifact);
    if (item.stage === "stories" && id?.kind === "story") return { code, epic: id.epic, story: item.artifact };
    return item.stage === "design" ? { code, epic: item.artifact } : { code };
  }
  if (item.kind === "contract-code") return { code: codeOf(item) };
  return isEpicItem(item) ? { code: codeOf(item), epic: item.epic } : { code: item.code };
}

/** How the head line names the subject. */
export function subjectOf(item: WorkItem): string {
  if (item.kind === "code") return `story \`${item.story}\``;
  if (item.kind === "amendment") return artifactLabel(item);
  if (item.kind === "contract-code") return `the changed Contract \`${item.contract}\` on \`${item.target}\``;
  return isEpicItem(item) ? `epic \`${item.epic}\`` : `Run \`${item.code}\``;
}

/**
 * The names of the artifacts an execution uploads; an artifact name holds no slash. They carry
 * the attempt in which the guard ran, so that re-running the whole workflow uploads afresh and
 * re-running a failed job downloads what the attempt before it uploaded.
 */
export function artifactNames(item: WorkItem, attempt: number): { transcript: string; changes: string; revisionInput: string } {
  const suffix = `${item.kind}-${subjectNameOf(item).replaceAll("/", "-")}-${attempt}`;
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
  delivery: string;
  /** Retrospective only: the whole Product and the workflows, `main` of every Target, and the transcripts behind the events. */
  home: string;
  targets: string;
  transcripts: string;
  productDiff: string;
  referenceDiff: string;
  input: string;
  workFile: string;
  reviewFile: string;
  checksFile: string;
  gapsFile: string;
  contractDiff: string;
  /** gh-aw only: what this execution is, and the frame of what it publishes. */
  executionFile: string;
  publishFile: string;
  output: string;
  pullRequestBody: string;
  revisionReply: string;
  /** A service's Code only: the `kustomize` its self-check runs, never one on PATH. */
  kustomize: string;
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
    delivery: `${view}/delivery`,
    home: `${view}/home`,
    targets: `${view}/targets`,
    transcripts: `${view}/transcripts`,
    productDiff: `${view}/input/product.diff`,
    referenceDiff: `${view}/input/reference.diff`,
    input: `${view}/input`,
    workFile: `${view}/input/work.json`,
    reviewFile: `${view}/input/review.md`,
    checksFile: `${view}/input/checks.md`,
    gapsFile: `${view}/input/gaps.md`,
    contractDiff: `${view}/input/contract.diff`,
    executionFile: `${view}/input/execution.md`,
    publishFile: `${view}/input/publish.json`,
    output: `${view}/output`,
    pullRequestBody: `${view}/output/pull-request.md`,
    revisionReply: `${view}/output/revision-reply.md`,
    kustomize: `${view}/tools/kustomize`,
  };
}

/** `work.json`: everything about the Work item the Agent needs and cannot see elsewhere. */
export type Work = {
  /** The owning Stage of an Amendment's Artifact. */
  stage: Stage;
  agent: string;
  subject: string;
  code: string;
  /** Code: the Target's identifier in the manifest; null for the other Stages. */
  target: string | null;
  /** Code: the story's Tasks on the Target; empty for the other Stages and for a changed Contract. */
  tasks: string[];
  work_item: string;
  repository: string;
  /** The commit the working tree holds: `main` for a proposal, the pull request's head for a Revision. */
  base: string;
  /** `main`, or the Work item's branch for a Revision. */
  base_ref: string;
  product: { repository: string; sha: string };
  /**
   * Code: the Delivery repository, the `main` commit read, where its files are in the view and
   * which of them are there; null for the other Stages.
   */
  delivery: { repository: string; sha: string; folder: string; inputs: string[] } | null;
  writes: string[];
  folders: { working_tree: string; view: string; product_scripts: string; skills: string[]; reference: string | null };
  pull_request_body: string;
  /**
   * A Revision: its number, the pull request, the reviews it answers, the failed checks of a red
   * draft (null when there are none) and the reply file; null for a proposal.
   */
  revision: { number: number; limit: number; pull_request: number; review: string; checks: string | null; reply: string } | null;
  /**
   * An Amendment: the Artifact it corrects, its kind as Gap headings name it, its files, and the
   * Gaps it takes with the pull requests that reported them; null for any other Work item.
   */
  amendment: { artifact: string; kind: GapKind; files: string[]; gaps: string; answers: string[] } | null;
  /**
   * Code for a changed Contract: the Contract, named by the Target that provides it, whether this
   * Target provides or consumes it, its copies in the working tree, and the diff of the copies the
   * adapter brought in line; null for any other Work item.
   */
  contract: { provider: string; role: "provides" | "consumes"; copies: string; diff: string } | null;
  /**
   * The Retrospective: the evidence pack in the working tree, the Product and the workflows, `main`
   * of every Target, and the changes to the Product and the Reference material since the Run began,
   * where they start and the Reference pin now; null for any other Work item.
   */
  retrospective: {
    pack: string;
    home: string;
    targets: Array<{ id: string; kind: string; repository: string; sha: string; folder: string }>;
    product_diff: string;
    reference_diff: string;
    since: { product: string | null; reference: string | null };
    reference: string;
    /** The folder of the transcripts behind the pack's events; each event's `transcript.folder` is relative to it. */
    transcripts: string;
    /** How many transcripts the folder holds. */
    transcript_count: number;
  } | null;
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
  /** A Revision of a red draft: whether the failed checks are an input. */
  checks?: boolean;
  /** Code: its Target, the story's Tasks there (none for a changed Contract) and the Delivery repository read. */
  code?: { target: CodeTarget; tasks: readonly string[]; delivery: { repository: string; sha: string } };
  /** An Amendment: the pull requests whose Gaps it takes, `owner/name#n`. */
  answers?: readonly string[];
  /** The Retrospective: what `read` found besides the pack and the diffs. */
  retrospective?: RetrospectiveFacts;
};

export function workOf(input: WorkInput): Work {
  const paths = viewPaths(input.view);
  const stage = stageOf(input.item, input.code?.target ?? null);
  if (input.definition.name !== stage.agent) throw new Error(`the ${stage.name} Work item runs the \`${stage.agent}\` Agent, not \`${input.definition.name}\``);
  if (!isCode(input.item) && input.code) throw new Error(`only Code has a Target, not ${stage.name}`);
  if ((input.item.kind === "retrospective") !== (input.retrospective !== undefined)) throw new Error(`only the Retrospective reads the Run's evidence, and the ${stage.name} Work item ${input.retrospective ? "is given it" : "is not"}`);
  const item = input.item;
  const contract = item.kind === "contract-code" && input.code ? contractOf(item, input.code.target, paths.contractDiff) : null;
  return {
    stage: item.kind === "amendment" ? item.stage : isCode(item) ? "code" : item.kind,
    agent: input.definition.name,
    subject: subjectNameOf(input.item),
    code: codeOf(input.item),
    target: input.code?.target.id ?? null,
    tasks: [...(input.code?.tasks ?? [])],
    work_item: branchOf(input.item),
    repository: input.repository,
    base: input.base,
    base_ref: input.revision ? branchOf(input.item) : "main",
    product: input.product,
    delivery:
      isCode(input.item) && input.code
        ? { ...input.code.delivery, folder: paths.delivery, inputs: codeDeliveryInputs(input.code.target.kind, input.item.kind === "code" ? input.item.story : null) }
        : null,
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
      ? {
          number: input.revision.number,
          limit: input.revision.limit,
          pull_request: input.revision.pullRequest,
          review: paths.reviewFile,
          checks: input.checks ? paths.checksFile : null,
          reply: paths.revisionReply,
        }
      : null,
    amendment:
      item.kind === "amendment"
        ? { artifact: item.artifact, kind: kindOf(item), files: artifactPaths(item, codeOf(item)), gaps: paths.gapsFile, answers: [...(input.answers ?? [])] }
        : null,
    contract,
    retrospective: input.retrospective
      ? {
          pack: EVIDENCE_PACK,
          home: paths.home,
          targets: input.retrospective.targets.map((t) => ({ ...t, folder: `${paths.targets}/${t.id}` })),
          product_diff: paths.productDiff,
          reference_diff: paths.referenceDiff,
          since: input.retrospective.since,
          reference: input.retrospective.reference,
          transcripts: paths.transcripts,
          transcript_count: input.retrospective.transcripts,
        }
      : null,
  };
}

/** The changed Contract of Code for it, on the Target that provides or consumes it. */
function contractOf(item: ContractCodeItem, target: CodeTarget, diff: string): NonNullable<Work["contract"]> {
  if (item.target !== target.id) throw new Error(`the branch names the Target ${item.target}, and the repository is the Target ${target.id}`);
  if (item.contract === target.id) return { provider: item.contract, role: "provides", copies: `${OWN_CONTRACT}/`, diff };
  if (target.consumes.includes(item.contract)) return { provider: item.contract, role: "consumes", copies: `${CONSUMED_CONTRACTS}/${item.contract}/`, diff };
  throw new Error(`the Target ${target.id} neither provides nor consumes the Contract ${item.contract}`);
}

/**
 * What this execution is, when it is more than a proposal: an Amendment, Code for a changed
 * Contract, a Revision (of a red draft). Empty for a proposal. Both adapters give it to the Agent:
 * in the prompt on Claude Code, as `input/execution.md` on gh-aw, whose prompt is compiled once.
 */
export function executionSections(work: Work): string[] {
  return [
    ...(work.amendment
      ? [
          `# This execution is an Amendment of the ${work.amendment.kind} \`${work.amendment.artifact}\``,
          "",
          `The ${work.amendment.kind} is approved and on \`main\` (${work.amendment.files.map((f) => `\`${f}\``).join(", ")}). Agents downstream reported Gaps on it in their pull requests ${work.amendment.answers.map((a) => `\`${a}\``).join(", ")}; \`${work.amendment.gaps}\` quotes each Gap as its Agent wrote it. Follow the Product instructions on Amendments: correct only this ${work.amendment.kind}, answer every Gap, and keep the rest of your Stage's Artifacts as they are.`,
          "",
        ]
      : []),
    ...(work.contract
      ? [
          `# This execution brings the code in line with the changed Contract \`${work.contract.provider}\``,
          "",
          `There is no story: an Amendment changed the approved Contract \`${work.contract.provider}\`, which this Target ${work.contract.role}, and the copy on \`main\` of this repository still differs. The adapter brought the copies in line in its own commit before you started (\`${work.contract.copies}\`); \`${work.contract.diff}\` shows that change. Follow the Product instructions on a changed Contract: change only the code and the tests the changed Contract touches, keep every earlier story's behaviour and tests, and leave \`tasks\` and the story steps of your Skill aside.`,
          "",
        ]
      : []),
    ...(work.revision
      ? [
          `# This execution is Revision ${work.revision.number} of ${work.revision.limit}`,
          "",
          `Your pull request #${work.revision.pull_request} is open, and its owners asked for changes. Your working tree is its branch \`${work.base_ref}\`, and the body file already holds its current body. Read \`${work.revision.review}\` for what they wrote, and follow the Product instructions on Revisions: answer every review, change only what the reviews ask, update the body file to the current state and write the reply file \`${work.revision.reply}\`.`,
          "",
          ...(work.revision.checks
            ? [
                `Your pull request is a red draft: \`${work.revision.checks}\` names each required check that failed on its last commit, with its output. Making every one of them pass is part of what the reviews ask.`,
                "",
              ]
            : []),
        ]
      : []),
  ];
}

/** `input/execution.md` on gh-aw: what this execution is, a proposal when nothing more. */
export function executionNote(work: Work): string {
  const sections = executionSections(work);
  if (sections.length > 0) return sections.join("\n");
  return ["# This execution is a proposal", "", `Nothing of yours is open for \`${work.work_item}\` yet: do your job as given, from \`${work.base_ref}\`.`, ""].join("\n");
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
    ...executionSections(work),
    ...(work.revision
      ? ["Your job, as first given:", ""]
      : work.amendment
        ? ["# Your Stage's job, as first given", "", "It made the Artifact you now correct. Its rules on what you write still hold.", ""]
        : ["# Your job", ""]),
    definitionBody.trim(),
    "",
  ].join("\n");
}

export type RecordInput = { input: string; origin: string };

/**
 * Why an Agent that did not end successfully publishes nothing, one line for the job's `cause`
 * output and the "Work item stopped" comment; null when it ended successfully. `step` is the
 * outcome of the step that ran the CLI: it fails only when its `timeout` killed it, and is
 * cancelled when the job's time limit or a person cancelled the run.
 */
export function failureCause(
  record: Pick<AgentRecord, "outcome" | "isError" | "errorText" | "usageLimit">,
  limits: { maxTurns: number; timeoutMinutes: number; step: string },
): string | null {
  if (record.usageLimit) {
    const limit = record.usageLimit.limit ? ` (\`${record.usageLimit.limit}\`)` : "";
    const reset = record.usageLimit.resetsAt ? `, which resets at ${record.usageLimit.resetsAt.slice(0, 16).replace("T", " ")} UTC` : "";
    return `the Agent stopped at the subscription's usage limit${limit}${reset}: re-run after the reset. Nothing is published.`;
  }
  if (record.outcome === "success" && !record.isError) return null;
  const cause =
    record.outcome === "error_max_turns"
      ? `the Agent reached its max_turns of ${limits.maxTurns}`
      : record.outcome === null
        ? limits.step === "failure"
          ? `the Agent did not end within its timeout of ${limits.timeoutMinutes} minutes`
          : limits.step === "cancelled"
            ? "the Agent was stopped before it ended: its job reached its time limit, or someone cancelled the run"
            : "the Agent ended without a result: the CLI crashed; the transcript says how"
        : record.outcome === "success"
          ? `the Agent's session ended with an error${record.errorText ? `: "${record.errorText}"` : ""}`
          : `the Agent ended with \`${record.outcome}\``;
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
  /** The merged Amendments a Revision answers. */
  amendments?: ReadonlyArray<{ ref: string; repository: string; number: number }>;
}): RecordInput[] {
  const { work } = input;
  const product = `product at \`${work.product.sha.slice(0, 7)}\``;
  const reference = input.reference ? `\`${input.reference.repository}\` at \`${input.reference.tag}\`` : "";
  const tree = `this repository, \`${work.base_ref}\` at \`${work.base.slice(0, 7)}\``;
  const delivery = work.delivery ? `\`${work.delivery.repository}\`, \`main\` at \`${work.delivery.sha.slice(0, 7)}\`` : "";
  const stageInputs =
    work.retrospective
      ? retrospectiveRecordInputs(work.retrospective, { tree, product, reference })
      : work.stage === "code"
      ? [
          { input: "the Target's code and its Contract copies", origin: tree },
          ...(work.contract ? [{ input: `the change of the Contract \`${work.contract.provider}\` brought in line`, origin: delivery }] : []),
          ...(work.delivery?.inputs ?? []).map((path) => ({ input: `\`${path}\``, origin: delivery })),
        ]
      : [...new Set([...STAGES[work.stage].inputs, ...(work.amendment?.files ?? [])])].map((path) => ({ input: `\`${path}\``, origin: tree }));
  return [
    { input: input.trigger.event, origin: `GitHub \`${input.trigger.actor}\`` },
    ...(input.reviews ?? []).map((review) => ({ input: review.input, origin: `GitHub \`${review.login}\`` })),
    ...(input.amendments ?? []).map((a) => ({ input: `Amendment ${a.ref} and its change`, origin: `\`${a.repository}#${a.number}\`, merged` })),
    ...stageInputs,
    ...(work.revision ? [{ input: work.stage === "code" ? "the code and the body of the pull request" : "the Artifacts and the body of the pull request", origin: tree }] : []),
    ...(work.revision?.checks ? [{ input: "the failed checks of the red draft", origin: `the agent App's comment on this pull request` }] : []),
    ...(work.amendment ? [{ input: `the Gaps on the ${work.amendment.kind} \`${work.amendment.artifact}\``, origin: `the bodies of ${work.amendment.answers.map((a) => `\`${a}\``).join(", ")}` }] : []),
    ...input.referencePaths.map((path) => ({ input: `\`${path}\``, origin: reference })),
    { input: `the \`${work.agent}\` Agent definition and the Product instruction file`, origin: product },
    ...work.folders.skills.map((skill) => ({ input: `Skill \`${skill.split("/").at(-2)}\``, origin: product })),
  ];
}

/** The Retrospective's inputs, for its Agent record: what it explains, and everything it read to explain it. */
function retrospectiveRecordInputs(r: NonNullable<Work["retrospective"]>, origins: { tree: string; product: string; reference: string }): RecordInput[] {
  return [
    { input: "the Delivery repository's Artifacts", origin: origins.tree },
    { input: `the evidence pack \`${r.pack}\``, origin: `${origins.tree}, committed by the adapter` },
    ...r.targets.map((t) => ({ input: `\`main\` of the Target \`${t.id}\``, origin: `\`${t.repository}\` at \`${t.sha.slice(0, 7)}\`` })),
    { input: "the Product and the Home repository's workflows", origin: origins.product },
    ...(r.since.product ? [{ input: `the change of the Product since \`${r.since.product.slice(0, 7)}\``, origin: origins.product }] : []),
    ...(r.since.reference ? [{ input: `the change of the Reference material since \`${r.since.reference}\``, origin: origins.reference }] : []),
    ...(r.transcript_count > 0 ? [{ input: `the transcripts of ${r.transcript_count} execution${r.transcript_count === 1 ? "" : "s"} behind the pack's events`, origin: "the Actions artifacts of the Run's repositories" }] : []),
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
