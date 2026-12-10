// The evaluation of a Run (ADR-0011; spec, "Orchestration"): what the reusable workflow's
// `guard` and `advance` jobs decide around "next work". The executor (advance.ts) reads the
// snapshot, calls `nextWork`, creates the claims with the agent App's token and hands the
// matrix to the `agent` job; everything it decides is here.
//
// - An evaluation is woken by a push to `main` of a Delivery or Target repository, by a
//   dispatch of a stub on `main` with no inputs, and once more at the end of a run whose
//   evaluation started Agents or whose Revision published.
// - The evaluation that finds the Run over (its code approved, ADR-0018) dispatches the `report`
//   workflow, and in the same pass claims the Retrospective, which "next work" returns. Only an
//   evaluation woken by a stub's event dispatches it, never a follow-up one (at the end of a run
//   whose Agents started, or after Planning): starting the Retrospective's Agent does not build
//   the report twice. The merge of the Retrospective wakes the evaluation that builds the last
//   one.

import { refName } from "./gaps.ts";
import type { NextWork } from "./next-work.ts";
import type { StubEvent } from "./stub-dispatches.ts";
import { agentInputsOf } from "./work-items.ts";

/** A branch to create: the claim of a Work item, at the commit of `main` the evaluation read. */
export type Claim = { repository: string; branch: string; sha: string };

/**
 * What creating a claim's branch found: created, already there (another evaluation's), or an
 * answer that is neither (`failed`), which leaves the Work item for the next evaluation.
 */
export type ClaimOutcome = { repository: string; branch: string; created: boolean; failed?: string };

/**
 * One call of the adapter's `agent` workflow: the inputs it is called with. `answers` names, for
 * an Amendment, the pull requests whose Gaps it takes (`owner/name#n`, space-separated);
 * `amendments`, for a Revision after merged Amendments, their numbers in the Delivery repository,
 * for the summary only: the Revision's `read` finds them itself. Both are empty otherwise.
 */
export type AgentCall = { stage: string; subject: string; repository: string; branch: string; pull_request: number; answers: string; amendments: string };

/** Whether the stub's event wakes an evaluation of the Run. */
export function evaluates(event: Pick<StubEvent, "name" | "ref" | "action" | "pullRequest">): boolean {
  if (event.name === "pull_request") return event.action === "closed" && event.pullRequest !== null && !event.pullRequest.merged && event.pullRequest.headRef.startsWith("aidlc/amend/");
  return (event.name === "push" || event.name === "workflow_dispatch") && event.ref === "refs/heads/main";
}

/**
 * Whether a pull request is a Work item's: its branch is `aidlc/` and in the repository itself,
 * since a fork can name its branch like a Work item.
 */
export function isWorkItemPullRequest(pull: { headRef: string; headRepository: string | null }, repository: string): boolean {
  return pull.headRef.startsWith("aidlc/") && pull.headRepository === repository;
}

/**
 * The claims of the Work items that can start, each at the `main` commit (per repository,
 * `owner/name`) the evaluation read. A Revision claims nothing: its pull request is open.
 */
export function claimsOf(work: NextWork, mainShas: Readonly<Record<string, string>>): Claim[] {
  return work.start.flatMap((start) => {
    if (start.item.kind === "revision") return [];
    const sha = mainShas[start.repository];
    if (sha === undefined) throw new Error(`the evaluation read no main commit of ${start.repository}`);
    return [{ repository: start.repository, branch: start.branch, sha }];
  });
}

/** The names of the repositories to claim in, for the token that may write there and nowhere else. */
export function claimRepositories(claims: readonly Claim[]): string[] {
  return [...new Set(claims.map((c) => c.repository.split("/")[1]!))];
}

/**
 * What GitHub's answer to creating a claim's branch means. It creates a ref once, so of two
 * evaluations racing for a branch the second gets "Reference already exists".
 */
export function claimOutcome(claim: Claim, status: number, body: unknown): ClaimOutcome {
  const where = { repository: claim.repository, branch: claim.branch };
  if (status === 201) return { ...where, created: true };
  const text = JSON.stringify(body);
  if (status === 422 && /Reference already exists/i.test(text)) return { ...where, created: false };
  return { ...where, created: false, failed: `${status} ${text.slice(0, 300)}` };
}

