// What the Claude Code adapter decides for a Code Work item (spec, "Code stage quality bar",
// "Links from code"), and what the CI overlay of a Target says about a red draft. The executors
// (agent-job.ts, target-checks.ts) read the Delivery repository and call GitHub; everything they
// decide is here.
//
// - The Target of a Code Work item is the row of the Delivery repository's manifest whose
//   repository is the one the Agent works in; its kind picks the Agent (`code-service`,
//   `code-app`).
// - Before the Agent the adapter brings the Target's Contract copies in line with the approved
//   Contracts. It publishes that as its own commit, so the Agent's change alone meets the path
//   check, which keeps every Contract copy out of reach.
// - Every commit the adapter makes on a code branch carries `Refs: <story>`; the Agent's also
//   `Implements: <tasks>`, the story's Tasks on this Target. The CI overlay reads the stories
//   whose code a Target holds from those trailers. Code for a changed Contract has no story: its
//   commits carry `Contract: <provider>` instead, so the stories it checks are those already on
//   `main`.
// - On an app, the interface is built from the design system's `ds-` components (FDS-001): the
//   Agent's self-check reads every template outside the design system's own folder, which the
//   Agent may not write.
// - A red draft: the CI overlay's `verdict` job names every failed check, with the rules and
//   Standards its output touches, in one comment of the agent App, and the App asks the owning
//   team for its review. A Revision of the draft receives that comment as `checks.md`.

import type { Artifact, Problem } from "./coverage.ts";
import { foreignElements } from "./design.ts";
import { parseIdentifier } from "./identifiers.ts";
import { contractCopies, CONSUMED_CONTRACTS, OWN_CONTRACT } from "./provisioning.ts";
import type { SnapshotFile } from "./repository-plan.ts";
import { targetOfRepository } from "./target-checks.ts";

/** The Target of a Code Work item, as the manifest has it. */
export type CodeTarget = { id: string; kind: "service" | "app"; consumes: readonly string[] };

/** The Target whose repository is `repository` (its name, without the owner), or why there is none. */
export function codeTargetOf(manifest: unknown, repository: string): { target: CodeTarget } | { problem: string } {
  const found = targetOfRepository(manifest, repository);
  if ("problem" in found) return found;
  const { id, kind, consumes } = found.target;
  if (kind !== "service" && kind !== "app") return { problem: `the Target ${id} has the kind "${kind}": Code runs on a service or an app` };
  return { target: { id, kind, consumes } };
}

/** The identifiers of the story's Tasks on the Target, in order; throws when it has none there. */
export function tasksOnTarget(story: Artifact, target: string): string[] {
  const id = String(story.frontMatter?.["id"] ?? story.path);
  const tasks = Array.isArray(story.frontMatter?.["tasks"]) ? (story.frontMatter["tasks"] as unknown[]) : [];
  const ids = tasks.flatMap((t) => (isRecord(t) && t["target"] === target && typeof t["id"] === "string" ? [t["id"]] : []));
  if (ids.length === 0) throw new Error(`the story ${id} has no Task on ${target}`);
  return ids;
}

/** The story file of `story` among the Delivery repository's stories; throws when it is not there once. */
export function storyFile(stories: readonly Artifact[], story: string): Artifact {
  const found = stories.filter((s) => s.frontMatter?.["id"] === story);
  if (found.length !== 1) throw new Error(found.length === 0 ? `${story} is no story on main of the Delivery repository` : `${story} is the id of ${found.length} story files`);
  return found[0]!;
}

// ---------------------------------------------------------------------------------------------
// Contract copies in line

/** What brings the Target's Contract copies in line: the files to write and the copies to remove. */
export type ContractAlignment = { write: SnapshotFile[]; remove: string[] };

/**
 * `approved` holds the files of the Delivery repository's `docs/contracts/`, paths relative to
 * it; `copies` the Target's files under `src/main/contracts/` and `contracts/`, paths relative to
 * the working tree.
 */
export function contractAlignment(target: CodeTarget, approved: readonly SnapshotFile[], copies: readonly SnapshotFile[]): ContractAlignment {
  const expected = contractCopies(target, approved);
  const current = new Map(copies.map((c) => [c.path, c.text]));
  const write = expected.filter((e) => current.get(e.path) !== e.text).map(({ path, text }) => ({ path, text }));
  const remove = copies
    .map((c) => c.path)
    .filter((path) => (path.startsWith(`${OWN_CONTRACT}/`) || path.startsWith(`${CONSUMED_CONTRACTS}/`)) && !expected.some((e) => e.path === path))
    .sort();
  return { write, remove };
}

