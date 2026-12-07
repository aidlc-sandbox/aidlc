// Every Skill under product/skills/<name>/ holds the method for one kind of Artifact:
// numbered steps, a template of the Artifact and a self-check (spec, "Agent definitions
// and Skills").
//
// - SKILL.md exists, with front matter whose `name` is the folder name and a `description`;
// - a "## Steps" section with at least one numbered step;
// - a template file (`template.<ext>` or anything under `templates/`) that SKILL.md links
//   with a Markdown link;
// - a "## Self-check" section with at least one list item.

import { parse as parseYaml } from "yaml";
import { isRecord, type FileEntry, type Finding } from "./snapshot.ts";

const SKILLS = "product/skills/";

export function checkSkillStructure(files: readonly FileEntry[]): Finding[] {
  const skills = new Map<string, FileEntry[]>();
  for (const file of files) {
    if (!file.path.startsWith(SKILLS)) continue;
    const rest = file.path.slice(SKILLS.length);
    const slash = rest.indexOf("/");
    if (slash < 0) continue; // a file of the folder itself, such as the provenance file
    const name = rest.slice(0, slash);
    skills.set(name, [...(skills.get(name) ?? []), { path: rest.slice(slash + 1), text: file.text }]);
  }
  return [...skills].flatMap(([name, skillFiles]) => checkSkill(name, skillFiles));
}

function checkSkill(name: string, files: readonly FileEntry[]): Finding[] {
  const path = `${SKILLS}${name}/SKILL.md`;
  const finding = (rule: string, message: string): Finding => ({ path, rule, message });
  const skill = files.find((f) => f.path === "SKILL.md");
  if (!skill) return [finding("skill-file", "the Skill has no SKILL.md")];

  const findings: Finding[] = [];
  const { frontMatter, body } = splitFrontMatter(skill.text);
  if (frontMatter?.["name"] !== name) {
    findings.push(finding("skill-front-matter", `front matter \`name\` must be "${name}"`));
  }
  if (typeof frontMatter?.["description"] !== "string" || frontMatter["description"].trim() === "") {
    findings.push(finding("skill-front-matter", "front matter needs a `description`"));
  }

  const steps = section(body, "Steps");
  if (!steps || !/^\d+\.\s+\S/m.test(steps)) {
    findings.push(finding("skill-steps", 'needs a "## Steps" section with numbered steps'));
  }

  const templates = files.map((f) => f.path).filter((p) => /^template\.[^/]+$/.test(p) || p.startsWith("templates/"));
  if (templates.length === 0) {
    findings.push(finding("skill-template", "needs a template file: template.<ext> or templates/"));
  } else if (!templates.some((t) => linkTargets(body).includes(t))) {
    findings.push(finding("skill-template", `SKILL.md must link its template (${templates.join(", ")})`));
  }

  const selfCheck = section(body, "Self-check");
  if (!selfCheck || !/^\s*(?:[-*]|\d+\.)\s+\S/m.test(selfCheck)) {
    findings.push(finding("skill-self-check", 'needs a "## Self-check" section with at least one item'));
  }
  return findings;
}

function splitFrontMatter(text: string): { frontMatter: Record<string, unknown> | null; body: string } {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) return { frontMatter: null, body: text };
  let frontMatter: unknown;
  try {
    frontMatter = parseYaml(match[1]!);
  } catch {
    frontMatter = null;
  }
  return { frontMatter: isRecord(frontMatter) ? frontMatter : null, body: text.slice(match[0].length) };
}

/** The targets of the Markdown links in `body`, outside code blocks, without `./`. */
function linkTargets(body: string): string[] {
  return [...withoutCodeBlocks(body).matchAll(/\]\(\s*(?:\.\/)?([^)\s#]+)/g)].map((m) => m[1]!);
}

function withoutCodeBlocks(text: string): string {
  return text.replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, "");
}

/** The text of the "## <title>" section, outside code blocks, up to the next heading of level 1 or 2. */
function section(body: string, title: string): string | null {
  const lines = withoutCodeBlocks(body).split(/\r?\n/);
  const start = lines.findIndex((l) => l.trim().toLowerCase() === `## ${title.toLowerCase()}`);
  if (start < 0) return null;
  const end = lines.findIndex((l, i) => i > start && /^#{1,2}\s/.test(l));
  return lines.slice(start + 1, end < 0 ? undefined : end).join("\n");
}
