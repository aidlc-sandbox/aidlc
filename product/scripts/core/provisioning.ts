// Provisioning (ADR-0008): when a merge changes the repository manifest of a Delivery
// repository, its stub dispatches `provisioning` to the home repository, and every new Target
// repository of the manifest is created. Nothing in the dispatch is trusted: it only names where
// to look. This core decides, in two steps:
//
// 1. `deliveryOfDispatch`: whether the dispatch is admitted (the agent App that the stubs send
//    with, or the operator for a recovery; from `main`) and which Delivery repository of the
//    organization it names.
// 2. `targetsToCreate` and `planProvisioning`, from a snapshot of that repository's protected
//    `main`, the Reference repository at its pinned tag and the organization:
//    - the Delivery repository is one of this product (its stub calls the home repository) and
//      its `main` requires code-owner review, so the manifest there passed its Gate;
//    - the manifest validates against its schema, and its scaffolders, decisions and Contracts
//      exist, as the Architecture check says (checkManifest); each scaffolder is a `scaffolder`
//      of the Devkit index;
//    - a Target whose repository exists and whose stub names this Delivery repository is
//      already provisioned and left alone; any other existing name is an error, and nothing is
//      created;
//    - each new Target gets a repository whose first commit holds the Devkit template renamed
//      by its rename script without its example, the Target's own approved Contract in
//      `src/main/contracts/` (a service), the Contracts it consumes in `contracts/<provider>/`,
//      the product's overlay (the stubs naming the Delivery repository) and the CODEOWNERS
//      derived for its kind; then the baseline of its kind.
//
// Nothing starts when it finishes: Code finds the repository when its story's Gate has passed.

import { isAgentConfiguration } from "./agent-configuration.ts";
import { checkManifest, type ContractFile } from "./architecture.ts";
import { isRepositoryName } from "./start-run.ts";
import { codeownersFile, planRepository, renderSkeleton, type Commit, type RepositoryPlan, type SnapshotFile } from "./repository-plan.ts";

/** Where a service keeps its own approved Contract, and where a Target keeps the Contracts it consumes. */
export const OWN_CONTRACT = "src/main/contracts";
export const CONSUMED_CONTRACTS = "contracts";
/** The Delivery repository's stub that calls the home repository. */
export const STUB = ".github/workflows/aidlc.yml";
/** The argument a scaffolder's rename script takes to leave its example out. */
export const WITHOUT_EXAMPLE = "--without-example";

export type DispatchInput = {
  /** `github.event.client_payload.repository`, as sent: never trusted. */
  repository: unknown;
  actor: string;
  triggeringActor: string;
  /** `github.ref` of the run. */
  ref: string;
  environment: unknown;
};

export type ManifestTarget = { id: string; kind: "service" | "app"; repository: string; scaffolder: string; consumes: string[]; decision: string };

/** A repository the manifest names that exists: what its stub says about its Delivery repository. */
export type ExistingRepository = { stub: string | null };

export type ProvisioningSnapshot = {
  /** `owner/name` of the home repository, which the stubs call. */
  homeRepository: string;
  /** product.yaml and the environment file, parsed and validated against their schemas. */
  product: unknown;
  environment: unknown;
  /** The Delivery repository that step 1 admitted, `owner/name`. */
  delivery: string;
  /** The rules GitHub applies to the Delivery repository's `main` (`GET /repos/{o}/{r}/rules/branches/main`). */
  mainRules: readonly unknown[];
  /** The Delivery repository's stub at `main`; null when it has none. */
  deliveryStub: string | null;
  /** The manifest at `main`, parsed, or why it could not be read. */
  manifest: { value: unknown } | { error: string };
  manifestSchema: object;
  /** The `id` of every architecture decision at `main`. */
  decisions: readonly string[];
  /** Every file under `docs/contracts/` at `main`, parsed, as checkManifest reads them. */
  contracts: readonly ContractFile[];
  /** The same files as text, paths relative to `docs/contracts/` (`<target>/<file>`), copied unchanged. */
  contractTexts: readonly SnapshotFile[];
  /** `devkit/index.yaml` of the Reference repository at the pinned tag, parsed. */
  devkitIndex: unknown;
  /** The repositories of the organization the manifest names that exist, by name. */
  existing: Readonly<Record<string, ExistingRepository>>;
  /** The target overlay of the product, paths relative to its folder. */
  overlay: readonly SnapshotFile[];
};