/**
 * The change of the Contract copies among a pull request's files, as GitHub lists them with their
 * patches, in the form of a diff: what a Revision of Code for a changed Contract reads, as the
 * proposal read the adapter's own diff. A file whose patch GitHub left out is named without it.
 */
export function contractChangeOfFiles(files: ReadonlyArray<{ filename: string; status?: string; patch?: string }>): string {
  const copies = files.filter((f) => f.filename.startsWith(`${OWN_CONTRACT}/`) || f.filename.startsWith(`${CONSUMED_CONTRACTS}/`));
  if (copies.length === 0) return "This pull request changes no Contract copy.\n";
  return copies
    .map((f) => {
      const head = `diff --git a/${f.filename} b/${f.filename}\n${f.status === "added" ? "new file\n" : f.status === "removed" ? "deleted file\n" : ""}--- ${f.status === "added" ? "/dev/null" : `a/${f.filename}`}\n+++ ${f.status === "removed" ? "/dev/null" : `b/${f.filename}`}\n`;
      return f.patch === undefined ? `${head}(GitHub shows no patch of this file: read it in the working tree)\n` : `${head}${f.patch}\n`;
    })
    .join("");
}

// ---------------------------------------------------------------------------------------------
// The design system's components on an app

/** The application's sources, and the design system's own folder inside it. */
export const APP_SOURCES = "src/app";
const DESIGN_SYSTEM_SOURCES = "src/app/design-system";

/** What FDS-001 lets an app's templates use, as its self-check says it. */
export const FDS_001_ALLOWED = "the design system's ds- components, the application's own components and plain HTML for text";

/** Angular's own elements, and the plain `<form>` the design system's fields sit in. */
const ANGULAR_AND_FORM = new Set(["ng-container", "ng-template", "ng-content", "router-outlet", "form"]);
const SELECTOR = /\bselector\s*:\s*['"`]([a-z][a-z0-9]*(?:-[a-z0-9]+)+)['"`]/g;
const INLINE_TEMPLATE = /\btemplate\s*:\s*(?:`([^`]*)`|'([^']*)'|"([^"]*)")/g;

/**
 * Every template of the application outside the design system's folder, with an element that is
 * neither a component the application declares (the design system's `ds-` wrappers and its own),
 * nor Angular's, nor plain HTML for text, as the Design's mocks are checked (FDS-001). `files`
 * are the TypeScript and HTML files under `src/app/`; Angular Material is the lint's (FDS-002).
 */
export function designSystemProblems(files: readonly SnapshotFile[]): Problem[] {
  const declared = new Set(files.filter((f) => f.path.endsWith(".ts")).flatMap((f) => [...f.text.matchAll(SELECTOR)].map((m) => m[1]!)));
  const problems: Problem[] = [];
  for (const file of [...files].sort((a, b) => a.path.localeCompare(b.path))) {
    if (file.path.startsWith(`${DESIGN_SYSTEM_SOURCES}/`)) continue;
    const templates = file.path.endsWith(".html")
      ? [file.text]
      : file.path.endsWith(".ts")
        ? [...file.text.matchAll(INLINE_TEMPLATE)].map((m) => m[1] ?? m[2] ?? m[3] ?? "")
        : [];
    const other = [...new Set(templates.flatMap((template) => foreignElements(template, (tag) => declared.has(tag) || ANGULAR_AND_FORM.has(tag))))];
    if (other.length > 0) {
      problems.push({ path: file.path, message: `uses ${other.map((t) => `<${t}>`).join(", ")}: build the interface from ${FDS_001_ALLOWED} (FDS-001); a missing component is a Gap under FDS-006` });
    }
  }
  return problems;
}

// ---------------------------------------------------------------------------------------------
// Commits

/**
 * What a Code commit is for: a story, with its title from its front matter and its Tasks on this
 * Target, or a changed Contract, named by the Target that provides it.
 */
export type CodeSubject = { story: string; storyTitle: string; tasks: readonly string[] } | { contract: string };

export type CommitInput = {
  subject: CodeSubject;
  agent: string;
  branch: string;
  product: { repository: string; sha: string };
  /** For a Revision: its number, the pull request and the reviews it answers. */
  revision?: { number: number; pullRequest: number; reviews: readonly string[] };
};

/**
 * The message of the Agent's commit, in Conventional Commits form: the story (or the changed
 * Contract) as scope, then the trailers `Refs` and `Implements` (or `Contract`) and `Product`. A
 * merge commit keeps them on `main`.
 */
export function codeCommitMessage(input: CommitInput): string {
  const s = input.subject;
  const scope = scopeOf(s);
  const title = "story" in s ? s.storyTitle : `the code for the changed Contract ${s.contract}`;
  const subject = input.revision
    ? `fix(${scope}): revision ${input.revision.number} of ${title}`
    : "story" in s
      ? `feat(${scope}): ${s.storyTitle}`
      : `feat(${scope}): bring the code in line with the changed Contract`;
  const body = input.revision
    ? `Revision ${input.revision.number} by the ${input.agent} Agent of the Work item ${input.branch}, answering ${input.revision.reviews.join(", ")} of pull request #${input.revision.pullRequest}.`
    : `Proposed by the ${input.agent} Agent for the Work item ${input.branch}.`;
  const implemented = "story" in s ? `Implements: ${s.tasks.join(", ")}\n` : "";
  return `${oneLine(subject)}\n\n${body}\n\n${refsOf(s)}${implemented}Product: ${input.product.repository}@${input.product.sha}\n`;
}

