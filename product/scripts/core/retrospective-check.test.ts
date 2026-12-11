import { test } from "node:test";
import assert from "node:assert/strict";
import { checkRetrospective, EVIDENCE_PACK, RETROSPECTIVE } from "./retrospective-check.ts";

const HOME = "aidlc-sandbox/aidlc";
const REFERENCE = "aidlc-sandbox/reference";
const SKILL = "product/skills/story-with-tasks/SKILL.md";

// A pack of three events, read from the Home and the Reference repository, with one Improvement
// applied to the stories Skill before the Run's events and one to the Standards after them.
const PACK = {
  delivery: "aidlc-sandbox/depreciation",
  events: [
    { id: "review:101", kind: "changes-requested", at: "2026-12-05T10:00:00Z", url: "https://github.com/aidlc-sandbox/service/pull/1#pullrequestreview-101" },
    { id: "gap:aidlc-sandbox/service#1:code:contract", kind: "gap", at: "2026-12-05T12:00:00Z", url: "https://github.com/aidlc-sandbox/service/pull/1" },
    { id: "red-draft:202", kind: "red-draft", at: "2026-12-06T09:00:00Z", url: "https://github.com/aidlc-sandbox/app/pull/1#issuecomment-202" },
  ],
  improvements: {
    read: [
      { repository: HOME, ref: "main" },
      { repository: REFERENCE, ref: "v0.6.0" },
    ],
    applied: [
      { improvement: "aidlc-sandbox/earlier#OLD-I01", repository: HOME, sha: "a".repeat(40), date: "2026-12-01T09:00:00+01:00", files: [SKILL] },
      { improvement: "aidlc-sandbox/earlier#OLD-I02", repository: REFERENCE, sha: "b".repeat(40), date: "2026-12-07T09:00:00+01:00", files: ["standards/testing.md"] },
    ],
  },
};

type Finding = Record<string, unknown>;

const COMPLETE: Finding[] = [
  {
    id: "DEP-F01",
    kind: "friction",
    evidence: ["review:101", "gap:aidlc-sandbox/service#1:code:contract"],
    cause: "skill",
    target: { repository: HOME, path: SKILL },
    improvement: "DEP-I01",
    "recurred-after": "aidlc-sandbox/earlier#OLD-I01",
  },
  { id: "DEP-F02", kind: "friction", evidence: ["red-draft:202"], cause: "workflow", improvement: "DEP-I02" },
  {
    id: "DEP-F03",
    kind: "missed-by-gate",
    breaks: { artifact: "docs/adr/DEP-AD-001-x.md", rule: "architecture-decision self-check 3" },
    cause: "standards",
    target: { repository: REFERENCE, path: "standards/testing.md" },
    improvement: "DEP-I03",
  },
  { id: "DEP-F04", kind: "missed-by-gate", breaks: { artifact: "docs/plan.md", rule: "plan-and-epics self-check 2" }, cause: "none" },
];

function check(findings: unknown = COMPLETE, more: Record<string, unknown> = {}, pack: unknown = PACK) {
  return checkRetrospective({ retrospective: { path: RETROSPECTIVE, frontMatter: { id: "DEP-RETRO", product: "abc1234", reference: "v0.6.0", findings, ...more } }, pack });
}
const messages = (findings: unknown, more?: Record<string, unknown>, pack?: unknown) => check(findings, more, pack).map((p) => p.message);
const replace = (id: string, change: Finding): Finding[] => COMPLETE.map((f) => (f["id"] === id ? { ...f, ...change } : f));
const without = (id: string, key: string): Finding[] => COMPLETE.map((f) => (f["id"] === id ? Object.fromEntries(Object.entries(f).filter(([k]) => k !== key)) : f));

test("a complete Retrospective passes", () => {
  assert.deepEqual(check(), []);
});

test("a pull request without a Retrospective passes, with or without a pack", () => {
  assert.deepEqual(checkRetrospective({ retrospective: null, pack: null }), []);
  assert.deepEqual(checkRetrospective({ retrospective: null, pack: PACK }), []);
});

