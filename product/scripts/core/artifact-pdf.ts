// The page each Artifact's PDF is printed from (spec, "Jira: Review issues"): the Artifact's
// Markdown rendered with `marked` into one self-contained HTML page, which the `render` job of
// `review` prints with headless Chrome. A holder who decides in Jira reads the Artifact there and
// never needs the repository (ADR-0014), so:
//
// - the images the Artifact shows, a design proposal's screens, are embedded as data URIs;
// - a link keeps only its text;
// - raw HTML in the Markdown is shown as text, and the page's Content Security Policy forbids
//   scripts and every fetch, since the Markdown was written by an Agent.

import { Marked, type Tokens } from "marked";

/** `<id>_<commit>.pdf`, the commit shortened to seven characters. */
export function pdfName(id: string, commit: string): string {
  return `${id}_${commit.slice(0, 7)}.pdf`;
}

const IMAGE_TYPES: Readonly<Record<string, string>> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif" };

/** The media type of an image the page can embed, from its extension; null for any other file. */
export function imageType(path: string): string | null {
  return IMAGE_TYPES[path.split(".").pop()?.toLowerCase() ?? ""] ?? null;
}

/** The repository paths of the images an Artifact's Markdown shows, relative to its own path. */
export function imagePaths(markdown: string, path: string): string[] {
  const paths = new Set<string>();
  const marked = new Marked({ gfm: true });
  marked.walkTokens(marked.lexer(withoutFrontMatter(markdown)), (token) => {
    if (token.type !== "image") return;
    const resolved = resolvePath(path, (token as Tokens.Image).href);
    if (resolved !== null && imageType(resolved) !== null) paths.add(resolved);
  });
  return [...paths].sort();
}

/** A relative link target resolved against the directory of `from`; null when it leaves the repository or is absolute. */
export function resolvePath(from: string, href: string): string | null {
  if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith("/") || href.startsWith("#")) return null;
  const target = decodeURIComponent(href.split(/[?#]/)[0]!);
  const parts = from.split("/").slice(0, -1);
  for (const segment of target.split("/")) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") {
      if (parts.length === 0) return null;
      parts.pop();
    } else parts.push(segment);
  }
  return parts.join("/");
}

export type ArtifactPage = {
  /** The Artifact's text, front matter included. */
  markdown: string;
  /** Its path in the repository. */
  path: string;
  /** `owner/name` of the repository and the commit it is read at. */
  repository: string;
  commit: string;
  /** Data URIs of the images it shows, by repository path. */
  images: Readonly<Record<string, string>>;
};

const STYLE = [
  "body{font:13px/1.5 -apple-system,'Segoe UI',Helvetica,Arial,sans-serif;color:#1f2328;margin:0}",
  "h1{font-size:22px;border-bottom:1px solid #d1d9e0;padding-bottom:4px}h2{font-size:17px;margin-top:24px}h3{font-size:14px}",
  "table{border-collapse:collapse;margin:8px 0;page-break-inside:auto}tr{page-break-inside:avoid}",
  "td,th{border:1px solid #d1d9e0;padding:4px 8px;text-align:left;vertical-align:top}th{background:#f6f8fa}",
  "code{background:#f3f3f3;padding:0 3px;border-radius:3px;font-size:12px}pre{background:#f6f8fa;padding:8px;white-space:pre-wrap;font-size:11px}",
  "blockquote{margin:8px 0;padding:0 12px;border-left:3px solid #d1d9e0;color:#59636e}",
  "img{max-width:100%;border:1px solid #d1d9e0;margin:4px 0}",
  "footer{color:#59636e;font-size:10px;margin-top:24px;border-top:1px solid #d1d9e0;padding-top:4px}",
  "@page{margin:18mm 16mm}",
].join("");

/** The whole HTML page of one Artifact. */
export function artifactHtml(page: ArtifactPage): string {
  const marked = new Marked({ gfm: true, async: false });
  marked.use({
    renderer: {
      html({ text }: Tokens.HTML | Tokens.Tag): string {
        return escapeHtml(text);
      },
      link({ tokens }: Tokens.Link): string {
        return this.parser.parseInline(tokens);
      },
      image({ href, text }: Tokens.Image): string {
        const resolved = resolvePath(page.path, href);
        const data = resolved === null ? undefined : page.images[resolved];
        if (data === undefined) return `<em>[${escapeHtml(text)}]</em>`;
        return `<figure><img src="${escapeHtml(data)}" alt="${escapeHtml(text)}"><figcaption>${escapeHtml(text)}</figcaption></figure>`;
      },
    },
  });
  const body = marked.parse(withoutFrontMatter(page.markdown)) as string;
  return [
    "<!doctype html>",
    '<html lang="en"><head><meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">`,
    `<title>${escapeHtml(page.path)}</title><style>${STYLE}</style></head><body>`,
    body,
    `<footer>${escapeHtml(page.path)} of ${escapeHtml(page.repository)} at commit ${escapeHtml(page.commit.slice(0, 7))}</footer>`,
    "</body></html>",
    "",
  ].join("\n");
}

export function withoutFrontMatter(text: string): string {
  return text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "");
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
