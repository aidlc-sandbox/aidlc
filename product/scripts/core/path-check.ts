// The Claude Code adapter's path checks (ADR-0012). Before the Agent, a checkout that holds
// agent configuration is refused. After it, every path the Agent changed must fall inside its
// definition's `writes`, resolved from the Work item's identity, and outside the protected
// paths of product.yaml and any agent configuration; otherwise the job fails, lists the files
// and publishes nothing. Paths are relative to the working tree and `/`-separated, as
// `git status -z` reports them; a rename is reported by the executor as both of its paths, and
// a path in any other form is a violation rather than a guess.
//
// Git does not report what the Agent wrote under `.git/`, such as a hook or `core.hooksPath`,
// so the check cannot see it. The adapter therefore never publishes from the Agent's checkout:
// it carries the change as a patch to a fresh checkout on another runner, and checks the paths
// and modes that `git diff --cached --raw -z` reports there. Only regular files are published:
// a symbolic link or a submodule is a violation whatever its path.

import { isAgentConfiguration } from "./agent-configuration.ts";

/** What a `writes` glob may name between angle brackets, from the Work item's identity. */
export const PLACEHOLDERS = ["code", "epic", "story", "target"] as const;
export type Placeholder = (typeof PLACEHOLDERS)[number];

/** The Bounded context code, and the epic, story or Target the Work item is about. */
export type WorkItemIdentity = Partial<Record<Placeholder, string>>;

export type PathViolation = {
  path: string;
  reason: "not-canonical" | "protected" | "agent-configuration" | "outside-writes" | "not-a-regular-file";
};

/** A path of a staged change and the mode it ends with (`000000` when deleted). */
export type ChangedFile = { path: string; mode: string };

const REGULAR_OR_DELETED = new Set(["100644", "100755", "000000"]);

const PLACEHOLDER = /<([^<>]*)>/g;
// Identifiers and Target names: a value with a slash, a wildcard or a space would widen the glob.
const PLACEHOLDER_VALUE = /^[A-Za-z0-9][A-Za-z0-9-]*$/;
const UNSUPPORTED_SYNTAX = "uses glob syntax the path check does not read: only `*`, `?` and `**` as a whole segment";

/** The `writes` globs with their placeholders filled; throws on one the Work item cannot fill. */
export function resolveWrites(writes: readonly string[], identity: WorkItemIdentity): string[] {
  return writes.map((glob) =>
    glob.replace(PLACEHOLDER, (_, name: string) => {
      if (!isPlaceholder(name)) throw new Error(`"${glob}" names the unknown placeholder <${name}>`);
      const value = identity[name];
      if (value === undefined) throw new Error(`"${glob}" needs <${name}>, and the Work item has no <${name}>`);
      if (!PLACEHOLDER_VALUE.test(value)) throw new Error(`${JSON.stringify(value)} cannot fill <${name}> in "${glob}"`);
      return value;
    }),
  );
}

/**
 * What keeps a `writes` glob from agreeing with the path check; for the static check of
 * definitions. A glob whose every match is protected never takes effect: it is recognised when
 * its folders, before any wildcard, already lie inside a protected path.
 */
export function writesProblems(glob: string, protectedPaths: readonly string[]): string[] {
  const problems: string[] = [];
  for (const [, name] of glob.matchAll(PLACEHOLDER)) {
    if (!isPlaceholder(name!)) problems.push(`names the unknown placeholder <${name}>`);
  }
  const filled = glob.replace(PLACEHOLDER, "x");
  if (!isSupportedGlob(filled)) return [...problems, UNSUPPORTED_SYNTAX];
  const covering = protectedPaths.filter(isSupportedGlob).find((p) => {
    if (!/[*?]/.test(filled)) return matchesGlob(filled, p);
    const folders = filled.split("/").slice(0, -1);
    const wildcard = folders.findIndex((segment) => /[*?]/.test(segment));
    const literal = (wildcard === -1 ? folders : folders.slice(0, wildcard)).join("/");
    return literal !== "" && p.endsWith("/**") && matchesGlob(`${literal}/x`, p);
  });
  if (covering) problems.push(`lies inside the protected path "${covering}", so it never takes effect`);
  return problems;
}

