// "Next work" (ADR-0011, amended by ADR-0016; spec, "Orchestration"): the pure function at the
// heart of orchestration. The workflow keeps no state of its own. An event only wakes an
// evaluation, which reads a snapshot of the Run's repositories and calls this function; it
// returns every Work item that can start and has not started, the stopped Work items, and
// whether the Run is over. No GitHub call happens here.
//
// How it reads the state:
// - A Work item has started when its branch exists or its Artifact is on `main`: the manifest
//   for Architecture, a story of the epic for Stories, the design proposal for Design. Code of a
//   story is on `main` when a pull request from its branch was merged, since a merged branch may
//   be deleted.
// - A Work item branch is open while its pull request is open, or while the branch exists and the
//   Work item has not ended. A pull request merged into `main` ends it; one merged into another
//   base passed no Gate and ends nothing, so its story's code is not on `main`. A closed one ends only an Amendment
//   or a Code Work item for a changed Contract, whose next claim takes the next number. Any other
//   branch that exists with no open pull request is a claim: made again after "close, delete the
//   branch and dispatch", or kept after a close. It is open, and stopped until a person acts.
//   A Target's queue is busy while any `aidlc/code/*` branch is open there.
// - An Amendment is open the same way; the Artifacts under it are `<stage>/<id>` from its branch.
//   What depends on what:
//   - Architecture on every planning Artifact;
//   - Stories on their epic, the Plan and every architecture Artifact;
//   - Design on its epic, the Plan, its stories and every architecture Artifact;
//   - Code of a story on the story, its epic, the Plan, the decisions it cites, the Contracts its
//     Target holds and, for an app, the epic's Design;
//   - Code for a changed Contract on that Contract;
//   - a Revision after an Amendment on every Artifact its pull request reports a Gap on.
//   An Amendment depends on nothing but its own Artifact.
// - A Gap starts an Amendment only when its Artifact is on `main`: an Artifact still under review
//   is corrected by its own Revision. A Gap stays answered once an Amendment of its Artifact lists
//   its pull request, whether that Amendment was merged or closed. Gaps and the pull requests an
//   Amendment answers come parsed from the bodies, by the executor (gaps.ts).
// - A Revision started by a merged Amendment claims nothing. Its job checks again that the pull
//   request's last commit is still older than the merge, since evaluations can find it twice,
//   and always commits. A stopped pull request gets none: a failed Revision would otherwise start
//   again at every evaluation.
// - The Run scope holds back Design and Code of an epic left out, as it does Stories.
// - The "Work item stopped" comment is recognised by `WORK_ITEM_STOPPED_MARKER`
//   (work-item-stopped.ts, which writes it).
// - "Nothing is open" counts every open pull request and claim on an `aidlc/` branch, so a pull
//   request of the Run scope keeps the Run going.

import { sameRef, type Gap, type PullRequestRef } from "./gaps.ts";
import { parseIdentifier } from "./identifiers.ts";
import { revisionsMade } from "./revision.ts";
import { branchOf as workItemBranch, type AmendableStage, type WorkItem } from "./work-items.ts";
import { WORK_ITEM_STOPPED_MARKER } from "./work-item-stopped.ts";

export type { AmendableStage } from "./work-items.ts";
export type { Gap, PullRequestRef } from "./gaps.ts";

export { WORK_ITEM_STOPPED_MARKER };

/** A Work item "next work" can start (work-items.ts), or a Revision, which claims nothing. */
export type NextWorkItem =
  | Exclude<WorkItem, { kind: "planning" | "amendment" }>
  /** `gaps`: the open pull requests whose Gaps on the Artifact it takes. */
  | (Extract<WorkItem, { kind: "amendment" }> & { gaps: readonly PullRequestRef[] })
  /** A Revision of an open pull request after the merge of the Amendments (numbers) it asked for. It claims nothing. */
  | { kind: "revision"; pullRequest: PullRequestRef; branch: string; amendments: readonly number[] };

