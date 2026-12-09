// Executor of the gh-aw adapter's publication (core: core/gh-aw-publication.ts), run by the Agent
// from its working tree, inside gh-aw's sandbox, once its Skill's self-check passes:
//   gh-aw-publish.ts title | body | reply
// prints the pull request's title, its body or a Revision's reply, for the safe-output tools.
// It reads `work.json` and `publish.json` from the view's input folder, the body and reply files
// from its output folder, and the changed paths from git in the working directory.

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { viewPaths, type Work } from "./core/agent-work.ts";
import { GH_AW_VIEW } from "./core/gh-aw-workflow.ts";
import { ghAwBody, ghAwReply, ghAwTitle, type GhAwFrame } from "./core/gh-aw-publication.ts";

const paths = viewPaths(GH_AW_VIEW);
const work = JSON.parse(readFileSync(paths.workFile, "utf8")) as Work;
const frame = JSON.parse(readFileSync(paths.publishFile, "utf8")) as GhAwFrame;

function file(path: string, what: string): string {
  if (!existsSync(path)) {
    process.stderr.write(`gh-aw-publish: write ${what} ${path} first\n`);
    process.exit(1);
  }
  return readFileSync(path, "utf8");
}

/** The paths the Agent changed: against HEAD, which holds the Contract copies in line for Code. */
function changed(): string[] {
  const git = (args: string[]) => execFileSync("git", args, { cwd: work.folders.working_tree, encoding: "utf8" }).split("\0").filter((p) => p !== "");
  return [...new Set([...git(["diff", "--name-only", "-z", "--no-renames", "HEAD"]), ...git(["ls-files", "--others", "--exclude-standard", "-z"])])].sort();
}

const command = process.argv[2];
if (command === "title") process.stdout.write(`${ghAwTitle(frame, file(paths.pullRequestBody, "the body file"))}\n`);
else if (command === "body") process.stdout.write(ghAwBody(frame, file(paths.pullRequestBody, "the body file"), changed()));
else if (command === "reply") process.stdout.write(ghAwReply(frame, file(paths.revisionReply, "the reply file"), changed()));
else {
  process.stderr.write("usage: gh-aw-publish.ts title | body | reply\n");
  process.exit(2);
}