test("an event of the pack cited by no Finding fails, and every orphan is named with its kind and link", () => {
  const findings = [...replace("DEP-F01", { evidence: ["review:101"] }).filter((f) => f["id"] !== "DEP-F02")];
  assert.deepEqual(messages(findings), [
    "event gap:aidlc-sandbox/service#1:code:contract (gap, https://github.com/aidlc-sandbox/service/pull/1) is cited by no Finding",
    "event red-draft:202 (red-draft, https://github.com/aidlc-sandbox/app/pull/1#issuecomment-202) is cited by no Finding",
  ]);
});

test("the orphan event passes once a Finding cites it", () => {
  const orphan = replace("DEP-F02", { evidence: [] });
  assert.ok(messages(orphan).some((m) => m.startsWith("event red-draft:202 ")));
  assert.deepEqual(messages(replace("DEP-F02", { evidence: ["red-draft:202"] })), []);
});

test("a friction Finding with no evidence fails", () => {
  for (const findings of [without("DEP-F02", "evidence"), replace("DEP-F02", { evidence: [] })]) {
    assert.ok(messages(findings).includes("DEP-F02: a friction Finding with no `evidence`: it cites no event of the pack"));
  }
});

test("evidence the pack does not hold fails", () => {
  assert.deepEqual(messages(replace("DEP-F02", { evidence: ["red-draft:202", "review:999"] })), ["DEP-F02: `evidence` cites review:999, which the evidence pack does not hold"]);
});

test("evidence that is not a list of identifiers fails", () => {
  assert.ok(messages(replace("DEP-F02", { evidence: "red-draft:202" })).includes("DEP-F02: `evidence` is not a list of event identifiers"));
});

test("a missed-by-gate Finding that names no Artifact and rule fails", () => {
  const expected = "DEP-F04: a missed-by-gate Finding with no `breaks`: it names the approved Artifact (`artifact`) and the self-check item or Standards rule it breaks (`rule`)";
  assert.deepEqual(messages(without("DEP-F04", "breaks")), [expected]);
  assert.deepEqual(messages(replace("DEP-F04", { breaks: { artifact: "docs/plan.md" } })), [expected]);
  assert.deepEqual(messages(replace("DEP-F04", { breaks: "docs/plan.md" })), [expected]);
});

test("an unknown kind fails", () => {
  assert.deepEqual(messages(replace("DEP-F04", { kind: "opinion" })), ['DEP-F04: unknown `kind` "opinion": one of friction, missed-by-gate']);
});

test("an unknown cause fails, and Planning is never a cause", () => {
  assert.deepEqual(messages(replace("DEP-F04", { cause: "planning" })), [
    'DEP-F04: unknown `cause` "planning": one of standards, catalog, devkit, specification, agent-definition, skill, instruction-file, configuration, missing-check, workflow, gate, none',
  ]);
});

test("a duplicate Finding identifier fails", () => {
  assert.deepEqual(messages(replace("DEP-F04", { id: "DEP-F03" })), ["DEP-F03: is a duplicate identifier"]);
});

test("identifiers carry the code of the Retrospective's own", () => {
  assert.deepEqual(messages(replace("DEP-F04", { id: "XYZ-F04" })), ["XYZ-F04: `id` is not `DEP-Fnn`"]);
  assert.deepEqual(messages(replace("DEP-F02", { improvement: "DEP-F09" })), ["DEP-F02: `improvement` is not `DEP-Inn`"]);
  assert.ok(messages(COMPLETE, { id: "DEP" }).includes("`id` is not `<code>-RETRO`, with the code of the Run"));
});

test("a missing target fails for each cause that lands on one file, and only for those", () => {
  for (const cause of ["standards", "catalog", "devkit", "agent-definition", "skill", "instruction-file", "configuration"]) {
    const findings = [...COMPLETE, { id: "DEP-F05", kind: "missed-by-gate", breaks: { artifact: "docs/plan.md", rule: "r" }, cause }];
    assert.deepEqual(messages(findings), [`DEP-F05: the cause \`${cause}\` lands on one file, and the Finding has no \`target\``]);
  }
  for (const cause of ["specification", "missing-check", "workflow", "gate", "none"]) {
    const findings = [...COMPLETE, { id: "DEP-F05", kind: "missed-by-gate", breaks: { artifact: "docs/plan.md", rule: "r" }, cause }];
    assert.deepEqual(messages(findings), []);
  }
});