/** A pull request of a Run's repository, from one of the repository's own branches. */
export type PullRequest = {
  number: number;
  headRef: string;
  /** The branch it merges into: only a merge into `main` counts. */
  baseRef: string;
  /** GitHub's state: a merged pull request is `closed` with `mergedAt`. */
  state: "open" | "closed";
  mergedAt: string | null;
  /** The committer date of its head commit. */
  lastCommitAt: string;
  reviews: ReadonlyArray<{ login: string; state: string; submittedAt: string }>;
  /** Comments outside a review, the agent App's among them. */
  comments: ReadonlyArray<{ login: string; body: string; createdAt: string }>;
  /** The Gaps its body reports. */
  gaps: readonly Gap[];
  /** An Amendment's: the pull requests whose Gaps it takes, as its body links them. */
  answers: readonly PullRequestRef[];
};

/** One story on `main`, from its front matter. */
export type Story = { id: string; tasks: ReadonlyArray<{ id: string; target: string }>; decisions: readonly string[] };

export type ManifestTarget = { id: string; kind: "service" | "app"; repository: string; consumes: readonly string[] };

export type RepositorySnapshot = {
  branches: readonly string[];
  /** Every pull request, open and closed. */
  pullRequests: readonly PullRequest[];
};

export type NextWorkSnapshot = {
  /** The Bounded context code. */
  code: string;
  revisionLimit: number;
  /** The agent App's bot login, `<slug>[bot]`. */
  appLogin: string;
  delivery: RepositorySnapshot & {
    name: string;
    /** The approved Artifacts on `main`. */
    main: {
      /** `docs/plan.md`: its epics in delivery order; null before it is approved. */
      plan: { epics: readonly string[] } | null;
      /** `docs/run.yaml`: all the Plan's epics or the named ones; none when the file is absent. */
      scope: "all" | readonly string[];
      epics: readonly string[];
      decisions: readonly string[];
      /** `docs/repositories.yaml`; null before it is approved. */
      manifest: { targets: readonly ManifestTarget[] } | null;
      /** Per providing Target: a digest of its approved Contract files. */
      contracts: Readonly<Record<string, string>>;
      stories: readonly Story[];
      /** The epics whose design proposal is approved. */
      designs: readonly string[];
    };
  };
  /** Per Target of the manifest whose repository exists. */
  targets: Readonly<Record<string, RepositorySnapshot & { main: { contracts: Readonly<Record<string, string>> } }>>;
};

export type Start = { item: NextWorkItem; repository: string; branch: string };

/**
 * A Work item whose Agent will not run again until a person acts outside the review, read from
 * state: its first job failed (a claim with no open pull request), its last Revision failed (a
 * "Work item stopped" comment newer than the last review), or it had `revision_limit` Revisions.
 */
export type Stopped = {
  repository: string;
  branch: string;
  pullRequest: number | null;
  cause: "claimed-without-pull-request" | "revision-failed" | "revision-limit";
};

export type NextWork = {
  start: Start[];
  stopped: Stopped[];
  /** Nothing can start and nothing is open: the evaluation dispatches `report`. */
  runOver: boolean;
};

const WORK_ITEM_BRANCH = /^aidlc\/(planning|architecture|stories|design|code|amend)\//;

/** The branch of a Work item (work-items.ts); a Revision's is its pull request's. */
export function branchOf(item: NextWorkItem): string {
  return item.kind === "revision" ? item.branch : workItemBranch(item);
}

/**
 * Branches whose name carries a number: a closed pull request ends their Work item, and the next
 * claim takes the next number.
 */
const NUMBERED_BRANCH = /^aidlc\/(amend|code\/[^/]+)\//;

/** Merged into `main`: the only merge that passed the Gate. */
export function mergedIntoMain(pull: Pick<PullRequest, "mergedAt" | "baseRef">): boolean {
  return pull.mergedAt !== null && pull.baseRef === "main";
}

