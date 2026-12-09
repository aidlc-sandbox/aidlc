import { test } from "node:test";
import assert from "node:assert/strict";
import { ATTEMPTS, retryDelay } from "./retry.ts";

const NOW = Date.parse("2026-12-09T12:00:00Z");

test("a rate limit is waited for as long as Retry-After says, in seconds or as a date, for every method", () => {
  assert.equal(retryDelay(1, "POST", 429, "7", NOW), 7000);
  assert.equal(retryDelay(1, "GET", 429, "Wed, 09 Dec 2026 12:00:30 GMT", NOW), 30_000);
  assert.equal(retryDelay(1, "GET", 429, "Wed, 09 Dec 2026 11:59:00 GMT", NOW), 0);
});

test("without Retry-After the wait doubles from one second", () => {
  assert.deepEqual([1, 2, 3, 4, 5].map((attempt) => retryDelay(attempt, "PUT", 429, null, NOW)), [1000, 2000, 4000, 8000, 16_000]);
  assert.equal(retryDelay(2, "GET", 503, "soon", NOW), 2000);
});

test("a failure on Jira's side is tried again only for a call that can be repeated", () => {
  for (const status of [502, 503, 504]) {
    assert.equal(retryDelay(1, "GET", status, null, NOW), 1000);
    assert.equal(retryDelay(1, "DELETE", status, null, NOW), 1000);
    assert.equal(retryDelay(1, "POST", status, null, NOW), null);
  }
});

test("other answers, too many attempts and too long a wait end the retries", () => {
  for (const status of [200, 201, 204, 400, 401, 403, 404, 500]) assert.equal(retryDelay(1, "GET", status, "1", NOW), null);
  assert.equal(retryDelay(ATTEMPTS, "GET", 429, "1", NOW), null);
  assert.equal(retryDelay(ATTEMPTS - 1, "GET", 429, "1", NOW), 1000);
  assert.equal(retryDelay(1, "GET", 429, String(6 * 60), NOW), null);
});
