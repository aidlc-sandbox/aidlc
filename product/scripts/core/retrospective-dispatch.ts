// The `retrospective` dispatch (ADR-0018; spec, "'Next work' and the end of a Run"): the operator
// starts the Retrospective of a Run that is stopped or unfinished, which "next work" never starts
// since its code is not approved. It is a dispatch of the home repository naming the Delivery
// repository, like `scope` and `report`, because a Run repository's stub takes no inputs and is
// never migrated. It claims `aidlc/retrospective/<code>` whatever "next work" would say, and the
// adapter runs the Retrospective's Agent on the claim. This core decides, from the dispatch and a
// snapshot of the Delivery repository, either why nothing is claimed or the claim to make.
//
// - Step 1 (`retrospectiveDispatch`) reads nothing but the dispatch: the operator only, from
//   `main`, a Bounded context that can name a repository.
// - Step 2 (`planRetrospective`) reads the Delivery repository: its stub must call the home
//   repository's workflow, and its `main` must name the Bounded context code.
// - One Retrospective per Run: the dispatch refuses when it has started, its branch existing or a
//   pull request from it merged. Closing that pull request and deleting the branch makes it
//   startable again, as for every Work item of fixed name.

import { retrospectiveBranch, retrospectiveStarted, type PullRequest } from "./next-work.ts";
import { isDeliveryStub } from "./provisioning.ts";
import { deliveryMain, type MainFiles } from "./run-snapshot.ts";
import { operatorDispatch } from "./scope.ts";

/** The prefix of a Retrospective's branch, to read the Delivery repository's. */
export const RETROSPECTIVE_BRANCH_PREFIX = "aidlc/retrospective/";

export type RetrospectiveDispatch = {
  /** The Bounded context, kebab-case: the name of its Delivery repository. */
  context: string;
  actor: string;
  triggeringActor: string;
  /** `github.ref` of the dispatch. */
  ref: string;
  /** The selected environment file, parsed and validated against its schema. */
  environment: unknown;
};

export type RetrospectiveSnapshot = {
  /** `owner/name` of the home repository, which the stubs call. */
  homeRepository: string;
  /** The Delivery repository step 1 admitted, `owner/name`. */
  delivery: string;
  /** The Delivery repository's stub at `main`; null when it has none or the repository does not exist. */
  deliveryStub: string | null;
  /** `main` of the Delivery repository: its commit and the files "next work" reads; null when there is none. */
  main: { sha: string; files: MainFiles } | null;
  /** The Delivery repository's branches under `aidlc/retrospective/`. */
  branches: readonly string[];
  /** Its pull requests, open and closed, from a branch under `aidlc/retrospective/`. */
  pullRequests: ReadonlyArray<Pick<PullRequest, "number" | "headRef" | "baseRef" | "mergedAt">>;
};

/** The claim to make: the Retrospective's branch at the `main` commit read, and the adapter's subject. */
export type RetrospectiveClaim = { repository: string; branch: string; sha: string; code: string };

export type RetrospectiveResult = { claim: RetrospectiveClaim } | { refusals: string[] };

/** Step 1: the Delivery repository the dispatch names, or why it is refused. Nothing is read before. */
export function retrospectiveDispatch(input: RetrospectiveDispatch): { delivery: string } | { refusals: string[] } {
  return operatorDispatch(input, { dispatch: "retrospective", does: "starts a Retrospective by dispatch" });
}

/** Step 2: the claim of the Run's Retrospective, or why nothing is claimed. */
export function planRetrospective(snapshot: RetrospectiveSnapshot): RetrospectiveResult {
  const { delivery } = snapshot;
  if (!isDeliveryStub(snapshot.deliveryStub, snapshot.homeRepository)) {
    return { refusals: [`${delivery} is not a Delivery repository of ${snapshot.homeRepository}: its .github/workflows/aidlc.yml does not call the home repository's workflow`] };
  }
  if (snapshot.main === null) return { refusals: [`${delivery} has no main branch`] };

  let code: string;
  try {
    code = deliveryMain(delivery.split("/")[0]!, snapshot.main.files).code;
  } catch (error) {
    return { refusals: [`main of ${delivery} cannot be read: ${error instanceof Error ? error.message : String(error)}`] };
  }

  const branch = retrospectiveBranch(code);
  if (retrospectiveStarted(snapshot, code)) {
    const merged = snapshot.pullRequests.find((p) => p.headRef === branch && p.mergedAt !== null && p.baseRef === "main");
    return {
      refusals: [
        merged
          ? `the Retrospective of ${code} has started: ${delivery}#${merged.number} from ${branch} was merged, and a Run has one Retrospective`
          : `the Retrospective of ${code} has started: ${branch} exists in ${delivery}. To start it again, close its pull request if it has one and delete the branch`,
      ],
    };
  }
  return { claim: { repository: delivery, branch, sha: snapshot.main.sha, code } };
}
