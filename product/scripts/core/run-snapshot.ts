// What "next work" reads from `main` of the Run's repositories (spec, "Artifacts, identifiers and
// formats"): the approved Artifacts of the Delivery repository and the Contract copies of each
// Target. The executor (advance.ts) lists the tree of `main`, fetches the texts `filesToRead`
// names and hands both here; nothing here calls GitHub.

import { parse } from "yaml";
import type { ManifestTarget, NextWorkSnapshot, Story } from "./next-work.ts";

/** `main` of one repository: every file with its blob SHA, and the texts of those `filesToRead` names. */
export type MainFiles = {
  tree: ReadonlyArray<{ path: string; sha: string }>;
  texts: Readonly<Record<string, string>>;
};

export type DeliveryMain = NextWorkSnapshot["delivery"]["main"];

const SPECIFICATION_INDEX = "docs/specification.index.md";
const PLAN = "docs/plan.md";
const SCOPE = "docs/run.yaml";
const MANIFEST = "docs/repositories.yaml";
const EPIC = /^docs\/epics\/[^/]+\.md$/;
const DECISION = /^docs\/adr\/[^/]+\.md$/;
const STORY = /^docs\/stories\/[^/]+\.md$/;
/** An approved design proposal: `docs/designs/<epic>/design.md`. */
const DESIGN = /^docs\/designs\/([^/]+)\/design\.md$/;
/** A file of a Target's approved Contract: `docs/contracts/<target>/<file>`. */
const CONTRACT = /^docs\/contracts\/([^/]+)\/([^/]+)$/;

/** The paths of `main` whose text the snapshot needs. */
export function filesToRead(paths: readonly string[]): string[] {
  return paths.filter((path) => [SPECIFICATION_INDEX, PLAN, SCOPE, MANIFEST].includes(path) || [EPIC, DECISION, STORY].some((p) => p.test(path)));
}

/**
 * The Bounded context code and the approved Artifacts of a Delivery repository's `main`. The
 * manifest's repositories are named in full, in the Delivery repository's organization (`owner`).
 */
export function deliveryMain(owner: string, files: MainFiles): { code: string; main: DeliveryMain } {
  const index = frontMatter(files, SPECIFICATION_INDEX);
  const code = index?.["code"];
  if (typeof code !== "string") throw new Error(`${SPECIFICATION_INDEX} on main names no Bounded context code`);
  const paths = files.tree.map((entry) => entry.path);
  const plan = frontMatter(files, PLAN);
  return {
    code,
    main: {
      plan: plan ? { epics: strings(plan["epics"], `${PLAN} on main: epics`) } : null,
      scope: scopeOf(files.texts[SCOPE]),
      epics: paths.filter((path) => EPIC.test(path)).map((path) => idOf(files, path)),
      decisions: paths.filter((path) => DECISION.test(path)).map((path) => idOf(files, path)),
      manifest: manifestOf(owner, files.texts[MANIFEST]),
      contracts: contractDigests(files.tree, CONTRACT),
      stories: paths.filter((path) => STORY.test(path)).map((path) => storyOf(files, path)),
      designs: paths.flatMap((path) => path.match(DESIGN)?.[1] ?? []),
    },
  };
}

/** The manifest's Targets, with what "next work" reads of them; null before Architecture is approved. */
function manifestOf(owner: string, text: string | undefined): { targets: ManifestTarget[] } | null {
  if (text === undefined) return null;
  const value = parse(text) as { targets?: unknown } | null;
  if (!Array.isArray(value?.targets)) throw new Error(`${MANIFEST} on main has no list of targets`);
  return {
    targets: value.targets.map((t: Record<string, unknown>) => {
      if (typeof t["id"] !== "string" || (t["kind"] !== "service" && t["kind"] !== "app") || typeof t["repository"] !== "string") {
        throw new Error(`${MANIFEST} on main: a Target lacks its id, kind or repository`);
      }
      return { id: t["id"], kind: t["kind"], repository: `${owner}/${t["repository"]}`, consumes: strings(t["consumes"] ?? [], `${MANIFEST} on main: consumes of ${t["id"]}`) };
    }),
  };
}

/**
 * Per Contract, named by its first capture group, a digest of its files: their names and blob
 * SHAs. A copy is equal to the approved Contract exactly when the files are.
 */
function contractDigests(tree: MainFiles["tree"], pattern: RegExp): Record<string, string> {
  const files: Record<string, string[]> = {};
  for (const entry of tree) {
    const match = entry.path.match(pattern);
    if (match) (files[match[1]!] ??= []).push(`${match[2]!} ${entry.sha}`);
  }
  return Object.fromEntries(Object.entries(files).map(([contract, lines]) => [contract, lines.sort().join("\n")]));
}

/** `docs/run.yaml` is `all` or a list of epic identifiers; absent, the Run takes no epic yet. */
function scopeOf(text: string | undefined): DeliveryMain["scope"] {
  if (text === undefined) return [];
  const value: unknown = parse(text);
  if (value === "all") return "all";
  return strings(value, `${SCOPE} on main is neither \`all\` nor a list of epic identifiers`);
}

function strings(value: unknown, what: string): string[] {
  if (!Array.isArray(value) || !value.every((v) => typeof v === "string")) throw new Error(`${what}: expected a list of identifiers`);
  return value;
}

function storyOf(files: MainFiles, path: string): Story {
  const front = frontMatter(files, path)!;
  const tasks = front["tasks"] ?? [];
  if (!Array.isArray(tasks) || !tasks.every((t) => typeof t?.id === "string" && typeof t?.target === "string")) {
    throw new Error(`${path} on main: every Task needs an id and a target`);
  }
  return {
    id: idOf(files, path),
    tasks: tasks.map((t: { id: string; target: string }) => ({ id: t.id, target: t.target })),
    decisions: strings(front["decisions"] ?? [], `${path} on main: decisions`),
  };
}

/** The `id` of an Artifact's front matter. */
function idOf(files: MainFiles, path: string): string {
  const id = frontMatter(files, path)?.["id"];
  if (typeof id !== "string") throw new Error(`${path} on main has no id`);
  return id;
}

/** The YAML front matter of a fetched file; null when the file is absent. */
export function frontMatter(files: MainFiles, path: string): Record<string, unknown> | null {
  const text = files.texts[path];
  if (text === undefined) return null;
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  const value: unknown = match ? parse(match[1]!) : null;
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error(`${path} on main has no YAML front matter`);
  return value as Record<string, unknown>;
}

/**
 * A Target's copies of the Contracts it holds, as digests comparable with the approved ones:
 * its own in `src/main/contracts/`, each one it consumes in `contracts/<provider>/`.
 */
export function targetMain(tree: MainFiles["tree"], target: ManifestTarget): { contracts: Record<string, string> } {
  const own = contractDigests(tree, /^src\/main\/contracts\/()([^/]+)$/);
  const consumed = contractDigests(tree, /^contracts\/([^/]+)\/([^/]+)$/);
  const contracts: Record<string, string> = {};
  if (own[""] !== undefined) contracts[target.id] = own[""];
  for (const provider of target.consumes) if (consumed[provider] !== undefined) contracts[provider] = consumed[provider];
  return { contracts };
}