/**
 * The matrix of the `agent` job: every Work item this evaluation claimed, and every Revision.
 * A claim that was already there was made by an evaluation racing this one, which runs it.
 */
export function matrixOf(work: NextWork, outcomes: readonly ClaimOutcome[]): AgentCall[] {
  return work.start.flatMap((start): AgentCall[] => {
    const item = start.item;
    if (item.kind !== "revision" && !outcomes.some((o) => o.repository === start.repository && o.branch === start.branch && o.created)) return [];
    return [
      {
        ...agentInputsOf(start.branch),
        repository: start.repository,
        branch: start.branch,
        pull_request: item.kind === "revision" ? item.pullRequest.number : 0,
        answers: item.kind === "amendment" ? item.gaps.map(refName).join(" ") : "",
        amendments: item.kind === "revision" ? item.amendments.join(" ") : "",
      },
    ];
  });
}

/** Whether the evaluation dispatches `report`: the Run is over and a stub's event woke it, not the end of another evaluation's work. */
export function dispatchesReport(work: Pick<NextWork, "runOver">, followUp: boolean): boolean {
  return work.runOver && !followUp;
}

const WAYS_ON =
  "Ways on: re-run the failed job, which finds its claim; push by hand and approve; or close the pull request, delete the branch and dispatch the stub with no inputs. A Run left stopped or unfinished gets its Retrospective from the `retrospective` dispatch of the home repository.";

/** The evaluation's job summary: what started, what another evaluation claimed first, what is stopped, and whether the Run is over. */
export function evaluationSummary(input: { delivery: string; trigger: string; work: NextWork; outcomes: readonly ClaimOutcome[]; matrix: readonly AgentCall[]; report: boolean }): string {
  const { work } = input;
  const lines = [`### Evaluation of the Run of \`${input.delivery}\`, woken by ${input.trigger}`, ""];
  const lost = input.outcomes.filter((o) => !o.created && o.failed === undefined);
  const failed = input.outcomes.filter((o) => o.failed !== undefined);
  if (input.matrix.length === 0 && input.outcomes.length === 0) lines.push("Nothing can start.");
  for (const run of input.matrix) {
    lines.push(
      run.pull_request !== 0
        ? `- Revision of \`${run.repository}#${run.pull_request}\` (\`${run.branch}\`) after the merged Amendment${run.amendments.includes(" ") ? "s" : ""} ${run.amendments.split(" ").map((n) => `#${n}`).join(", ")}: its Agent starts`
        : run.answers !== ""
          ? `- \`${run.branch}\` in \`${run.repository}\`: claimed, its Agent starts, taking the Gaps of ${run.answers.split(" ").map((r) => `\`${r}\``).join(", ")}`
          : `- \`${run.branch}\` in \`${run.repository}\`: claimed, its Agent starts`,
    );
  }
  for (const o of lost) lines.push(`- \`${o.branch}\` in \`${o.repository}\`: already claimed by another evaluation, which starts it`);
  for (const o of failed) lines.push(`- \`${o.branch}\` in \`${o.repository}\`: could not be claimed (${o.failed}); the next evaluation tries again`);

  const claims = work.stopped.filter((s) => s.cause === "claimed-without-pull-request");
  if (claims.length > 0) {
    lines.push("", "**Claimed branches with no pull request** (their Agent failed or still runs):", "");
    for (const s of claims) lines.push(`- \`${s.branch}\` in \`${s.repository}\``);
  }
  const revisions = work.stopped.filter((s) => s.cause !== "claimed-without-pull-request");
  if (revisions.length > 0) {
    lines.push("", "**Stopped pull requests:**", "");
    for (const s of revisions) {
      lines.push(`- \`${s.repository}#${s.pullRequest}\` (\`${s.branch}\`): ${s.cause === "revision-failed" ? "its last Revision failed" : "it reached `revision_limit`"}`);
    }
  }
  if (work.stopped.length > 0) lines.push("", WAYS_ON);
  if (work.runOver) {
    lines.push("", "**The Run is over:** its code is approved.");
    lines.push(input.report ? "The run report is dispatched." : "No run report: a follow-up evaluation does not dispatch it.");
  }
  return `${lines.join("\n")}\n`;
}
