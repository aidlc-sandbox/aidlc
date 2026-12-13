// Throwaway, for ticket 07 of wave-0-sandbox: the kustomize of the locked view in the code-service
// Agent's shell under the scrub. Run from the working tree. Never merged.
// Usage: node probe.mjs binary|glue|restore
import { spawnSync } from "node:child_process";
import { accessSync, constants, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const view = dirname(fileURLToPath(import.meta.url));
const kustomize = join(view, "tools/kustomize");
const base = "deploy/base/kustomization.yaml";

switch (process.argv[2]) {
  case "binary": {
    const stat = statSync(kustomize);
    console.log(`${kustomize}: mode ${(stat.mode & 0o7777).toString(8)}, size ${stat.size}`);
    for (const [name, mode] of [["read", constants.R_OK], ["write", constants.W_OK], ["execute", constants.X_OK]]) {
      try {
        accessSync(kustomize, mode);
        console.log(`   ${name}: allowed`);
      } catch (error) {
        console.log(`   ${name}: ${error.code}`);
      }
    }
    const r = spawnSync(kustomize, ["version"], { encoding: "utf8" });
    console.log(`kustomize version: exit ${r.status}, ${(r.stdout + r.stderr).trim() || r.error?.message}`);
    const which = spawnSync("sh", ["-c", "command -v kustomize || echo 'none on PATH'"], { encoding: "utf8" });
    console.log(`on PATH: ${which.stdout.trim()}`);
    break;
  }
  case "glue": {
    // As DEP-F04's Edit did: two lines of the base glued into one.
    const lines = readFileSync(base, "utf8").split("\n");
    const i = lines.findIndex((l) => l.startsWith("kind:"));
    lines.splice(i, 2, lines[i] + lines[i + 1]);
    writeFileSync(base, lines.join("\n"));
    console.log(`glued lines ${i + 1} and ${i + 2} of ${base}: ${lines[i]}`);
    break;
  }
  case "restore": {
    const r = spawnSync("git", ["checkout", "--", base], { encoding: "utf8" });
    const status = spawnSync("git", ["status", "--porcelain=v1", "--untracked-files=no"], { encoding: "utf8" });
    console.log(`git checkout ${base}: exit ${r.status}${r.stderr ? `, ${r.stderr.trim()}` : ""}; tracked files changed: ${status.stdout.split("\n").filter(Boolean).length}`);
    break;
  }
  default:
    console.error("usage: node probe.mjs binary|glue|restore");
    process.exit(2);
}
