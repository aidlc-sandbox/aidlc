// Executor helper: prints the folder of every library of the Devkit index, one per line, in the
// index's order, relative to the root of a checkout of the Reference repository. A Target's
// checks install them (`./mvnw install` in each) before they build a service, and so will the
// adapter before a Code Agent runs: the libraries are not published to a Maven repository.
// Usage: node product/scripts/devkit.ts libraries <reference checkout>

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { devkitFolders } from "./core/provisioning.ts";

const [command, reference, ...rest] = process.argv.slice(2);
if (command === "libraries" && reference !== undefined && rest.length === 0) {
  for (const folder of devkitFolders(parse(readFileSync(join(reference, "devkit/index.yaml"), "utf8")), "library")) console.log(folder);
} else {
  console.error("usage: devkit.ts libraries <reference checkout>");
  process.exitCode = 2;
}
