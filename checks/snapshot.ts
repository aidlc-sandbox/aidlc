// What every check reads and returns. The executor (run.ts) builds the snapshot from disk;
// cores never touch the file system. Tests load hand-written fixture files as text.

export type FileEntry = { path: string; text: string };

export type Finding = { path: string; rule: string; message: string };

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
