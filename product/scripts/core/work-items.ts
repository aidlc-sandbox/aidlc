// Work items and their branches (ADR-0011; spec, "Work items and branches"): the one place that
// says what a Work item is and which branch is its identity and its claim. "Next work" returns
// them, the evaluation claims their branches, and the adapter publishes on them.

export type AmendableStage = "planning" | "architecture" | "stories" | "design";

export type WorkItem =
  /** Run by start-run, never by "next work". */
  | { kind: "planning"; code: string }
  | { kind: "architecture"; code: string }
  | { kind: "stories"; epic: string }
  | { kind: "design"; epic: string }
  | { kind: "code"; story: string; target: string }
  | { kind: "amendment"; stage: AmendableStage; artifact: string; n: number }
  /** Code on a Target that brings its copy of a changed Contract (named by its provider) in line. */
  | { kind: "contract-code"; target: string; contract: string; n: number }
  /** The Run's Retrospective (ADR-0018), once its code is approved: one per Run. */
  | { kind: "retrospective"; code: string };

/** The Work item's branch: its identity and its claim. */
export function branchOf(item: WorkItem): string {
  switch (item.kind) {
    case "planning":
    case "architecture":
    case "retrospective":
      return `aidlc/${item.kind}/${item.code}`;
    case "stories":
    case "design":
      return `aidlc/${item.kind}/${item.epic}`;
    case "code":
      return `aidlc/code/${item.story}`;
    case "amendment":
      return `aidlc/amend/${item.stage}/${item.artifact}-${item.n}`;
    case "contract-code":
      return `aidlc/code/${item.target}/${item.contract}-${item.n}`;
  }
}

/**
 * The adapter's Stage and subject: the two parts of a Work item branch `aidlc/<stage>/<subject>`.
 * An Amendment's Stage is `amend` and its subject `<owning-stage>/<id>-<n>`.
 */
export function agentInputsOf(branch: string): { stage: string; subject: string } {
  const match = branch.match(/^aidlc\/([a-z]+)\/(.+)$/);
  if (!match) throw new Error(`${branch} is not a Work item branch`);
  return { stage: match[1]!, subject: match[2]! };
}