/** A Target to create, and where the executor runs its scaffolder's rename script. */
export type TargetToCreate = ManifestTarget & { scaffolderPath: string };

export type TargetsResult = { refusals: string[] } | { create: TargetToCreate[]; provisioned: string[] };

export type TargetPlan = RepositoryPlan & { target: string; kind: ManifestTarget["kind"] };

export type ProvisioningPlan = {
  delivery: string;
  /** Targets whose repository already exists as a Target of this Delivery repository. */
  provisioned: string[];
  targets: TargetPlan[];
};

export type ProvisioningResult = { refusals: string[] } | { plan: ProvisioningPlan };

/** The logins whose dispatch is admitted: the agent App, which the stubs send with, and the operator. */
export function provisioningActors(environment: unknown): string[] {
  const github = field(environment, "github");
  const app = field(github, "agent_app");
  const operator = field(github, "operator");
  return [typeof app === "string" ? `${app}[bot]` : null, typeof operator === "string" ? operator : null].filter((v): v is string => v !== null);
}

/** Step 1: the Delivery repository the dispatch names, or why it is refused. Nothing is read before. */
export function deliveryOfDispatch(input: DispatchInput): { delivery: string } | { refusals: string[] } {
  const refusals: string[] = [];
  const github = field(input.environment, "github");
  const organization = field(github, "organization");
  if (typeof organization !== "string") return { refusals: ["the environment file has no value for github.organization yet"] };
  const actors = provisioningActors(input.environment);
  for (const [role, login] of [
    ["actor", input.actor],
    ["triggering actor", input.triggeringActor],
  ] as const) {
    if (!actors.includes(login)) refusals.push(`the ${role} ${login} may not start provisioning: only ${actors.join(" or ")} may`);
  }
  if (input.ref !== "refs/heads/main") refusals.push(`provisioning runs from main only, not from ${input.ref}`);
  const repository = input.repository;
  const parts = typeof repository === "string" ? repository.split("/") : [];
  if (parts.length !== 2 || parts[0] !== organization || !isRepositoryName(parts[1]!)) {
    refusals.push(`the dispatch names ${JSON.stringify(repository)}, which is not a repository of ${organization}`);
  }
  return refusals.length > 0 ? { refusals } : { delivery: String(repository) };
}

/** Step 2a: which Targets of the manifest to create, or why nothing is created. */
export function targetsToCreate(snapshot: Omit<ProvisioningSnapshot, "overlay" | "product">): TargetsResult {
  const refusals: string[] = [];
  const { delivery } = snapshot;
  const organization = String(field(field(snapshot.environment, "github"), "organization"));

  if (!isDeliveryStub(snapshot.deliveryStub, snapshot.homeRepository)) {
    refusals.push(`${delivery} is not a Delivery repository of ${snapshot.homeRepository}: its ${STUB} does not call the home repository's workflow`);
  }
  if (!requiresCodeOwnerReview(snapshot.mainRules)) {
    refusals.push(`the main branch of ${delivery} does not require code-owner review, so its manifest has not passed a Gate`);
  }

  const devkit = devkitEntries(snapshot.devkitIndex);
  const problems = checkManifest({
    manifest: snapshot.manifest,
    schema: snapshot.manifestSchema,
    devkit: devkit.map((e) => e.id),
    decisions: snapshot.decisions,
    contracts: snapshot.contracts,
  });
  refusals.push(...problems.map((p) => `${p.path}: ${p.message}`));
  if (problems.length > 0) return { refusals };

  const targets = (snapshot.manifest as { value: { targets: ManifestTarget[] } }).value.targets;
  const create: TargetToCreate[] = [];
  const provisioned: string[] = [];
  for (const target of targets) {
    const entry = devkit.find((e) => e.id === target.scaffolder)!;
    if (entry.kind !== "scaffolder") {
      refusals.push(`${target.id}: ${target.scaffolder} is a ${entry.kind} of the Devkit index, not a scaffolder`);
      continue;
    }
    if (!isFolderPath(entry.path)) {
      refusals.push(`${target.id}: the Devkit index gives ${target.scaffolder} the path ${JSON.stringify(entry.path)}, which is not a folder of the Reference repository`);
      continue;
    }
    const existing = snapshot.existing[target.repository];
    if (existing === undefined) create.push({ ...target, scaffolderPath: entry.path });
    else if (existing.stub !== null && callsHome(existing.stub, snapshot.homeRepository) && deliveryNamedBy(existing.stub) === delivery) provisioned.push(target.id);
    else refusals.push(`${organization}/${target.repository} already exists and is not a Target of ${delivery}: provisioning only creates, it never takes over a repository`);
  }
  return refusals.length > 0 ? { refusals } : { create, provisioned };
}

