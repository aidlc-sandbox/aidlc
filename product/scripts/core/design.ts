// The checks of an epic's design proposal, and the pure part of its renderer (spec, "Artifacts,
// identifiers and formats", Design proposal; "The Claude Code adapter", After the Agent).
//
// A design proposal is the folder `docs/designs/<epic>/`:
// - `design.md`, whose front matter carries `id` and `epic` (the epic), `stories` (every story of
//   the epic with a Task on an `app` Target), `targets` (those `app` Targets) and `screens` (the
//   kebab-case names of its screens). Its body has the sections Screens, Badge mapping and Open
//   questions; it shows every rendered state of every screen as an image
//   `screens/<screen>--<state>.png`, and cites only Contract operations of the epic's `app`
//   Tasks;
// - `mocks/<screen>.html`, one per screen: `ds-` tags and plain HTML for text, its states declared
//   in `<meta name="mock-states">` and shown by `data-when`, and nothing that runs or loads: no
//   script, no event handler, no `style` attribute or element, no URL with a scheme;
// - `screens/<screen>--<state>.png`, one per screen and state, which the adapter renders with the
//   Devkit's static kit after the Agent and nobody writes by hand.
// Where the self-check of the Skill `design-proposal` runs, the images are not rendered yet; the
// required check of a Delivery repository also checks that `screens/` holds exactly them.
//
// The snapshot is already read and parsed; the core reports every problem, and an empty list
// means the check passes.

import type { Artifact, Problem } from "./coverage.ts";
import { parseIdentifier } from "./identifiers.ts";

export const DESIGNS = "docs/designs";
export const SECTIONS = ["Screens", "Badge mapping", "Open questions"] as const;

/** One folder `docs/designs/<epic>/`: every file in it, relative to it, and what they hold. */
export type DesignFolder = {
  epic: string;
  /** Every file of the folder, relative to it, such as `mocks/list.html`. */
  files: readonly string[];
  /** `design.md` with its front matter and body; null when it is missing. */
  design: (Artifact & { body: string }) | null;
  /** The text of each mock, by screen name (`mocks/<screen>.html`). */
  mocks: Readonly<Record<string, string>>;
};

export type DesignSnapshot = {
  /** Every story, with its front matter: `id`, `epic` and `tasks` (`id`, `target`, `operations`). */
  stories: readonly Artifact[];
  /** The Targets of `docs/repositories.yaml` with their kind; null when it is missing or does not parse. */
  targets: ReadonlyArray<{ id: string; kind: string }> | null;
  folders: readonly DesignFolder[];
  /** Check this epic, which must have a design proposal; null to check every folder. */
  epic: string | null;
  /** Whether `screens/` must hold exactly the rendered image of every screen and state. */
  rendered: boolean;
};

