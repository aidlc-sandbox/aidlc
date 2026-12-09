// What the Agent hands to gh-aw's safe outputs (ADR-0013): the title, the body and a Revision's
// reply, composed from its body and reply files as the Claude Code adapter's `publish` job
// composes them. The agent job writes the frame, everything known before the Agent runs, to the
// view as `input/publish.json`; the Agent runs the executor, product/scripts/gh-aw-publish.ts,
// and passes what it prints to the safe-output tools unchanged.
//
// Two differences from the Claude Code adapter, both in product/runtime-mapping.md:
// - no commit exists yet, so links point at the Work item's branch and the footers name none;
// - gh-aw removes HTML comments from what it publishes, outside code. The adapter's markers
//   (`<!-- aidlc:revision n -->`, `<!-- aidlc:answers ... -->`) are therefore written as inline
//   code, which it keeps and which every reader of a marker still finds.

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
};

/** Every `<!-- aidlc:... -->` outside code as inline code, which gh-aw's sanitizer keeps. */
export function visibleMarkers(text: string): string {
  let fence: string | null = null;
  return text
    .split("\n")
    .map((line) => {
      const marker = line.trim().match(/^(`{3,}|~{3,})/)?.[1];
      if (fence === null && marker) fence = marker;
      else if (fence !== null) {
        if (marker && marker.charAt(0) === fence.charAt(0) && marker.length >= fence.length && line.trim() === marker) fence = null;
      } else return line.replace(/(`*)(<!-- aidlc:[^`\n]*?-->)(`*)/g, (_whole, _open: string, comment: string) => `\`${comment}\``);
      return line;
    })
    .join("\n");
}

export function ghAwTitle(frame: GhAwFrame, bodyFile: string): string {
  return readAgentBody(bodyFile).title ?? frame.title;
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
  return visibleMarkers(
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
  return visibleMarkers(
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

