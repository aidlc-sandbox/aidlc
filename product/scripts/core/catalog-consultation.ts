// The Catalog consultation check (ADR-0009), a required check on Architecture pull requests of
// a Delivery repository and part of the self-check of the `architecture-decision` Skill.
//
// Exactly one architecture decision of the Run carries `consultation`, a list of rows with
// `entry`, `outcome` and `cites`. Its rows equal the Catalog entries at the pinned tag, one row
// each. A `reused` row cites at least one capability of its entry (`CAP-n`) and nothing else; a
// `rejected` row cites a reason, usually a "When not to use" bullet; a `not-relevant` row needs
// no citation. The `reused` entries equal the union of the Catalog entries in the decisions'
// `reuses`, which also name Devkit entries.
//
// The snapshot is the Catalog index with each entry's capability identifiers, the Devkit's
// identifiers and the front matter of the decisions, already parsed.

import type { Artifact, Problem } from "./coverage.ts";

export type CatalogEntry = {
  /** The entry's `id` in the Catalog index, such as `asset-register`. */
  id: string;
  /** The capability identifiers of its `capabilities.md`, such as `CAP-1`. */
  capabilities: readonly string[];
};

export type ConsultationSnapshot = {
  catalog: readonly CatalogEntry[];
  /** Identifiers of the Devkit index, which `reuses` may also name. */
  devkit: readonly string[];
  /** The Run's architecture decisions, `docs/adr/*.md`. */
  decisions: readonly Artifact[];
};

export const OUTCOMES = ["reused", "rejected", "not-relevant"] as const;
type Outcome = (typeof OUTCOMES)[number];

const CAPABILITY = /^CAP-\d+$/;

export function checkCatalogConsultation(snapshot: ConsultationSnapshot): Problem[] {
  const problems: Problem[] = [];
  const catalog = new Map(snapshot.catalog.map((e) => [e.id, e]));
  const devkit = new Set(snapshot.devkit);

  // The union of the decisions' `reuses`, Catalog entries only, with who reuses each.
  const reusedBy = new Map<string, string[]>();
  for (const decision of snapshot.decisions) {
    const fm = decision.frontMatter;
    if (fm === null) {
      problems.push({ path: decision.path, message: "has no YAML front matter" });
      continue;
    }
    const id = typeof fm["id"] === "string" ? fm["id"] : decision.path;
    const reuses = fm["reuses"];
    if (reuses === undefined || reuses === null) continue;
    if (!Array.isArray(reuses) || !reuses.every((r) => typeof r === "string")) {
      problems.push({ path: decision.path, message: "`reuses` is not a list of Catalog or Devkit identifiers" });
      continue;
    }
    for (const entry of reuses as string[]) {
      if (catalog.has(entry)) reusedBy.set(entry, [...(reusedBy.get(entry) ?? []), id]);
      else if (!devkit.has(entry)) problems.push({ path: decision.path, message: `\`reuses\` names ${entry}, which is neither in the Catalog nor in the Devkit` });
    }
  }

  const holders = snapshot.decisions.filter((d) => d.frontMatter !== null && "consultation" in d.frontMatter);
  if (holders.length === 0) {
    problems.push({ path: "docs/adr", message: "no architecture decision carries the Catalog consultation (`consultation`)" });
    return problems;
  }
  if (holders.length > 1) {
    for (const d of holders) {
      const others = holders.filter((o) => o !== d).map((o) => (typeof o.frontMatter!["id"] === "string" ? o.frontMatter!["id"] : o.path));
      problems.push({ path: d.path, message: `carries \`consultation\`, and so does ${others.join(", ")}: exactly one decision may` });
    }
    return problems;
  }

  const holder = holders[0]!;
  const rows = holder.frontMatter!["consultation"];
  if (!Array.isArray(rows)) {
    problems.push({ path: holder.path, message: "`consultation` is not a list of `entry`, `outcome` and `cites`" });
    return problems;
  }

  const outcomes = new Map<string, Outcome>();
  rows.forEach((row: unknown, i) => {
    const at = `\`consultation\` row ${i + 1}`;
    if (!isRecord(row) || typeof row["entry"] !== "string") {
      problems.push({ path: holder.path, message: `${at} has no \`entry\`` });
      return;
    }
    const entry = row["entry"];
    const outcome = row["outcome"];
    if (!catalog.has(entry)) problems.push({ path: holder.path, message: `${entry} is not an entry of the Catalog at the pinned tag` });
    if (outcomes.has(entry)) problems.push({ path: holder.path, message: `${entry} has more than one row` });
    if (typeof outcome !== "string" || !(OUTCOMES as readonly string[]).includes(outcome)) {
      problems.push({ path: holder.path, message: `${entry} has outcome ${JSON.stringify(outcome ?? null)}; it must be one of ${OUTCOMES.join(", ")}` });
      return;
    }
    if (!outcomes.has(entry)) outcomes.set(entry, outcome as Outcome);

    const cites = citesOf(row["cites"]);
    if (cites === null) {
      problems.push({ path: holder.path, message: `${entry}: \`cites\` is not a list of citations` });
      return;
    }
    if (outcome === "reused") {
      const known = new Set(catalog.get(entry)?.capabilities ?? []);
      if (cites.length === 0) problems.push({ path: holder.path, message: `${entry} is reused without citing a capability` });
      for (const c of cites) {
        if (!CAPABILITY.test(c)) problems.push({ path: holder.path, message: `${entry} is reused citing "${c}", which is not a capability (CAP-n)` });
        else if (catalog.has(entry) && !known.has(c)) problems.push({ path: holder.path, message: `${entry} is reused citing ${c}, which its capabilities do not define` });
      }
    }
    if (outcome === "rejected" && cites.length === 0) problems.push({ path: holder.path, message: `${entry} is rejected without citing a reason` });
  });

  for (const entry of snapshot.catalog) {
    if (!outcomes.has(entry.id)) problems.push({ path: holder.path, message: `${entry.id} is a Catalog entry with no row in the consultation` });
  }
  for (const [entry, outcome] of outcomes) {
    if (outcome === "reused" && !reusedBy.has(entry)) problems.push({ path: holder.path, message: `${entry} is reused but in no decision's \`reuses\`` });
  }
  for (const [entry, by] of reusedBy) {
    const outcome = outcomes.get(entry);
    if (outcome !== "reused" && catalog.has(entry)) {
      problems.push({ path: holder.path, message: `${entry} is in the \`reuses\` of ${by.join(", ")} but its outcome is ${outcome ?? "missing"}, not reused` });
    }
  }
  return problems;
}

/** `cites` as a list of non-blank strings; absent is empty; null when malformed. */
function citesOf(cites: unknown): string[] | null {
  if (cites === undefined || cites === null) return [];
  if (typeof cites === "string") return cites.trim() === "" ? [] : [cites.trim()];
  if (!Array.isArray(cites) || !cites.every((c) => typeof c === "string")) return null;
  return (cites as string[]).map((c) => c.trim()).filter((c) => c !== "");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The capability identifiers a `capabilities.md` defines: list items starting with a bold `CAP-n`. */
export function capabilitiesOf(capabilitiesText: string): string[] {
  return [...capabilitiesText.matchAll(/^\s*[-*]\s+\*\*(CAP-\d+)\b/gm)].map((m) => m[1]!);
}
