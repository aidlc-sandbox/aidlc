// Gaps and the pull requests an Amendment answers (ADR-0016; spec, "Pull request body and
// comments"): what the workflow reads from the bodies of product pull requests.
//
// An Agent reports a Gap first among the Open questions of its body, under a fixed heading that
// names the kind and the identifier of the approved Artifact to amend:
//
//   ### Gap upstream · <Kind> <identifier>: <what is wrong>
//
// - The kinds are Plan, Epic, Decision, Contract, Story and Design. The kind says which Stage
//   owns the Artifact, since a design proposal shares its epic's identifier, and a Contract is
//   named by the Target that provides it.
// - A gap in the specification names the epic or story closest to it: its Amendment answers it
//   there as a Clarification, and the specification stays frozen.
// - A heading that does not follow the form, or names an identifier of another Bounded context,
//   is unreadable: it starts no Amendment, and the adapter says so in the body's status callout.
//
// The body of an Amendment carries the pull requests it answers in a marker the adapter writes,
// `<!-- aidlc:answers owner/name#n ... -->`, never in text an Agent writes.

import { parseIdentifier } from "./identifiers.ts";
import type { AmendableStage } from "./work-items.ts";

/** A Gap names the approved Artifact to amend and the Stage that owns it. */
export type Gap = { stage: AmendableStage; artifact: string };
export type PullRequestRef = { repository: string; number: number };

export const GAP_KINDS = ["Plan", "Epic", "Decision", "Contract", "Story", "Design"] as const;
export type GapKind = (typeof GAP_KINDS)[number];

const OPEN_QUESTIONS = "## Open questions";
/** Any Gap heading, read or not. */
const GAP_HEADING = /^### Gap upstream\b/;
/** The form the workflow reads: the kind, the identifier (backquotes allowed), a colon. */
const GAP_FORM = /^### Gap upstream\s*·\s*(Plan|Epic|Decision|Contract|Story|Design)\s+`?([A-Za-z0-9][A-Za-z0-9-]*)`?\s*:\s*\S/;
/** A Target's identifier, which names its Contract. */
const TARGET = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

/** The Gap a heading's kind and identifier name, or why it names none. */
export function gapOf(kind: GapKind, identifier: string, code: string): Gap | { problem: string } {
  if (kind === "Contract") {
    return TARGET.test(identifier) ? { stage: "architecture", artifact: identifier } : { problem: `"${identifier}" is not a Target's identifier` };
  }
  const parsed = parseIdentifier(identifier);
  const expected: Record<Exclude<GapKind, "Contract">, { kind: string; stage: AmendableStage }> = {
    Plan: { kind: "plan", stage: "planning" },
    Epic: { kind: "epic", stage: "planning" },
    Decision: { kind: "decision", stage: "architecture" },
    Story: { kind: "story", stage: "stories" },
    Design: { kind: "epic", stage: "design" },
  };
  const want = expected[kind];
  if (parsed?.kind !== want.kind) return { problem: `"${identifier}" is not the identifier of ${article(kind)} ${kind}` };
  if (parsed.context !== code) return { problem: `"${identifier}" is not of the Bounded context ${code}` };
  return { stage: want.stage, artifact: identifier };
}

export type ReadGaps = {
  gaps: Gap[];
  /** The Gap headings that name no Artifact the workflow can amend, with why. */
  unreadable: Array<{ heading: string; problem: string }>;
};

/** The Gaps of a body's Open questions, each Artifact once, in order. Code blocks are skipped. */
export function readGaps(body: string, code: string): ReadGaps {
  const gaps: Gap[] = [];
  const unreadable: ReadGaps["unreadable"] = [];
  for (const heading of gapHeadings(body)) {
    const match = heading.match(GAP_FORM);
    if (!match) {
      unreadable.push({ heading, problem: `it does not read "### Gap upstream · <Kind> <identifier>: <what is wrong>", with a Kind among ${GAP_KINDS.join(", ")}` });
      continue;
    }
    const gap = gapOf(match[1] as GapKind, match[2]!, code);
    if ("problem" in gap) unreadable.push({ heading, problem: gap.problem });
    else if (!gaps.some((g) => sameGap(g, gap))) gaps.push(gap);
  }
  return { gaps, unreadable };
}

/**
 * The Gap sections of a body on one Artifact, each from its heading to the next heading, as its
 * Agent wrote them: a code block inside one is kept.
 */
