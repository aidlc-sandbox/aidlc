// What cites an amended Artifact (ADR-0016; spec user story 87): the approved Artifacts and the
// open pull requests of the Run that cite it, listed in the Amendment's body so that its owners
// can judge the reach of the change. They are listed, never redone: an open pull request that
// cites it waits for its reviewer.
//
// - An approved Artifact cites another when its front matter names it: a value equal to the
//   identifier, or a Contract operation `<target>#<operationId>` of the Target whose Contract it
//   is. The `id` of the Artifact itself is not a citation, and neither are the amended
//   Artifact's own files. The manifest is read the same way.
// - Nothing cites a design proposal by its identifier, which is its epic's: the stories of the
//   epic cite the epic. Its approved citers are none, and the open pull requests that cite it are
//   the Code of the epic's stories on an app.
// - An open pull request cites the Artifact when its title or body names it as a whole word, or
//   when it is the Code of a story that cites it.

import type { Gap, PullRequestRef } from "./gaps.ts";
import { sameRef } from "./gaps.ts";

export type CitableArtifact = { path: string; frontMatter: unknown };

export type OpenPullRequest = PullRequestRef & { title: string; body: string; headRef: string; url: string };

/** Whether a path is one of the amended Artifact's own files. */
export function isOwnFile(gap: Gap, path: string, code: string): boolean {
  switch (gap.stage) {
    case "planning":
      return gap.artifact === `${code}-PLAN` ? path === "docs/plan.md" : path.startsWith(`docs/epics/${gap.artifact}-`);
    case "architecture":
      return path.startsWith(`docs/adr/${gap.artifact}-`) || path.startsWith(`docs/contracts/${gap.artifact}/`);
    case "stories":
      return path.startsWith(`docs/stories/${gap.artifact}-`);
    case "design":
      return path.startsWith(`docs/designs/${gap.artifact}/`);
  }
}

/** Every string of a front matter, but the Artifact's own `id`. */
function stringsOf(value: unknown, top = true): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap((v) => stringsOf(v, false));
  if (typeof value === "object" && value !== null) {
    return Object.entries(value).flatMap(([key, v]) => (top && key === "id" ? [] : stringsOf(v, false)));
  }
  return [];
}

function names(value: string, artifact: string): boolean {
  return value === artifact || value.startsWith(`${artifact}#`);
}

/** The approved Artifacts that cite the amended one, by path. */
export function citingArtifacts(gap: Gap, artifacts: readonly CitableArtifact[], code: string): CitableArtifact[] {
  if (gap.stage === "design") return [];
  return artifacts.filter((a) => !isOwnFile(gap, a.path, code) && stringsOf(a.frontMatter).some((s) => names(s, gap.artifact)));
}

/** The identifier as a whole word: not inside a longer identifier. */
function mentions(text: string, artifact: string): boolean {
  const escaped = artifact.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![A-Za-z0-9-])${escaped}(?![A-Za-z0-9-])`).test(text);
}

/**
 * The open pull requests that cite the amended Artifact, but those it answers and the
 * Amendment's own. `stories` are the approved stories that cite it; `apps` the repositories of
 * the Run's app Targets.
 */
export function citingPullRequests(
  gap: Gap,
  pulls: readonly OpenPullRequest[],
  context: { stories: readonly string[]; apps: readonly string[]; exclude: readonly PullRequestRef[] },
): OpenPullRequest[] {
  return pulls.filter((p) => {
    if (context.exclude.some((ref) => sameRef(ref, p))) return false;
    const story = p.headRef.match(/^aidlc\/code\/([A-Z][A-Z0-9]*-E\d{2}-S\d{2})$/)?.[1];
    if (gap.stage === "design") return story !== undefined && story.startsWith(`${gap.artifact}-`) && context.apps.includes(p.repository);
    if (story !== undefined && context.stories.includes(story)) return true;
    return mentions(`${p.title}\n${p.body}`, gap.artifact);
  });
}
