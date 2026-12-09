// Executor helper: the Jira Cloud REST API through api.atlassian.com, with a scoped API token
// (basic, with the account's email) or a service account's token (bearer), as the environment
// file's `jira.authentication` says. Never logs the token.

export type JiraResponse = { status: number; body: unknown; location: string | null };

export type Jira = {
  /** Calls `/rest/api/3<path>` and throws, naming the call, unless the status is one of `expected`. */
  call(method: string, path: string, body?: unknown, expected?: readonly number[]): Promise<unknown>;
  /** The raw answer, for a call whose failure is an answer. */
  request(method: string, url: string, body?: unknown): Promise<JiraResponse>;
  /** Attaches files to an issue in one multipart call; throws, naming the call, unless it succeeds. */
  attach(key: string, files: ReadonlyArray<{ name: string; bytes: Uint8Array; type: string }>): Promise<void>;
  base: string;
};

export function jiraClient(cloudId: string, authentication: "basic" | "bearer", token: string, email?: string): Jira {
  if (authentication === "basic" && !email) throw new Error("basic authentication needs the account's email (JIRA_EMAIL)");
  const authorization = authentication === "basic" ? `Basic ${Buffer.from(`${email}:${token}`).toString("base64")}` : `Bearer ${token}`;
  const base = `https://api.atlassian.com/ex/jira/${cloudId}/rest/api/3`;
  async function request(method: string, url: string, body?: unknown): Promise<JiraResponse> {
    const response = await fetch(url, {
      method,
      redirect: "manual",
      headers: {
        Accept: "application/json",
        Authorization: authorization,
        "X-Atlassian-Token": "no-check",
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
    return { status: response.status, body: parsed, location: response.headers.get("location") };
  }
  async function call(method: string, path: string, body?: unknown, expected: readonly number[] = [200, 201, 204]): Promise<unknown> {
    const response = await request(method, `${base}${path}`, body);
    if (!expected.includes(response.status)) {
      const message = typeof response.body === "object" && response.body !== null ? JSON.stringify(response.body) : String(response.body);
      throw new Error(`${method} ${path} answered ${response.status}: ${message.slice(0, 800)}`);
    }
    return response.body;
  }
  async function attach(key: string, files: ReadonlyArray<{ name: string; bytes: Uint8Array; type: string }>): Promise<void> {
    const form = new FormData();
    for (const file of files) form.append("file", new Blob([new Uint8Array(file.bytes)], { type: file.type }), file.name);
    const path = `/issue/${encodeURIComponent(key)}/attachments`;
    const response = await fetch(`${base}${path}`, {
      method: "POST",
      redirect: "manual",
      headers: { Accept: "application/json", Authorization: authorization, "X-Atlassian-Token": "no-check" },
      body: form,
    });
    if (response.status !== 200) throw new Error(`POST ${path} answered ${response.status}: ${(await response.text()).slice(0, 800)}`);
  }
  return { call, request, attach, base };
}