/**
 * A Work item branch is open while its pull request is open, or while the branch exists and its
 * Work item has not ended. A pull request merged into `main` ends it; a closed one ends only a
 * numbered Work item: another branch of fixed name that exists is a claim, whether made again
 * after the close or kept since. A pull request merged into another base ends nothing.
 */
function isOpen(repository: RepositorySnapshot, branch: string): boolean {
  const pulls = repository.pullRequests.filter((p) => p.headRef === branch);
  if (pulls.some((p) => p.state === "open")) return true;
  if (!repository.branches.includes(branch) || pulls.some(mergedIntoMain)) return false;
  return !(NUMBERED_BRANCH.test(branch) && pulls.some((p) => p.mergedAt === null));
}

function isMerged(repository: RepositorySnapshot, branch: string): boolean {
  return repository.pullRequests.some((p) => p.headRef === branch && mergedIntoMain(p));
}

/** The branches `<prefix><n>` the repository has or had, with their numbers. */
function numbered(repository: RepositorySnapshot, prefix: string): Array<{ branch: string; n: number }> {
  return headsOf(repository).flatMap((branch) => {
    const n = branch.startsWith(prefix) ? branch.slice(prefix.length) : "";
    return /^\d+$/.test(n) ? [{ branch, n: Number(n) }] : [];
  });
}

/** Every branch the repository has or had a pull request from. */
function headsOf(repository: RepositorySnapshot): string[] {
  return [...new Set([...repository.branches, ...repository.pullRequests.map((p) => p.headRef)])];
}

function stoppedIn(name: string, repository: RepositorySnapshot, snapshot: NextWorkSnapshot): Stopped[] {
  return repository.branches.filter((b) => WORK_ITEM_BRANCH.test(b) && isOpen(repository, b)).flatMap((branch): Stopped[] => {
    const pull = repository.pullRequests.find((p) => p.headRef === branch && p.state === "open");
    if (!pull) return [{ repository: name, branch, pullRequest: null, cause: "claimed-without-pull-request" }];
    if (revisionsMade(pull, snapshot.appLogin) >= snapshot.revisionLimit) return [{ repository: name, branch, pullRequest: pull.number, cause: "revision-limit" }];
    const lastReview = Math.max(-Infinity, ...pull.reviews.map((r) => Date.parse(r.submittedAt)));
    const failed = pull.comments.some((c) => c.login === snapshot.appLogin && c.body.includes(WORK_ITEM_STOPPED_MARKER) && Date.parse(c.createdAt) > lastReview);
    return failed ? [{ repository: name, branch, pullRequest: pull.number, cause: "revision-failed" }] : [];
  });
}

/** The number of a story: `DEP-E01-S03` gives 3. */
function storyNumber(id: string): number {
  return Number(id.match(/-S(\d+)$/)?.[1] ?? Number.NaN);
}

/** The epic of a story: `DEP-E01-S03` gives `DEP-E01`; null for anything else. */
function epicOf(id: string): string | null {
  const identifier = parseIdentifier(id);
  return identifier?.kind === "story" ? identifier.epic : null;
}

