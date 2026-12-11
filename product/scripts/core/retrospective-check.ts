// The Retrospective check (Retrospective spec, "The Retrospective check"; user stories 44 to 46),
// a required check of every Delivery repository. It makes sure that the Retrospective leaves no
// event of its evidence pack unexplained and that its front matter can be trusted by scripts. It
// never judges whether a cause is right: that is the Gate's.
//
// The snapshot is the front matter of `docs/retrospective.md`, already parsed, and the evidence
// pack committed next to it (evidence-pack.ts), already parsed from JSON. The core reports every
// problem, every orphan event and every malformed Finding, not only the first; an empty list
// means the Retrospective passes.

import type { Artifact, Problem } from "./coverage.ts";

export const RETROSPECTIVE = "docs/retrospective.md";
/** Where the adapter commits the evidence pack the Retrospective explains, a path its Agent may not write. */
export const EVIDENCE_PACK = "docs/retrospective/evidence.json";

export const FINDING_KINDS = ["friction", "missed-by-gate"] as const;
export const CAUSES = [
  "standards",
  "catalog",
  "devkit",
  "specification",
  "agent-definition",
  "skill",
  "instruction-file",
  "configuration",
  "missing-check",
  "workflow",
  "gate",
  "none",
] as const;
/** The causes whose correction lands on one file, so the Finding names it in `target`. */
export const CAUSES_WITH_TARGET: ReadonlySet<string> = new Set(["standards", "catalog", "devkit", "agent-definition", "skill", "instruction-file", "configuration"]);

export type RetrospectiveSnapshot = {
  /** null when the pull request holds no Retrospective: then there is nothing to check. */
  retrospective: Artifact | null;
  /** The committed evidence pack as JSON parsed it; null when the file is missing. */
  pack: unknown;
};

/** The part of the evidence pack the check reads. */
type Pack = {
  events: Array<{ id: string; kind: string; at: string; url: string }>;
  /** The repositories whose applied Improvements the pack read: the Home and the Reference repository. */
  repositories: string[];
  applied: Array<{ improvement: string; repository: string; date: string; files: string[] }>;
};

type Target = { repository: string; path: string };

const CODE = "[A-Z][A-Z0-9]*";

