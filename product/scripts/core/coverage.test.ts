import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkEpicCoverage, checkPlanCoverage, rulesOfIndex, type Artifact } from "./coverage.ts";

const RULES = ["DEP-BR-001", "DEP-BR-002", "DEP-BR-003", "DEP-BR-004"];

const plan = (frontMatter: Record<string, unknown> = { id: "DEP-PLAN" }): Artifact => ({ path: "docs/plan.md", frontMatter });
const epic = (n: string, covers: unknown): Artifact => ({ path: `docs/epics/DEP-E${n}-x.md`, frontMatter: { id: `DEP-E${n}`, covers } });
const story = (epicId: string, s: string, covers: unknown): Artifact => ({
  path: `docs/stories/${epicId}-S${s}-x.md`,
  frontMatter: { id: `${epicId}-S${s}`, epic: epicId, covers },
});
const messages = (problems: { message: string }[]) => problems.map((p) => p.message);

test("rulesOfIndex reads the Rules table of the real index, and nothing from the other tables", () => {
  const rules = rulesOfIndex(readFileSync("checks/golden/specification/depreciation.index.md", "utf8"));
  assert.equal(rules.length, 123);
  assert.equal(rules[0], "DEP-BR-001");
  assert.ok(rules.includes("DEP-BR-097"));
  assert.ok(rules.every((r) => /^DEP-BR-\d{3}$/.test(r)));
});

test("plan: every rule in some epic's covers passes", () => {
  const problems = checkPlanCoverage({ rules: RULES, plan: plan(), epics: [epic("01", ["DEP-BR-001", "DEP-BR-002"]), epic("02", ["DEP-BR-003", "DEP-BR-004"])] });
  assert.deepEqual(problems, []);
});

test("plan: a rule in two epics' covers is covered (at least one)", () => {
  const problems = checkPlanCoverage({
    rules: RULES,
    plan: plan(),
    epics: [epic("01", ["DEP-BR-001", "DEP-BR-002", "DEP-BR-004"]), epic("02", ["DEP-BR-003", "DEP-BR-004"])],
  });
  assert.deepEqual(problems, []);
});

test("plan: every uncovered rule is reported by its identifier, on the Plan", () => {
  const problems = checkPlanCoverage({ rules: RULES, plan: plan(), epics: [epic("01", ["DEP-BR-002"])] });
  assert.deepEqual(problems, [
    { path: "docs/plan.md", message: "DEP-BR-001 is in no epic's `covers` and not excluded in the Plan" },
    { path: "docs/plan.md", message: "DEP-BR-003 is in no epic's `covers` and not excluded in the Plan" },
    { path: "docs/plan.md", message: "DEP-BR-004 is in no epic's `covers` and not excluded in the Plan" },
  ]);
});

test("plan: a rule excluded in the Plan with a reason is not uncovered", () => {
  const problems = checkPlanCoverage({
    rules: RULES,
    plan: plan({ id: "DEP-PLAN", excludes: [{ rule: "DEP-BR-004", reason: "Legacy migration, out of the Run." }] }),
    epics: [epic("01", ["DEP-BR-001", "DEP-BR-002", "DEP-BR-003"])],
  });
  assert.deepEqual(problems, []);
});

test("plan: an exclusion without a reason does not count as a reason", () => {
  const problems = checkPlanCoverage({
    rules: RULES,
    plan: plan({ id: "DEP-PLAN", excludes: [{ rule: "DEP-BR-004", reason: "  " }] }),
    epics: [epic("01", ["DEP-BR-001", "DEP-BR-002", "DEP-BR-003"])],
  });
  assert.deepEqual(messages(problems), ["DEP-BR-004 is excluded without a reason"]);
});

