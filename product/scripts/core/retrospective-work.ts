// What the adapter prepares for the Retrospective Agent, beyond what every Agent gets (Retrospective
// spec, "The Retrospective Agent"; ADR-0018). The executor (agent-job.ts) reads and copies; this
// core decides what.
//
// - `read`, with the agent App's read-only token, builds the evidence pack of a proposal
//   (evidence-pack.ts), finds the earliest Product commit among the Run's Agent records and the
//   Reference pin its environment file named, writes the diff of the Product and of the
//   Reference material since then, and fetches `main` of every Target that exists. It hands all
//   of it to the agent job as files (`RETROSPECTIVE_INPUTS`).
// - The agent job copies into the Agent's view the whole Product at the execution's SHA (`home/`:
//   everything under `product/` and the Home repository's workflows, nothing of the tooling that
//   builds the repository), `main` of every Target (`targets/<id>/`), the two diffs (`input/`)
//   and the transcripts `read` downloaded (`transcripts/<run>/<artifact>/`, transcripts.ts).
//   For a proposal it commits the pack into the working tree before the Agent starts, on a path
//   the Agent may not write; a Revision finds it on its branch and reuses it.
// - `publish` commits the pack first, as the adapter's own commit, then the Agent's change.

import { isAgentConfiguration } from "./agent-configuration.ts";
import type { EvidencePack } from "./evidence-pack.ts";
import { readGaps } from "./gaps.ts";
import { EVIDENCE_PACK, RETROSPECTIVE } from "./retrospective-check.ts";
import { environmentForOrganization } from "./stub-dispatches.ts";
import { TRANSCRIPT_FILES, TRANSCRIPTS_FOLDER } from "./transcripts.ts";

export { EVIDENCE_PACK, RETROSPECTIVE };

/** The Home repository's folders a Retrospective reads: the Product and its workflows. */
export const HOME_VIEW = ["product/", ".github/workflows/"] as const;

/**
 * The `gh-aw` sources and lock files, generated from the Agent definitions, the Skills and the
 * Product instruction file (ADR-0013): no Improvement lands on them, and they would fill the view
 * and the diff with copies of what the view already holds.
 */
const GENERATED_WORKFLOW = /^\.github\/workflows\/aidlc-agent-[^/]+\.(md|lock\.yml)$/;

/** The pathspecs of the Product's diff since the Run began: the view's folders, without the generated workflows. */
export const PRODUCT_DIFF_PATHS = ["product", ".github/workflows", ":(exclude,glob).github/workflows/aidlc-agent-*"] as const;

/** The folders of the Reference repository whose change since the Run began the Agent reads. */
export const REFERENCE_FOLDERS = ["standards", "catalog", "devkit"] as const;

/** The files `read` writes for the agent job, in the folder it uploads. */
export const RETROSPECTIVE_INPUTS = {
  facts: "retrospective.json",
  pack: "evidence.json",
  productDiff: "product.diff",
  referenceDiff: "reference.diff",
  targets: "targets",
  transcripts: TRANSCRIPTS_FOLDER,
} as const;

/** A transcript's file in the inputs: `transcripts/<run id>/<artifact>/<file>`, its artifact named `transcript-...`. */
const TRANSCRIPT_FILE = new RegExp(`^${TRANSCRIPTS_FOLDER}/\\d+/transcript-[A-Za-z0-9._-]+/(${TRANSCRIPT_FILES.map((f) => f.replace(".", "\\.")).join("|")})$`);

/** A Target of the Run whose `main` the Agent reads. */
export type RetrospectiveTarget = { id: string; kind: string; repository: string; sha: string };

/** What `read` found, besides the pack and the diffs. */
export type RetrospectiveFacts = {
  /**
   * Where the two diffs start: the earliest Product commit among the Run's Agent records, and the
   * Reference pin the environment file named at that commit; null when it is not known.
   */
  since: { product: string | null; reference: string | null };
  /** The Reference pin now, which the view holds. */
  reference: string;
  /** The Targets that exist, each at the `main` commit read. */
  targets: RetrospectiveTarget[];
  /** How many transcripts `read` downloaded, of the executions behind the pack's events. */
  transcripts: number;
};

/**
 * The files of a checkout of the Home repository that the view holds: everything under
 * `product/` and `.github/workflows/`. Never the tooling that builds the repository (its checks,
 * its documentation, its own agent instructions, its package files) and never installed
 * dependencies.
 */
export function homeFilesOfView(paths: readonly string[]): string[] {
  return paths
    .filter((path) => HOME_VIEW.some((folder) => path.startsWith(folder)) && !path.split("/").includes("node_modules") && !GENERATED_WORKFLOW.test(path))
    .sort();
}

/** The files of a Target's `main` that the view holds: all but git's own and any agent configuration. */
export function targetFilesOfView(paths: readonly string[]): string[] {
  return paths.filter((path) => !path.split("/").includes(".git") && !isAgentConfiguration(path)).sort();
}

/** A Target's identifier, which names its folder in the view. */
const TARGET_ID = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
/** A repository's name, without its owner. */
const REPOSITORY_NAME = /^[A-Za-z0-9_.-]+$/;

/**
 * The Targets of the Delivery repository's manifest, as `owner/name`. The `id` becomes a folder
 * the adapter clones into and the name a repository it reads with the organization's token, so a
 * Target of any other shape is refused rather than left out.
 */
