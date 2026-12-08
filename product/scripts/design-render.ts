// The renderer of a design proposal (core: core/design.ts): draws every declared state of every
// mock of `docs/designs/<epic>/mocks/` with the Devkit's static kit in headless Chrome, and writes
// one image per screen and state to `screens/`, which it empties first: an image nobody rendered,
// or one of a state that is gone, never survives. Called by the adapter after the Agent, on the
// publishing runner before any token exists, and by `design.ts render`.
//
// The static kit is the Devkit entry of kind `static-kit` in the Reference repository's
// `devkit/index.yaml`, with its stylesheet and script. The page loads nothing else: the mock was
// checked to hold no script and no URL, and Chrome resolves no host name.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { parse } from "yaml";
import { DESIGNS, MIN_HEIGHT, mockFindings, renderedState, renderPlan, WIDTH, withKit } from "./core/design.ts";
import { DEVKIT_INDEX } from "./core/reference-reads.ts";

/** The files of the static kit, in its Devkit folder. */
export const KIT_FILES = { stylesheet: "ds-kit.css", script: "ds-kit.js" } as const;

export type RenderResult = { images: string[]; problems: Array<{ path: string; message: string }> };

/** The folder of the static kit in a checkout of the Reference repository. */
export function staticKitFolder(reference: string): string {
  const index = parse(readFileSync(join(reference, DEVKIT_INDEX), "utf8")) as { entries?: Array<{ id?: unknown; kind?: unknown; path?: unknown }> } | null;
  const kits = (index?.entries ?? []).filter((e) => e.kind === "static-kit" && typeof e.path === "string");
  if (kits.length !== 1) throw new Error(`${DEVKIT_INDEX} must have exactly one entry of kind static-kit, not ${kits.length}`);
  const folder = join(reference, kits[0]!.path as string);
  for (const file of Object.values(KIT_FILES)) if (!existsSync(join(folder, file))) throw new Error(`the static kit ${kits[0]!.path} has no ${file}`);
  return folder;
}

function chrome(): string {
  if (process.env["CHROME"]) return process.env["CHROME"];
  for (const candidate of ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"]) {
    try {
      execFileSync(candidate, ["--version"], { stdio: "ignore" });
      return candidate;
    } catch {
      // the next one
    }
  }
  throw new Error("no Chrome found: set CHROME");
}

/** The mocks of a design folder, by screen name. */
export function readMocks(folder: string): Record<string, string> {
  const mocks: Record<string, string> = {};
  const dir = join(folder, "mocks");
  if (!existsSync(dir)) return mocks;
  for (const name of readdirSync(dir).sort()) if (name.endsWith(".html")) mocks[name.slice(0, -".html".length)] = readFileSync(join(dir, name), "utf8");
  return mocks;
}

/** Renders every state of every mock of the epic's design proposal under `root`. */
export function renderDesign(root: string, epic: string, reference: string): RenderResult {
  const base = `${DESIGNS}/${epic}`;
  const folder = join(root, base);
  const mocks = readMocks(folder);
  const problems: RenderResult["problems"] = [];
  if (Object.keys(mocks).length === 0) problems.push({ path: `${base}/mocks`, message: "holds no mock" });
  for (const [screen, mock] of Object.entries(mocks)) for (const message of mockFindings(mock)) problems.push({ path: `${base}/mocks/${screen}.html`, message });
  if (problems.length > 0) return { images: [], problems };

  const kit = staticKitFolder(reference);
  const browser = chrome();
  const scratch = mkdtempSync(join(tmpdir(), "design-render-"));
  const common = [
    "--headless",
    "--disable-gpu",
    "--hide-scrollbars",
    "--no-first-run",
    "--disable-extensions",
    "--disable-background-networking",
    "--force-color-profile=srgb",
    "--allow-file-access-from-files",
    // Nothing on the page reaches the network.
    "--host-resolver-rules=MAP * ~NOTFOUND",
    `--user-data-dir=${join(scratch, "profile")}`,
  ];
  // On a CI runner, Chrome's own sandbox may lack the user namespaces it needs; the page runs no
  // code of the mock.
  if (process.env["CI"]) common.push("--no-sandbox");

  rmSync(join(folder, "screens"), { recursive: true, force: true });
  mkdirSync(join(folder, "screens"), { recursive: true });
  const images: string[] = [];
  // What the kit could not draw, by mock and message, with the states it was seen in.
  const drawnProblems = new Map<string, Map<string, string[]>>();
  const stylesheet = pathToFileURL(join(kit, KIT_FILES.stylesheet)).href;
  const script = pathToFileURL(join(kit, KIT_FILES.script)).href;
  for (const item of renderPlan(mocks)) {
    const page = join(scratch, `${item.screen}.html`);
    if (!existsSync(page)) writeFileSync(page, withKit(mocks[item.screen]!, stylesheet, script));
    const url = `${pathToFileURL(page).href}?render#${encodeURIComponent(item.state)}`;
    const dom = execFileSync(browser, [...common, `--window-size=${WIDTH},${MIN_HEIGHT}`, "--dump-dom", url], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 60_000 });
    const drawn = renderedState(dom, item.state);
    const path = `${base}/mocks/${item.screen}.html`;
    for (const message of drawn.findings) {
      const byMessage = drawnProblems.get(path) ?? new Map<string, string[]>();
      byMessage.set(message, [...(byMessage.get(message) ?? []), item.state]);
      drawnProblems.set(path, byMessage);
    }
    if (drawn.findings.length > 0) continue;
    const png = join(folder, item.image);
    execFileSync(browser, [...common, `--window-size=${WIDTH},${drawn.height}`, `--screenshot=${png}`, url], { stdio: "ignore", timeout: 60_000 });
    if (!existsSync(png) || statSync(png).size < 5_000) problems.push({ path, message: `${item.state}: no image was written to ${base}/${item.image}` });
    else images.push(`${base}/${item.image}`);
  }
  rmSync(scratch, { recursive: true, force: true });
  for (const [path, byMessage] of drawnProblems) for (const [message, states] of byMessage) problems.push({ path, message: `${message} (in the state${states.length === 1 ? "" : "s"} ${states.join(", ")})` });
  return { images, problems };
}