export function checkRetrospective(snapshot: RetrospectiveSnapshot): Problem[] {
  if (snapshot.retrospective === null) return [];
  const problems: Problem[] = [];
  const at = (message: string) => problems.push({ path: RETROSPECTIVE, message });

  const pack = packOf(snapshot.pack);
  if (typeof pack === "string") problems.push({ path: EVIDENCE_PACK, message: pack });

  const frontMatter = snapshot.retrospective.frontMatter;
  if (frontMatter === null) {
    at("has no front matter");
    return problems;
  }
  const code = String(frontMatter["id"] ?? "").match(new RegExp(`^(${CODE})-RETRO$`))?.[1];
  if (code === undefined) at("`id` is not `<code>-RETRO`, with the code of the Run");
  const findingId = new RegExp(`^${code ?? CODE}-F\\d{2,}$`);
  const improvementId = new RegExp(`^${code ?? CODE}-I\\d{2,}$`);

  const findings = frontMatter["findings"];
  if (!Array.isArray(findings)) {
    at("`findings` is missing or not a list");
    return problems;
  }

  const events = typeof pack === "string" ? null : new Map(pack.events.map((e) => [e.id, e]));
  const cited = new Set<string>();
  const seen = new Set<string>();
  const byImprovement = new Map<string, Array<{ id: string; cause: unknown; target: string }>>();

  findings.forEach((value, index) => {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      at(`finding ${index + 1} is not a mapping`);
      return;
    }
    const finding = value as Record<string, unknown>;
    const id = typeof finding["id"] === "string" && finding["id"] !== "" ? finding["id"] : null;
    const name = id ?? `finding ${index + 1}`;
    const problem = (message: string) => at(`${name}: ${message}`);

    if (id === null) problem("has no `id`");
    else if (!findingId.test(id)) problem(`\`id\` is not \`${code ?? "<code>"}-Fnn\``);
    else if (seen.has(id)) problem("is a duplicate identifier");
    if (id !== null) seen.add(id);

    const kind = finding["kind"];
    if (!(FINDING_KINDS as readonly unknown[]).includes(kind)) problem(`unknown \`kind\` ${JSON.stringify(kind ?? null)}: one of ${FINDING_KINDS.join(", ")}`);

    // Evidence: the events of the pack the Finding explains.
    const evidence = finding["evidence"];
    let cites: string[] = [];
    if (evidence !== undefined && evidence !== null && !(Array.isArray(evidence) && evidence.every((e) => typeof e === "string"))) {
      problem("`evidence` is not a list of event identifiers");
    } else cites = (evidence as string[] | undefined | null) ?? [];
    if (kind === "friction" && cites.length === 0) problem("a friction Finding with no `evidence`: it cites no event of the pack");
    for (const e of cites) {
      cited.add(e);
      if (events !== null && !events.has(e)) problem(`\`evidence\` cites ${e}, which the evidence pack does not hold`);
    }

    if (kind === "missed-by-gate") {
      const breaks = finding["breaks"];
      const ok = typeof breaks === "object" && breaks !== null && nonEmpty((breaks as Record<string, unknown>)["artifact"]) && nonEmpty((breaks as Record<string, unknown>)["rule"]);
      if (!ok) problem("a missed-by-gate Finding with no `breaks`: it names the approved Artifact (`artifact`) and the self-check item or Standards rule it breaks (`rule`)");
    }

    const cause = finding["cause"];
    if (!(CAUSES as readonly unknown[]).includes(cause)) problem(`unknown \`cause\` ${JSON.stringify(cause ?? null)}: one of ${CAUSES.join(", ")}`);

    // Target: the repository and the path the correction lands on.
    const rawTarget = finding["target"];
    let target: Target | null = null;
    if (rawTarget !== undefined && rawTarget !== null) {
      const t = rawTarget as Record<string, unknown>;
      if (typeof rawTarget !== "object" || Array.isArray(rawTarget) || !nonEmpty(t["repository"]) || !nonEmpty(t["path"])) {
        problem("`target` is not a `repository` and a `path`");
      } else {
        target = { repository: t["repository"] as string, path: t["path"] as string };
        const known = typeof pack === "string" ? [] : pack.repositories;
        if (known.length > 0 && !known.includes(target.repository)) problem(`\`target\` names ${target.repository}, neither the Home nor the Reference repository: one of ${known.join(", ")}`);
      }
    } else if (typeof cause === "string" && CAUSES_WITH_TARGET.has(cause)) {
      problem(`the cause \`${cause}\` lands on one file, and the Finding has no \`target\``);
    }

    // Improvement: at most one, never on a Finding with no actionable cause.
    const improvement = finding["improvement"];
    if (improvement !== undefined && improvement !== null) {
      if (typeof improvement !== "string" || !improvementId.test(improvement)) problem(`\`improvement\` is not \`${code ?? "<code>"}-Inn\``);
      else {
        if (cause === "none") problem(`\`improvement\` ${improvement} on a Finding whose cause is \`none\`: no actionable cause, no Improvement`);
        byImprovement.set(improvement, [...(byImprovement.get(improvement) ?? []), { id: name, cause, target: target === null ? "no target" : `${target.repository}:${target.path}` }]);
      }
    }

    if (typeof pack === "string") return;

    // Recurred after: an applied Improvement that changed the Finding's target before its evidence.
    const earliest = cites
      .flatMap((e) => events!.get(e) ?? [])
      .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))[0];
    const changedTarget = (a: Pack["applied"][number]) =>
      target !== null && a.repository === target.repository && a.files.includes(target.path) && (earliest === undefined || Date.parse(a.date) < Date.parse(earliest.at));
    const recurredAfter = finding["recurred-after"];
    if (recurredAfter !== undefined && recurredAfter !== null) {
      const applied = pack.applied.filter((a) => a.improvement === recurredAfter);
      if (typeof recurredAfter !== "string" || applied.length === 0) problem(`\`recurred-after\` names ${String(recurredAfter)}, which is no applied Improvement of the evidence pack`);
      else if (target === null) problem(`\`recurred-after\` names ${recurredAfter}, and the Finding has no \`target\` it could have changed`);
      else if (!applied.some(changedTarget)) {
        problem(`\`recurred-after\` names ${recurredAfter}, which did not change ${target.repository}:${target.path}${earliest === undefined ? "" : ` before the Finding's earliest event ${earliest.id}`}`);
      }
    } else if (kind === "friction" && earliest !== undefined) {
      const missed = pack.applied.find(changedTarget);
      if (missed !== undefined) {
        problem(`no \`recurred-after\`, although ${missed.improvement} changed ${target!.repository}:${target!.path} on ${missed.date}, before the Finding's earliest event ${earliest.id} (${earliest.at})`);
      }
    }
  });

  for (const [improvement, sharing] of byImprovement) {
    if (sharing.length < 2) continue;
    const causes = new Set(sharing.map((s) => String(s.cause)));
    const targets = new Set(sharing.map((s) => s.target));
    if (causes.size > 1 || targets.size > 1) {
      at(`${improvement} is shared by ${sharing.map((s) => s.id).join(", ")} with different ${[causes.size > 1 ? "`cause`" : "", targets.size > 1 ? "`target`" : ""].filter(Boolean).join(" and ")}: ${sharing.map((s) => `${s.id} ${String(s.cause)} ${s.target}`).join("; ")}`);
    }
  }

  if (events !== null) {
    for (const event of events.values()) {
      if (!cited.has(event.id)) at(`event ${event.id} (${event.kind}, ${event.url}) is cited by no Finding`);
    }
  }
  return problems;
}