export function manifestTargets(manifest: unknown, owner: string): Array<{ id: string; kind: string; repository: string }> {
  const targets = typeof manifest === "object" && manifest !== null ? (manifest as { targets?: unknown }).targets : undefined;
  if (targets === undefined || targets === null) return [];
  if (!Array.isArray(targets)) throw new Error("the manifest's `targets` is not a list");
  return targets.map((t: unknown, n) => {
    const { id, kind, repository } = typeof t === "object" && t !== null ? (t as Record<string, unknown>) : {};
    if (typeof id !== "string" || !TARGET_ID.test(id)) throw new Error(`the manifest's Target ${n + 1} has no \`id\` of lowercase words joined by hyphens`);
    if (typeof kind !== "string" || kind === "") throw new Error(`the manifest's Target \`${id}\` has no \`kind\``);
    if (typeof repository !== "string" || !REPOSITORY_NAME.test(repository) || repository === "." || repository === "..") throw new Error(`the manifest's Target \`${id}\` has no \`repository\` that is a repository's name`);
    return { id, kind, repository: `${owner}/${repository}` };
  });
}

/**
 * The Product commit the Run began on: the one named by the Agent record that started first.
 * A record with no start time or no Product commit is left out; null when none is left.
 */
export function earliestProductSha(pack: Pick<EvidencePack, "workItems">): string | null {
  const records = pack.workItems
    .flatMap((item) => item.records)
    .filter((r): r is typeof r & { productSha: string; startedAt: string } => typeof r.productSha === "string" && r.productSha !== "" && typeof r.startedAt === "string")
    .sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
  return records[0]?.productSha ?? null;
}

/** The Reference pin the environment file of an organization named; null when none names it or it pins none. */
export function referenceTagOf(environments: ReadonlyArray<{ name: string; value: unknown }>, organization: string): string | null {
  try {
    const tag = (environmentForOrganization(environments, organization).value as { github?: { reference_tag?: unknown } }).github?.reference_tag;
    return typeof tag === "string" && tag !== "" ? tag : null;
  } catch {
    return null;
  }
}

/** One copy the agent job makes: from the home checkout or the inputs folder, into the view or the working tree. */
export type RetrospectiveCopy = { from: "home" | "inputs"; path: string; to: { view: string } | { tree: string } };

/**
 * Every copy that fills a Retrospective's view and working tree, from the files of the home
 * checkout and of the inputs folder `read` wrote, both relative: the whole Product and the
 * workflows under `home/`, the two diffs under `input/`, each Target's `main` under
 * `targets/<id>/`, the transcript files `read` downloaded under `transcripts/` and nothing else
 * of that folder, and for a proposal the evidence pack into the working tree. A Revision finds
 * the pack on its branch.
 */
export function retrospectiveCopies(input: {
  homeFiles: readonly string[];
  inputFiles: readonly string[];
  targets: readonly RetrospectiveTarget[];
  proposal: boolean;
}): RetrospectiveCopy[] {
  const inputs = new Set(input.inputFiles);
  for (const file of [RETROSPECTIVE_INPUTS.productDiff, RETROSPECTIVE_INPUTS.referenceDiff, ...(input.proposal ? [RETROSPECTIVE_INPUTS.pack] : [])]) {
    if (!inputs.has(file)) throw new Error(`the Retrospective's inputs hold no ${file}`);
  }
  const copies: RetrospectiveCopy[] = homeFilesOfView(input.homeFiles).map((path) => ({ from: "home", path, to: { view: `home/${path}` } }));
  copies.push(
    { from: "inputs", path: RETROSPECTIVE_INPUTS.productDiff, to: { view: `input/${RETROSPECTIVE_INPUTS.productDiff}` } },
    { from: "inputs", path: RETROSPECTIVE_INPUTS.referenceDiff, to: { view: `input/${RETROSPECTIVE_INPUTS.referenceDiff}` } },
  );
  for (const target of input.targets) {
    const prefix = `${RETROSPECTIVE_INPUTS.targets}/${target.id}/`;
    const files = targetFilesOfView(input.inputFiles.filter((path) => path.startsWith(prefix)).map((path) => path.slice(prefix.length)));
    for (const path of files) copies.push({ from: "inputs", path: `${prefix}${path}`, to: { view: `targets/${target.id}/${path}` } });
  }
  for (const path of input.inputFiles.filter((p) => TRANSCRIPT_FILE.test(p)).sort()) copies.push({ from: "inputs", path, to: { view: path } });
  if (input.proposal) copies.push({ from: "inputs", path: RETROSPECTIVE_INPUTS.pack, to: { tree: EVIDENCE_PACK } });
  return copies;
}

/** The message of the adapter's commit of the evidence pack, before the Agent's. */
export function evidencePackCommitMessage(input: {
  code: string;
  pack: Pick<EvidencePack, "events" | "workItems" | "readAt">;
  product: { repository: string; sha: string };
}): string {
  const { events, workItems, readAt } = input.pack;
  return [
    `Evidence pack of the Run ${input.code}`,
    "",
    `Committed by the adapter before the Retrospective Agent's change: ${events.length} event${events.length === 1 ? "" : "s"} over ${workItems.length} Work item${workItems.length === 1 ? "" : "s"}, read at ${readAt}. The Retrospective explains the Run up to this pack; a Revision reuses it, and the Agent may not change it.`,
    "",
    `Product: ${input.product.repository}@${input.product.sha}`,
    "",
  ].join("\n");
}

/** Why a Retrospective's pull request body may not be published, or null: it holds Open questions, never a Gap. */
export function retrospectiveBodyProblem(body: string, code: string): string | null {
  const { gaps, unreadable } = readGaps(body, code);
  const count = gaps.length + unreadable.length;
  return count === 0 ? null : `the Retrospective's body reports ${count} Gap${count === 1 ? "" : "s"}, and a Retrospective writes Open questions, never Gaps: a Gap would start an Amendment on a finished Run. Nothing is published.`;
}