test("a target that is not a repository and a path, or names another repository, fails", () => {
  assert.deepEqual(messages(replace("DEP-F03", { target: "standards/testing.md" })), ["DEP-F03: `target` is not a `repository` and a `path`"]);
  assert.deepEqual(messages(replace("DEP-F03", { target: { repository: "aidlc-sandbox/service", path: "pom.xml" } })), [
    "DEP-F03: `target` names aidlc-sandbox/service, neither the Home nor the Reference repository: one of aidlc-sandbox/aidlc, aidlc-sandbox/reference",
  ]);
});

test("an Improvement on a Finding with no actionable cause fails", () => {
  assert.deepEqual(messages(replace("DEP-F04", { improvement: "DEP-I04" })), ["DEP-F04: `improvement` DEP-I04 on a Finding whose cause is `none`: no actionable cause, no Improvement"]);
});

test("Findings that share an Improvement with different cause or target fail; with the same, they pass", () => {
  const shared = [...COMPLETE, { id: "DEP-F05", kind: "friction", evidence: ["red-draft:202"], cause: "workflow", improvement: "DEP-I02" }];
  assert.deepEqual(messages(shared), []);
  const otherCause = [...COMPLETE, { id: "DEP-F05", kind: "friction", evidence: ["red-draft:202"], cause: "gate", improvement: "DEP-I02" }];
  assert.deepEqual(messages(otherCause), ["DEP-I02 is shared by DEP-F02, DEP-F05 with different `cause`: DEP-F02 workflow no target; DEP-F05 gate no target"]);
  const otherTarget = [
    ...COMPLETE,
    { id: "DEP-F05", kind: "missed-by-gate", breaks: { artifact: "docs/plan.md", rule: "r" }, cause: "standards", target: { repository: REFERENCE, path: "standards/security.md" }, improvement: "DEP-I03" },
  ];
  assert.deepEqual(messages(otherTarget), [
    `DEP-I03 is shared by DEP-F03, DEP-F05 with different \`target\`: DEP-F03 standards ${REFERENCE}:standards/testing.md; DEP-F05 standards ${REFERENCE}:standards/security.md`,
  ]);
});

test("a recurred-after that names no applied Improvement of the pack fails", () => {
  assert.deepEqual(messages(replace("DEP-F01", { "recurred-after": "aidlc-sandbox/earlier#OLD-I09" })), [
    "DEP-F01: `recurred-after` names aidlc-sandbox/earlier#OLD-I09, which is no applied Improvement of the evidence pack",
  ]);
});

test("a recurred-after naming an Improvement that did not change the Finding's target fails", () => {
  assert.deepEqual(messages(replace("DEP-F03", { "recurred-after": "aidlc-sandbox/earlier#OLD-I01" })), [
    `DEP-F03: \`recurred-after\` names aidlc-sandbox/earlier#OLD-I01, which did not change ${REFERENCE}:standards/testing.md`,
  ]);
  assert.deepEqual(messages(replace("DEP-F02", { "recurred-after": "aidlc-sandbox/earlier#OLD-I01" })), [
    "DEP-F02: `recurred-after` names aidlc-sandbox/earlier#OLD-I01, and the Finding has no `target` it could have changed",
  ]);
});

test("a recurred-after naming an Improvement applied after the Finding's earliest event fails", () => {
  const late = [...COMPLETE, { id: "DEP-F05", kind: "friction", evidence: ["red-draft:202"], cause: "standards", target: { repository: REFERENCE, path: "standards/testing.md" }, "recurred-after": "aidlc-sandbox/earlier#OLD-I02" }];
  assert.deepEqual(messages(late), [`DEP-F05: \`recurred-after\` names aidlc-sandbox/earlier#OLD-I02, which did not change ${REFERENCE}:standards/testing.md before the Finding's earliest event red-draft:202`]);
});

