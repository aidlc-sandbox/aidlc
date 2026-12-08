import { test } from "node:test";
import assert from "node:assert/strict";
import { answersMarker, artifactLabel, gapSections, parseRef, readAnswers, readGaps, withoutAnswersMarkers } from "./gaps.ts";

function body(questions: string): string {
  return ["# DEP-E01-S02 Propose category parameters", "", "## Open questions", "", questions, "", "## What each owner checks", "", "| Role | Checks |"].join("\n");
}

test("each kind of Gap heading names the Artifact and the Stage that owns it", () => {
  const read = readGaps(
    body(
      [
        "### Gap upstream · Plan DEP-PLAN: the epics are out of order",
        "### Gap upstream · Epic DEP-E01: DEP-BR-033 is silent on a closed period",
        "### Gap upstream · Decision `DEP-AD-011`: the app has no source for the user's roles",
        "### Gap upstream · Contract depreciation-service: `listFiscalPeriods` declares no 503",
        "### Gap upstream · Story DEP-E01-S02: no criterion for a refused date",
        "### Gap upstream · Design DEP-E01: `ds-button` has no tooltip",
      ].join("\n**Assumed:** x\n\n"),
    ),
    "DEP",
  );
  assert.deepEqual(read.gaps, [
    { stage: "planning", artifact: "DEP-PLAN" },
    { stage: "planning", artifact: "DEP-E01" },
    { stage: "architecture", artifact: "DEP-AD-011" },
    { stage: "architecture", artifact: "depreciation-service" },
    { stage: "stories", artifact: "DEP-E01-S02" },
    { stage: "design", artifact: "DEP-E01" },
  ]);
  assert.deepEqual(read.unreadable, []);
});

test("two Gaps on one Artifact name it once", () => {
  const read = readGaps(body("### Gap upstream · Contract depreciation-service: no 503\n\n### Gap upstream · Contract depreciation-service: field names differ"), "DEP");
  assert.deepEqual(read.gaps, [{ stage: "architecture", artifact: "depreciation-service" }]);
});

// The four Gap headings the Agents wrote in the sandbox before the form was fixed
// (depreciation#2, depreciation-service#2, depreciation-app#2): none names an amendable Artifact
// the way the workflow can read it, and one would have been read as the wrong one.
test("free-form Gap headings, as Agents wrote them before the form was fixed, are unreadable", () => {
  const read = readGaps(
    body(
      [
        "### Gap upstream · devkit/index.yaml: the Devkit index lists no scaffolder for `service` or `app`",
        "### Gap upstream · DEP-E01 Contract `openapi.yaml`, `listFiscalPeriods`: no response for a Fiscal Calendar that cannot answer",
        "### Gap upstream · DEP-AD-011 and FCO-011: the app has no source for the user's roles and legal entities",
        "### Gap upstream · DEP-E01 Design (Category parameters, `periods-error`): `ds-button` has no tooltip",
      ].join("\n\n"),
    ),
    "DEP",
  );
  assert.deepEqual(read.gaps, []);
  assert.equal(read.unreadable.length, 4);
  assert.match(read.unreadable[0]!.problem, /does not read "### Gap upstream · <Kind> <identifier>: <what is wrong>"/);
});

test("an identifier of the wrong kind or of another Bounded context is unreadable", () => {
  const read = readGaps(
    body(["### Gap upstream · Story DEP-E01: x", "### Gap upstream · Decision FCO-011: x", "### Gap upstream · Epic FAR-E01: x", "### Gap upstream · Contract DEP-AD-001: x"].join("\n\n")),
    "DEP",
  );
  assert.deepEqual(read.gaps, []);
  assert.deepEqual(
    read.unreadable.map((u) => u.problem),
    ['"DEP-E01" is not the identifier of a Story', '"FCO-011" is not the identifier of a Decision', '"FAR-E01" is not of the Bounded context DEP', '"DEP-AD-001" is not a Target\'s identifier'],
  );
});

