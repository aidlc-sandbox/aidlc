// The `covers` coverage check (ADR-0009), a required check on Planning and Stories pull requests
// of a Delivery repository and part of the self-check of their Skills.
//
// Plan level: every rule of the specification is in the `covers` of at least one epic, or
// listed in the Plan's `excludes` with a reason. Epic level: every rule in an epic's `covers`
// is in the `covers` of at least one of its stories. "At least one", because a rule such as
// four-eyes touches several epics. Only rules count: examples, user functions and sections in
// `covers` are citations, not obligations.
//
// The snapshot is the rules of the Specification index and the front matter of the Artifacts,
// already parsed. The core reports every problem; an empty list means covered.

/** One Markdown Artifact: its path in the Delivery repository and its parsed front matter. */
export type Artifact = { path: string; frontMatter: Record<string, unknown> | null };

export type Problem = { path: string; message: string };

const RULE_ROW = /^\|\s*([A-Z][A-Z0-9]*-BR-\d+)\s*\|/;
const RULE = /^[A-Z][A-Z0-9]*-BR-\d+$/;

/**
 * The qualified rule identifiers of a Specification index (`docs/specification.index.md`), in
 * its order: the first column of the rows of its Rules table.
 */
export function rulesOfIndex(indexText: string): string[] {
  const rules: string[] = [];
  let inRules = false;
  for (const line of indexText.split(/\r?\n/)) {
    if (line.startsWith("## ")) inRules = line.trim() === "## Rules";
    else if (inRules) {
      const match = line.match(RULE_ROW);
      if (match) rules.push(match[1]!);
    }
  }
  return rules;
}

export type PlanSnapshot = {
  /** Every rule of the specification, from the index. */
  rules: readonly string[];
  plan: Artifact;
  epics: readonly Artifact[];
};

/** Plan level: every rule in some epic's `covers` or in the Plan's `excludes` with a reason. */
export function checkPlanCoverage(snapshot: PlanSnapshot): Problem[] {
  const problems: Problem[] = [];
  const known = new Set(snapshot.rules);
  const coveredBy = new Map<string, string[]>();
  for (const epic of snapshot.epics) {
    const id = idOf(epic, problems);
    for (const rule of coversOf(epic, problems).filter((c) => RULE.test(c))) {
      coveredBy.set(rule, [...(coveredBy.get(rule) ?? []), id]);
    }
  }

  const excluded = new Set<string>();
  const excludes = snapshot.plan.frontMatter?.["excludes"];
  if (excludes !== undefined && excludes !== null) {
    if (!Array.isArray(excludes)) problems.push({ path: snapshot.plan.path, message: "`excludes` is not a list of `rule` and `reason`" });
    else
      excludes.forEach((row: unknown, i) => {
        const rule = isRecord(row) ? row["rule"] : undefined;
        const reason = isRecord(row) ? row["reason"] : undefined;
        if (typeof rule !== "string" || !RULE.test(rule)) {
          problems.push({ path: snapshot.plan.path, message: `\`excludes\` row ${i + 1} has no \`rule\` that is a rule identifier` });
          return;
        }
        if (typeof reason !== "string" || reason.trim() === "") problems.push({ path: snapshot.plan.path, message: `${rule} is excluded without a reason` });
        if (!known.has(rule)) problems.push({ path: snapshot.plan.path, message: `${rule} is excluded but is not a rule of the specification` });
        if (excluded.has(rule)) problems.push({ path: snapshot.plan.path, message: `${rule} is excluded twice` });
        if (coveredBy.has(rule)) problems.push({ path: snapshot.plan.path, message: `${rule} is excluded but covered by ${coveredBy.get(rule)!.join(", ")}` });
        excluded.add(rule);
      });
  }

  for (const rule of snapshot.rules) {
    if (!coveredBy.has(rule) && !excluded.has(rule)) {
      problems.push({ path: snapshot.plan.path, message: `${rule} is in no epic's \`covers\` and not excluded in the Plan` });
    }
  }
  return problems;
}

export type EpicSnapshot = {
  epic: Artifact;
  /** The Delivery repository's stories; only those whose `epic` is this epic's `id` count. */
  stories: readonly Artifact[];
};

/** Epic level: every rule in the epic's `covers` is in the `covers` of one of its stories. */
export function checkEpicCoverage(snapshot: EpicSnapshot): Problem[] {
  const problems: Problem[] = [];
  const epicId = idOf(snapshot.epic, problems);
  const covered = new Set<string>();
  for (const story of snapshot.stories) {
    if (story.frontMatter?.["epic"] !== epicId) continue;
    for (const rule of coversOf(story, problems)) covered.add(rule);
  }
  for (const rule of coversOf(snapshot.epic, problems).filter((c) => RULE.test(c))) {
    if (!covered.has(rule)) problems.push({ path: snapshot.epic.path, message: `${rule} is in ${epicId}'s \`covers\` but in none of its stories'` });
  }
  return problems;
}

function idOf(artifact: Artifact, problems: Problem[]): string {
  const id = artifact.frontMatter?.["id"];
  if (typeof id === "string" && id !== "") return id;
  problems.push({ path: artifact.path, message: "has no `id` in its front matter" });
  return artifact.path;
}

function coversOf(artifact: Artifact, problems: Problem[]): string[] {
  if (artifact.frontMatter === null) {
    problems.push({ path: artifact.path, message: "has no YAML front matter" });
    return [];
  }
  const covers = artifact.frontMatter["covers"];
  if (covers === undefined || covers === null) return [];
  if (!Array.isArray(covers) || !covers.every((c) => typeof c === "string")) {
    problems.push({ path: artifact.path, message: "`covers` is not a list of identifiers" });
    return [];
  }
  return covers as string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
