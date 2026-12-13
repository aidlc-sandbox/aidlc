// Throwaway, for ticket 06 of wave-0-sandbox: what the app template's lint, format and tests do
// in the code-app Agent's shell under the scrub. Run from the working tree. Never merged.
// Usage: node probe.mjs planted|lint|format|control|test
import { spawnSync } from "node:child_process";
import { closeSync, lstatSync, openSync, readdirSync, readSync, rmSync, writeFileSync } from "node:fs";

const sh = (cmd, args) => {
  const r = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return { status: r.status, lines: `${r.stdout ?? ""}${r.stderr ?? ""}`.split("\n").filter((l) => l.trim() !== "") };
};
const show = (title, r, pick = () => false, tail = 10) => {
  console.log(`## ${title}: exit ${r.status}`);
  const picked = r.lines.filter(pick);
  for (const line of picked) console.log(`   ${line}`);
  if (picked.length > 0) console.log("   ...");
  for (const line of r.lines.slice(-tail)) console.log(`   ${line}`);
};
const readable = (path, directory) => {
  try {
    if (directory) readdirSync(path);
    else {
      const fd = openSync(path, "r");
      readSync(fd, Buffer.alloc(1), 0, 1, 0);
      closeSync(fd);
    }
    return "readable";
  } catch (error) {
    return error.code;
  }
};
const tracked = () => sh("git", ["status", "--porcelain=v1", "--untracked-files=no"]).lines;
const prettierLine = (l) => /EACCES|\[warn\]|\[error\]|All matched files|Code style issues/.test(l);

switch (process.argv[2]) {
  case "planted": {
    const ours = new Set(sh("git", ["ls-files"]).lines.map((p) => p.split("/")[0]));
    console.log("## entries at the root that git does not track, but node_modules and .git");
    for (const name of readdirSync(".").filter((n) => !ours.has(n) && n !== "node_modules" && n !== ".git").sort()) {
      const stat = lstatSync(name);
      const kind = stat.isDirectory() ? "directory" : stat.isSymbolicLink() ? "link" : stat.isFile() ? "file" : "other";
      const info = sh("node_modules/.bin/prettier", ["--file-info", name]).lines.join(" ").replace(/\s+/g, " ");
      console.log(`   ${name}: ${kind}, mode ${(stat.mode & 0o7777).toString(8)}, size ${stat.size}, ${readable(name, stat.isDirectory())}; prettier --file-info: ${info}`);
    }
    break;
  }
  case "lint":
    show("npm run lint", sh("npm", ["run", "lint"]), prettierLine);
    break;
  case "format": {
    const before = tracked();
    const r = sh("npm", ["run", "format"]);
    show("npm run format", r, (l) => /EACCES|\[error\]/.test(l) || (/\.\w+ \d+ms/.test(l) && !l.includes("(unchanged)")), 4);
    const after = tracked();
    console.log(`## tracked files changed before the format: ${before.length}, after: ${after.length}`);
    for (const line of after) console.log(`   ${line}`);
    break;
  }
  case "control": {
    const file = "src/app/probe-unformatted.ts";
    writeFileSync(file, "export const   probe = {a:1,b:2};\n");
    try {
      show(`npm run lint, with ${file} badly formatted`, sh("npm", ["run", "lint"]), prettierLine);
    } finally {
      rmSync(file);
    }
    console.log(`## ${file} removed; tracked files changed: ${tracked().length}`);
    break;
  }
  case "test":
    show("npm test", sh("npm", ["test"]), (l) => /Test Suites:|Tests:|Lines\s*:|Exceeded timeout|coverage threshold/.test(l), 6);
    break;
  default:
    console.error("usage: node probe.mjs planted|lint|format|control|test");
    process.exit(2);
}