/** The message of the adapter's own commit that brings the Contract copies in line. */
export function alignmentCommitMessage(input: { subject: CodeSubject; delivery: string; deliverySha: string; alignment: ContractAlignment; product: { repository: string; sha: string } }): string {
  const files = [...input.alignment.write.map((f) => `- ${f.path}`), ...input.alignment.remove.map((path) => `- ${path} (removed)`)];
  return [
    `chore(${scopeOf(input.subject)}): bring the Contract copies in line`,
    "",
    `The approved Contracts of ${input.delivery} at ${input.deliverySha.slice(0, 7)}, copied by the adapter before the Agent ran:`,
    "",
    ...files,
    "",
    `${refsOf(input.subject)}Product: ${input.product.repository}@${input.product.sha}`,
  ].join("\n").concat("\n");
}

function scopeOf(subject: CodeSubject): string {
  return "story" in subject ? subject.story : subject.contract;
}

/** The trailer that names what the commit is for: `Refs: <story>`, or `Contract: <provider>`. */
function refsOf(subject: CodeSubject): string {
  return "story" in subject ? `Refs: ${subject.story}\n` : `Contract: ${subject.contract}\n`;
}

function oneLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

// ---------------------------------------------------------------------------------------------
// A red draft

/** The marker of the agent App's comment that names a red draft's failed checks. */
export const CHECKS_MARKER = "<!-- aidlc:failed-checks -->";

/** The check jobs of the CI overlay, in the order the comment lists them. */
export const CHECK_JOBS = ["devkit", "contracts", "rule-tests", "operations", "catalog-reuse", "deployment"] as const;

/** Lines of a check's output that the comment keeps, from its end. */
const OUTPUT_LINES = 60;

/**
 * The checks each check job needs, from the parsed `target-checks.yml`: its `needs` among the
 * check jobs, since a job it needs that is no check (`context`) failing means no verdict at all.
 */
export function checkNeeds(workflow: unknown): Record<string, string[]> {
  const jobs = isRecord(workflow) && isRecord(workflow["jobs"]) ? workflow["jobs"] : {};
  return Object.fromEntries(
    CHECK_JOBS.map((job) => {
      const definition = jobs[job];
      if (!isRecord(definition)) throw new Error(`target-checks.yml has no job ${job}`);
      const needs = definition["needs"];
      const named = typeof needs === "string" ? [needs] : Array.isArray(needs) ? needs : [];
      return [job, CHECK_JOBS.filter((check) => named.includes(check))];
    }),
  );
}

/** A required check that did not pass; when GitHub skipped it, the checks it needs that did not pass. */
export type FailedCheck = { check: string; skipped: boolean; failedNeeds: string[] };

/**
 * The check jobs that did not pass, from `toJSON(needs)` of the job that judges them: any result
 * other than `success`, a cancelled or skipped check included, since it is required. A skipped
 * check names the checks it needs (`checkNeeds`) that did not pass, the reason GitHub skipped it.
 */
export function failedChecks(needs: unknown, needsOf: Readonly<Record<string, readonly string[]>>): FailedCheck[] {
  const results = isRecord(needs) ? needs : {};
  const resultOf = (job: string): unknown => {
    const need = results[job];
    return isRecord(need) ? need["result"] : undefined;
  };
  const failed: string[] = CHECK_JOBS.filter((job) => resultOf(job) !== "success");
  return failed.map((check) => {
    const skipped = resultOf(check) === "skipped";
    return { check, skipped, failedNeeds: skipped ? (needsOf[check] ?? []).filter((need) => failed.includes(need)) : [] };
  });
}

/**
 * The identifiers a check's output names: the specification's rules, examples, user functions
 * and sections qualified by `code`, and Standards rules (three capitals and three digits).
 */
