import { test } from "node:test";
import assert from "node:assert/strict";
import type { IncomingMessage } from "http";
import { clientIp, createRateLimiter } from "./_rateLimit";

const HOUR = 60 * 60 * 1000;

function fakeClock(start = 0) {
  let time = start;
  return { now: () => time, advance: (ms: number) => (time += ms) };
}

test("allows up to N uploads per hour, then blocks with Retry-After", () => {
  const clock = fakeClock();
  const limiter = createRateLimiter(2, 10, clock.now);

  const first = limiter.acquire("ip");
  assert.ok(first.ok);
  first.release();
  clock.advance(1000);
  const second = limiter.acquire("ip");
  assert.ok(second.ok);
  second.release();

  const third = limiter.acquire("ip");
  assert.equal(third.ok, false);
  if (!third.ok) assert.equal(third.retryAfterSec, (HOUR - 1000) / 1000);
});

test("frees quota after an hour", () => {
  const clock = fakeClock();
  const limiter = createRateLimiter(1, 10, clock.now);

  const first = limiter.acquire("ip");
  assert.ok(first.ok);
  first.release();
  assert.equal(limiter.acquire("ip").ok, false);

  clock.advance(HOUR);
  assert.equal(limiter.acquire("ip").ok, true);
});

test("limits simultaneous uploads until one is released", () => {
  const limiter = createRateLimiter(100, 2);

  const a = limiter.acquire("ip");
  const b = limiter.acquire("ip");
  assert.ok(a.ok && b.ok);
  assert.equal(limiter.acquire("ip").ok, false);

  a.release();
  a.release(); // double release must not free an extra slot
  assert.equal(limiter.acquire("ip").ok, true);
  assert.equal(limiter.acquire("ip").ok, false);
});

test("tracks clients independently", () => {
  const limiter = createRateLimiter(1, 1);
  assert.equal(limiter.acquire("a").ok, true);
  assert.equal(limiter.acquire("b").ok, true);
  assert.equal(limiter.acquire("a").ok, false);
});

test("prune removes idle clients so their quota resets", () => {
  const clock = fakeClock();
  const limiter = createRateLimiter(1, 1, clock.now);
  const slot = limiter.acquire("ip");
  assert.ok(slot.ok);
  slot.release();

  clock.advance(HOUR);
  limiter.prune();
  assert.equal(limiter.acquire("ip").ok, true);
});

function req(remoteAddress: string, headers: Record<string, string> = {}) {
  return { headers, socket: { remoteAddress } } as unknown as IncomingMessage;
}

// Real Render request: spoofed XFF entry first, internal proxies last
const renderHeaders = {
  "x-forwarded-for": "192.0.2.44, 81.107.0.110, 172.71.0.1, 10.0.0.5",
  "true-client-ip": "81.107.0.110",
  "cf-connecting-ip": "81.107.0.110",
};

test("clientIp uses the socket address unless the proxy is trusted", () => {
  assert.equal(clientIp(req("10.0.0.5", renderHeaders), false), "10.0.0.5");
});

test("clientIp uses Cloudflare's real-IP header behind Render", () => {
  assert.equal(clientIp(req("10.0.0.5", renderHeaders), true), "81.107.0.110");
  assert.equal(
    clientIp(req("10.0.0.5", { "cf-connecting-ip": "81.107.0.110" }), true),
    "81.107.0.110",
  );
});

test("clientIp never trusts X-Forwarded-For", () => {
  const onlyXff = { "x-forwarded-for": "192.0.2.44, 10.0.0.5" };
  assert.equal(clientIp(req("10.0.0.5", onlyXff), true), "10.0.0.5");
});
