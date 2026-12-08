import assert from "node:assert/strict";
import test from "node:test";
import type { Artifact } from "./coverage.ts";
import { appTasksOf, checkDesigns, declaredStates, mockFindings, renderedState, renderPlan, withKit, type DesignFolder, type DesignSnapshot } from "./design.ts";

const MOCK = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="mock-states" content="list empty confirm" />
  </head>
  <body>
    <ds-page-layout pageTitle="Category parameters">
      <div slot="content">
        <ds-table caption="Versions" data-when="list confirm"><table><tbody><tr><td>BLDG</td></tr></tbody></table></ds-table>
        <ds-table caption="Versions" emptyMessage="No version yet" data-when="empty"></ds-table>
      </div>
    </ds-page-layout>
    <ds-dialog title="Propose" kind="form" data-when="confirm"></ds-dialog>
  </body>
</html>
`;

const story = (id: string, tasks: Array<[string, string[]]>): Artifact => ({
  path: `docs/stories/${id}-x.md`,
  frontMatter: { id, epic: id.slice(0, 7), tasks: tasks.map(([target, operations], i) => ({ id: `${id}-T${i + 1}`, target, operations })) },
});

const STORIES = [
  story("DEP-E01-S01", [["depreciation-service", ["depreciation-service#openPeriod"]]]),
  story("DEP-E01-S02", [
    ["depreciation-service", ["depreciation-service#proposeCategoryParameters"]],
    ["depreciation-app", ["depreciation-service#proposeCategoryParameters", "depreciation-service#listCategoryParameters"]],
  ]),
  story("DEP-E02-S01", [["depreciation-service", ["depreciation-service#getProfile"]]]),
];
const TARGETS = [
  { id: "depreciation-service", kind: "service" },
  { id: "depreciation-app", kind: "app" },
];

const BODY = `
# DEP-E01 Design proposal

## Screens

| Screen | Stories |
| --- | --- |
| Category parameters | DEP-E01-S02 |

## Category parameters

Data: \`depreciation-service#listCategoryParameters\`; proposing calls depreciation-service#proposeCategoryParameters.

![list](screens/category-parameters--list.png)
![empty](screens/category-parameters--empty.png)
![confirm](screens/category-parameters--confirm.png)

## Badge mapping

None.

## Open questions

None.
`;

function folder(overrides: Partial<DesignFolder> = {}, front: Record<string, unknown> = {}): DesignFolder {
  return {
    epic: "DEP-E01",
    files: ["design.md", "mocks/category-parameters.html"],
    design: {
      path: "docs/designs/DEP-E01/design.md",
      frontMatter: { id: "DEP-E01", epic: "DEP-E01", stories: ["DEP-E01-S02"], targets: ["depreciation-app"], screens: ["category-parameters"], ...front },
      body: BODY,
    },
    mocks: { "category-parameters": MOCK },
    ...overrides,
  };
}

const snapshot = (f: DesignFolder, rest: Partial<DesignSnapshot> = {}): DesignSnapshot => ({ stories: STORIES, targets: TARGETS, folders: [f], epic: "DEP-E01", rendered: false, ...rest });
const messages = (s: DesignSnapshot): string[] => checkDesigns(s).map((p) => p.message);

test("a well-formed design proposal passes, before and after its images are rendered", () => {
  assert.deepEqual(messages(snapshot(folder())), []);
  const images = ["list", "empty", "confirm"].map((s) => `screens/category-parameters--${s}.png`);
  assert.deepEqual(messages(snapshot(folder({ files: ["design.md", "mocks/category-parameters.html", ...images] }), { rendered: true, epic: null })), []);
});

test("Design draws the stories with an app Task: their stories, Targets and operations", () => {
  assert.deepEqual(appTasksOf("DEP-E01", STORIES, TARGETS), {
    stories: ["DEP-E01-S02"],
    targets: ["depreciation-app"],
    operations: ["depreciation-service#listCategoryParameters", "depreciation-service#proposeCategoryParameters"],
  });
  // An epic with no app Task skips Design.
  assert.deepEqual(appTasksOf("DEP-E02", STORIES, TARGETS).stories, []);
  assert.ok(messages(snapshot(folder({ epic: "DEP-E02" }), { epic: "DEP-E02" })).some((m) => m === "DEP-E02 has no story with a Task on an `app` Target on main: it has no Design"));
});

