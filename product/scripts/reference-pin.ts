// Executor helper for the Delivery repository's checks: prints, as GITHUB_OUTPUT lines, the
// Reference repository and the tag that the environment file of this organization
// (GITHUB_REPOSITORY_OWNER) pins, so that the Architecture checks read the Catalog, the
// Standards and the Devkit index the Agent read.
// Usage: node product/scripts/reference-pin.ts [home checkout]

import { readEnvironments } from "./configuration.ts";
import { environmentForOrganization } from "./core/stub-dispatches.ts";

const home = process.argv[2] ?? ".";
const owner = process.env["GITHUB_REPOSITORY_OWNER"];
if (!owner) throw new Error("GITHUB_REPOSITORY_OWNER names no organization");
const { name, value } = environmentForOrganization(readEnvironments(home), owner);
const github = (value as { github: { organization: string; reference_repository: string | null; reference_tag: string | null } }).github;
if (!github.reference_repository || !github.reference_tag) throw new Error(`the ${name} environment pins no Reference repository`);
console.log(`repository=${github.organization}/${github.reference_repository}`);
console.log(`tag=${github.reference_tag}`);
