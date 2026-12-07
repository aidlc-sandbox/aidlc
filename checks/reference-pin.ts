// Prints, as GITHUB_OUTPUT lines, the Reference repository and the tag that an environment file
// pins, so that the `test` workflow checks the Agent definitions' `reads` against the index
// files the Agents will read.
// Usage: node checks/reference-pin.ts <environment name>

import { readFileSync } from "node:fs";
import { parse } from "yaml";

const name = process.argv[2];
if (!name || !/^[a-z][a-z0-9-]*$/.test(name)) throw new Error("usage: reference-pin.ts <environment name>");
const { github } = parse(readFileSync(`product/config/environments/${name}.yaml`, "utf8")) as {
  github: { organization: string | null; reference_repository: string | null; reference_tag: string | null };
};
if (!github.organization || !github.reference_repository || !github.reference_tag) throw new Error(`the ${name} environment pins no Reference repository`);
console.log(`repository=${github.organization}/${github.reference_repository}`);
console.log(`tag=${github.reference_tag}`);
