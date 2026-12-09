import { test } from "node:test";
import assert from "node:assert/strict";
import { markdownToAdf, paragraph, plainText, type AdfNode } from "./adf.ts";

test("Markdown becomes the ADF nodes that mean the same", () => {
  const nodes = markdownToAdf("## Head\n\nA **bold** `code` and *em*.\n\n- one\n- two\n\n1. first\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n\n> quoted\n\n```ts\nx\n```\n\n---\n");
  assert.deepEqual(
    nodes.map((n) => n.type),
    ["heading", "paragraph", "bulletList", "orderedList", "table", "blockquote", "codeBlock", "rule"],
  );
  assert.deepEqual(nodes[1]!.content, [
    { type: "text", text: "A " },
    { type: "text", text: "bold", marks: [{ type: "strong" }] },
    { type: "text", text: " " },
    { type: "text", text: "code", marks: [{ type: "code" }] },
    { type: "text", text: " and " },
    { type: "text", text: "em", marks: [{ type: "em" }] },
    { type: "text", text: "." },
  ]);
  assert.equal(nodes[4]!.content![0]!.content![0]!.type, "tableHeader");
  assert.equal(plainText(nodes), "Head\nA bold code and em.\none\ntwo\nfirst\na\nb\n1\n2\nquoted\nx\n");
});

test("a link is only its text unless links are kept; raw HTML and details blocks are left out", () => {
  const md = "See [the Plan](https://github.com/x/y) and <b>tag</b>.\n\n<details><summary>Agent record</summary>\n\n| a |\n| - |\n</details>\n\nEnd.";
  const plain = markdownToAdf(md);
  assert.equal(plainText(plain), "See the Plan and tag.\nEnd.\n");
  const marks = (nodes: readonly AdfNode[]): string[] => nodes.flatMap((n) => [...(n.marks ?? []).map((m) => m.type), ...marks(n.content ?? [])]);
  assert.ok(!marks(plain).includes("link"));
  assert.ok(marks(markdownToAdf(md, { links: true })).includes("link"));
});

test("a code mark stands alone, as ADF requires", () => {
  assert.deepEqual(paragraph("**bold `code`**").content, [
    { type: "text", text: "bold ", marks: [{ type: "strong" }] },
    { type: "text", text: "code", marks: [{ type: "code" }] },
  ]);
});

test("a heading inside a list item or a quote becomes a bold paragraph", () => {
  const [quote] = markdownToAdf("> ### Title\n> text");
  assert.equal(quote!.type, "blockquote");
  assert.deepEqual(quote!.content![0], { type: "paragraph", content: [{ type: "text", text: "Title", marks: [{ type: "strong" }] }] });
});
