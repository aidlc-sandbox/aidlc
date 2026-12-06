import { test } from "node:test";
import assert from "node:assert/strict";
import { parseIdentifier } from "./identifiers.ts";

test("a Task identifier names its story, epic and Bounded context", () => {
  assert.deepEqual(parseIdentifier("DEP-E01-S03-T2"), {
    kind: "task",
    context: "DEP",
    epic: "DEP-E01",
    story: "DEP-E01-S03",
  });
});

test("a story identifier names its epic", () => {
  assert.deepEqual(parseIdentifier("DEP-E01-S03"), {
    kind: "story",
    context: "DEP",
    epic: "DEP-E01",
  });
});

test("the Plan, an epic and an architecture decision carry only their Bounded context", () => {
  assert.deepEqual(parseIdentifier("DEP-PLAN"), { kind: "plan", context: "DEP" });
  assert.deepEqual(parseIdentifier("DEP-E01"), { kind: "epic", context: "DEP" });
  assert.deepEqual(parseIdentifier("DEP-AD-001"), { kind: "decision", context: "DEP" });
});

test("an identifier of no known form is refused", () => {
  for (const id of ["", "dep-E01", "DEP-E1", "DEP-E01-S3", "DEP-AD-1", "DEP-E01-T2", "DEP-BR-045"]) {
    assert.equal(parseIdentifier(id), null, id);
  }
});