/**
 * Step 2b: the repositories to create. `scaffolds` holds, for each Target to create, the files its
 * scaffolder's rename script wrote (paths relative to the new repository's root).
 */
export function planProvisioning(snapshot: ProvisioningSnapshot, scaffolds: Readonly<Record<string, readonly SnapshotFile[]>>): ProvisioningResult {
  const targets = targetsToCreate(snapshot);
  if ("refusals" in targets) return targets;
  const github = field(snapshot.environment, "github");
  const reference = `${String(field(github, "organization"))}/${String(field(github, "reference_repository"))}@${String(field(github, "reference_tag"))}`;
  const refusals: string[] = [];
  const plans: TargetPlan[] = [];

  for (const target of targets.create) {
    const scaffold = scaffolds[target.id];
    if (scaffold === undefined) throw new Error(`no scaffold was written for ${target.id}`);
    const owned = scaffold.filter((f) => f.path.startsWith(".github/") || isAgentConfiguration(f.path) || isContractCopy(f.path)).map((f) => f.path);
    if (owned.length > 0) {
      refusals.push(`${target.id}: the scaffolder ${target.scaffolder} writes files that only the product writes (overlay, Contract copies, agent configuration): ${owned.join(", ")}`);
      continue;
    }
    const copies = contractCopies(target, snapshot.contractTexts).map((f) => ({ path: f.path, text: f.text }));
    const own = copies.filter((f) => f.path.startsWith(`${OWN_CONTRACT}/`));
    const overlay = renderSkeleton(snapshot.overlay, { HOME_REPOSITORY: snapshot.homeRepository, DELIVERY_REPOSITORY: snapshot.delivery, KIND: target.kind });
    const codeowners = codeownersFile(snapshot.product, snapshot.environment, target.kind);
    const files = [...scaffold, ...copies, ...overlay, codeowners];
    const paths = files.map((f) => f.path);
    const twice = paths.filter((p, i) => paths.indexOf(p) !== i);
    if (twice.length > 0) throw new Error(`${target.id}: the first commit would write ${[...new Set(twice)].join(", ")} twice`);

    const lines = [
      `From the scaffolder ${target.scaffolder} of ${reference}, renamed for ${target.id} without its example.`,
      own.length > 0 ? `The approved Contract of ${target.id} in ${OWN_CONTRACT}/.` : null,
      target.consumes.length > 0 ? `The Contracts it consumes, copied from ${snapshot.delivery}: ${target.consumes.map((p) => `${CONSUMED_CONTRACTS}/${p}/`).join(", ")}.` : null,
      `Stubs that call ${snapshot.homeRepository} at main for the Run of ${snapshot.delivery}, and the CODEOWNERS derived from the Approval matrix.`,
      `Motivated by ${target.decision}.`,
    ].filter((l): l is string => l !== null);
    const commit: Commit = {
      message: `Create the ${target.kind} ${target.id} of ${snapshot.delivery}\n\n${lines.join("\n")}`,
      files: files.sort((a, b) => a.path.localeCompare(b.path)),
    };
    const plan = planRepository({
      product: snapshot.product,
      environment: snapshot.environment,
      kind: target.kind,
      name: target.repository,
      description: `The ${target.kind} ${target.id} of the Run of ${snapshot.delivery} (${target.decision}), created by provisioning of ${snapshot.homeRepository}.`,
      commits: [commit],
    });
    plans.push({ ...plan, target: target.id, kind: target.kind });
  }
  if (refusals.length > 0) return { refusals };
  return { plan: { delivery: snapshot.delivery, provisioned: targets.provisioned, targets: plans } };
}