/** Every changed path that the Agent was not allowed to change, sorted, with why. */
export function checkChangedPaths(input: {
  changed: readonly string[];
  writes: readonly string[];
  identity: WorkItemIdentity;
  protectedPaths: readonly string[];
}): PathViolation[] {
  const writes = resolveWrites(input.writes, input.identity);
  const violations: PathViolation[] = [];
  for (const path of [...new Set(input.changed)].sort()) {
    if (!isCanonical(path)) violations.push({ path, reason: "not-canonical" });
    else if (input.protectedPaths.some((glob) => matchesGlob(path, glob))) violations.push({ path, reason: "protected" });
    else if (isAgentConfiguration(path)) violations.push({ path, reason: "agent-configuration" });
    else if (!writes.some((glob) => matchesGlob(path, glob))) violations.push({ path, reason: "outside-writes" });
  }
  return violations;
}

/** The output of `git diff --cached --raw -z`: every path it names, both of a rename or copy. */
export function changedFilesOfRawDiff(raw: string): ChangedFile[] {
  const fields = raw.split("\0");
  const files: ChangedFile[] = [];
  let i = 0;
  while (i < fields.length) {
    const header = fields[i]!;
    if (header === "") {
      i += 1;
      continue;
    }
    const match = header.match(/^:(\d{6}) (\d{6}) [0-9a-f]+ [0-9a-f]+ ([A-Z])\d*$/);
    if (!match) throw new Error(`not a line of git diff --raw -z: ${JSON.stringify(header)}`);
    const [, from, to, status] = match as unknown as [string, string, string, string];
    const paths = status === "R" || status === "C" ? 2 : 1;
    const named = fields.slice(i + 1, i + 1 + paths);
    if (named.length < paths || named.some((path) => path === "")) throw new Error(`git diff --raw -z ends inside the entry ${JSON.stringify(header)}`);
    if (paths === 2) files.push({ path: named[0]!, mode: status === "R" ? "000000" : from }, { path: named[1]!, mode: to });
    else files.push({ path: named[0]!, mode: to });
    i += 1 + paths;
  }
  return files;
}

/** The changed paths that do not end as a regular file or a deletion: a symbolic link, a submodule. */
export function notRegularFiles(files: readonly ChangedFile[]): PathViolation[] {
  return files
    .filter((file) => !REGULAR_OR_DELETED.has(file.mode))
    .map((file) => ({ path: file.path, reason: "not-a-regular-file" as const }))
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}

/** The agent configuration in a checkout, sorted; the adapter refuses to start when any. */
export function agentConfigurationInCheckout(paths: readonly string[]): string[] {
  return paths.filter(isAgentConfiguration).sort();
}

/** `*` and `?` match within one segment; `**` as a whole segment matches any number of them. */
export function matchesGlob(path: string, glob: string): boolean {
  if (!isSupportedGlob(glob)) throw new Error(`"${glob}" ${UNSUPPORTED_SYNTAX}`);
  const segments = glob.split("/");
  let source = "";
  segments.forEach((segment, i) => {
    const last = i === segments.length - 1;
    if (segment === "**") {
      source += last ? ".+" : "(?:[^/]+/)*";
      return;
    }
    for (const char of segment) {
      source += char === "*" ? "[^/]*" : char === "?" ? "[^/]" : char.replace(/[.+^${}()|[\]\\]/g, "\\$&");
    }
    if (!last) source += "/";
  });
  return new RegExp(`^${source}$`).test(path);
}

/** Relative, `/`-separated, no `.` or `..` segment, no empty segment, no quoting or control character. */
function isCanonical(path: string): boolean {
  if (path === "" || /["\\\u0000-\u001f]/.test(path)) return false;
  return path.split("/").every((segment) => segment !== "" && segment !== "." && segment !== "..");
}

function isSupportedGlob(glob: string): boolean {
  if (/[[\]{}!\\<>]/.test(glob) || glob === "" || glob.startsWith("/")) return false;
  return glob.split("/").every((segment) => segment !== "" && (segment === "**" || !segment.includes("**")));
}

function isPlaceholder(name: string): name is Placeholder {
  return (PLACEHOLDERS as readonly string[]).includes(name);
}
