import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  checkIndexFreshness,
  indexSpecification,
  renderIndex,
  sha256,
  type IndexResult,
  type Problem,
  type SpecificationIndex,
} from "./specification-index.ts";

// A small specification that follows the format contract. Line numbers matter: the comments
// give the line of each element that a test refers to.
const CONFORMING = [
  "# Functional specification: Widgets", //                                    1
  "",
  "## Document control",
  "",
  "| Item | Value |", //                                                         5
  "| --- | --- |",
  "| Version | 1.4 |",
  "",
  "Rules are identified as `WID-BR-nnn`.",
  "", //                                                                        10
  "## 1 Scope",
  "",
  "### 1.1 Purpose",
  "",
  "**WID-BR-001 One widget per order.** An order holds one widget.", //        15
  "",
  "This explains WID-BR-001 and WID-BR-002 to the reader.",
  "",
  "### 1.2 Users",
  "", //                                                                        20
  "- UF-01 Order a widget: customer.",
  "- UF-02 Cancel an order.",
  "",
  "## 2 Pricing",
  "", //                                                                        25
  "**WID-BR-002 Price.** The price is computed as follows:",
  "",
  "- base price;",
  "- plus tax, as WID-BR-001 requires one widget.",
  "", //                                                                        30
  "The legacy system priced by hand, unlike WID-BR-002 today.",
  "",
  "**EX-01 A priced widget.**",
  "",
  "Inputs: one widget; see WID-BR-002.", //                                     35
  "",
  "| Item | Price |",
  "| --- | --- |",
  "| Widget | 10.00 |",
  "", //                                                                        40
  "The price includes WID-BR-001 again.",
  "",
  "## Appendix A Rule index",
  "",
  "- WID-BR-001 One widget per order (1.1)", //                                 45
  "- WID-BR-002 Price (2)",
  "",
].join("\n");

function conforms(text: string, code = "WID"): SpecificationIndex {
  const result = indexSpecification(text, code);
  if ("problems" in result) assert.fail(`expected it to conform: ${JSON.stringify(result.problems)}`);
  return result.index;
}

function problems(text: string, code = "WID"): Problem[] {
  const result: IndexResult = indexSpecification(text, code);
  if ("index" in result) assert.fail("expected it to be refused");
  return result.problems;
}

/** Asserts that the specification is refused with a problem at `line` whose message contains `words`. */
function refused(text: string, line: number | null, words: string, code = "WID"): void {
  const found = problems(text, code);
  assert.ok(
    found.some((p) => p.line === line && p.message.includes(words)),
    `expected a problem at line ${line} containing "${words}", got ${JSON.stringify(found)}`,
  );
}

/** The conforming specification with line `line` (1-based) replaced by `replacement` lines. */
function withLine(line: number, ...replacement: string[]): string {
  const lines = CONFORMING.split("\n");
  lines.splice(line - 1, 1, ...replacement);
  return lines.join("\n");
}

// --- the index -------------------------------------------------------------------------------

test("records the version from the document control and the SHA-256 of the file", () => {
  const index = conforms(CONFORMING);
  assert.equal(index.code, "WID");
  assert.equal(index.version, "1.4");
  assert.equal(index.sha256, sha256(CONFORMING));
  assert.match(index.sha256, /^[0-9a-f]{64}$/);
});

test("lists sections with their line ranges, qualified by the code, the preamble without an identifier", () => {
  assert.deepEqual(conforms(CONFORMING).sections, [
    { id: null, title: "Document control", lines: { start: 3, end: 9 } },
    { id: "WID-1", title: "Scope", lines: { start: 11, end: 22 } },
    { id: "WID-1.1", title: "Purpose", lines: { start: 13, end: 17 } },
    { id: "WID-1.2", title: "Users", lines: { start: 19, end: 22 } },
    { id: "WID-2", title: "Pricing", lines: { start: 24, end: 41 } },
    { id: "Appendix A", title: "Rule index", lines: { start: 43, end: 46 } },
  ]);
});

test("lists rules, examples and user functions with their innermost section and their lines", () => {
  const index = conforms(CONFORMING);
  assert.deepEqual(
    index.rules.map(({ id, title, section, lines }) => ({ id, title, section, lines })),
    [
      { id: "WID-BR-001", title: "One widget per order", section: "WID-1.1", lines: { start: 15, end: 15 } },
      // The rule's lead-in ends with a colon, so the list belongs to it; the prose after does not.
      { id: "WID-BR-002", title: "Price", section: "WID-2", lines: { start: 26, end: 29 } },
    ],
  );
  // An example ends at its last table; the prose after it belongs to the section.
  assert.deepEqual(index.examples, [{ id: "WID-EX-01", title: "A priced widget", section: "WID-2", lines: { start: 33, end: 39 } }]);
  assert.deepEqual(index.userFunctions, [
    { id: "WID-UF-01", title: "Order a widget", section: "WID-1.2", lines: { start: 21, end: 21 } },
    { id: "WID-UF-02", title: "Cancel an order", section: "WID-1.2", lines: { start: 22, end: 22 } },
  ]);
});

