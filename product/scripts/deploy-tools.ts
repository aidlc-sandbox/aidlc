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
//     extracted.

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const KUSTOMIZE = "v5.8.3";
const KUBECONFORM = "v0.8.0";

/** Each tool's release archive and its published SHA-256; the binary in it has the tool's name. */
const TOOLS: Record<string, { url: string; sha256: string }> = {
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
  const unknown = names.filter((n) => !(n in TOOLS));
  if (unknown.length > 0) throw new Error(`no pin for ${unknown.join(", ")}: the tools are ${Object.keys(TOOLS).join(", ")}`);
  if (process.platform !== "linux" || process.arch !== "x64") throw new Error(`the pins are for Linux on x64, not ${process.platform} on ${process.arch}`);
  mkdirSync(dir, { recursive: true });
  const scratch = mkdtempSync(join(tmpdir(), "deploy-tools-"));
  try {
    for (const name of names.length > 0 ? names : Object.keys(TOOLS)) {
      const { url, sha256 } = TOOLS[name]!;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${name}: ${url} answered ${response.status}`);
      const archive = Buffer.from(await response.arrayBuffer());
      const actual = createHash("sha256").update(archive).digest("hex");
      if (actual !== sha256) throw new Error(`${name}: the archive's SHA-256 is ${actual}, not the pinned ${sha256}`);
      const file = join(scratch, `${name}.tar.gz`);
      writeFileSync(file, archive);
      execFileSync("tar", ["-xzf", file, "-C", dir, name]);
      console.log(`ok   ${name} installed at ${join(dir, name)}, its archive checked against the pinned SHA-256`);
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
