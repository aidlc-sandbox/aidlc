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
//   be deleted. Closing a pull request without deleting its branch leaves the Work item started.
// - A Work item branch is open while its pull request is open, or while it is claimed and has no
//   pull request. A Target's queue is busy while any `aidlc/code/*` branch is open there.
// - An Amendment is open the same way; the Artifacts under it are `<stage>/<id>` from its branch.
//   What depends on what:
//   - Architecture on every planning Artifact;
//   - Stories on their epic, the Plan and every architecture Artifact;
//   - Design on its epic, its stories and every architecture Artifact;
//   - Code of a story on the story, its epic, the decisions it cites, the Contracts its Target
//     holds and, for an app, the epic's Design;
//   - Code for a changed Contract on that Contract;
//   - a Revision after an Amendment on every Artifact its pull request reports a Gap on.
//   An Amendment depends on nothing but its own Artifact.
// - A Gap stays answered once an Amendment of its Artifact lists its pull request, whether that
//   Amendment was merged or closed. Gaps and the pull requests an Amendment answers come parsed
//   from the bodies, by the executor (ticket 65 defines their format).
// - A Revision started by a merged Amendment claims nothing. Its job checks again that the pull
//   request's last commit is still older than the merge, since evaluations can find it twice.
// - "Nothing is open" counts every open pull request and claim on an `aidlc/` branch, so a pull
//   request of the Run scope keeps the Run going.

import { revisionsMade } from "./revision.ts";

/** Marks the agent App's "Work item stopped" comment, posted after a failed or cancelled job. */
export const WORK_ITEM_STOPPED_MARKER = "<!-- aidlc:work-item-stopped -->";

/** A Work item's identity. Its branch is its claim (`branchOf`). */
export type NextWorkItem =
  | { kind: "architecture"; code: string }
  | { kind: "stories"; epic: string }
  | { kind: "design"; epic: string }
  | { kind: "code"; story: string; target: string }
  /** `gaps`: the open pull requests whose Gaps on the Artifact it takes. */
  | { kind: "amendment"; stage: AmendableStage; artifact: string; n: number; gaps: readonly PullRequestRef[] }
  /** Code on a Target that brings its copy of a changed Contract (named by its provider) in line. */
  | { kind: "contract-code"; target: string; contract: string; n: number }
  /** A Revision of an open pull request after the merge of the Amendments (numbers) it asked for. It claims nothing. */
  | { kind: "revision"; pullRequest: PullRequestRef; branch: string; amendments: readonly number[] };

/** A pull request of a Run's repository, from one of the repository's own branches. */
export type PullRequest = {
  number: number;
  headRef: string;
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

/** A Gap names the approved Artifact to amend and the Stage that owns it. */
export type Gap = { stage: AmendableStage; artifact: string };
export type AmendableStage = "planning" | "architecture" | "stories" | "design";
export type PullRequestRef = { repository: string; number: number };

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
 * state: its proposal failed (a claim with no pull request), its last Revision failed (a "Work
 * item stopped" comment newer than the last review), or it had `revision_limit` Revisions.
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

/** The Work item's branch: its identity and its claim (spec, "Work items and branches"). */
export function branchOf(item: NextWorkItem): string {
  switch (item.kind) {
    case "architecture":
      return `aidlc/architecture/${item.code}`;
    case "stories":
    case "design":
      return `aidlc/${item.kind}/${item.epic}`;
    case "code":
      return `aidlc/code/${item.story}`;
    case "amendment":
      return `aidlc/amend/${item.stage}/${item.artifact}-${item.n}`;
    case "contract-code":
      return `aidlc/code/${item.target}/${item.contract}-${item.n}`;
    case "revision":
      return item.branch;
  }
}

/** A Work item branch is open while its pull request is, or while it is claimed and has none. */
function isOpen(repository: RepositorySnapshot, branch: string): boolean {
  const pulls = repository.pullRequests.filter((p) => p.headRef === branch);
  return pulls.some((p) => p.state === "open") || (pulls.length === 0 && repository.branches.includes(branch));
}

function isMerged(repository: RepositorySnapshot, branch: string): boolean {
  return repository.pullRequests.some((p) => p.headRef === branch && p.mergedAt !== null);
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
  return repository.branches.filter((b) => WORK_ITEM_BRANCH.test(b)).flatMap((branch): Stopped[] => {
    const pulls = repository.pullRequests.filter((p) => p.headRef === branch);
    if (pulls.length === 0) return [{ repository: name, branch, pullRequest: null, cause: "claimed-without-pull-request" }];
    const pull = pulls.find((p) => p.state === "open");
    if (!pull) return [];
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

/** The epic a story or Task identifier belongs to: `DEP-E01-S03` gives `DEP-E01`. */
function epicOf(id: string): string {
  return id.match(/^[A-Z][A-Z0-9]*-E\d+/)?.[0] ?? id;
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
    const blocked = architectureAmended || underAmendment((a) => a === `planning/${epic}` || a.startsWith(`stories/${epic}-`));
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
      const started = earlier.some((e) => repository.branches.includes(e.branch) && !isMerged(repository, e.branch));
      if (!started && !underAmendment((a) => a === `architecture/${changed}`)) {
        add({ kind: "contract-code", target: target.id, contract: changed, n: Math.max(0, ...earlier.map((e) => e.n)) + 1 }, target.repository);
      }
      continue;
    }
    const story = nextStory(target, repository);
    if (!story) continue;
    const epic = epicOf(story.id);
    const depends = [
      `stories/${story.id}`,
      `planning/${epic}`,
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
    if (amended.includes(key)) continue;
    const earlier = numbered(delivery, `aidlc/amend/${key}-`);
    const answered = delivery.pullRequests.filter((p) => earlier.some((a) => a.branch === p.headRef)).flatMap((p) => p.answers);
    const gaps = from.filter((ref) => !answered.some((a) => a.repository === ref.repository && a.number === ref.number));
    if (gaps.length > 0) add({ kind: "amendment", stage: gap.stage, artifact: gap.artifact, n: Math.max(0, ...earlier.map((a) => a.n)) + 1, gaps }, delivery.name);
  }

  const stopped = repositories.flatMap(([name, repository]) => stoppedIn(name, repository, snapshot));

  // Revisions after merged Amendments, of open pull requests that are not stopped and wait for
  // no other Amendment they asked for.
  const mergedAmendments = delivery.pullRequests.filter((p) => p.headRef.startsWith("aidlc/amend/") && p.mergedAt !== null);
  for (const [name, repository] of repositories) {
    for (const pull of repository.pullRequests.filter((p) => p.state === "open")) {
      if (stopped.some((s) => s.repository === name && s.pullRequest === pull.number)) continue;
      if (underAmendment((a) => pull.gaps.some((g) => a === `${g.stage}/${g.artifact}`))) continue;
      const amendments = mergedAmendments
        .filter((a) => a.answers.some((r) => r.repository === name && r.number === pull.number) && Date.parse(pull.lastCommitAt) < Date.parse(a.mergedAt!))
        .map((a) => a.number);
      if (amendments.length > 0) add({ kind: "revision", pullRequest: { repository: name, number: pull.number }, branch: pull.headRef, amendments }, name);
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
