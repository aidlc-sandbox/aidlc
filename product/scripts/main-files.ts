// Executor helper: `main` of a Run's repository as the cores read it (core/run-snapshot.ts), with
// a token that can read the repository. Used by the evaluation, the scope dispatch, the Jira
// mirror, the run report and the Retrospective's `read`.

import { filesToRead, type MainFiles } from "./core/run-snapshot.ts";
import { call, github } from "./github.ts";

/** How many blobs are read at once. */
const BLOB_BATCH = 20;

/**
 * `main` of a repository: its commit, its files with their blob SHAs, and the texts `pick` names
 * (by default those of a Delivery repository the cores read); null while the repository has no
 * `main` yet, as just after provisioning created it, or when the token cannot see it.
 */
export async function readMain(token: string, repository: string, pick: (paths: readonly string[]) => string[] = filesToRead): Promise<{ sha: string; files: MainFiles } | null> {
  const ref = await github(token, "GET", `/repos/${repository}/git/ref/heads/main`);
  if (ref.status === 404 || ref.status === 409) return null;
  if (ref.status !== 200) throw new Error(`GET the main branch of ${repository} answered ${ref.status}`);
  const sha = (ref.body as { object: { sha: string } }).object.sha;
  const tree = (await call(token, "GET", `/repos/${repository}/git/trees/${sha}?recursive=1`)) as { truncated: boolean; tree: Array<{ path: string; type: string; sha: string }> };
  if (tree.truncated) throw new Error(`the tree of main of ${repository} is too large to read in one call`);
  const blobs = tree.tree.filter((entry) => entry.type === "blob").map((entry) => ({ path: entry.path, sha: entry.sha }));
  const wanted = pick(blobs.map((b) => b.path));
  // In batches: GitHub refuses more than 100 concurrent requests as a secondary rate limit, and
  // the run report and the Retrospective read the same repositories with the same App at once.
  const texts: Array<readonly [string, string]> = [];
  for (let start = 0; start < wanted.length; start += BLOB_BATCH) {
    texts.push(
      ...(await Promise.all(
        wanted.slice(start, start + BLOB_BATCH).map(async (path) => {
          const blob = (await call(token, "GET", `/repos/${repository}/git/blobs/${blobs.find((b) => b.path === path)!.sha}`)) as { content: string; encoding: string };
          return [path, Buffer.from(blob.content, blob.encoding === "base64" ? "base64" : "utf8").toString("utf8")] as const;
        }),
      )),
    );
  }
  return { sha, files: { tree: blobs, texts: Object.fromEntries(texts) } };
}

/** The text of one file on `main`; null when it is absent. */
export async function textOnMain(token: string, repository: string, path: string): Promise<string | null> {
  const answer = await github(token, "GET", `/repos/${repository}/contents/${path}?ref=main`);
  if (answer.status === 404) return null;
  if (answer.status !== 200) throw new Error(`GET ${path} on main of ${repository} answered ${answer.status}`);
  const file = answer.body as { content?: string; encoding?: string };
  return file.content ? Buffer.from(file.content, file.encoding === "base64" ? "base64" : "utf8").toString("utf8") : null;
}
