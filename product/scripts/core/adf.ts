// Markdown to the Atlassian Document Format, the shape of every Jira description and comment
// the product writes. Markdown is read with the `marked` lexer; each token becomes the ADF node
// that means the same, and what ADF cannot hold becomes text or is left out:
//
// - raw HTML is left out, and a `<details>` block with everything in it, since in a pull
//   request it hides what only GitHub's readers need (the Agent record);
// - an image becomes its alternative text;
// - a link keeps its text and, only when `links` is set, its target: what a holder decides on
//   in Jira never depends on a link to a repository (ADR-0014).

import { Lexer, type Token, type Tokens } from "marked";

export type AdfMark = { type: "strong" | "em" | "strike" | "code" | "link"; attrs?: { href: string } };
export type AdfNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: AdfNode[];
  text?: string;
  marks?: AdfMark[];
};
export type AdfDocument = { type: "doc"; version: 1; content: AdfNode[] };

export type AdfOptions = {
  /** Keep link targets as `link` marks; by default a link is only its text. */
  links?: boolean;
};

export function adfDocument(content: readonly AdfNode[]): AdfDocument {
  return { type: "doc", version: 1, content: [...content] };
}

/** The block nodes of a Markdown text. */
export function markdownToAdf(markdown: string, options: AdfOptions = {}): AdfNode[] {
  const tokens = new Lexer({ gfm: true }).lex(withoutDetails(markdown));
  return blocks(tokens, options);
}

/** One paragraph of inline Markdown: `**bold**`, `code`, links. */
export function paragraph(markdown: string, options: AdfOptions = {}): AdfNode {
  const tokens = new Lexer({ gfm: true }).inlineTokens(markdown);
  return { type: "paragraph", content: inline(tokens, [], options) };
}

export function heading(level: number, text: string): AdfNode {
  return { type: "heading", attrs: { level }, content: [{ type: "text", text }] };
}

export function panel(panelType: "info" | "note" | "warning" | "success" | "error", content: readonly AdfNode[]): AdfNode {
  return { type: "panel", attrs: { panelType }, content: [...content] };
}

/** A table whose first row is its header; each cell is inline Markdown. */
export function table(rows: ReadonlyArray<readonly string[]>, options: AdfOptions = {}): AdfNode {
  return {
    type: "table",
    attrs: { isNumberColumnEnabled: false, layout: "default" },
    content: rows.map((row, index) => ({
      type: "tableRow",
      content: row.map((cell) => ({ type: index === 0 ? "tableHeader" : "tableCell", content: [paragraph(cell, options)] })),
    })),
  };
}

/** Every text of a document, in order, one line per block and line break, for tests and summaries. */
export function plainText(nodes: readonly AdfNode[]): string {
  const text = (list: readonly AdfNode[]): string =>
    list.map((node) => (node.text !== undefined ? node.text : node.type === "hardBreak" ? "\n" : text(node.content ?? []) + (isBlock(node) ? "\n" : ""))).join("");
  return text(nodes).replace(/\n+/g, "\n");
}

function isBlock(node: AdfNode): boolean {
  return !["text", "hardBreak", "mention", "emoji", "inlineCard"].includes(node.type);
}

function withoutDetails(markdown: string): string {
  return markdown.replace(/<details\b[\s\S]*?<\/details>/gi, "");
}

function blocks(tokens: readonly Token[], options: AdfOptions): AdfNode[] {
  return tokens.flatMap((token) => block(token, options));
}

function block(token: Token, options: AdfOptions): AdfNode[] {
  switch (token.type) {
    case "heading": {
      const t = token as Tokens.Heading;
      const content = inline(t.tokens, [], options);
      return content.length === 0 ? [] : [{ type: "heading", attrs: { level: Math.min(6, t.depth) }, content }];
    }
    case "paragraph": {
      const content = inline((token as Tokens.Paragraph).tokens, [], options);
      return content.length === 0 ? [] : [{ type: "paragraph", content }];
    }
    case "text": {
      // A tight list item's text.
      const t = token as Tokens.Text;
      const content = inline(t.tokens ?? [{ type: "text", raw: t.raw, text: t.text } as Tokens.Text], [], options);
      return content.length === 0 ? [] : [{ type: "paragraph", content }];
    }
    case "list": {
      const t = token as Tokens.List;
      const items = t.items.map((item) => {
        const content = blocks(item.tokens, options).flatMap(listItemContent);
        return { type: "listItem", content: content.length === 0 ? [{ type: "paragraph", content: [] }] : content };
      });
      return [
        t.ordered
          ? { type: "orderedList", attrs: { order: typeof t.start === "number" ? t.start : 1 }, content: items }
          : { type: "bulletList", content: items },
      ];
    }
    case "table": {
      const t = token as Tokens.Table;
      const row = (cells: readonly Tokens.TableCell[], header: boolean): AdfNode => ({
        type: "tableRow",
        content: cells.map((cell) => ({ type: header ? "tableHeader" : "tableCell", content: [{ type: "paragraph", content: inline(cell.tokens, [], options) }] })),
      });
      return [{ type: "table", attrs: { isNumberColumnEnabled: false, layout: "default" }, content: [row(t.header, true), ...t.rows.map((r) => row(r, false))] }];
    }
    case "code": {
      const t = token as Tokens.Code;
      return [{ type: "codeBlock", attrs: t.lang ? { language: t.lang } : {}, content: t.text === "" ? [] : [{ type: "text", text: t.text }] }];
    }
    case "blockquote": {
      const content = blocks((token as Tokens.Blockquote).tokens, options).flatMap(quoteContent);
      return content.length === 0 ? [] : [{ type: "blockquote", content }];
    }
    case "hr":
      return [{ type: "rule" }];
    default:
      // space, html, def and anything ADF has no block for.
      return [];
  }
}

