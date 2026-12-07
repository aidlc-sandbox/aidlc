// The format contract of a functional specification and its Specification index (ADR-0009).
//
// The contract: a title heading; an optional preamble of unnumbered sections that holds the
// document control with its Version row; numbered sections (`## 5`, `### 5.7`, `#### 18.1.1`),
// each number following its predecessor; optional appendices (`## Appendix A Title`) after the
// last numbered section; rules as a bold `<CODE>-BR-nnn Title.` at a paragraph's start,
// examples as a bold `EX-nn Title.` at a paragraph's start, user functions as a list item
// `- UF-nn Title`, all inside numbered sections; unique identifiers; no citation of a rule
// that does not exist.
//
// The index adds no wording of its own: sections with their line ranges; rules, examples and
// user functions with their section and lines; for each rule, the sections, rules and
// examples that cite it; the document version and the SHA-256 of the file. Identifiers in the
// index are qualified by the Bounded context code, as Artifacts cite them (`DEP-BR-045`,
// `DEP-EX-07`, `DEP-UF-03`, `DEP-5.4`). Appendices are indexed as sections, but what they
// mention is not a citation: an appendix that lists every rule would cite them all.

import { createHash } from "node:crypto";

export type LineRange = { start: number; end: number };

export type IndexedSection = {
  /** `DEP-5.7` for a numbered section, `Appendix A` for an appendix, null in the preamble. */
  id: string | null;
  title: string;
  lines: LineRange;
};

export type IndexedItem = {
  /** Qualified: `DEP-BR-001`, `DEP-EX-01`, `DEP-UF-01`. */
  id: string;
  title: string;
  /** The qualified identifier of the innermost numbered section that holds the item. */
  section: string;
  lines: LineRange;
};

export type IndexedRule = IndexedItem & {
  /** Qualified identifiers of the sections, rules and examples that cite the rule, in the order of their first citation. */
  citedBy: string[];
};

export type SpecificationIndex = {
  code: string;
  version: string;
  sha256: string;
  sections: IndexedSection[];
  rules: IndexedRule[];
  examples: IndexedItem[];
  userFunctions: IndexedItem[];
};

/** What does not conform, at a line of the specification when there is one. */
export type Problem = { line: number | null; message: string };

export type IndexResult = { index: SpecificationIndex } | { problems: Problem[] };