test("plan: excluding a rule the specification does not have, twice, or one an epic covers is reported", () => {
  const problems = checkPlanCoverage({
    rules: RULES,
    plan: plan({
      id: "DEP-PLAN",
      excludes: [
        { rule: "DEP-BR-009", reason: "r" },
        { rule: "DEP-BR-004", reason: "r" },
        { rule: "DEP-BR-004", reason: "r" },
        { rule: "DEP-BR-001", reason: "r" },
        { reason: "r" },
      ],
    }),
    epics: [epic("01", ["DEP-BR-001", "DEP-BR-002", "DEP-BR-003"])],
  });
  assert.deepEqual(messages(problems), [
    "DEP-BR-009 is excluded but is not a rule of the specification",
    "DEP-BR-004 is excluded twice",
    "DEP-BR-001 is excluded but covered by DEP-E01",
    "`excludes` row 5 has no `rule` that is a rule identifier",
  ]);
});

test("plan: examples, user functions and sections in covers cover no rule", () => {
  const problems = checkPlanCoverage({
    rules: ["DEP-BR-001"],
    plan: plan(),
    epics: [epic("01", ["DEP-EX-01", "DEP-UF-01", "DEP-5.4"])],
  });
  assert.deepEqual(messages(problems), ["DEP-BR-001 is in no epic's `covers` and not excluded in the Plan"]);
});

test("plan: malformed front matter is reported, not taken as coverage", () => {
  const problems = checkPlanCoverage({
    rules: ["DEP-BR-001"],
    plan: plan({ id: "DEP-PLAN", excludes: "DEP-BR-001" }),
    epics: [epic("01", "DEP-BR-001"), { path: "docs/epics/DEP-E02-x.md", frontMatter: null }],
  });
  assert.deepEqual(problems, [
    { path: "docs/epics/DEP-E01-x.md", message: "`covers` is not a list of identifiers" },
    { path: "docs/epics/DEP-E02-x.md", message: "has no `id` in its front matter" },
    { path: "docs/epics/DEP-E02-x.md", message: "has no YAML front matter" },
    { path: "docs/plan.md", message: "`excludes` is not a list of `rule` and `reason`" },
    { path: "docs/plan.md", message: "DEP-BR-001 is in no epic's `covers` and not excluded in the Plan" },
  ]);
});

test("epic: every rule of the epic's covers in one of its stories passes", () => {
  const problems = checkEpicCoverage({
    epic: epic("01", ["DEP-BR-001", "DEP-BR-002", "DEP-EX-03"]),
    stories: [story("DEP-E01", "01", ["DEP-BR-001"]), story("DEP-E01", "02", ["DEP-BR-002", "DEP-BR-001"])],
  });
  assert.deepEqual(problems, []);
});

test("epic: every rule no story covers is reported by its identifier, on the epic", () => {
  const problems = checkEpicCoverage({
    epic: epic("01", ["DEP-BR-001", "DEP-BR-002", "DEP-BR-003"]),
    stories: [story("DEP-E01", "01", ["DEP-BR-002"])],
  });
  assert.deepEqual(problems, [
    { path: "docs/epics/DEP-E01-x.md", message: "DEP-BR-001 is in DEP-E01's `covers` but in none of its stories'" },
    { path: "docs/epics/DEP-E01-x.md", message: "DEP-BR-003 is in DEP-E01's `covers` but in none of its stories'" },
  ]);
});

test("epic: another epic's stories do not cover this epic's rules", () => {
  const problems = checkEpicCoverage({
    epic: epic("01", ["DEP-BR-001"]),
    stories: [story("DEP-E02", "01", ["DEP-BR-001"])],
  });
  assert.deepEqual(messages(problems), ["DEP-BR-001 is in DEP-E01's `covers` but in none of its stories'"]);
});

test("epic: an epic without stories has every rule uncovered", () => {
  const problems = checkEpicCoverage({ epic: epic("01", ["DEP-BR-001", "DEP-UF-01"]), stories: [] });
  assert.deepEqual(messages(problems), ["DEP-BR-001 is in DEP-E01's `covers` but in none of its stories'"]);
});
