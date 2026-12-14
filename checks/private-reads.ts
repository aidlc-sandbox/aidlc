// The reads of private repositories as a check over workflow files (ADR-0012, ADR-0017). The
// workflow's own token reads only its own repository, so every read of another one takes a token
// of the agent App, minted in the job and narrowed to what it reads. Refused:
//
// - an `actions/checkout` of another repository with no `token:`, or with the workflow's own;
// - the workflow's own token as `GH_TOKEN` (on the step, its job or the workflow) of a step that
//   runs a Product script (`product/scripts/*.ts`) that reads another repository: every one but
//   those in OWN_REPOSITORY_SCRIPTS, which read only the repository the workflow runs in.
//
// Another repository is any `repository:` but the workflow's own (`github.repository`) and the
// home repository's (`job.workflow_repository`). The home repository is exempt: the reusable
// workflows run in it, where it is their own, or in a Run repository, where reading a private
// home repository waits for the first corporate Run (Adoption guide, GitHub, step 9).
//
// The gh-aw adapter's lock files (ADR-0013) are not checked yet: a token in each of them pushed
// the `aidlc` stub's workflow tree past the size GitHub starts (seen on 2026-12-14), so their
// reads of the Delivery, Reference and working repositories wait for the room (Roadmap, Blockers).

import { parse as parseYaml } from "yaml";
import { isRecord, type FileEntry, type Finding } from "./snapshot.ts";

const WORKFLOW = /^(\.github|product\/skeletons\/.+\/\.github)\/workflows\/[^/]+\.ya?ml$/;
const GH_AW_LOCK = /^\.github\/workflows\/aidlc-agent-[a-z0-9-]+\.lock\.yml$/;
const OWN_REPOSITORIES = new Set(["${{ github.repository }}", "${{ job.workflow_repository }}"]);
const WORKFLOW_TOKEN = /\bgithub\.token\b|\bsecrets\.GITHUB_TOKEN\b/;
const PRODUCT_SCRIPT = /\bproduct\/scripts\/([a-z0-9-]+\.ts)\b/g;
/** The Product scripts that read only the repository the workflow runs in. */
const OWN_REPOSITORY_SCRIPTS: ReadonlySet<string> = new Set([
  // The paths a push changed, from the compare of the repository whose stub woke it.
  "stub-dispatches.ts",
]);

export function checkPrivateReads(files: readonly FileEntry[]): Finding[] {
  const findings: Finding[] = [];
  for (const file of files.filter((f) => WORKFLOW.test(f.path) && !GH_AW_LOCK.test(f.path))) {
    const document: unknown = parseYaml(file.text);
    if (!isRecord(document) || !isRecord(document["jobs"])) continue;
    for (const [jobName, job] of Object.entries(document["jobs"])) {
      if (!isRecord(job) || !Array.isArray(job["steps"])) continue;
      for (const step of job["steps"]) {
        if (!isRecord(step)) continue;
        const where = `job \`${jobName}\`, step \`${String(step["name"] ?? step["uses"] ?? step["id"] ?? step["run"] ?? "")}\``;
        const checkout = checkoutFinding(step);
        if (checkout) findings.push({ path: file.path, rule: "cross-repository-checkout", message: `${where}: ${checkout}` });
        const token = ghToken(step) ?? ghToken(job) ?? ghToken(document);
        const scripts = token !== null && WORKFLOW_TOKEN.test(token) ? readersOfAnother(step) : [];
        if (scripts.length > 0) {
          findings.push({
            path: file.path,
            rule: "workflow-token-for-another-repository",
            message: `${where}: hands the workflow's own token to ${scripts.join(", ")}, which reads another repository: mint the agent App's token, narrowed to it`,
          });
        }
      }
    }
  }
  return findings;
}

function checkoutFinding(step: Record<string, unknown>): string | null {
  if (typeof step["uses"] !== "string" || !step["uses"].startsWith("actions/checkout@")) return null;
  const w = isRecord(step["with"]) ? step["with"] : {};
  const repository = w["repository"];
  if (typeof repository !== "string" || OWN_REPOSITORIES.has(repository.trim())) return null;
  const token = w["token"];
  if (typeof token !== "string" || token.trim() === "") return `checks out ${repository} with no \`token:\`: mint the agent App's token, narrowed to it`;
  if (WORKFLOW_TOKEN.test(token)) return `checks out ${repository} with the workflow's own token, which reads no other private repository`;
  return null;
}

/** The GH_TOKEN an `env:` block sets, if any. */
function ghToken(holder: Record<string, unknown>): string | null {
  const env = holder["env"];
  return isRecord(env) && typeof env["GH_TOKEN"] === "string" ? env["GH_TOKEN"] : null;
}

/** The Product scripts a step runs that read another repository. */
function readersOfAnother(step: Record<string, unknown>): string[] {
  if (typeof step["run"] !== "string") return [];
  return [...step["run"].matchAll(PRODUCT_SCRIPT)].map((m) => m[1]!).filter((script) => !OWN_REPOSITORY_SCRIPTS.has(script));
}
