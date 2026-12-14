// Executor helper: the GitHub REST API with a token, on github.com or the server that runs the
// workflow (GITHUB_API_URL). Never logs the token.

/**
 * `date` is GitHub's clock at the answer, from its `Date` header; `expiration` the token's expiry,
 * from `GitHub-Authentication-Token-Expiration`, when it has one.
 */
export type Response = { status: number; body: unknown; date: string | null; expiration: string | null };

export async function github(token: string, method: string, path: string, body?: unknown): Promise<Response> {
  const base = process.env["GITHUB_API_URL"] ?? "https://api.github.com";
  const response = await fetch(`${base}${path}`, {
    method,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "northwind-aidlc",
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const text = await response.text();
  let parsed: unknown = text;
  try {
    parsed = text === "" ? null : JSON.parse(text);
  } catch {
    // Not JSON: keep the text.
  }
  return { status: response.status, body: parsed, date: response.headers.get("date"), expiration: response.headers.get("github-authentication-token-expiration") };
}

/** The error of a call GitHub answered with a status the caller did not expect, naming the call. */
export function unexpectedStatus(method: string, path: string, response: Response): Error {
  const message = typeof response.body === "object" && response.body !== null ? JSON.stringify(response.body) : String(response.body);
  return new Error(`${method} ${path} answered ${response.status}: ${message.slice(0, 500)}`);
}

/** Calls the API and throws, naming the call, unless the status is one of `expected`. */
export async function call(token: string, method: string, path: string, body?: unknown, expected: readonly number[] = [200, 201, 204]): Promise<unknown> {
  const response = await github(token, method, path, body);
  if (!expected.includes(response.status)) throw unexpectedStatus(method, path, response);
  return response.body;
}

/** Every item of a listing, a hundred to a page. */
export async function paged<T>(token: string, path: string): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; ; page++) {
    const batch = (await call(token, "GET", `${path}${path.includes("?") ? "&" : "?"}per_page=100&page=${page}`)) as T[];
    items.push(...batch);
    if (batch.length < 100) return items;
  }
}

/** Appends Markdown to the job summary when the script runs in Actions, and prints it. */
export async function summary(markdown: string): Promise<void> {
  console.log(markdown);
  const file = process.env["GITHUB_STEP_SUMMARY"];
  if (file) {
    const { appendFileSync } = await import("node:fs");
    appendFileSync(file, `${markdown}\n`);
  }
}