test("the mock refuses each of the three violations with its message: a script, a style attribute, an unused state", () => {
  assert.deepEqual(mockFindings(MOCK), []);
  assert.deepEqual(mockFindings(MOCK.replace("</body>", "<script>alert(1)</script></body>")), ["the mock has a script: a mock never runs code, the renderer adds the static kit"]);
  assert.deepEqual(mockFindings(MOCK.replace('<ds-dialog title="Propose"', '<ds-dialog style="color: red" title="Propose"')), [
    "the mock has a style attribute: the static kit draws the ds- tags from their inputs",
  ]);
  assert.deepEqual(mockFindings(MOCK.replace('content="list empty confirm"', 'content="list empty confirm error"')), ["the state error is declared but unused: no element shows it with data-when"]);
});

test("a mock that runs or loads anything, uses other HTML, or names states badly is refused", () => {
  const found = (from: string, to: string): string[] => mockFindings(MOCK.replace(from, to));
  assert.deepEqual(found("<ds-page-layout", '<ds-page-layout onclick="x()"'), ["the mock has the event handler attribute onclick, which is a script"]);
  assert.deepEqual(found("</head>", "<style>p{}</style></head>"), ["the mock has a style element: the static kit draws the ds- tags from their inputs"]);
  assert.deepEqual(found("<td>BLDG</td>", '<td><a href="https://example.com">BLDG</a></td>'), ["the mock links a URL with a scheme: a mock loads nothing"]);
  assert.deepEqual(found("<td>BLDG</td>", '<td><a href="/categories/BLDG">BLDG</a></td>'), []);
  assert.deepEqual(found("<td>BLDG</td>", '<td><img alt="" src="x.png"><button>Go</button></td>'), ["the mock uses <img>, <button>: only ds- tags of the design system, and plain HTML for text"]);
  assert.deepEqual(found('data-when="empty"', 'data-when="empty gone"'), ["the state gone is used in data-when but not declared"]);
  assert.deepEqual(found('content="list empty confirm"', 'content=""'), [
    'the mock declares no state in <meta name="mock-states">',
    "the state list is used in data-when but not declared",
    "the state confirm is used in data-when but not declared",
    "the state empty is used in data-when but not declared",
  ]);
  assert.deepEqual(found('content="list empty confirm"', 'content="list empty confirm Bad_State"'), ['the state "Bad_State" is not a kebab-case name', "the state Bad_State is declared but unused: no element shows it with data-when"]);
  // A comment is not part of the page.
  assert.deepEqual(found("<body>", "<body><!-- no <script> here, nor style=\"\" -->"), []);
});

test("the front matter names the epic, its app stories and Targets, and screens that each have a mock", () => {
  assert.deepEqual(messages(snapshot(folder({}, { id: "DEP-E01-S02", stories: ["DEP-E01-S01"], targets: ["depreciation-service"] }))), [
    "`id` must be DEP-E01: a design proposal takes its epic's identifier",
    "`stories` must list the stories of DEP-E01 with a Task on an `app` Target: DEP-E01-S02, not DEP-E01-S01",
    "`targets` must list the `app` Targets of those Tasks: depreciation-app, not depreciation-service",
  ]);
  const extraScreen = messages(snapshot(folder({}, { screens: ["category-parameters", "account-mapping"] })));
  assert.deepEqual(extraScreen, ["is missing: the screen account-mapping has one mock"]);
  const orphan = messages(snapshot(folder({ mocks: { "category-parameters": MOCK, old: MOCK } })));
  assert.deepEqual(orphan, ["is the mock of no screen listed in `screens`"]);
});