test("'cited by' lists the sections, rules and examples that cite a rule, in order, without itself or the appendices", () => {
  const citedBy = Object.fromEntries(conforms(CONFORMING).rules.map((r) => [r.id, r.citedBy]));
  assert.deepEqual(citedBy, {
    // Line 17 (section 1.1), the list of WID-BR-002 (line 29), the prose after the example (line 41, section 2).
    "WID-BR-001": ["WID-1.1", "WID-BR-002", "WID-2"],
    // Line 17 (section 1.1), the prose of section 2 (line 31), the example (line 35); not its own heading.
    "WID-BR-002": ["WID-1.1", "WID-2", "WID-EX-01"],
  });
});

test("renders a deterministic index file with the version and hash in its front matter", () => {
  const index = conforms(CONFORMING);
  const text = renderIndex(index);
  assert.equal(text, renderIndex(conforms(CONFORMING)));
  assert.ok(text.startsWith(`---\ncode: WID\nversion: "1.4"\nsha256: ${index.sha256}\n---\n`));
  assert.ok(text.includes("| WID-BR-001 | One widget per order | WID-1.1 | 15 | WID-1.1, WID-BR-002, WID-2 |"));
  assert.ok(text.includes("| WID-EX-01 | A priced widget | WID-2 | 33-39 |"));
  assert.ok(text.includes("|  | Document control | 3-9 |"));
});

test("escapes a pipe in a title so that the table keeps its columns", () => {
  const text = renderIndex(conforms(withLine(15, "**WID-BR-001 Either | or.** An order holds one widget.")));
  assert.ok(text.includes("| WID-BR-001 | Either \\| or | WID-1.1 | 15 |"));
});

test("indexes the real synthetic specification (Depreciation)", () => {
  const text = readFileSync(new URL("../../../checks/fixtures/specification/depreciation.md", import.meta.url), "utf8");
  const index = conforms(text, "DEP");
  assert.equal(index.version, "2.3");
  assert.equal(index.rules.length, 123);
  assert.equal(index.examples.length, 15);
  assert.equal(index.userFunctions.length, 12);
  const rule = (id: string) => index.rules.find((r) => r.id === id)!;
  // Facts checked by hand when ADR-0009 was decided: DEP-BR-097 cites DEP-BR-027; section 6.2 does not.
  assert.deepEqual(rule("DEP-BR-027").citedBy, ["DEP-BR-097"]);
  assert.deepEqual(rule("DEP-BR-003").section, "DEP-3.1");
  assert.ok(rule("DEP-BR-050").citedBy.includes("DEP-BR-003"));
  assert.ok(index.sections.some((s) => s.id === "DEP-18.1.1"));
});

// --- the format contract ---------------------------------------------------------------------

test("refuses an unnumbered section after section 1", () => {
  refused(withLine(19, "### Users"), 19, `heading "### Users" is not numbered: expected "### 1.2 Users"`);
});

test("refuses a section number that does not follow its predecessor", () => {
  refused(withLine(24, "## 3 Pricing"), 24, "section 3 follows section 1.2: expected 2");
  refused(withLine(19, "### 2.2 Users"), 19, "section 2.2 follows section 1.1: expected 1.2");
});

test("refuses a section number whose depth does not match its heading level", () => {
  refused(withLine(19, "#### 1.2 Users"), 19, "section 1.2 is a level-4 heading");
});

test("refuses a section numbered twice", () => {
  refused(withLine(24, "## 1 Pricing"), 24, "section 1 is numbered twice, on lines 11 and 24");
});

test("refuses a numbered section after an appendix, and a subsection inside an appendix", () => {
  refused(`${CONFORMING}\n## 3 Late\n`, 48, "after an appendix");
  refused(`${CONFORMING}\n### A.1 Detail\n`, 48, "inside an appendix");
});

test("refuses appendices out of order", () => {
  refused(withLine(43, "## Appendix B Rule index"), 43, "expected appendix A");
});

test("refuses a specification without a title, or with two", () => {
  refused(withLine(1, ""), null, "no title heading");
  refused(withLine(9, "# Another title"), 9, "a second title heading");
});

