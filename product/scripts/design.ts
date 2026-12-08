// Executor of the design proposal check and renderer (core: core/design.ts; browser:
// design-render.ts). Run from the root of a Delivery repository, or give its path.
//
//   <epic-id> [root]
//     That epic's design proposal under docs/designs/<epic>/: its front matter, its sections,
//     every state of every screen shown, the operations it cites, and its mocks. Fails when the
//     epic has none. The self-check of the Skill `design-proposal`, before the images exist.
//   all [root]
//     Every design proposal, and that its screens/ holds exactly the rendered image of every
//     screen and state. The required check `checks / designs`; with no design yet it has
//     nothing to check. On a Design pull request it also runs `<epic-id> --rendered`.
//   <epic-id> --rendered [root]
//     The epic's design proposal, which must exist, with its rendered images.
//   render <epic-id> <reference> [root]
//     Renders every state of every mock of the epic with the static kit of the Reference
//     checkout <reference>, writing screens/ anew. The adapter runs it after the Design Agent.
//
// Reads the stories from docs/stories/ and the Targets with their kind from
// docs/repositories.yaml. Exits non-zero and prints every problem when the check fails.
// Usage: node product/scripts/design.ts DEP-E01

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { frontMatterOf, readArtifacts, readYaml, report } from "./artifacts.ts";
import { MANIFEST } from "./core/architecture.ts";
import { checkDesigns, DESIGNS, type DesignFolder } from "./core/design.ts";
import { STORIES } from "./core/stories.ts";
import { readMocks, renderDesign } from "./design-render.ts";

function targetsOf(root: string): Array<{ id: string; kind: string }> | null {
  if (!existsSync(join(root, MANIFEST))) return null;
  const parsed = readYaml(root, MANIFEST);
  const targets = "value" in parsed ? (parsed.value as { targets?: unknown } | null)?.targets : undefined;
  if (!Array.isArray(targets)) return null;
  return targets.flatMap((t: unknown) => {
    const target = t as { id?: unknown; kind?: unknown } | null;
    return typeof target?.id === "string" && typeof target.kind === "string" ? [{ id: target.id, kind: target.kind }] : [];
  });
}

function filesUnder(dir: string): string[] {
  const files: string[] = [];
  const walk = (d: string): void => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const full = join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else files.push(relative(dir, full).split(sep).join("/"));
    }
  };
  walk(dir);
  return files.sort();
}

function readFolder(root: string, epic: string): DesignFolder {
  const dir = join(root, DESIGNS, epic);
  const path = `${DESIGNS}/${epic}/design.md`;
  let design: DesignFolder["design"] = null;
  if (existsSync(join(root, path))) {
    const text = readFileSync(join(root, path), "utf8");
    const match = text.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/);
    design = { path, frontMatter: frontMatterOf(text), body: match ? text.slice(match[0].length) : text };
  }
  return { epic, files: filesUnder(dir), design, mocks: readMocks(dir) };
}

function check(subject: string, rendered: boolean, root: string): void {
  const designs = join(root, DESIGNS);
  const epics = existsSync(designs) ? readdirSync(designs).filter((name) => statSync(join(designs, name)).isDirectory()).sort() : [];
  if (subject === "all" && epics.length === 0) {
    console.log("ok   no design proposal yet: nothing to check");
    return;
  }
  const folders = (subject === "all" ? epics : epics.filter((e) => e === subject)).map((epic) => readFolder(root, epic));
  const problems = checkDesigns({ stories: readArtifacts(root, STORIES), targets: targetsOf(root), folders, epic: subject === "all" ? null : subject, rendered });
  for (const p of problems) report(p.path, p.message);
  if (problems.length === 0) {
    const screens = folders.reduce((n, f) => n + Object.keys(f.mocks).length, 0);
    console.log(`ok   ${folders.length === 1 ? `the design proposal of ${folders[0]!.epic} is` : `${folders.length} design proposals are`} well formed, with ${screens} screen${screens === 1 ? "" : "s"}${rendered ? " and every state rendered" : ""}`);
  }
}

const args = process.argv.slice(2);
if (args[0] === "render" && (args.length === 3 || args.length === 4)) {
  const [, epic, reference, root = "."] = args as [string, string, string, string?];
  const result = renderDesign(root, epic, reference);
  for (const p of result.problems) report(p.path, p.message);
  if (result.problems.length === 0) {
    for (const image of result.images) console.log(`ok   ${image}`);
    console.log(`ok   ${result.images.length} images rendered`);
  }
} else if (args[0] !== undefined && args[0] !== "render" && args.length <= 3) {
  const rendered = args[1] === "--rendered";
  const root = (rendered ? args[2] : args[1]) ?? ".";
  if (rendered && args[0] === "all") {
    console.error("usage: `all` checks the rendered images already");
    process.exitCode = 2;
  } else if (!rendered && args.length === 3) {
    console.error("usage: design.ts <epic-id> [--rendered] [root] | all [root] | render <epic-id> <reference> [root]");
    process.exitCode = 2;
  } else check(args[0], rendered || args[0] === "all", root);
} else {
  console.error("usage: design.ts <epic-id> [--rendered] [root] | all [root] | render <epic-id> <reference> [root]");
  process.exitCode = 2;
}
