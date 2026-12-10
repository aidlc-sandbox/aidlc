// What the Agent hands to gh-aw's safe outputs (ADR-0013): the title, the body and a Revision's
// reply, composed from its body and reply files as the Claude Code adapter's `publish` job
// composes them. The agent job writes the frame, everything known before the Agent runs, to the
// view as `input/publish.json`; the Agent runs the executor, product/scripts/gh-aw-publish.ts,
// and passes what it prints to the safe-output tools unchanged.
//
// gh-aw publishes commits, never a working tree: its tools build the bundle from the commits of a
// local branch and refuse a change that is not committed (seen on 2026-12-09, ticket 73). So the
// Agent, which never runs git, runs the executor's `commit` first: it puts the change on the Work
// item's branch as one commit by the agent App, with the message the Claude Code adapter writes.
//
// Three differences from the Claude Code adapter, each a row of product/runtime-mapping.md:
// - the body is printed before gh-aw pushes, and gh-aw may write the commit again when it
//   pushes, so links point at the Work item's branch and the footers name no commit;
// - gh-aw removes HTML comments from what it publishes, outside code. The adapter's markers
//   (`<!-- aidlc:revision n -->`, `<!-- aidlc:answers ... -->`) are therefore written as inline
//   code, which it keeps and which every reader of a marker still finds.
// - gh-aw writes a comment and a rewritten body again from what it parsed, and reads `<code>`
//   inside `<sub>` as text. The footers carry code spans instead.

import { readAgentBody, pullRequestBody, resolveLinks, type AmendmentReach, type HeadLine, type LinkTarget } from "./pull-request-body.ts";
import { ownersOfPaths, type Ownership } from "./ownership.ts";
import { readGaps } from "./gaps.ts";
import { readAgentReply, revisionReply, type AnsweredAmendment, type AnsweredReview } from "./revision.ts";

/** `input/publish.json`: what the agent job knows before the Agent runs. */
export type GhAwFrame = {
  server: string;
  repository: string;
  /** The Work item's branch: links resolve there until a commit exists. */
  branch: string;
  productSha: string;
  /** The Bounded context code, for the Gap headings. */
  code: string;
  /** The title when the body file has none. */
  title: string;
  head: Omit<HeadLine, "owners">;
  ownership: Ownership;
  /** The Agent record, as known before the run. */
  record: string;
  /** An Amendment's reach, and its Artifact's files: they name its owners when it changes nothing. */
  amendment: { reach: AmendmentReach; files: string[] } | null;
  revision: {
    number: number;
    limit: number;
    pullRequest: number;
    /** The pull request's paths when it was read. */
    paths: string[];
    reviews: AnsweredReview[];
    amendments: Array<Pick<AnsweredAmendment, "ref" | "repository" | "number" | "url" | "artifact">>;
  } | null;
  /** The commit of the Agent's change, as the Claude Code adapter's `publish` job writes it. */
  commit: {
    /** The agent App, as git names a bot. */
    author: { name: string; email: string };
    /** A Revision's commit is dated when its reviews were read; null for a proposal. */
    date: string | null;
    /** Code: the whole message, which names the story or the Contract. Null otherwise: the title, then `rest`. */
    message: string | null;
    rest: string;
  };
};

/** What the executor's `commit` found in the working tree. */
export type GhAwTreeState = {
  /** The paths staged against HEAD, the Agent's change. */
  staged: number;
  /** The commits the Agent started with beyond `main`: the Contract copies in line, for Code. */
  ahead: number;
  /** The commits made since the Agent started: an earlier run of `commit`. */
  committed: number;
};

/** What `commit` does: the commit to make and what to tell the Agent, or why there is none. */
export type GhAwCommitPlan =
  /** `amend`: the Agent's commit exists and takes the new changes, so the branch keeps one commit. */
  | { commit: true; amend: boolean; message: string; env: Record<string, string>; say: string }
  | { commit: false; publishes: boolean; say: string };