const CODE = /^[A-Z][A-Z0-9]*$/;
const HEADING = /^(#{1,6})\s+(.*?)\s*$/;
const FENCE = /^\s*(```|~~~)/;
const NUMBERED = /^(\d+(?:\.\d+)*)\s+(\S.*)$/;
const APPENDIX = /^Appendix ([A-Z])\s+(\S.*)$/;
const VERSION_ROW = /^\|\s*Version\s*\|\s*([^|]*?)\s*\|\s*$/;

type Region = "preamble" | "body" | "appendix";

type Heading = {
  line: number;
  level: number;
  text: string;
  region: Region;
  /** "5.7" or "Appendix A"; null for a preamble heading or one that failed numbering. */
  number: string | null;
  title: string;
};

type Candidate = { kind: "rule" | "example" | "userFunction"; line: number };

type Definition = { kind: "rule" | "example" | "userFunction"; key: string; title: string; line: number; end: number };

/** Validates a specification against the format contract and, when it conforms, builds its index. */
export function indexSpecification(text: string, code: string): IndexResult {
  const problems: Problem[] = [];
  if (!CODE.test(code)) {
    return { problems: [{ line: null, message: `the Bounded context code "${code}" is not upper-case letters and digits starting with a letter` }] };
  }
  const lines = splitLines(text);
  const fenced = fencedLines(lines);
  const headings = readHeadings(lines, fenced, problems);
  const regionOf = regions(lines.length, headings);
  const sectionOf = innermostSections(lines.length, headings);

  const version = readVersion(lines, regionOf, problems);
  const candidates = findCandidates(lines, fenced, headings);
  const definitions = readDefinitions(lines, candidates, headings, regionOf, code, problems);
  checkUnique(definitions, code, problems);

  const rules = definitions.filter((d) => d.kind === "rule");
  if (rules.length === 0) problems.push({ line: null, message: `defines no rule: a rule is a bold "${code}-BR-nnn Title." at the start of a paragraph` });

  const citedBy = readCitations(lines, regionOf, sectionOf, definitions, code, problems);
  if (problems.length > 0) return { problems: problems.sort(byLine) };

  const qualify = (d: Definition): string => qualified(code, d);
  const item = (d: Definition): IndexedItem => ({
    id: qualify(d),
    title: d.title,
    section: `${code}-${sectionOf[d.line]!}`,
    lines: { start: d.line, end: d.end },
  });
  return {
    index: {
      code,
      version: version!,
      sha256: sha256(text),
      sections: headings
        .filter((h) => h.level >= 2)
        .map((h) => ({
          id: h.number === null ? null : h.region === "appendix" ? h.number : `${code}-${h.number}`,
          title: h.title,
          lines: { start: h.line, end: sectionEnd(lines, headings, h) },
        })),
      rules: rules.map((d) => ({ ...item(d), citedBy: citedBy.get(d.key) ?? [] })),
      examples: definitions.filter((d) => d.kind === "example").map(item),
      userFunctions: definitions.filter((d) => d.kind === "userFunction").map(item),
    },
  };
}

/** The SHA-256 of the file, as the index records it. */
export function sha256(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

/** The index file, `docs/specification.index.md` of a Delivery repository. */
export function renderIndex(index: SpecificationIndex): string {
  const out: string[] = [
    "---",
    `code: ${index.code}`,
    `version: ${JSON.stringify(index.version)}`,
    `sha256: ${index.sha256}`,
    "---",
    "",
    "# Specification index",
    "",
    "Generated from the specification whose SHA-256 is above; do not edit it. Line numbers are",
    "the specification's. Titles are copied from it.",
    "",
    `${index.sections.length} sections, ${index.rules.length} rules, ${index.examples.length} examples, ${index.userFunctions.length} user functions.`,
    "",
    "## Sections",
    "",
    "| Section | Title | Lines |",
    "| --- | --- | --- |",
    ...index.sections.map((s) => row([s.id ?? "", s.title, range(s.lines)])),
    "",
    "## Rules",
    "",
    "| Rule | Title | Section | Lines | Cited by |",
    "| --- | --- | --- | --- | --- |",
    ...index.rules.map((r) => row([r.id, r.title, r.section, range(r.lines), r.citedBy.join(", ")])),
    "",
    "## Examples",
    "",
    "| Example | Title | Section | Lines |",
    "| --- | --- | --- | --- |",
    ...index.examples.map((e) => row([e.id, e.title, e.section, range(e.lines)])),
    "",
    "## User functions",
    "",
    "| User function | Title | Section | Lines |",
    "| --- | --- | --- | --- |",
    ...index.userFunctions.map((u) => row([u.id, u.title, u.section, range(u.lines)])),
    "",
  ];
  return out.join("\n");
}

/**
 * The index-freshness check of a Delivery repository: the index must have been built from the
 * specification as it is. Returns what is wrong; empty when the index is fresh.
 */
export function checkIndexFreshness(specificationText: string, indexText: string): string[] {
  const recorded = indexText.match(/^---\r?\n(?:.*\r?\n)*?sha256: ([0-9a-f]{64})\r?\n(?:.*\r?\n)*?---\r?\n/);
  if (!recorded) return ["the index has no sha256 in its front matter: build it again with the index script"];
  const actual = sha256(specificationText);
  if (recorded[1] === actual) return [];
  return [`the specification changed without its index: its SHA-256 is ${actual}, the index was built from ${recorded[1]}; build the index again and commit both together`];
}

// --- reading the document --------------------------------------------------------------------

/** Lines of the document, 1-based through `lines[n - 1]`; a final newline adds no line. */
function splitLines(text: string): string[] {
  const lines = text.split(/\r?\n/);
  if (lines.length > 1 && lines[lines.length - 1] === "") lines.pop();
  return lines;
}

function fencedLines(lines: readonly string[]): boolean[] {
  const fenced: boolean[] = [];
  let inside = false;
  for (const line of lines) {
    if (FENCE.test(line)) {
      fenced.push(true);
      inside = !inside;
    } else fenced.push(inside);
  }
  return fenced;
}

function readHeadings(lines: readonly string[], fenced: readonly boolean[], problems: Problem[]): Heading[] {
  const headings: Heading[] = [];
  let region: Region = "preamble";
  let titles = 0;
  let path: number[] = [];
  let appendix = 0;
  const seen = new Map<string, number>();
  lines.forEach((text, i) => {
    const line = i + 1;
    if (fenced[i]) return;
    const match = text.match(HEADING);
    if (!match) return;
    const level = match[1]!.length;
    const content = match[2]!;
    const heading: Heading = { line, level, text: content, region, number: null, title: content };
    headings.push(heading);

    if (level === 1) {
      titles += 1;
      if (titles > 1) problems.push({ line, message: `a second title heading "# ${content}": a specification has one title` });
      else if (headings.length > 1) problems.push({ line, message: `the title heading "# ${content}" is not the first heading` });
      return;
    }

    const appendixMatch = level === 2 ? content.match(APPENDIX) : null;
    if (appendixMatch) {
      region = "appendix";
      heading.region = region;
      const expected = String.fromCharCode(65 + appendix);
      appendix += 1;
      if (appendixMatch[1] !== expected) problems.push({ line, message: `appendix ${appendixMatch[1]} follows ${appendix === 1 ? "no appendix" : `appendix ${String.fromCharCode(64 + appendix - 1)}`}: expected appendix ${expected}` });
      heading.number = `Appendix ${appendixMatch[1]}`;
      heading.title = appendixMatch[2]!;
      return;
    }

    const numbered = content.match(NUMBERED);
    if (region === "preamble" && !(level === 2 && numbered)) return;
    if (region === "appendix") {
      problems.push({ line, message: level === 2 ? `heading "## ${content}" after an appendix: numbered sections come before the appendices, and an appendix is "## Appendix X Title"` : `heading "${"#".repeat(level)} ${content}" inside an appendix: appendices have no subsections` });
      return;
    }
    region = "body";
    heading.region = region;
    if (!numbered) {
      problems.push({ line, message: `heading "${"#".repeat(level)} ${content}" is not numbered: expected "${"#".repeat(level)} ${expectedNumber(path, level - 1)} ${content}"` });
      return;
    }
    const number = numbered[1]!;
    const parts = number.split(".").map(Number);
    heading.number = number;
    heading.title = numbered[2]!;
    const previous = seen.get(number);
    if (previous !== undefined) {
      problems.push({ line, message: `section ${number} is numbered twice, on lines ${previous} and ${line}` });
    } else if (parts.length !== level - 1) {
      problems.push({ line, message: `section ${number} is a level-${level} heading: a level-${level} heading has a number of ${level - 1} part${level === 2 ? "" : "s"}, here ${expectedNumber(path, level - 1)}` });
    } else {
      const expected = expectedNumber(path, parts.length);
      if (number !== expected) problems.push({ line, message: `section ${number} follows ${path.length === 0 ? "no numbered section" : `section ${path.join(".")}`}: expected ${expected}` });
    }
    seen.set(number, line);
    path = parts;
  });
  if (titles === 0) problems.push({ line: null, message: `has no title heading "# Title"` });
  if (!headings.some((h) => h.region === "body")) problems.push({ line: null, message: `has no numbered section "## 1 Title"` });
  return headings;
}