/**
 * The Contract copies a Target holds: a service's own approved Contract in `src/main/contracts/`,
 * and every file of each Contract it consumes in `contracts/<provider>/`. `approved` holds the
 * files of the Delivery repository's `docs/contracts/`, paths relative to it; `source` is that path.
 */
export function contractCopies(
  target: { id: string; kind: string; consumes: readonly string[] },
  approved: readonly SnapshotFile[],
): Array<SnapshotFile & { source: string }> {
  const of = (id: string, folder: string): Array<SnapshotFile & { source: string }> =>
    approved.filter((f) => f.path.startsWith(`${id}/`)).map((f) => ({ path: `${folder}/${f.path.slice(id.length + 1)}`, text: f.text, source: f.path }));
  const own = target.kind === "service" ? of(target.id, OWN_CONTRACT) : [];
  return [...own, ...target.consumes.flatMap((provider) => of(provider, `${CONSUMED_CONTRACTS}/${provider}`))];
}

/** Whether a path is a Contract copy: the product writes those, never a scaffolder or an Agent. */
export function isContractCopy(path: string): boolean {
  return path.startsWith(`${OWN_CONTRACT}/`) || path.startsWith(`${CONSUMED_CONTRACTS}/`);
}

/**
 * Whether a repository's stub (null when it has none) is a Delivery repository's: it calls the
 * home repository's `aidlc` workflow at `main` and names no Delivery repository, as a Target's does.
 */
export function isDeliveryStub(stub: string | null, home: string): boolean {
  return stub !== null && callsHome(stub, home) && deliveryNamedBy(stub) === null;
}

/** Whether a stub calls the home repository's reusable `aidlc` workflow at `main`. */
export function callsHome(stub: string, home: string): boolean {
  return new RegExp(`^\\s*uses:\\s*${escape(home)}/\\.github/workflows/aidlc\\.ya?ml@main\\s*$`, "m").test(stub);
}

/** The Delivery repository a Target's stub names in `with: delivery:`; null when it names none. */
export function deliveryNamedBy(stub: string): string | null {
  const match = stub.match(/^\s*delivery:\s*["']?([^"'\s#]+)["']?\s*(?:#.*)?$/m);
  return match ? match[1]! : null;
}

function requiresCodeOwnerReview(rules: readonly unknown[]): boolean {
  return rules.some((rule) => {
    if (!isRecord(rule) || rule["type"] !== "pull_request") return false;
    const parameters = rule["parameters"];
    return isRecord(parameters) && parameters["require_code_owner_review"] === true;
  });
}

/** The folders of the Devkit index's entries of a kind, in its order; a path that leaves the Reference repository is an error. */
export function devkitFolders(index: unknown, kind: string): string[] {
  return devkitEntries(index)
    .filter((e) => e.kind === kind)
    .map((e) => {
      if (!isFolderPath(e.path)) throw new Error(`devkit/index.yaml: ${e.id} has the path ${JSON.stringify(e.path)}, which is not a folder of the Reference repository`);
      return e.path;
    });
}

function devkitEntries(index: unknown): Array<{ id: string; kind: string; path: string }> {
  const entries = isRecord(index) ? index["entries"] : undefined;
  if (!Array.isArray(entries)) throw new Error("devkit/index.yaml has no `entries` list");
  return entries.map((e, i) => {
    if (!isRecord(e) || typeof e["id"] !== "string" || typeof e["kind"] !== "string" || typeof e["path"] !== "string") {
      throw new Error(`devkit/index.yaml: entry ${i + 1} has no \`id\`, \`kind\` and \`path\``);
    }
    return { id: e["id"], kind: e["kind"], path: e["path"] };
  });
}

function isFolderPath(path: string): boolean {
  const parts = path.split("/");
  return path !== "" && !path.startsWith("/") && !path.includes("\\") && parts.every((p) => p !== "" && p !== "." && p !== "..");
}

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function field(value: unknown, key: string): unknown {
  if (!isRecord(value) || !(key in value)) throw new Error(`the configuration has no \`${key}\` where expected`);
  return value[key];
}
