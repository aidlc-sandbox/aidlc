// What `deploy-tools.ts install` decides before and after each download: which pinned tools it
// installs, on which host, and whether an archive is the one pinned. The pins themselves are the
// executor's (product/scripts/deploy-tools.ts), the one file a company that mirrors the tools edits.

/** A tool's release archive and its published SHA-256; the binary in it has the tool's name. */
export type Pin = { url: string; sha256: string };

/** The tools to install: those named, or every pinned tool when none is. Throws before any download. */
export function toolsToInstall(pins: Readonly<Record<string, Pin>>, names: readonly string[], host: { platform: string; arch: string }): Array<{ name: string } & Pin> {
  const unknown = names.filter((n) => !Object.hasOwn(pins, n));
  if (unknown.length > 0) throw new Error(`no pin for ${unknown.join(", ")}: the tools are ${Object.keys(pins).join(", ")}`);
  if (host.platform !== "linux" || host.arch !== "x64") throw new Error(`the pins are for Linux on x64, not ${host.platform} on ${host.arch}`);
  return (names.length > 0 ? names : Object.keys(pins)).map((name) => ({ name, ...pins[name]! }));
}

/** Why a downloaded archive is not the pinned one, from its SHA-256; null when it is. */
export function archiveProblem(tool: { name: string } & Pin, sha256: string): string | null {
  return sha256 === tool.sha256 ? null : `${tool.name}: the archive's SHA-256 is ${sha256}, not the pinned ${tool.sha256}`;
}
