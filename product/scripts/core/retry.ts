// When a call to Jira is tried again, and after how long (spec, "Jira mirror", Robustness): a
// run retries with backoff, honouring `Retry-After`. Jira Cloud answers 429 when a rate limit is
// hit, and sometimes 503, both with `Retry-After` in seconds.
//
// - 429 is tried again for every method: Jira did nothing.
// - 502, 503 and 504 are tried again only for GET, PUT and DELETE, which can be repeated: a POST
//   that Jira may have applied (an issue created) is never sent twice.
// - The wait is `Retry-After`, in seconds or as an HTTP date; without it, 1, 2, 4, 8 and 16
//   seconds. A wait over five minutes is not waited for: the run fails, and the next event or a
//   run by hand repairs what it left.

export const ATTEMPTS = 6;
const LONGEST_WAIT_MS = 5 * 60 * 1000;
const REPEATABLE = new Set(["GET", "HEAD", "PUT", "DELETE"]);

/**
 * How many milliseconds to wait before trying a call again, or null to stop. `attempt` counts
 * the calls already made, from 1; `now` is the clock in milliseconds, for an HTTP date.
 */
export function retryDelay(attempt: number, method: string, status: number, retryAfter: string | null, now: number): number | null {
  if (attempt >= ATTEMPTS) return null;
  const retryable = status === 429 || ([502, 503, 504].includes(status) && REPEATABLE.has(method.toUpperCase()));
  if (!retryable) return null;
  const asked = parseRetryAfter(retryAfter, now);
  const wait = asked ?? 1000 * 2 ** (attempt - 1);
  return wait > LONGEST_WAIT_MS ? null : wait;
}

function parseRetryAfter(value: string | null, now: number): number | null {
  if (value === null || value.trim() === "") return null;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed) * 1000;
  const date = Date.parse(trimmed);
  return Number.isNaN(date) ? null : Math.max(0, date - now);
}
