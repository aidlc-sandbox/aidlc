// Executor helper: the Jira Cloud REST API through api.atlassian.com, with a scoped API token
// (basic, with the account's email) or a service account's token (bearer), as the environment
// file's `jira.authentication` says. Never logs the token. A call that Jira refuses for its rate
// limit, or that fails on its side and can be repeated, is tried again after the wait the core
// says (core/retry.ts).

import { retryDelay } from "./core/retry.ts";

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
  /** Sends a call, again while the core says to wait and try once more. */
  async function send(method: string, url: string, init: () => RequestInit): Promise<Response> {
    for (let attempt = 1; ; attempt++) {
      const response = await fetch(url, { method, redirect: "manual", ...init() });
      const wait = retryDelay(attempt, method, response.status, response.headers.get("retry-after"), Date.now());
      if (wait === null) return response;
      await response.arrayBuffer();
      console.log(`${method} ${url.slice(base.length) || url} answered ${response.status}: trying again in ${Math.round(wait / 1000)} s`);
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
  async function request(method: string, url: string, body?: unknown): Promise<JiraResponse> {
    const response = await send(method, url, () => ({
      headers: {
        Accept: "application/json",
        Authorization: authorization,
        "X-Atlassian-Token": "no-check",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }));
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
      throw Object.assign(new Error(`${method} ${path} answered ${response.status}: ${message.slice(0, 800)}`), { status: response.status });
    }
    return response.body;
  }
  async function attach(key: string, files: ReadonlyArray<{ name: string; bytes: Uint8Array; type: string }>): Promise<void> {
    const path = `/issue/${encodeURIComponent(key)}/attachments`;
    const response = await send("POST", `${base}${path}`, () => {
      const form = new FormData();
      for (const file of files) form.append("file", new Blob([new Uint8Array(file.bytes)], { type: file.type }), file.name);
      return { headers: { Accept: "application/json", Authorization: authorization, "X-Atlassian-Token": "no-check" }, body: form };
    });
    if (response.status !== 200) throw new Error(`POST ${path} answered ${response.status}: ${(await response.text()).slice(0, 800)}`);
  }
  return { call, request, attach, base };
}