/** A list item holds paragraphs, lists and code blocks; a heading becomes a bold paragraph. */
function listItemContent(node: AdfNode): AdfNode[] {
  if (["paragraph", "bulletList", "orderedList", "codeBlock"].includes(node.type)) return [node];
  return demoted(node);
}

/** A quote holds paragraphs, lists and code blocks. */
function quoteContent(node: AdfNode): AdfNode[] {
  return listItemContent(node);
}

function demoted(node: AdfNode): AdfNode[] {
  if (node.type === "heading") return [{ type: "paragraph", content: (node.content ?? []).map((n) => withMark(n, { type: "strong" })) }];
  if (node.type === "blockquote") return node.content ?? [];
  if (node.type === "rule") return [];
  const text = plainText([node]).trim();
  return text === "" ? [] : [{ type: "paragraph", content: [{ type: "text", text }] }];
}

function withMark(node: AdfNode, mark: AdfMark): AdfNode {
  if (node.type !== "text") return node;
  const marks = node.marks ?? [];
  if (marks.some((m) => m.type === "code") || marks.some((m) => m.type === mark.type)) return node;
  return { ...node, marks: [...marks, mark] };
}

function inline(tokens: readonly Token[], marks: readonly AdfMark[], options: AdfOptions): AdfNode[] {
  const out: AdfNode[] = [];
  for (const token of tokens) {
    switch (token.type) {
      case "text":
      case "escape": {
        const t = token as Tokens.Text;
        if (t.tokens && t.tokens.length > 0) out.push(...inline(t.tokens, marks, options));
        else pushText(out, decodeEntities(t.text), marks);
        break;
      }
      case "strong":
        out.push(...inline((token as Tokens.Strong).tokens, addMark(marks, { type: "strong" }), options));
        break;
      case "em":
        out.push(...inline((token as Tokens.Em).tokens, addMark(marks, { type: "em" }), options));
        break;
      case "del":
        out.push(...inline((token as Tokens.Del).tokens, addMark(marks, { type: "strike" }), options));
        break;
      case "codespan": {
        // ADF lets a code mark sit only next to a link.
        const link = marks.filter((m) => m.type === "link");
        pushText(out, decodeEntities((token as Tokens.Codespan).text), [...link, { type: "code" }]);
        break;
      }
      case "link": {
        const t = token as Tokens.Link;
        const keep = options.links === true && /^https?:\/\//.test(t.href);
        out.push(...inline(t.tokens, keep ? addMark(marks, { type: "link", attrs: { href: t.href } }) : marks, options));
        break;
      }
      case "image": {
        const t = token as Tokens.Image;
        if (t.text.trim() !== "") pushText(out, `[${t.text.trim()}]`, marks);
        break;
      }
      case "br":
        out.push({ type: "hardBreak" });
        break;
      default:
        // An inline HTML tag, a checkbox: left out.
        break;
    }
  }
  return out;
}

function addMark(marks: readonly AdfMark[], mark: AdfMark): AdfMark[] {
  return marks.some((m) => m.type === mark.type) ? [...marks] : [...marks, mark];
}

/** A text node per line: a line break of the Markdown is one in the pull request, so it is one here. */
function pushText(out: AdfNode[], text: string, marks: readonly AdfMark[]): void {
  const effective = marks.some((m) => m.type === "code") ? marks.filter((m) => m.type === "code" || m.type === "link") : marks;
  text.split("\n").forEach((line, index) => {
    if (index > 0) out.push({ type: "hardBreak" });
    if (line === "") return;
    const node: AdfNode = { type: "text", text: line };
    if (effective.length > 0) node.marks = [...effective];
    out.push(node);
  });
}

function decodeEntities(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}