export function nextWork(snapshot: NextWorkSnapshot): NextWork {
  const delivery = snapshot.delivery;
  const main = delivery.main;
  const manifest = main.manifest?.targets ?? [];
  // Every repository of the Run, by name: the delivery repository, then the Targets that exist.
  const repositories: Array<[string, RepositorySnapshot]> = [
    [delivery.name, delivery],
    ...manifest.flatMap((t): Array<[string, RepositorySnapshot]> => (snapshot.targets[t.id] ? [[t.repository, snapshot.targets[t.id]!]] : [])),
  ];
  // The epics the Run takes, in the Plan's order. Leaving the scope closes nothing: it only
  // keeps new work from starting.
  const scope = (main.plan?.epics ?? []).filter((epic) => main.scope === "all" || main.scope.includes(epic));
  const storiesOf = (epic: string) => main.stories.filter((s) => epicOf(s.id) === epic);
  const claimed = (item: NextWorkItem) => delivery.branches.includes(branchOf(item));

  // The Artifacts under an open Amendment, as `<stage>/<id>`.
  const amended = headsOf(delivery).flatMap((branch) => {
    const match = branch.match(/^aidlc\/amend\/([a-z]+)\/(.+)-\d+$/);
    return match && isOpen(delivery, branch) ? [`${match[1]}/${match[2]}`] : [];
  });
  const underAmendment = (depends: (artifact: string) => boolean) => amended.some(depends);
  const architectureAmended = underAmendment((a) => a.startsWith("architecture/"));

  const start: Start[] = [];
  const add = (item: NextWorkItem, repository: string) => start.push({ item, repository, branch: branchOf(item) });

  // Architecture: once the Plan is on `main`; its manifest on `main` means it is done.
  const architecture: NextWorkItem = { kind: "architecture", code: snapshot.code };
  if (main.plan && main.manifest === null && !claimed(architecture) && !underAmendment((a) => a.startsWith("planning/"))) add(architecture, delivery.name);

  // Stories of each epic in scope, once the manifest and the decisions are on `main`.
  if (main.manifest && main.decisions.length > 0) {
    for (const epic of scope) {
      const item: NextWorkItem = { kind: "stories", epic };
      const blocked = architectureAmended || underAmendment((a) => a === `planning/${epic}` || a === `planning/${snapshot.code}-PLAN`);
      if (storiesOf(epic).length === 0 && !claimed(item) && !blocked) add(item, delivery.name);
    }
  }

  // Design of each epic in scope whose stories are on `main` and name an app.
  for (const epic of scope) {
    const item: NextWorkItem = { kind: "design", epic };
    const namesAnApp = storiesOf(epic).some((s) => s.tasks.some((t) => manifest.find((m) => m.id === t.target)?.kind === "app"));
    const blocked = architectureAmended || underAmendment((a) => a === `planning/${epic}` || a === `planning/${snapshot.code}-PLAN` || a.startsWith(`stories/${epic}-`));
    if (namesAnApp && !main.designs.includes(epic) && !claimed(item) && !blocked) add(item, delivery.name);
  }

  // Code, one queue per Target: a changed Contract first, then the next story.
  for (const target of manifest) {
    const repository = snapshot.targets[target.id];
    if (!repository) continue;
    if (headsOf(repository).some((b) => b.startsWith("aidlc/code/") && isOpen(repository, b))) continue;
    const contracts = [target.id, ...target.consumes];
    const changed = contracts.find((c) => main.contracts[c] !== undefined && main.contracts[c] !== repository.main.contracts[c]);
    if (changed !== undefined) {
      const earlier = numbered(repository, `aidlc/code/${target.id}/${changed}-`);
      if (!underAmendment((a) => a === `architecture/${changed}`)) {
        add({ kind: "contract-code", target: target.id, contract: changed, n: Math.max(0, ...earlier.map((e) => e.n)) + 1 }, target.repository);
      }
      continue;
    }
    const story = nextStory(target, repository);
    if (!story) continue;
    const epic = epicOf(story.id)!;
    const depends = [
      `stories/${story.id}`,
      `planning/${epic}`,
      `planning/${snapshot.code}-PLAN`,
      ...story.decisions.map((d) => `architecture/${d}`),
      ...contracts.map((c) => `architecture/${c}`),
      ...(target.kind === "app" ? [`design/${epic}`] : []),
    ];
    if (!underAmendment((a) => depends.includes(a))) add({ kind: "code", story: story.id, target: target.id }, target.repository);
  }

  // Amendments: one per Artifact with open Gaps that no Amendment answers, none while one is open.
  const gapsByArtifact = new Map<string, { gap: Gap; from: PullRequestRef[] }>();
  for (const [name, repository] of repositories) {
    for (const pull of repository.pullRequests.filter((p) => p.state === "open")) {
      for (const gap of pull.gaps) {
        const key = `${gap.stage}/${gap.artifact}`;
        const entry = gapsByArtifact.get(key) ?? { gap, from: [] };
        entry.from.push({ repository: name, number: pull.number });
        gapsByArtifact.set(key, entry);
      }
    }
  }
  for (const [key, { gap, from }] of gapsByArtifact) {
    if (amended.includes(key) || !onMain(gap)) continue;
    const earlier = numbered(delivery, `aidlc/amend/${key}-`);
    const answered = delivery.pullRequests.filter((p) => earlier.some((a) => a.branch === p.headRef)).flatMap((p) => p.answers);
    const gaps = from.filter((ref) => !answered.some((a) => sameRef(a, ref)));
    if (gaps.length > 0) add({ kind: "amendment", stage: gap.stage, artifact: gap.artifact, n: Math.max(0, ...earlier.map((a) => a.n)) + 1, gaps }, delivery.name);
  }

  const stopped = repositories.flatMap(([name, repository]) => stoppedIn(name, repository, snapshot));

  // Revisions after merged Amendments, of open pull requests that are not stopped and wait for
  // no other Amendment they asked for.
  const mergedAmendments = delivery.pullRequests.filter((p) => p.headRef.startsWith("aidlc/amend/") && mergedIntoMain(p));
  for (const [name, repository] of repositories) {
    for (const pull of repository.pullRequests.filter((p) => p.state === "open")) {
      if (stopped.some((s) => s.repository === name && s.pullRequest === pull.number)) continue;
      if (underAmendment((a) => pull.gaps.some((g) => a === `${g.stage}/${g.artifact}`))) continue;
      const amendments = mergedAmendments
        .filter((a) => a.answers.some((r) => sameRef(r, { repository: name, number: pull.number })) && Date.parse(pull.lastCommitAt) < Date.parse(a.mergedAt!))
        .map((a) => a.number);
      if (amendments.length > 0) add({ kind: "revision", pullRequest: { repository: name, number: pull.number }, branch: pull.headRef, amendments }, name);
    }
  }

  /** Whether the Artifact a Gap names is approved. */
  function onMain(gap: Gap): boolean {
    switch (gap.stage) {
      case "planning":
        return gap.artifact === `${snapshot.code}-PLAN` ? main.plan !== null : main.epics.includes(gap.artifact);
      case "architecture":
        return main.decisions.includes(gap.artifact) || main.contracts[gap.artifact] !== undefined;
      case "stories":
        return main.stories.some((s) => s.id === gap.artifact);
      case "design":
        return main.designs.includes(gap.artifact);
    }
  }

  const open = repositories.some(([, repository]) => headsOf(repository).some((b) => b.startsWith("aidlc/") && isOpen(repository, b)));
  return { start, stopped, runOver: start.length === 0 && !open };

  /** The story whose code starts next on the Target; null when its queue waits or is done. */
  function nextStory(target: ManifestTarget, repository: RepositorySnapshot): Story | null {
    for (const epic of scope) {
      const stories = storiesOf(epic);
      // Epics are strictly ordered: the queue waits for an earlier epic's stories.
      if (stories.length === 0) return null;
      const queue = stories.filter((s) => s.tasks.some((t) => t.target === target.id)).sort((a, b) => storyNumber(a.id) - storyNumber(b.id));
      for (const story of queue) {
        const branch = branchOf({ kind: "code", story: story.id, target: target.id });
        if (isMerged(repository, branch)) continue;
        if (repository.branches.includes(branch)) return null;
        // The frontend queue stops at the first story whose epic has no approved Design.
        if (target.kind === "app" && !main.designs.includes(epic)) return null;
        return story;
      }
    }
    return null;
  }
}