/** The number a heading of `depth` parts must carry after the section numbered `path`. */
function expectedNumber(path: readonly number[], depth: number): string {
  const prefix = path.slice(0, depth - 1);
  while (prefix.length < depth - 1) prefix.push(1);
  const last = path.length >= depth && path.slice(0, depth - 1).every((p, i) => p === prefix[i]) ? path[depth - 1]! + 1 : 1;
  return [...prefix, last].join(".");
}

/** The region of each line, indexed by line number. */
function regions(count: number, headings: readonly Heading[]): Region[] {
  const result: Region[] = new Array<Region>(count + 1).fill("preamble");
  let region: Region = "preamble";
  let next = 0;
  for (let line = 1; line <= count; line++) {
    while (next < headings.length && headings[next]!.line === line) {
      if (headings[next]!.level >= 2) region = headings[next]!.region;
      next += 1;
    }
    result[line] = region;
  }
  return result;
}

/** The number of the innermost numbered section that holds each line, or null outside them. */
function innermostSections(count: number, headings: readonly Heading[]): Array<string | null> {
  const result: Array<string | null> = new Array<string | null>(count + 1).fill(null);
  let current: string | null = null;
  let next = 0;
  for (let line = 1; line <= count; line++) {
    while (next < headings.length && headings[next]!.line === line) {
      const h = headings[next]!;
      if (h.level >= 2) current = h.region === "body" ? h.number : null;
      next += 1;
    }
    result[line] = current;
  }
  return result;
}

