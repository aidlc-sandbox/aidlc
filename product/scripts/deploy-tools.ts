// The one source of the deployment tools' pins: the version, the published checksum and the URL
// of `kustomize` and `kubeconform`, for the runners (Linux, x64). Called by `checks / deployment`
// (.github/workflows/target-checks.yml), which builds and validates every overlay with both, and
// by both agent jobs for a service before the view is locked (agent.yml and the generated
// `gh-aw` steps), which install `kustomize` alone into <view>/tools for the Code Agent's
// self-check. A company that mirrors the tools (prerequisite 8 of the Adoption guide) changes the
// URLs here, and nowhere else.
//
//   install <dir> [<tool>...]
//     Downloads each tool (both when none is named), checks its archive against the pinned
//     SHA-256, and extracts its binary to <dir>/<tool>. A mismatch fails before anything is
//     extracted (core: core/deploy-tools.ts).

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { archiveProblem, toolsToInstall, type Pin } from "./core/deploy-tools.ts";

const KUSTOMIZE = "v5.8.3";
const KUBECONFORM = "v0.8.0";

/** Each tool's release archive and its published SHA-256; the binary in it has the tool's name. */
const TOOLS: Record<string, Pin> = {
  kustomize: {
    url: `https://github.com/kubernetes-sigs/kustomize/releases/download/kustomize%2F${KUSTOMIZE}/kustomize_${KUSTOMIZE}_linux_amd64.tar.gz`,
    sha256: "cb9e31198d3f63b44848bd0afc4c8efc56e6cfef9c93a4a39a211940e6decd61",
  },
  kubeconform: {
    url: `https://github.com/yannh/kubeconform/releases/download/${KUBECONFORM}/kubeconform-linux-amd64.tar.gz`,
    sha256: "9bc2bffbf71f261128533edaf912153948b7ff238f9a531ae6d34466ec287883",
  },
};

async function install(dir: string, names: string[]): Promise<void> {
  const tools = toolsToInstall(TOOLS, names, { platform: process.platform, arch: process.arch });
  mkdirSync(dir, { recursive: true });
  const scratch = mkdtempSync(join(tmpdir(), "deploy-tools-"));
  try {
    for (const tool of tools) {
      const response = await fetch(tool.url);
      if (!response.ok) throw new Error(`${tool.name}: ${tool.url} answered ${response.status}`);
      const archive = Buffer.from(await response.arrayBuffer());
      const problem = archiveProblem(tool, createHash("sha256").update(archive).digest("hex"));
      if (problem !== null) throw new Error(problem);
      const file = join(scratch, `${tool.name}.tar.gz`);
      writeFileSync(file, archive);
      execFileSync("tar", ["-xzf", file, "-C", dir, tool.name]);
      console.log(`ok   ${tool.name} installed at ${join(dir, tool.name)}, its archive checked against the pinned SHA-256`);
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

const [command, dir, ...names] = process.argv.slice(2);
try {
  if (command === "install" && dir !== undefined) await install(dir, names);
  else {
    console.error(`usage: deploy-tools.ts install <dir> [${Object.keys(TOOLS).join(" | ")}]...`);
    process.exitCode = 2;
  }
} catch (error) {
  console.log(`::error title=deployment tools::${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