export function identifiersInOutput(output: string, code: string): string[] {
  const found = new Set<string>();
  for (const m of output.matchAll(new RegExp(`\\b${code}-(?:(?:BR|EX|UF)-\\d+|\\d+(?:\\.\\d+)*)\\b`, "g"))) found.add(m[0]);
  for (const m of output.matchAll(/\b[A-Z]{3}-\d{3}\b/g)) if (!m[0].startsWith(`${code}-`)) found.add(m[0]);
  return [...found].sort();
}

/** The `::error` lines of a workflow output as plain text, and its last lines otherwise. */
function excerpt(output: string): string {
  const lines = output.split("\n").map((l) => l.replace(/\s+$/, "")).filter((l) => l !== "");
  const errors = lines.filter((l) => l.startsWith("::error")).map((l) => l.replace(/^::error(?: [^:]*)?::/, ""));
  const kept = errors.length > 0 ? errors : lines;
  return kept.slice(-OUTPUT_LINES).join("\n");
}

/**
 * The agent App's comment on a red draft: each failed check with the rules and Standards its
 * output names, then its output; after them, each check GitHub skipped, which ran nothing, with
 * the checks it needs that failed. A Revision of the draft reads it as `checks.md`.
 */
export function redDraftComment(input: { story: string | null; code: string | null; failed: ReadonlyArray<FailedCheck & { output: string | null }>; runUrl: string; commit: string }): string {
  const failed = input.failed.filter((f) => !f.skipped);
  const skipped = input.failed.filter((f) => f.skipped);
  const names = (checks: ReadonlyArray<{ check: string }>): string => checks.map((f) => heading(f.check)).join(", ");
  const count = (n: number): string => (n === 1 ? "One required check" : `${n} required checks`);
  const commit = `\`${input.commit.slice(0, 7)}\``;
  const state =
    failed.length > 0
      ? `${count(failed.length)} failed on ${commit}: ${names(failed)}.${skipped.length > 0 ? ` Skipped: ${names(skipped)}.` : ""}`
      : `${count(skipped.length)} ${skipped.length === 1 ? "was" : "were"} skipped on ${commit}: ${names(skipped)}.`;
  const lines = [
    CHECKS_MARKER,
    `> [!CAUTION]`,
    `> **This draft is red.** ${state} It stays a draft until every check passes. A "Request changes" review starts a Revision that receives this comment.`,
    "",
  ];
  for (const f of failed) {
    const ids = f.output !== null && input.code !== null ? identifiersInOutput(f.output, input.code) : [];
    lines.push(`### ${heading(f.check)}`, "", ids.length > 0 ? `Touches ${ids.join(", ")}.` : "Names no rule or Standard.", "");
    if (f.output === null || excerpt(f.output) === "") lines.push(`No output was kept: read the job in [the run](${input.runUrl}).`, "");
    else lines.push("```text", excerpt(f.output).replace(/```/g, "'''"), "```", "");
  }
  for (const f of skipped) {
    const needs = f.failedNeeds.map((n) => `\`${n}\``);
    lines.push(
      `### ${heading(f.check)}`,
      "",
      needs.length > 0
        ? `Skipped because ${needs.join(" and ")} failed: it runs once ${needs.length === 1 ? `${needs[0]} passes` : "they pass"}.`
        : `Skipped, though no check it needs failed: read the job in [the run](${input.runUrl}).`,
      "",
    );
  }
  lines.push(`[The run of the checks](${input.runUrl})${input.story ? ` · story \`${input.story}\`` : ""}`);
  return `${lines.join("\n")}\n`;
}

function heading(check: string): string {
  return `\`checks / ${check}\``;
}

/**
 * The body of the latest red-draft comment of the agent App made after `after` (an ISO time, the
 * pull request's last commit): the checks a Revision receives. Null when there is none.
 */
export function latestChecksComment(comments: ReadonlyArray<{ login: string; body: string; createdAt: string }>, appLogin: string, after: string): string | null {
  const found = comments.filter((c) => c.login === appLogin && c.body.startsWith(CHECKS_MARKER) && c.createdAt > after).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return found.length > 0 ? found.at(-1)!.body : null;
}

/** The story of a code branch's head ref and its Bounded context code, or nulls. */
export function storyAndCodeOf(headRef: string): { story: string | null; code: string | null } {
  const match = headRef.match(/^aidlc\/code\/([^/]+)$/);
  const id = match ? parseIdentifier(match[1]!) : null;
  return id?.kind === "story" ? { story: match![1]!, code: id.context } : { story: null, code: null };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