test("the body shows every state of every screen, ends with Badge mapping and Open questions, and cites only the app Tasks' operations", () => {
  const without = (text: string) => ({ ...folder().design!, body: BODY.replace(text, "") });
  assert.deepEqual(messages(snapshot(folder({ design: without("![empty](screens/category-parameters--empty.png)\n") }))), ["does not show screens/category-parameters--empty.png: every state of every screen is shown"]);
  assert.deepEqual(messages(snapshot(folder({ design: { ...folder().design!, body: `${BODY}\n![x](screens/category-parameters--gone.png)\n` } }))), [
    "shows screens/category-parameters--gone.png, which is no declared state of a screen's mock",
  ]);
  assert.deepEqual(messages(snapshot(folder({ design: without("## Badge mapping\n\nNone.\n\n") }))), ['the body lacks the section "## Badge mapping"']);
  const late = { ...folder().design!, body: BODY.replace("## Screens", "## Notes\n\n## Screens") };
  assert.deepEqual(messages(snapshot(folder({ design: late }))), ["the body opens with Screens, then a section per screen, and ends with Badge mapping and Open questions"]);
  const cites = { ...folder().design!, body: BODY.replace("Data:", "Data: depreciation-service#openPeriod, and [a](design.md#L3);") };
  assert.deepEqual(messages(snapshot(folder({ design: cites }))), ["cites depreciation-service#openPeriod, which no `app` Task of DEP-E01 names: its data comes from the operations of those Tasks"]);
});

test("once rendered, screens/ holds exactly one image per screen and state, and nothing else is in the folder", () => {
  const files = ["design.md", "mocks/category-parameters.html", "screens/category-parameters--list.png", "screens/category-parameters--old.png", "notes.txt"];
  const found = checkDesigns(snapshot(folder({ files }), { rendered: true }));
  assert.deepEqual(
    found.map((p) => `${p.path}: ${p.message}`),
    [
      "docs/designs/DEP-E01/notes.txt: is not part of a design proposal: design.md, mocks/<screen>.html and screens/<screen>--<state>.png",
      "docs/designs/DEP-E01/screens/category-parameters--empty.png: is missing: the adapter renders every state of every mock",
      "docs/designs/DEP-E01/screens/category-parameters--confirm.png: is missing: the adapter renders every state of every mock",
      "docs/designs/DEP-E01/screens/category-parameters--old.png: is the image of no declared state of a screen's mock",
    ],
  );
});

test("a named epic without a design proposal, or without a manifest, fails", () => {
  assert.deepEqual(messages(snapshot(folder(), { folders: [] })), ["holds no design proposal of DEP-E01"]);
  assert.deepEqual(messages(snapshot(folder(), { targets: null })), ["is missing or does not parse: a design proposal draws the screens of `app` Targets"]);
  assert.deepEqual(messages(snapshot(folder({ design: null }))), ["is missing"]);
});

test("the renderer plans one image per screen and declared state, adds the kit, and reads what it drew", () => {
  assert.deepEqual(declaredStates(MOCK), ["list", "empty", "confirm"]);
  assert.deepEqual(
    renderPlan({ "category-parameters": MOCK, "account-mapping": MOCK.replace("list empty confirm", "list") }).map((r) => r.image),
    ["screens/account-mapping--list.png", "screens/category-parameters--list.png", "screens/category-parameters--empty.png", "screens/category-parameters--confirm.png"],
  );
  const page = withKit(MOCK, "file:///kit/ds-kit.css", "file:///kit/ds-kit.js");
  assert.match(page, /<link rel="stylesheet" href="file:\/\/\/kit\/ds-kit.css">\n<\/head>/);
  assert.match(page, /<script src="file:\/\/\/kit\/ds-kit.js"><\/script>\n<script>document.documentElement.setAttribute\('data-render-height'/);
  assert.throws(() => withKit("<p>no head</p>", "a", "b"), /no <\/head>/);

  assert.deepEqual(renderedState('<html data-ds-kit="ready" data-ds-kit-state="empty" data-render-height="1460">', "empty"), { findings: [], height: 1460 });
  assert.deepEqual(renderedState('<html data-ds-kit="ready" data-ds-kit-state="list" data-render-height="300">', "list").height, 720);
  assert.deepEqual(renderedState('<html data-ds-kit="ready" data-ds-kit-state="list" data-render-height="90000">', "list").height, 6000);
  assert.deepEqual(renderedState('<html data-ds-kit="ready" data-ds-kit-state="list" data-ds-kit-problems="unknown tag ds-card; state x is declared but unused">', "confirm").findings, [
    "the kit showed the state list",
    "unknown tag ds-card",
    "state x is declared but unused",
  ]);
  assert.deepEqual(renderedState("<html>", "list").findings, ["the static kit did not run"]);
});
