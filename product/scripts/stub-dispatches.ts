// Executor of the stubs' repository dispatches (core: core/stub-dispatches.ts), run by the
// `guard` job of the home repository's reusable workflow in the caller's context, with no
// secret. Run from the root of a checkout of the home repository.
//
// Reads the event (GITHUB_EVENT_NAME, GITHUB_EVENT_PATH, GITHUB_REF, GITHUB_REPOSITORY), the
// Delivery repository a Target's stub names (DELIVERY, empty in a Delivery repository) and,
// for a push, the changed paths from GitHub with the caller's read-only GH_TOKEN. Writes to
// GITHUB_OUTPUT `dispatches` and `actors`, two JSON lists, for the `dispatch` job, and the
// Revision to start (`revise_pull_request`, `revise_stage`, `revise_subject`; empty for none)
// for the `revise` job (core: core/revision.ts), and whether the event wakes an evaluation of
// the Run (`evaluate`) of the Delivery repository (`delivery`) for the `evaluate` job (core:
// core/advance.ts).

import { appendFileSync, readFileSync } from "node:fs";
import { readEnvironments } from "./configuration.ts";
import { evaluates } from "./core/advance.ts";
import { dispatchActors, environmentForOrganization, stubDispatches, type StubEvent } from "./core/stub-dispatches.ts";
import { stageInputOf, subjectNameOf } from "./core/agent-work.ts";
import { revisionToStart } from "./core/revision.ts";
import { call, summary } from "./github.ts";

type Payload = {
  action?: string;
  before?: string;
  after?: string;
  pull_request?: { number: number; merged?: boolean; head: { ref: string; repo?: { full_name?: string } | null } };
  review?: { state?: string };
  issue?: { number: number; pull_request?: unknown };
  comment?: { body?: string; user?: { type?: string } };
};

function required(name: string): string {
  const value = process.env[name];
  if (value === undefined || value === "") throw new Error(`${name} is not set`);
  return value;
}

async function changedPaths(repository: string, payload: Payload): Promise<string[] | null> {
  if (!payload.before || !payload.after || /^0+$/.test(payload.before)) return null;
  const comparison = (await call(required("GH_TOKEN"), "GET", `/repos/${repository}/compare/${payload.before}...${payload.after}`)) as {
    files?: Array<{ filename: string; previous_filename?: string }>;
  };
  return (comparison.files ?? []).flatMap((f) => (f.previous_filename ? [f.filename, f.previous_filename] : [f.filename]));
}

async function main(): Promise<void> {
  const name = required("GITHUB_EVENT_NAME");
  const repository = required("GITHUB_REPOSITORY");
  const payload = JSON.parse(readFileSync(required("GITHUB_EVENT_PATH"), "utf8")) as Payload;
  const delivery = process.env["DELIVERY"] ?? "";
  const event: StubEvent = {
    name,
    action: payload.action ?? null,
    ref: required("GITHUB_REF"),
    repository,
    delivery: delivery === "" ? null : delivery,
    pullRequest: payload.pull_request
      ? { number: payload.pull_request.number, headRef: payload.pull_request.head.ref, merged: payload.pull_request.merged === true }
      : null,
    comment:
      payload.comment && payload.issue
        ? {
            issueNumber: payload.issue.number,
            onPullRequest: payload.issue.pull_request !== undefined,
            authorType: payload.comment.user?.type ?? "",
            body: payload.comment.body ?? "",
          }
        : null,
    // Only a Delivery repository's push can reach provisioning.
    changedPaths: name === "push" && delivery === "" ? await changedPaths(repository, payload) : null,
  };

  const environment = environmentForOrganization(readEnvironments("."), required("GITHUB_REPOSITORY_OWNER"));
  const dispatches = stubDispatches(event);
  const actors = dispatchActors(environment.value, name);
  const revision = revisionToStart({ ...event, reviewState: payload.review?.state ?? null, headRepository: payload.pull_request?.head.repo?.full_name ?? null });

  const output = process.env["GITHUB_OUTPUT"];
  const lines = [
    `dispatches=${JSON.stringify(dispatches)}`,
    `actors=${JSON.stringify(actors)}`,
    `revise_pull_request=${revision ? revision.pullRequest : ""}`,
    `revise_stage=${revision ? stageInputOf(revision.item) : ""}`,
    `revise_subject=${revision ? subjectNameOf(revision.item) : ""}`,
    `evaluate=${evaluates(event)}`,
    `delivery=${event.delivery ?? repository}`,
    "",
  ].join("\n");
  if (output) appendFileSync(output, lines);
  else console.log(lines);
  await summary(
    [
      `### \`${name}${event.action ? `.${event.action}` : ""}\` in \`${repository}\``,
      "",
      `Environment \`${environment.name}\`.`,
      dispatches.length === 0
        ? "No repository dispatch."
        : `Repository dispatches, sent if the actor is one of ${actors.map((a) => `\`${a}\``).join(", ")}: ${dispatches
            .map((d) => `\`${d.event_type}\` ${JSON.stringify(d.client_payload)}`)
            .join("; ")}.`,
      revision ? `A Revision of #${revision.pullRequest} (\`${event.pullRequest?.headRef}\`) is started.` : "No Revision.",
      evaluates(event) ? `An evaluation of the Run of \`${event.delivery ?? repository}\` is started.` : "No evaluation.",
      "",
    ].join("\n"),
  );
}

try {
  await main();
} catch (error) {
  console.log(`::error title=stub dispatches::${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
