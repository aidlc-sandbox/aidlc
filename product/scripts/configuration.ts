// Executor helper: reads the Product configuration from a checkout of the home repository and
// validates it against its schemas, so that cores only ever see a valid shape.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Ajv2020 } from "ajv/dist/2020.js";
import { parse } from "yaml";

export type EnvironmentFile = { name: string; value: unknown };

const PRODUCT_YAML = "product/config/product.yaml";
const ENVIRONMENTS = "product/config/environments";
const SCHEMAS = "product/schemas";

function validated(root: string, path: string, schema: string): unknown {
  const value: unknown = parse(readFileSync(join(root, path), "utf8"));
  const ajv = new Ajv2020({ strict: true, allErrors: true });
  const validate = ajv.compile(JSON.parse(readFileSync(join(root, SCHEMAS, schema), "utf8")) as object);
  if (!validate(value)) {
    const errors = (validate.errors ?? []).map((e) => `${e.instancePath || "/"} ${e.message ?? "is invalid"}`);
    throw new Error(`${path} does not validate against ${schema}: ${errors.join("; ")}`);
  }
  return value;
}

export function readProduct(root: string): unknown {
  return validated(root, PRODUCT_YAML, "product.schema.json");
}

/** The environment file that `AIDLC_ENVIRONMENT` names, in the home repository. */
export function readEnvironment(root: string, name: string | undefined): unknown {
  if (!name || !/^[a-z][a-z0-9-]*$/.test(name)) throw new Error(`AIDLC_ENVIRONMENT must name an environment file, not "${name ?? ""}"`);
  return validated(root, `${ENVIRONMENTS}/${name}.yaml`, "environment.schema.json");
}

/** Every environment file, for a called workflow that cannot see `AIDLC_ENVIRONMENT`. */
export function readEnvironments(root: string): EnvironmentFile[] {
  return readdirSync(join(root, ENVIRONMENTS))
    .filter((file) => file.endsWith(".yaml"))
    .sort()
    .map((file) => ({ name: file.slice(0, -".yaml".length), value: validated(root, `${ENVIRONMENTS}/${file}`, "environment.schema.json") }));
}
