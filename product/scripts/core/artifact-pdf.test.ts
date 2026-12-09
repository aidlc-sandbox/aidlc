import { test } from "node:test";
import assert from "node:assert/strict";
import { artifactHtml, imagePaths, imageType, pdfName, resolvePath } from "./artifact-pdf.ts";

const DESIGN = [
  "---",
  "id: DEP-E01",
  "---",
  "",
  "# DEP-E01 Design proposal",
  "",
  "![Category parameters, the list](screens/category-parameters--list.png)",
  "![Missing](screens/missing.png)",
  "![Remote](https://example.com/a.png)",
  "",
  "See the [mock](mocks/category-parameters.html) and <script>alert(1)</script> here.",
  "",
  "| a | b |",
  "| --- | --- |",
  "| 1 | 2 |",
].join("\n");

test("the PDF of an Artifact is named by its id and the short commit", () => {
  assert.equal(pdfName("DEP-E01", "4f9e2c1aabbccdd"), "DEP-E01_4f9e2c1.pdf");
});

test("the images an Artifact shows are found relative to its path, and only images", () => {
  assert.deepEqual(imagePaths(DESIGN, "docs/designs/DEP-E01/design.md"), ["docs/designs/DEP-E01/screens/category-parameters--list.png", "docs/designs/DEP-E01/screens/missing.png"]);
  assert.equal(resolvePath("docs/epics/a.md", "../plan.md"), "docs/plan.md");
  assert.equal(resolvePath("docs/a.md", "../../../x.png"), null);
  assert.equal(resolvePath("docs/a.md", "/etc/passwd"), null);
  assert.equal(imageType("a/b.PNG"), "image/png");
  assert.equal(imageType("a/b.html"), null);
});

test("a design proposal's page embeds its PNGs; links keep their text; raw HTML is shown as text; nothing can run or fetch", () => {
  const html = artifactHtml({
    markdown: DESIGN,
    path: "docs/designs/DEP-E01/design.md",
    repository: "northwind/depreciation",
    commit: "4f9e2c1aabbccdd",
    images: { "docs/designs/DEP-E01/screens/category-parameters--list.png": "data:image/png;base64,AAAA" },
  });
  assert.match(html, /<img src="data:image\/png;base64,AAAA" alt="Category parameters, the list">/);
  assert.match(html, /<em>\[Missing\]<\/em>/);
  assert.match(html, /<em>\[Remote\]<\/em>/);
  assert.doesNotMatch(html, /<a |example\.com|mocks\/category/);
  assert.match(html, /See the mock and &lt;script&gt;alert\(1\)&lt;\/script&gt; here\./);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"/);
  assert.match(html, /<h1>DEP-E01 Design proposal<\/h1>/);
  assert.doesNotMatch(html, /^id: DEP-E01/m);
  assert.match(html, /<table>/);
  assert.match(html, /<footer>docs\/designs\/DEP-E01\/design\.md of northwind\/depreciation at commit 4f9e2c1<\/footer>/);
});
