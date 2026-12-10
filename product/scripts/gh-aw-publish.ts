// Executor of the gh-aw adapter's publication (core: core/gh-aw-publication.ts), run by the Agent
// from its working tree, inside gh-aw's sandbox, once its Skill's self-check passes:
//   gh-aw-publish.ts commit | title | body | reply
// `commit` puts the Agent's change on the Work item's branch as one commit by the agent App:
// gh-aw's tools publish commits only, and the Agent never runs git. The others print the pull
// request's title, its body or a Revision's reply, for the safe-output tools.
// It reads `work.json` and `publish.json` from the view's input folder, the body and reply files
// from its output folder, and the changed paths from git in the working directory.

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { viewPaths, type Work } from "./core/agent-work.ts";
import { GH_AW_VIEW } from "./core/gh-aw-workflow.ts";
import { ghAwBody, ghAwCommit, ghAwReply, ghAwTitle, type GhAwFrame } from "./core/gh-aw-publication.ts";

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

/** Where the Agent started: HEAD before its first commit, which holds the Contract copies in line for Code. */
const START = "refs/aidlc/start";
const tree = work.folders.working_tree;

function git(args: string[], options: { input?: string; env?: NodeJS.ProcessEnv } = {}): string {
  return execFileSync("git", args, { cwd: tree, encoding: "utf8", ...options });
}

/** The commit the Agent started at, once `commit` has recorded it. */
function start(): string | null {
  try {
    return git(["rev-parse", "--verify", "--quiet", `${START}^{commit}`]).trim();
  } catch {
    return null;
  }
}

/** The paths the Agent changed since it started, committed or not. */
function changed(): string[] {
  const list = (args: string[]) => git(args).split("\0").filter((p) => p !== "");
  return [...new Set([...list(["diff", "--name-only", "-z", "--no-renames", start() ?? "HEAD"]), ...list(["ls-files", "--others", "--exclude-standard", "-z"])])].sort();
}

/** The Agent's change as a commit on the Work item's branch, which gh-aw's tools then carry out. */
function commit(): void {
  if (start() === null) git(["update-ref", START, "HEAD"]);
  // The working tree is at `main`, or detached at the head of the pull request a Revision revises.
  git(["checkout", "--quiet", "-B", frame.branch]);
  git(["add", "--all"]);
  const staged = git(["diff", "--cached", "--name-only", "-z", "--no-renames"]).split("\0").filter((p) => p !== "").length;
  const count = (range: string) => Number(git(["rev-list", "--count", range]).trim());
  // A Revision's checkout need not hold `main`, and the plan does not ask a Revision how far ahead it started.
  const ahead = frame.revision ? 0 : count(`refs/remotes/origin/main..${START}`);
  const plan = ghAwCommit(frame, staged > 0 ? file(paths.pullRequestBody, "the body file") : "", { staged, ahead, committed: count(`${START}..HEAD`) });
  if (plan.commit) git(["commit", "--no-verify", "--quiet", ...(plan.amend ? ["--amend"] : []), "-F", "-"], { input: plan.message, env: { ...process.env, ...plan.env } });
  process.stdout.write(`${plan.say}\n`);
  if (!plan.commit && !plan.publishes) process.exit(1);
}

const command = process.argv[2];
if (command === "commit") commit();
else if (command === "title") process.stdout.write(`${ghAwTitle(frame, file(paths.pullRequestBody, "the body file"))}\n`);
else if (command === "body") process.stdout.write(ghAwBody(frame, file(paths.pullRequestBody, "the body file"), changed()));
else if (command === "reply") process.stdout.write(ghAwReply(frame, file(paths.revisionReply, "the reply file"), changed()));
else {
  process.stderr.write("usage: gh-aw-publish.ts commit | title | body | reply\n");
  process.exit(2);
}