/** The part of the pack the check reads, or why it is not an evidence pack. */
function packOf(value: unknown): Pack | string {
  if (value === null || value === undefined) return "is missing: the Retrospective explains the events of its evidence pack";
  const pack = value as { events?: unknown; improvements?: { read?: unknown; applied?: unknown } };
  if (typeof value !== "object" || Array.isArray(value)) return "is not an evidence pack: not a JSON object";
  const events = pack.events;
  if (!Array.isArray(events) || !events.every((e) => typeof e === "object" && e !== null && nonEmpty(e.id) && nonEmpty(e.at))) {
    return "is not an evidence pack: `events` is not a list of events with `id` and `at`";
  }
  const read = pack.improvements?.read;
  const applied = pack.improvements?.applied;
  if (!Array.isArray(read) || !read.every((r) => typeof r === "object" && r !== null && nonEmpty(r.repository))) {
    return "is not an evidence pack: `improvements.read` is not a list of repositories";
  }
  if (
    !Array.isArray(applied) ||
    !applied.every((a) => typeof a === "object" && a !== null && nonEmpty(a.improvement) && nonEmpty(a.repository) && nonEmpty(a.date) && Array.isArray(a.files))
  ) {
    return "is not an evidence pack: `improvements.applied` is not a list of applied Improvements";
  }
  return {
    events: events.map((e: Record<string, unknown>) => ({ id: e["id"] as string, kind: String(e["kind"] ?? "event"), at: e["at"] as string, url: String(e["url"] ?? "") })),
    repositories: read.map((r: Record<string, unknown>) => r["repository"] as string),
    applied: applied.map((a: Record<string, unknown>) => ({
      improvement: a["improvement"] as string,
      repository: a["repository"] as string,
      date: a["date"] as string,
      files: (a["files"] as unknown[]).map(String),
    })),
  };
}

function nonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}
