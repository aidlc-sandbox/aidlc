// Identifiers of Artifacts: ASCII, hierarchical, qualified by the Bounded context code.
// Plan DEP-PLAN, epic DEP-E01, story DEP-E01-S03, Task DEP-E01-S03-T2,
// architecture decision DEP-AD-001.

export type Identifier =
  | { kind: "plan"; context: string }
  | { kind: "epic"; context: string }
  | { kind: "story"; context: string; epic: string }
  | { kind: "task"; context: string; epic: string; story: string }
  | { kind: "decision"; context: string };

const CONTEXT = "([A-Z][A-Z0-9]*)";

const PATTERNS: ReadonlyArray<[RegExp, (m: RegExpMatchArray) => Identifier]> = [
  [new RegExp(`^${CONTEXT}-PLAN$`), (m) => ({ kind: "plan", context: m[1]! })],
  [new RegExp(`^${CONTEXT}-AD-\\d{3}$`), (m) => ({ kind: "decision", context: m[1]! })],
  [new RegExp(`^${CONTEXT}-E\\d{2}$`), (m) => ({ kind: "epic", context: m[1]! })],
  [
    new RegExp(`^(${CONTEXT}-E\\d{2})-S\\d{2}$`),
    (m) => ({ kind: "story", context: m[2]!, epic: m[1]! }),
  ],
  [
    new RegExp(`^((${CONTEXT}-E\\d{2})-S\\d{2})-T\\d+$`),
    (m) => ({ kind: "task", context: m[3]!, epic: m[2]!, story: m[1]! }),
  ],
];

/** Parses an Artifact identifier; returns null when it follows no known form. */
export function parseIdentifier(id: string): Identifier | null {
  for (const [pattern, build] of PATTERNS) {
    const match = id.match(pattern);
    if (match) return build(match);
  }
  return null;
}
