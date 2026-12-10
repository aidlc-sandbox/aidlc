// What an Agent may read of the Reference repository (ADR-0009). An Agent definition's `reads`
// names kinds of Reference material; the three hand-written index files of the Reference
// repository, at the tag the environment file pins, say which files each kind is. The adapter
// checks out only those files, and the static check of the definitions refuses a kind that no
// index defines.
//
// Kinds:
//   standards                       every Standards file
//   standards.<group>               the Standards files of a group (backend, frontend)
//   standards.<group>.<area>        one Standards file
//   catalog.capabilities            every Catalog entry's capabilities.md
//   catalog.integration             every Catalog entry's integration.md
//   catalog.integration.approved    computed: the integration.md of the Catalog entries the
//                                   approved architecture decisions reuse for the Agent's
//                                   Target; the Devkit entries they also reuse are skipped
//   devkit                          every Devkit entry: library, scaffolder or static kit
//   devkit.<id>                     one of them
//   <family>.index                  only the index file of standards, catalog or devkit: the
//                                   list, defined even when the index has no entry yet
// A kind that reads a family also reads that family's index file, because Agents find an
// entry through the index, never by walking the folders.

export const STANDARDS_INDEX = "standards/index.yaml";
export const CATALOG_INDEX = "catalog/index.yaml";
export const DEVKIT_INDEX = "devkit/index.yaml";
export const REFERENCE_INDEXES = [STANDARDS_INDEX, CATALOG_INDEX, DEVKIT_INDEX] as const;

/** The kind whose files depend on the Run's approved architecture decisions. */
export const APPROVED_INTEGRATION = "catalog.integration.approved";

/** The three index files, parsed from YAML; their shape is checked here. */
export type ReferenceIndexFiles = { standards: unknown; catalog: unknown; devkit: unknown };

type StandardsRow = { area: string; group: string; file: string };
type CatalogRow = { id: string; capabilities: string; integration: string };
type DevkitRow = { id: string; path: string };

export type ReferenceIndexes = { standards: StandardsRow[]; catalog: CatalogRow[]; devkit: DevkitRow[] };

/** The rows the kinds are read from; throws naming the index and row that has a wrong shape. */
export function referenceIndexes(files: ReferenceIndexFiles): ReferenceIndexes {
  const indexes: ReferenceIndexes = {
    standards: rowsOf(files.standards, STANDARDS_INDEX, ["area", "group", "file"]) as StandardsRow[],
    catalog: rowsOf(files.catalog, CATALOG_INDEX, ["id", "capabilities", "integration"]) as CatalogRow[],
    devkit: rowsOf(files.devkit, DEVKIT_INDEX, ["id", "path"]) as DevkitRow[],
  };
  const reserved = indexes.devkit.findIndex((row) => row.id === "index");
  if (reserved >= 0) throw new Error(`${DEVKIT_INDEX}: entry ${reserved + 1} may not have the \`id\` index, which names the kind devkit.index`);
  return indexes;
}

/** Every kind the indexes define, with its files, the computed kind excepted. */
export function readableKinds(indexes: ReferenceIndexes): Map<string, string[]> {
  const kinds = new Map<string, string[]>();
  const add = (kind: string, index: string, path: string): void => {
    kinds.set(kind, [...new Set([...(kinds.get(kind) ?? [index]), path])]);
  };
  for (const row of indexes.standards) {
    add("standards", STANDARDS_INDEX, row.file);
    add(`standards.${row.group}`, STANDARDS_INDEX, row.file);
    add(`standards.${row.group}.${row.area}`, STANDARDS_INDEX, row.file);
  }
  for (const row of indexes.catalog) {
    add("catalog.capabilities", CATALOG_INDEX, row.capabilities);
    add("catalog.integration", CATALOG_INDEX, row.integration);
  }
  for (const row of indexes.devkit) {
    add("devkit", DEVKIT_INDEX, row.path);
    add(`devkit.${row.id}`, DEVKIT_INDEX, row.path);
  }
  for (const index of REFERENCE_INDEXES) kinds.set(`${index.slice(0, index.indexOf("/"))}.index`, [index]);
  return kinds;
}

/** The kinds of `reads` that no index defines; for the static check of the definitions. */
export function unknownKinds(reads: readonly string[], indexes: ReferenceIndexes): string[] {
  const kinds = readableKinds(indexes);
  return reads.filter((kind) => kind !== APPROVED_INTEGRATION && !kinds.has(kind));
}

/**
 * The paths of the Reference repository an Agent may read, sorted: what its sparse checkout
 * holds. `approvedEntries` are what the accepted decisions reuse for the Target: the Catalog
 * entries among them resolve `catalog.integration.approved`, and the Devkit entries, which
 * `reuses` may also name, are skipped.
 */
export function resolveReads(reads: readonly string[], indexes: ReferenceIndexes, approvedEntries: readonly string[] = []): string[] {
  const kinds = readableKinds(indexes);
  const paths = new Set<string>();
  for (const kind of reads) {
    if (kind === APPROVED_INTEGRATION) {
      const catalogEntries = approvedEntries.filter((id) => !indexes.devkit.some((entry) => entry.id === id));
      if (catalogEntries.length > 0) paths.add(CATALOG_INDEX);
      for (const id of catalogEntries) {
        const row = indexes.catalog.find((entry) => entry.id === id);
        if (!row) throw new Error(`the approved Catalog entry "${id}" is not in ${CATALOG_INDEX}`);
        paths.add(row.integration);
      }
      continue;
    }
    const files = kinds.get(kind);
    if (!files) throw new Error(`no index of the Reference repository defines the kind "${kind}"`);
    for (const path of files) paths.add(path);
  }
  return [...paths].sort();
}

function rowsOf(file: unknown, path: string, keys: readonly string[]): Array<Record<string, string>> {
  const entries = typeof file === "object" && file !== null && !Array.isArray(file) ? (file as Record<string, unknown>)["entries"] : undefined;
  if (!Array.isArray(entries)) throw new Error(`${path} has no \`entries\` list`);
  return entries.map((entry: unknown, i) => {
    const row = typeof entry === "object" && entry !== null && !Array.isArray(entry) ? (entry as Record<string, unknown>) : {};
    for (const key of keys) {
      const value = row[key];
      if (typeof value !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(value) || value.includes("..")) {
        throw new Error(`${path}: entry ${i + 1} needs \`${key}\` as a plain name or relative path`);
      }
    }
    return row as Record<string, string>;
  });
}