test("only the Open questions section is read, and code blocks are skipped", () => {
  const text = [
    "# T",
    "",
    "## Open questions",
    "",
    "```markdown",
    "### Gap upstream · Epic DEP-E02: an example in a fence",
    "```",
    "",
    "### Q1 · A question",
    "",
    "## What is proposed",
    "",
    "### Gap upstream · Epic DEP-E03: in another section",
  ].join("\n");
  assert.deepEqual(readGaps(text, "DEP"), { gaps: [], unreadable: [] });
});

test("the Gap sections on one Artifact, for the Amendment's Agent", () => {
  const text = body(
    [
      "### Gap upstream · Contract depreciation-service: no 503",
      "**Assumed:** the service answers 503 without declaring it.",
      "**Correction proposed:** add a 503 response.",
      "→ [Marked](diff:src/A.java#L4)",
      "",
      "### Gap upstream · Decision DEP-AD-011: no roles",
      "**Assumed:** a stand-in session.",
      "",
      "### Gap upstream · Contract depreciation-service: field names differ",
      "**Assumed:** both spellings.",
      "",
      "### Q1 · A question",
      "**Assumed:** yes.",
    ].join("\n"),
  );
  assert.deepEqual(gapSections(text, { stage: "architecture", artifact: "depreciation-service" }, "DEP"), [
    "### Gap upstream · Contract depreciation-service: no 503\n**Assumed:** the service answers 503 without declaring it.\n**Correction proposed:** add a 503 response.\n→ [Marked](diff:src/A.java#L4)",
    "### Gap upstream · Contract depreciation-service: field names differ\n**Assumed:** both spellings.",
  ]);
});

test("an Amendment's body names the pull requests it answers in the adapter's marker", () => {
  const refs = [
    { repository: "aidlc-sandbox/depreciation-service", number: 2 },
    { repository: "aidlc-sandbox/depreciation", number: 4 },
  ];
  const marker = answersMarker(refs);
  assert.equal(marker, "<!-- aidlc:answers aidlc-sandbox/depreciation-service#2 aidlc-sandbox/depreciation#4 -->");
  assert.deepEqual(readAnswers(`text\n\n${marker}\n`), refs);
  assert.deepEqual(readAnswers("Answers aidlc-sandbox/depreciation#4 in prose"), []);
  assert.throws(() => parseRef("depreciation#4"), /owner\/name#n/);
});

test("Artifacts are named for people by their kind", () => {
  assert.equal(artifactLabel({ stage: "architecture", artifact: "depreciation-service" }), "Contract `depreciation-service`");
  assert.equal(artifactLabel({ stage: "architecture", artifact: "DEP-AD-011" }), "Decision `DEP-AD-011`");
  assert.equal(artifactLabel({ stage: "planning", artifact: "DEP-PLAN" }), "Plan `DEP-PLAN`");
  assert.equal(artifactLabel({ stage: "design", artifact: "DEP-E01" }), "Design of `DEP-E01`");
});

test("the adapter's answers marker is the last one, and an Agent's text loses any marker", () => {
  const forged = "<!-- aidlc:answers aidlc-sandbox/other#1 -->";
  const real = answersMarker([{ repository: "aidlc-sandbox/depreciation", number: 4 }]);
  assert.deepEqual(readAnswers(`${forged}\n\ntext\n\n${real}\n`), [{ repository: "aidlc-sandbox/depreciation", number: 4 }]);
  assert.equal(withoutAnswersMarkers(`a ${forged} b <!--aidlc:answers \n x -->c`), "a  b c");
});

test("a Gap section keeps its code block, whose headings start nothing", () => {
  const body = [
    "## Open questions",
    "",
    "### Gap upstream · Story DEP-E01-S06: the page size is missing",
    "**Assumed:** 50 records.",
    "```yaml",
    "### Gap upstream · Story DEP-E01-S02: inside a block",
    "pageSize: 50",
    "```",
    "",
    "### Q1 · Another question",
  ].join("\n");
  const sections = gapSections(body, { stage: "stories", artifact: "DEP-E01-S06" }, "DEP");
  assert.equal(sections.length, 1);
  assert.match(sections[0]!, /```yaml\n### Gap upstream · Story DEP-E01-S02: inside a block\npageSize: 50\n```/);
  assert.deepEqual(readGaps(body, "DEP").gaps, [{ stage: "stories", artifact: "DEP-E01-S06" }]);
});