/** The last non-blank line before the next heading of the same or a higher level. */
function sectionEnd(lines: readonly string[], headings: readonly Heading[], heading: Heading): number {
  const after = headings.find((h) => h.line > heading.line && h.level <= heading.level);
  let end = after ? after.line - 1 : lines.length;
  while (end > heading.line && lines[end - 1]!.trim() === "") end -= 1;
  return end;
}

function readVersion(lines: readonly string[], regionOf: readonly Region[], problems: Problem[]): string | null {
  const found: Array<{ line: number; value: string }> = [];
  lines.forEach((text, i) => {
    const match = regionOf[i + 1] === "preamble" ? text.match(VERSION_ROW) : null;
    if (match) found.push({ line: i + 1, value: match[1]! });
  });
  if (found.length === 0) {
    problems.push({ line: null, message: `has no document version: the document control before section 1 needs a table row "| Version | <version> |"` });
    return null;
  }
  if (found.length > 1) {
    problems.push({ line: found[1]!.line, message: `has more than one Version row before section 1, on lines ${found.map((f) => f.line).join(", ")}` });
    return null;
  }
  if (found[0]!.value === "") {
    problems.push({ line: found[0]!.line, message: `the Version row of the document control is empty` });
    return null;
  }
  return found[0]!.value;
}

// --- rules, examples and user functions ------------------------------------------------------

const RULE_LIKE = /^\*\*\s*[A-Z][A-Z0-9]*-BR-/;
const EXAMPLE_LIKE = /^\*\*\s*(?:[A-Z][A-Z0-9]*-)?EX-/;
const USER_FUNCTION_LIKE = /^\s*[-*+]\s+(?:\*\*)?(?:[A-Z][A-Z0-9]*-)?UF-/;

/** Lines that look like the start of a rule, an example or a user function, well formed or not. */
function findCandidates(lines: readonly string[], fenced: readonly boolean[], headings: readonly Heading[]): Candidate[] {
  const headingLines = new Set(headings.map((h) => h.line));
  const candidates: Candidate[] = [];
  lines.forEach((text, i) => {
    if (fenced[i] || headingLines.has(i + 1)) return;
    if (RULE_LIKE.test(text)) candidates.push({ kind: "rule", line: i + 1 });
    else if (EXAMPLE_LIKE.test(text)) candidates.push({ kind: "example", line: i + 1 });
    else if (USER_FUNCTION_LIKE.test(text)) candidates.push({ kind: "userFunction", line: i + 1 });
  });
  return candidates;
}