test("a friction Finding that omits recurred-after although an applied Improvement changed its target before its earliest event fails", () => {
  assert.deepEqual(messages(without("DEP-F01", "recurred-after")), [
    `DEP-F01: no \`recurred-after\`, although aidlc-sandbox/earlier#OLD-I01 changed ${HOME}:${SKILL} on 2026-12-01T09:00:00+01:00, before the Finding's earliest event review:101 (2026-12-05T10:00:00Z)`,
  ]);
});

test("an Improvement applied after the earliest event needs no recurred-after", () => {
  const after = [...COMPLETE, { id: "DEP-F05", kind: "friction", evidence: ["red-draft:202"], cause: "standards", target: { repository: REFERENCE, path: "standards/testing.md" }, improvement: "DEP-I03" }];
  assert.deepEqual(messages(after), []);
});

test("dates compare as instants, whatever their offset", () => {
  // 09:30+01:00 is 08:30Z, before the event at 09:00Z.
  const pack = { ...PACK, improvements: { ...PACK.improvements, applied: [...PACK.improvements.applied, { improvement: "x#Y-I01", repository: REFERENCE, sha: "c", date: "2026-12-06T09:30:00+01:00", files: ["standards/security.md"] }] } };
  const findings = [...COMPLETE, { id: "DEP-F05", kind: "friction", evidence: ["red-draft:202"], cause: "standards", target: { repository: REFERENCE, path: "standards/security.md" } }];
  assert.deepEqual(messages(findings, {}, pack).length, 1);
  assert.deepEqual(messages([...COMPLETE, { ...findings.at(-1)!, "recurred-after": "x#Y-I01" }], {}, pack), []);
});

test("every malformed Finding and every orphan event is named, not only the first", () => {
  const findings = [
    { id: "DEP-F01", kind: "friction", cause: "skill" },
    { id: "DEP-F01", kind: "missed-by-gate", cause: "none", improvement: "DEP-I01" },
    "not a finding",
  ];
  assert.deepEqual(messages(findings), [
    "DEP-F01: a friction Finding with no `evidence`: it cites no event of the pack",
    "DEP-F01: the cause `skill` lands on one file, and the Finding has no `target`",
    "DEP-F01: is a duplicate identifier",
    "DEP-F01: a missed-by-gate Finding with no `breaks`: it names the approved Artifact (`artifact`) and the self-check item or Standards rule it breaks (`rule`)",
    "DEP-F01: `improvement` DEP-I01 on a Finding whose cause is `none`: no actionable cause, no Improvement",
    "finding 3 is not a mapping",
    "event review:101 (changes-requested, https://github.com/aidlc-sandbox/service/pull/1#pullrequestreview-101) is cited by no Finding",
    "event gap:aidlc-sandbox/service#1:code:contract (gap, https://github.com/aidlc-sandbox/service/pull/1) is cited by no Finding",
    "event red-draft:202 (red-draft, https://github.com/aidlc-sandbox/app/pull/1#issuecomment-202) is cited by no Finding",
  ]);
});

test("a Retrospective with no front matter or no list of findings fails", () => {
  assert.deepEqual(checkRetrospective({ retrospective: { path: RETROSPECTIVE, frontMatter: null }, pack: PACK }), [{ path: RETROSPECTIVE, message: "has no front matter" }]);
  assert.deepEqual(messages(null), ["`findings` is missing or not a list"]);
  assert.deepEqual(messages(COMPLETE, { findings: "DEP-F01" }), ["`findings` is missing or not a list"]);
});

test("a run with no event and no Finding passes", () => {
  assert.deepEqual(messages([], {}, { ...PACK, events: [] }), []);
});

test("a missing or malformed pack fails on the pack's path, and the Findings are still checked", () => {
  assert.deepEqual(check(COMPLETE, {}, null), [{ path: EVIDENCE_PACK, message: "is missing: the Retrospective explains the events of its evidence pack" }]);
  assert.deepEqual(check(replace("DEP-F04", { cause: "x" }), {}, { events: "none" }), [
    { path: EVIDENCE_PACK, message: "is not an evidence pack: `events` is not a list of events with `id` and `at`" },
    { path: RETROSPECTIVE, message: 'DEP-F04: unknown `cause` "x": one of standards, catalog, devkit, specification, agent-definition, skill, instruction-file, configuration, missing-check, workflow, gate, none' },
  ]);
});