const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const META_STATES = /<meta\b[^>]*\bname\s*=\s*["']mock-states["'][^>]*>/i;
const CONTENT = /\bcontent\s*=\s*["']([^"']*)["']/i;
// Plain HTML for text structure; every other element is a `ds-` tag of the design system.
const PLAIN = new Set<string>(
  "html head meta title body div span p section header footer main nav article aside h1 h2 h3 h4 h5 h6 dl dt dd ul ol li table caption colgroup col thead tbody tfoot tr th td strong em b i u s small sub sup code kbd abbr time mark q blockquote br hr a".split(
    " ",
  ),
);
// An attribute value that leaves the page: a URL with a scheme, or protocol-relative.
const URL_WITH_SCHEME = /\s(?:href|src|srcset|action|formaction|data|poster|background|cite)\s*=\s*["']?\s*(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

/**
 * The elements of an HTML text, comments left out, that are neither plain HTML for text nor
 * allowed by `allowed`, in order of first use. Shared by the Design's mocks and an app's
 * templates (FDS-001).
 */
export function foreignElements(html: string, allowed: (tag: string) => boolean): string[] {
  const other = new Set<string>();
  for (const match of html.replace(/<!--[\s\S]*?-->/g, "").matchAll(/<([a-z][a-z0-9-]*)\b/gi)) {
    const tag = match[1]!.toLowerCase();
    if (!PLAIN.has(tag) && !allowed(tag)) other.add(tag);
  }
  return [...other];
}

/** The image of one screen in one state, relative to the design folder. */
export function screenImage(screen: string, state: string): string {
  return `screens/${screen}--${state}.png`;
}

/** The states a mock declares, in order. */
export function declaredStates(mock: string): string[] {
  const meta = META_STATES.exec(mock)?.[0];
  const content = meta === undefined ? undefined : CONTENT.exec(meta)?.[1];
  return content === undefined ? [] : content.split(/\s+/).filter((s) => s !== "");
}

/** The states that `data-when` attributes name, in order of first use. */
export function usedStates(mock: string): string[] {
  const used = new Set<string>();
  for (const match of mock.matchAll(/\sdata-when\s*=\s*["']([^"']*)["']/gi)) for (const s of match[1]!.split(/\s+/)) if (s !== "") used.add(s);
  return [...used];
}

/**
 * What makes a mock unfit to render, before any browser opens it: a script, a `style` attribute
 * or element, an element that is neither plain HTML for text nor a `ds-` tag, anything that loads
 * a URL, and states that are not declared, not used, or badly named.
 */
export function mockFindings(mock: string): string[] {
  const findings: string[] = [];
  const text = mock.replace(/<!--[\s\S]*?-->/g, "");
  if (/<script\b/i.test(text)) findings.push("the mock has a script: a mock never runs code, the renderer adds the static kit");
  const handler = /<[a-z][^>]*\s(on[a-z]+)\s*=/i.exec(text);
  if (handler) findings.push(`the mock has the event handler attribute ${handler[1]}, which is a script`);
  if (/<[a-z][^>]*\sstyle\s*=/i.test(text)) findings.push("the mock has a style attribute: the static kit draws the ds- tags from their inputs");
  if (/<style\b/i.test(text)) findings.push("the mock has a style element: the static kit draws the ds- tags from their inputs");
  if (URL_WITH_SCHEME.test(text)) findings.push("the mock links a URL with a scheme: a mock loads nothing");
  if (/<meta\b[^>]*\bhttp-equiv\b/i.test(text)) findings.push("the mock has a meta http-equiv: a mock loads nothing");
  // A script or a style element is reported above.
  const other = foreignElements(text, (tag) => tag.startsWith("ds-") || tag === "script" || tag === "style");
  if (other.length > 0) findings.push(`the mock uses ${other.map((t) => `<${t}>`).join(", ")}: only ds- tags of the design system, and plain HTML for text`);

  const declared = declaredStates(text);
  if (declared.length === 0) findings.push('the mock declares no state in <meta name="mock-states">');
  for (const state of declared) if (!NAME.test(state)) findings.push(`the state "${state}" is not a kebab-case name`);
  const duplicates = declared.filter((s, i) => declared.indexOf(s) !== i);
  if (duplicates.length > 0) findings.push(`the state ${duplicates[0]} is declared twice`);
  const used = usedStates(text);
  for (const state of used) if (!declared.includes(state)) findings.push(`the state ${state} is used in data-when but not declared`);
  for (const state of declared) if (!used.includes(state)) findings.push(`the state ${state} is declared but unused: no element shows it with data-when`);
  return findings;
}

/** The epic's stories that have a Task on an `app` Target, and those Targets and the operations of those Tasks. */
export function appTasksOf(epic: string, stories: readonly Artifact[], targets: ReadonlyArray<{ id: string; kind: string }>): { stories: string[]; targets: string[]; operations: string[] } {
  const apps = new Set(targets.filter((t) => t.kind === "app").map((t) => t.id));
  const result = { stories: new Set<string>(), targets: new Set<string>(), operations: new Set<string>() };
  for (const story of stories) {
    const front = story.frontMatter;
    if (front?.["epic"] !== epic || typeof front["id"] !== "string" || !Array.isArray(front["tasks"])) continue;
    for (const task of front["tasks"] as unknown[]) {
      const t = task as { target?: unknown; operations?: unknown } | null;
      if (typeof t?.target !== "string" || !apps.has(t.target)) continue;
      result.stories.add(front["id"]);
      result.targets.add(t.target);
      if (Array.isArray(t.operations)) for (const o of t.operations) if (typeof o === "string") result.operations.add(o);
    }
  }
  return { stories: [...result.stories].sort(), targets: [...result.targets].sort(), operations: [...result.operations].sort() };
}

export function checkDesigns(snapshot: DesignSnapshot): Problem[] {
  const problems: Problem[] = [];
  const at = (path: string, message: string): void => {
    problems.push({ path, message });
  };
  if (snapshot.targets === null) {
    at("docs/repositories.yaml", "is missing or does not parse: a design proposal draws the screens of `app` Targets");
    return problems;
  }
  const folders = snapshot.epic === null ? snapshot.folders : snapshot.folders.filter((f) => f.epic === snapshot.epic);
  if (snapshot.epic !== null && folders.length === 0) at(`${DESIGNS}/${snapshot.epic}`, `holds no design proposal of ${snapshot.epic}`);
  for (const folder of folders) checkFolder(folder, snapshot, at);
  return problems;
}

function checkFolder(folder: DesignFolder, snapshot: DesignSnapshot, at: (path: string, message: string) => void): void {
  const base = `${DESIGNS}/${folder.epic}`;
  const epic = parseIdentifier(folder.epic);
  if (epic?.kind !== "epic") {
    at(base, "is not named after an epic: a design proposal takes its epic's identifier");
    return;
  }
  const app = appTasksOf(folder.epic, snapshot.stories, snapshot.targets!);
  if (app.stories.length === 0) at(base, `${folder.epic} has no story with a Task on an \`app\` Target on main: it has no Design`);

  for (const file of folder.files) {
    const kind = file === "design.md" || /^mocks\/[^/]+\.html$/.test(file) || /^screens\/[^/]+\.png$/.test(file);
    if (!kind) at(`${base}/${file}`, "is not part of a design proposal: design.md, mocks/<screen>.html and screens/<screen>--<state>.png");
  }

  const design = folder.design;
  if (design === null) {
    at(`${base}/design.md`, "is missing");
    return;
  }
  const path = design.path;
  const front = design.frontMatter;
  if (front === null) {
    at(path, "has no YAML front matter");
    return;
  }
  if (front["id"] !== folder.epic) at(path, `\`id\` must be ${folder.epic}: a design proposal takes its epic's identifier`);
  if (front["epic"] !== folder.epic) at(path, `\`epic\` must be ${folder.epic}`);
  const sameSet = (key: string, expected: readonly string[], what: string): void => {
    const value = front[key];
    if (!Array.isArray(value) || !value.every((v) => typeof v === "string")) {
      at(path, `\`${key}\` must list ${what}`);
      return;
    }
    const missing = expected.filter((e) => !value.includes(e));
    const extra = (value as string[]).filter((v) => !expected.includes(v));
    if (missing.length > 0 || extra.length > 0) at(path, `\`${key}\` must list ${what}: ${expected.join(", ") || "none"}${extra.length > 0 ? `, not ${extra.join(", ")}` : ""}`);
  };
  sameSet("stories", app.stories, `the stories of ${folder.epic} with a Task on an \`app\` Target`);
  sameSet("targets", app.targets, "the `app` Targets of those Tasks");

  const screens = front["screens"];
  const names: string[] = [];
  if (!Array.isArray(screens) || screens.length === 0 || !screens.every((s) => typeof s === "string")) at(path, "`screens` must list the kebab-case name of every screen, at least one");
  else
    for (const screen of screens as string[]) {
      if (!NAME.test(screen)) at(path, `the screen "${screen}" is not a kebab-case name`);
      else if (names.includes(screen)) at(path, `the screen ${screen} is listed twice`);
      else names.push(screen);
    }

  const headings = [...design.body.matchAll(/^## (.+?)\s*$/gm)].map((m) => m[1]!);
  const missing = SECTIONS.filter((s) => !headings.includes(s));
  if (missing.length > 0) at(path, `the body lacks the section${missing.length === 1 ? "" : "s"} ${missing.map((s) => `"## ${s}"`).join(", ")}`);
  else if (headings.indexOf("Screens") !== 0 || headings.at(-1) !== "Open questions" || headings.at(-2) !== "Badge mapping") {
    at(path, "the body opens with Screens, then a section per screen, and ends with Badge mapping and Open questions");
  }

  const planned = new Set<string>();
  for (const screen of names) {
    const mock = folder.mocks[screen];
    if (mock === undefined) {
      at(`${base}/mocks/${screen}.html`, `is missing: the screen ${screen} has one mock`);
      continue;
    }
    for (const finding of mockFindings(mock)) at(`${base}/mocks/${screen}.html`, finding);
    for (const state of declaredStates(mock)) planned.add(screenImage(screen, state));
  }
  for (const screen of Object.keys(folder.mocks)) if (!names.includes(screen)) at(`${base}/mocks/${screen}.html`, "is the mock of no screen listed in `screens`");

  const shown = new Set([...design.body.matchAll(/\]\(\s*(screens\/[^)\s]+)\s*\)/g)].map((m) => m[1]!));
  for (const image of planned) if (!shown.has(image)) at(path, `does not show ${image}: every state of every screen is shown`);
  for (const image of shown) if (!planned.has(image)) at(path, `shows ${image}, which is no declared state of a screen's mock`);

  const targetIds = new Set(snapshot.targets!.map((t) => t.id));
  const cited = new Set<string>();
  for (const match of design.body.matchAll(/\b([a-z0-9]+(?:-[a-z0-9]+)*)#([A-Za-z][A-Za-z0-9_]*)\b/g)) if (targetIds.has(match[1]!)) cited.add(match[0]);
  for (const operation of cited) {
    if (!app.operations.includes(operation)) at(path, `cites ${operation}, which no \`app\` Task of ${folder.epic} names: its data comes from the operations of those Tasks`);
  }

  if (snapshot.rendered) {
    const images = new Set(folder.files.filter((f) => f.startsWith("screens/")));
    for (const image of planned) if (!images.has(image)) at(`${base}/${image}`, "is missing: the adapter renders every state of every mock");
    for (const image of images) if (!planned.has(image)) at(`${base}/${image}`, "is the image of no declared state of a screen's mock");
  }
}

// The renderer: every declared state of every mock, drawn by the Devkit's static kit in a
// headless browser at 1280 pixels, light theme. The executor (design-render.ts) runs the browser.

export const WIDTH = 1280;
/** The height the page is first laid out at, and the least height of an image. */
export const MIN_HEIGHT = 720;
export const MAX_HEIGHT = 6000;

/** One image to render. */
export type RenderItem = { screen: string; state: string; image: string };

/** Every image of the mocks, screen by screen in name order, states in declared order. */
export function renderPlan(mocks: Readonly<Record<string, string>>): RenderItem[] {
  return Object.keys(mocks)
    .sort()
    .flatMap((screen) => declaredStates(mocks[screen]!).map((state) => ({ screen, state, image: screenImage(screen, state) })));
}

/**
 * The page the browser opens: the mock with the kit's stylesheet and script added, and after them
 * the renderer's own script, which records the height of the drawn page on `<html>`.
 */
export function withKit(mock: string, stylesheet: string, script: string): string {
  if (!/<\/head>/i.test(mock) || !/<\/body>/i.test(mock)) throw new Error("the mock has no </head> or no </body>");
  const measure = "document.documentElement.setAttribute('data-render-height', String(Math.ceil(document.documentElement.scrollHeight)));";
  return mock
    .replace(/<\/head>/i, () => `<link rel="stylesheet" href="${stylesheet}">\n</head>`)
    .replace(/<\/body>/i, () => `<script src="${script}"></script>\n<script>${measure}</script>\n</body>`);
}

/** What the DOM the browser dumped for one state says: the kit's problems, and the height to capture. */
export function renderedState(dom: string, state: string): { findings: string[]; height: number } {
  const html = /<html\b[^>]*>/i.exec(dom)?.[0] ?? "";
  const attribute = (name: string): string | undefined => new RegExp(`\\s${name}="([^"]*)"`).exec(html)?.[1];
  const measured = Number(attribute("data-render-height"));
  const height = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, Number.isFinite(measured) ? measured : MIN_HEIGHT));
  if (attribute("data-ds-kit") !== "ready") return { findings: ["the static kit did not run"], height };
  const findings: string[] = [];
  const shown = attribute("data-ds-kit-state");
  if (shown !== state) findings.push(`the kit showed the state ${shown || "none"}`);
  const problems = attribute("data-ds-kit-problems");
  if (problems) findings.push(...problems.split("; "));
  return { findings, height };
}