function readDefinitions(
  lines: readonly string[],
  candidates: readonly Candidate[],
  headings: readonly Heading[],
  regionOf: readonly Region[],
  code: string,
  problems: Problem[],
): Definition[] {
  const rule = new RegExp(`^\\*\\*${code}-BR-(\\d{3}) ([^*]*[^*\\s])\\.\\*\\*(?:\\s|$)`);
  const otherCode = /^\*\*\s*([A-Z][A-Z0-9]*)-BR-/;
  const example = /^\*\*EX-(\d{2}) ([^*]*[^*\s])\.\*\*(?:\s|$)/;
  const userFunction = /^[-*+] UF-(\d{2}) (\S.*)$/;
  const starts = new Set(candidates.map((c) => c.line));
  const headingLines = new Set(headings.map((h) => h.line));
  const definitions: Definition[] = [];

  for (const candidate of candidates) {
    const { line, kind } = candidate;
    const text = lines[line - 1]!;
    const quoted = `"${text.length > 60 ? `${text.slice(0, 60)}…` : text}"`;
    const paragraphStart = line === 1 || lines[line - 2]!.trim() === "" || headingLines.has(line - 1);
    let match: RegExpMatchArray | null;
    if (kind === "rule") {
      match = text.match(rule);
      if (!match) {
        const other = text.match(otherCode);
        problems.push({
          line,
          message:
            other && other[1] !== code
              ? `rule heading ${quoted} uses the code ${other[1]}: the specification's code is ${code}`
              : `malformed rule heading ${quoted}: expected a bold "${code}-BR-nnn Title." with three digits, at the start of a paragraph`,
        });
        continue;
      }
    } else if (kind === "example") {
      match = text.match(example);
      if (!match) {
        problems.push({ line, message: `malformed example heading ${quoted}: expected a bold "EX-nn Title." with two digits, at the start of a paragraph` });
        continue;
      }
    } else {
      match = text.match(userFunction);
      if (!match) {
        problems.push({ line, message: `malformed user function ${quoted}: expected a list item "- UF-nn Title" with two digits` });
        continue;
      }
    }
    const label = kind === "rule" ? "rule" : kind === "example" ? "example" : "user function";
    if (kind !== "userFunction" && !paragraphStart) {
      problems.push({ line, message: `${label} heading ${quoted} is not at the start of a paragraph` });
      continue;
    }
    if (regionOf[line] !== "body") {
      problems.push({ line, message: `${label} ${quoted} is ${regionOf[line] === "preamble" ? "before section 1" : "in an appendix"}: rules, examples and user functions are defined in numbered sections` });
      continue;
    }
    const key = kind === "rule" ? `BR-${match[1]!}` : kind === "example" ? `EX-${match[1]!}` : `UF-${match[1]!}`;
    const title = kind === "userFunction" ? userFunctionTitle(match[2]!) : match[2]!;
    const end = kind === "rule" ? ruleEnd(lines, line, starts, headingLines) : kind === "example" ? exampleEnd(lines, line, starts, headingLines) : line;
    definitions.push({ kind, key, title, line, end });
  }
  return definitions;
}

/** The title of a user function: its text up to the first ": ", or all of it without a final period. */
function userFunctionTitle(text: string): string {
  const colon = text.indexOf(": ");
  return colon >= 0 ? text.slice(0, colon) : text.replace(/\.$/, "");
}