/** Each line outside a code fence, rewritten. */
function outsideFences(text: string, rewrite: (line: string) => string): string {
  let fence: string | null = null;
  return text
    .split("\n")
    .map((line) => {
      const marker = line.trim().match(/^(`{3,}|~{3,})/)?.[1];
      if (fence === null && marker) fence = marker;
      else if (fence !== null) {
        if (marker && marker.charAt(0) === fence.charAt(0) && marker.length >= fence.length && line.trim() === marker) fence = null;
      } else return rewrite(line);
      return line;
    })
    .join("\n");
}

/** Every `<!-- aidlc:... -->` outside code as inline code, which gh-aw's sanitizer keeps. */
export function visibleMarkers(text: string): string {
  return outsideFences(text, (line) => line.replace(/(`*)(<!-- aidlc:[^`\n]*?-->)(`*)/g, (_whole, _open: string, comment: string) => `\`${comment}\``));
}

/**
 * `<code>` inside a `<sub>` line as a code span. gh-aw writes a comment and a rewritten body
 * again from what it parsed, and inside `<sub>` it reads `<code>` as text and a code span as code
 * (seen on 2026-12-10, ticket 73: the footers showed `&lt;code&gt;`).
 */
export function subscriptCode(text: string): string {
  return outsideFences(text, (line) => (line.startsWith("<sub>") ? line.replace(/<code>([^<`]*)<\/code>/g, (_whole, code: string) => `\`${code}\``) : line));
}

/** The adapter's text as gh-aw publishes it unchanged. */
function forGhAw(text: string): string {
  return subscriptCode(visibleMarkers(text));
}

export function ghAwTitle(frame: GhAwFrame, bodyFile: string): string {
  return readAgentBody(bodyFile).title ?? frame.title;
}

/** The Agent's change as one commit on the Work item's branch, by the agent App. */
export function ghAwCommit(frame: GhAwFrame, bodyFile: string, tree: GhAwTreeState): GhAwCommitPlan {
  const { author, date } = frame.commit;
  if (tree.staged === 0) {
    if (tree.committed > 0) return { commit: false, publishes: true, say: `Nothing new: your change is already committed on ${frame.branch}.` };
    if (frame.revision) return { commit: false, publishes: true, say: "Nothing changed, so there is no commit: skip `push_to_pull_request_branch`, then update the body and post your reply." };
    // Code for a changed Contract: the Contract copies in line are the change.
    if (tree.ahead > 0) return { commit: false, publishes: true, say: `Nothing of yours changed. ${frame.branch} holds the Contract copies in line: call \`create_pull_request\`.` };
    return { commit: false, publishes: false, say: "Nothing changed, and gh-aw opens no pull request without a change: publish nothing, and call `report_incomplete` with that reason." };
  }
  const files = `${tree.staged} file${tree.staged === 1 ? "" : "s"}`;
  return {
    commit: true,
    amend: tree.committed > 0,
    message: frame.commit.message ?? `${ghAwTitle(frame, bodyFile)}\n\n${frame.commit.rest}`,
    env: {
      GIT_AUTHOR_NAME: author.name,
      GIT_AUTHOR_EMAIL: author.email,
      GIT_COMMITTER_NAME: author.name,
      GIT_COMMITTER_EMAIL: author.email,
      ...(date ? { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } : {}),
    },
    say: tree.committed > 0 ? `Added ${files} to your commit on ${frame.branch}.` : `Committed ${files} on ${frame.branch}.`,
  };
}

function linksOf(frame: GhAwFrame): LinkTarget {
  return { server: frame.server, repository: frame.repository, commit: frame.branch, pullRequest: frame.revision?.pullRequest ?? null };
}

/** The owning Roles: of every changed path, of the pull request's paths too for a Revision, of its Artifact for an Amendment that changed nothing. */
export function ghAwOwners(frame: GhAwFrame, changed: readonly string[]): string[] {
  if (frame.revision) return ownersOfPaths([...new Set([...frame.revision.paths, ...changed])], frame.ownership);
  if (frame.amendment && changed.length === 0) return ownersOfPaths(frame.amendment.files, frame.ownership);
  return ownersOfPaths(changed, frame.ownership);
}

/** The body, as the Claude Code adapter writes it, without a commit. */
export function ghAwBody(frame: GhAwFrame, bodyFile: string, changed: readonly string[]): string {
  const agentBody = readAgentBody(bodyFile);
  return forGhAw(
    pullRequestBody({
      head: { ...frame.head, owners: ghAwOwners(frame, changed) },
      agentBody,
      record: frame.record,
      footer: { branch: frame.branch, commit: null, productSha: frame.productSha },
      links: linksOf(frame),
      unreadableGaps: readGaps(agentBody.text, frame.code).unreadable,
      ...(frame.amendment ? { amendment: frame.amendment.reach } : {}),
    }),
  );
}

/** A Revision's reply, with its marker, without a commit. */
export function ghAwReply(frame: GhAwFrame, replyFile: string, changed: readonly string[]): string {
  const revision = frame.revision;
  if (!revision) throw new Error("this execution is a proposal: there is no reply");
  const links = linksOf(frame);
  return forGhAw(
    revisionReply({
      number: revision.number,
      limit: revision.limit,
      reviews: revision.reviews,
      amendments: revision.amendments,
      reply: readAgentReply(replyFile),
      owners: ghAwOwners(frame, changed),
      commit: null,
      productSha: frame.productSha,
      record: frame.record,
      links: (text) => resolveLinks(text, links),
    }),
  );
}