export function gapSections(body: string, gap: Gap, code: string): string[] {
  const sections: string[] = [];
  let current: string[] | null = null;
  for (const { line, inQuestions, inCode } of linesOf(body)) {
    if (!inCode && /^#{1,3} /.test(line)) {
      if (current) sections.push(current.join("\n").trim());
      current = null;
      const match = inQuestions ? line.match(GAP_FORM) : null;
      const named = match ? gapOf(match[1] as GapKind, match[2]!, code) : null;
      if (named && !("problem" in named) && sameGap(named, gap)) current = [line];
    } else if (current) current.push(line);
  }
  if (current) sections.push(current.join("\n").trim());
  return sections;
}

/** The headings `### Gap upstream ...` of the Open questions section. */
function gapHeadings(body: string): string[] {
  return linesOf(body).flatMap(({ line, inQuestions, inCode }) => (!inCode && inQuestions && GAP_HEADING.test(line) ? [line.trim()] : []));
}

/** Each line, whether it is a code block's, and whether it is inside the Open questions section. */
function linesOf(body: string): Array<{ line: string; inQuestions: boolean; inCode: boolean }> {
  const result: Array<{ line: string; inQuestions: boolean; inCode: boolean }> = [];
  let inQuestions = false;
  let fence: string | null = null;
  for (const line of body.replace(/\r\n/g, "\n").split("\n")) {
    const marker = line.match(/^(```|~~~)/)?.[1];
    if (marker && (fence === null || fence === marker)) {
      fence = fence === null ? marker : null;
      result.push({ line, inQuestions, inCode: true });
      continue;
    }
    if (fence === null && /^#{1,2} /.test(line)) inQuestions = line.trim() === OPEN_QUESTIONS;
    result.push({ line, inQuestions, inCode: fence !== null });
  }
  return result;
}

export function sameGap(a: Gap, b: Gap): boolean {
  return a.stage === b.stage && a.artifact === b.artifact;
}

export function sameRef(a: PullRequestRef, b: PullRequestRef): boolean {
  return a.repository === b.repository && a.number === b.number;
}

/** How people name the Artifact: "Contract `depreciation-service`", "Design of `DEP-E01`". */
export function artifactLabel(gap: Gap): string {
  if (gap.stage === "design") return `Design of \`${gap.artifact}\``;
  return `${kindOf(gap)} \`${gap.artifact}\``;
}

/** The kind a Gap heading gives the Artifact. */
export function kindOf(gap: Gap): GapKind {
  switch (gap.stage) {
    case "planning":
      return parseIdentifier(gap.artifact)?.kind === "plan" ? "Plan" : "Epic";
    case "architecture":
      return parseIdentifier(gap.artifact)?.kind === "decision" ? "Decision" : "Contract";
    case "stories":
      return "Story";
    case "design":
      return "Design";
  }
}

const ANSWERS = /<!-- aidlc:answers((?:\s+[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+#\d+)*)\s*-->/g;
const ANY_ANSWERS = /<!--\s*aidlc:answers[\s\S]*?-->/g;

/** The marker of an Amendment's body naming the pull requests whose Gaps it takes. */
export function answersMarker(refs: readonly PullRequestRef[]): string {
  return `<!-- aidlc:answers ${refs.map(refName).join(" ")} -->`;
}

/**
 * The pull requests an Amendment's body answers, from its marker; none without one. The adapter
 * writes the marker after the Agent's text, so the last one counts.
 */
export function readAnswers(body: string): PullRequestRef[] {
  const match = [...body.matchAll(ANSWERS)].at(-1);
  if (!match) return [];
  return match[1]!.trim().split(/\s+/).filter((s) => s !== "").map(parseRef);
}

/** Text an Agent wrote, without any answers marker: only the adapter writes one. */
export function withoutAnswersMarkers(text: string): string {
  return text.replace(ANY_ANSWERS, "");
}

/** `owner/name#n`. */
export function refName(ref: PullRequestRef): string {
  return `${ref.repository}#${ref.number}`;
}

/** Reads `owner/name#n`; throws on anything else. */
export function parseRef(text: string): PullRequestRef {
  const match = text.match(/^([A-Za-z0-9._-]+\/[A-Za-z0-9._-]+)#(\d+)$/);
  if (!match) throw new Error(`"${text}" is not a pull request of the form owner/name#n`);
  return { repository: match[1]!, number: Number(match[2]) };
}

function article(kind: GapKind): string {
  return kind === "Epic" ? "an" : "a";
}
