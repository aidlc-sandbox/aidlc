// Executor helper: `main` of a Run's repository as the cores read it (core/run-snapshot.ts), with
// a token that can read the repository. Used by the evaluation and by the scope dispatch.

import { filesToRead, type MainFiles } from "./core/run-snapshot.ts";
import { call, github } from "./github.ts";

/**
 * `main` of a repository: its commit, its files with their blob SHAs, and the texts `filesToRead`
 * names; null while the repository has no `main` yet, as just after provisioning created it, or
 * when the token cannot see it.
 */
export async function readMain(token: string, repository: string): Promise<{ sha: string; files: MainFiles } | null> {
  const ref = await github(token, "GET", `/repos/${repository}/git/ref/heads/main`);
  if (ref.status === 404 || ref.status === 409) return null;
  if (ref.status !== 200) throw new Error(`GET the main branch of ${repository} answered ${ref.status}`);
  const sha = (ref.body as { object: { sha: string } }).object.sha;
  const tree = (await call(token, "GET", `/repos/${repository}/git/trees/${sha}?recursive=1`)) as { truncated: boolean; tree: Array<{ path: string; type: string; sha: string }> };
  if (tree.truncated) throw new Error(`the tree of main of ${repository} is too large to read in one call`);
  const blobs = tree.tree.filter((entry) => entry.type === "blob").map((entry) => ({ path: entry.path, sha: entry.sha }));
  const wanted = filesToRead(blobs.map((b) => b.path));
  const texts = await Promise.all(
    wanted.map(async (path) => {
      const blob = (await call(token, "GET", `/repos/${repository}/git/blobs/${blobs.find((b) => b.path === path)!.sha}`)) as { content: string; encoding: string };
      return [path, Buffer.from(blob.content, blob.encoding === "base64" ? "base64" : "utf8").toString("utf8")] as const;
    }),
  );
  return { sha, files: { tree: blobs, texts: Object.fromEntries(texts) } };
}