test("refuses a specification without a numbered section", () => {
  refused("# T\n\n## Document control\n\n| Version | 1 |\n", null, "no numbered section");
});

test("refuses a malformed rule heading", () => {
  const malformed = "malformed rule heading";
  refused(withLine(15, "**WID-BR-001 One widget per order** An order holds one widget."), 15, malformed);
  refused(withLine(15, "**WID-BR-01 One widget per order.** An order holds one widget."), 15, malformed);
  refused(withLine(15, "**WID-BR-001.** An order holds one widget."), 15, malformed);
  refused(withLine(15, "**WID-BR-001 One widget per order. An order holds one widget."), 15, malformed);
});

test("refuses a rule whose code is not the Bounded context's", () => {
  refused(withLine(15, "**ORD-BR-001 One widget per order.** An order holds one widget."), 15, "uses the code ORD: the specification's code is WID");
});

test("refuses a rule heading that is not at the start of a paragraph", () => {
  refused(withLine(15, "Some lead-in text.", "**WID-BR-001 One widget per order.** An order holds one widget."), 16, "not at the start of a paragraph");
});

test("refuses a malformed example heading and a malformed user function", () => {
  refused(withLine(33, "**EX-1 A priced widget.**"), 33, "malformed example heading");
  refused(withLine(33, "**WID-EX-01 A priced widget.**"), 33, "malformed example heading");
  refused(withLine(21, "- UF-1 Order a widget: customer."), 21, "malformed user function");
});

test("refuses a duplicate identifier", () => {
  refused(withLine(26, "**WID-BR-001 Price.** The price is computed as follows:"), 26, "duplicate identifier WID-BR-001: defined on lines 15 and 26");
  refused(withLine(22, "- UF-01 Cancel an order."), 22, "duplicate identifier WID-UF-01");
  refused(`${withLine(43, "**EX-01 Another.**", "", "## Appendix A Rule index")}`, 43, "duplicate identifier WID-EX-01");
});

test("refuses a citation of a rule that does not exist", () => {
  refused(withLine(17, "This explains WID-BR-009."), 17, "cites WID-BR-009, which no rule defines");
});

test("refuses rules, examples and user functions outside the numbered sections", () => {
  refused(withLine(9, "**WID-BR-003 Early.** Defined in the preamble."), 9, "before section 1");
  refused(withLine(45, "", "**WID-BR-003 Late.** Defined in an appendix."), 46, "in an appendix");
});

test("refuses a specification without a version, or with two", () => {
  refused(withLine(7, "| Status | Approved |"), null, "no document version");
  refused(withLine(7, "| Version | 1.4 |", "| Version | 1.5 |"), 8, "more than one Version row");
  refused(withLine(7, "| Version |  |"), 7, "Version row of the document control is empty");
});

test("a Version column header of the change history is not the version", () => {
  const index = conforms(withLine(8, "", "| Version | Date | Summary |", "| --- | --- | --- |", "| 1.4 | 2026-01-01 | First |"));
  assert.equal(index.version, "1.4");
});

test("refuses a specification without rules", () => {
  const text = CONFORMING.split("\n")
    .filter((l) => !/WID-BR-/.test(l))
    .join("\n");
  refused(text, null, "defines no rule");
});

test("refuses a code that is not upper-case letters and digits", () => {
  refused(CONFORMING, null, "is not upper-case letters and digits", "wid");
});

test("reports every problem at once, in the order of the lines", () => {
  const found = problems(withLine(15, "**WID-BR-01 One widget per order.**").replace("### 1.2 Users", "### Users"));
  assert.deepEqual(
    found.map((p) => p.line),
    [15, 17, 19, 29, 41],
  );
});

// --- index freshness -------------------------------------------------------------------------

test("the freshness check passes when the index was built from the specification as it is", () => {
  assert.deepEqual(checkIndexFreshness(CONFORMING, renderIndex(conforms(CONFORMING))), []);
});

test("the freshness check fails when the specification's hash differs from the index's", () => {
  const index = renderIndex(conforms(CONFORMING));
  const changed = CONFORMING.replace("10.00", "11.00");
  const [message, ...rest] = checkIndexFreshness(changed, index);
  assert.equal(rest.length, 0);
  assert.match(message!, /the specification changed without its index/);
  assert.ok(message!.includes(sha256(changed)));
  assert.ok(message!.includes(sha256(CONFORMING)));
});

test("the freshness check fails when the index has no hash", () => {
  assert.match(checkIndexFreshness(CONFORMING, "# Specification index\n")[0]!, /no sha256/);
});