const STRUCTURED = /^(\s+\S|\s*([-*+]|\d+\.)\s|\s*\||\s*(```|~~~))/;

/**
 * Where a rule ends: its own paragraph, then every following block that is a list, a table,
 * indented or fenced, or that follows a block ending with a colon. It stops at a heading or at
 * the next rule, example or user function.
 */
function ruleEnd(lines: readonly string[], start: number, starts: ReadonlySet<number>, headingLines: ReadonlySet<number>): number {
  let end = blockEnd(lines, start, starts, headingLines);
  let introduces = lines[end - 1]!.trimEnd().endsWith(":");
  for (;;) {
    let next = end + 1;
    while (next <= lines.length && lines[next - 1]!.trim() === "") next += 1;
    if (next > lines.length || headingLines.has(next) || starts.has(next)) return end;
    const first = lines[next - 1]!;
    const last = blockEnd(lines, next, starts, headingLines);
    const structured = STRUCTURED.test(first);
    const endsWithColon = lines[last - 1]!.trimEnd().endsWith(":");
    if (!(structured || introduces)) return end;
    end = last;
    introduces = endsWithColon;
  }
}

/**
 * Where an example ends: its last table, list, indented or fenced block before the next
 * heading, rule, example or user function. Prose after its last result explains it and
 * belongs to the section.
 */
function exampleEnd(lines: readonly string[], start: number, starts: ReadonlySet<number>, headingLines: ReadonlySet<number>): number {
  let end = blockEnd(lines, start, starts, headingLines);
  let next = end + 1;
  for (;;) {
    while (next <= lines.length && lines[next - 1]!.trim() === "") next += 1;
    if (next > lines.length || headingLines.has(next) || starts.has(next)) return end;
    const last = blockEnd(lines, next, starts, headingLines);
    if (STRUCTURED.test(lines[next - 1]!)) end = last;
    next = last + 1;
  }
}

/** The last line of the block of non-blank lines that starts at `start`. */
function blockEnd(lines: readonly string[], start: number, starts: ReadonlySet<number>, headingLines: ReadonlySet<number>): number {
  let end = start;
  while (end < lines.length && lines[end]!.trim() !== "" && !headingLines.has(end + 1) && !starts.has(end + 1)) end += 1;
  return end;
}

function checkUnique(definitions: readonly Definition[], code: string, problems: Problem[]): void {
  const first = new Map<string, Definition>();
  for (const d of definitions) {
    const earlier = first.get(d.key);
    if (earlier) problems.push({ line: d.line, message: `duplicate identifier ${qualified(code, d)}: defined on lines ${earlier.line} and ${d.line}` });
    else first.set(d.key, d);
  }
}

function qualified(code: string, d: Definition): string {
  return `${code}-${d.key}`;
}

// --- citations -------------------------------------------------------------------------------

/** For each rule's key, who cites it: the rule or example holding the citation, else its section. */
function readCitations(
  lines: readonly string[],
  regionOf: readonly Region[],
  sectionOf: ReadonlyArray<string | null>,
  definitions: readonly Definition[],
  code: string,
  problems: Problem[],
): Map<string, string[]> {
  const citation = new RegExp(`(?<![A-Za-z0-9-])${code}-(BR-\\d{3})(?!\\d)`, "g");
  const rules = new Set(definitions.filter((d) => d.kind === "rule").map((d) => d.key));
  const holders = definitions.filter((d) => d.kind !== "userFunction");
  const citedBy = new Map<string, string[]>();
  lines.forEach((text, i) => {
    const line = i + 1;
    if (regionOf[line] !== "body") return;
    for (const match of text.matchAll(citation)) {
      const key = match[1]!;
      if (!rules.has(key)) {
        problems.push({ line, message: `cites ${code}-${key}, which no rule defines` });
        continue;
      }
      const holder = holders.find((d) => d.line <= line && line <= d.end);
      if (holder && holder.key === key) continue;
      const source = holder ? qualified(code, holder) : `${code}-${sectionOf[line]!}`;
      const list = citedBy.get(key) ?? [];
      if (!list.includes(source)) list.push(source);
      citedBy.set(key, list);
    }
  });
  return citedBy;
}

// --- rendering -------------------------------------------------------------------------------

function row(cells: readonly string[]): string {
  return `| ${cells.map((c) => c.replaceAll("|", "\\|")).join(" | ")} |`;
}

function range(lines: LineRange): string {
  return lines.start === lines.end ? String(lines.start) : `${lines.start}-${lines.end}`;
}

function byLine(a: Problem, b: Problem): number {
  return (a.line ?? 0) - (b.line ?? 0);
}
