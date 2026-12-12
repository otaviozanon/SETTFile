import type { IncomingMessage } from "http";

const HOUR_MS = 60 * 60 * 1000;

export type AcquireResult =
  | { ok: true; release: () => void }
  | { ok: false; error: string; retryAfterSec: number };

/**
 * In-memory per-client limiter: max uploads per hour and max simultaneous
 * uploads. Prevents the server from being used as an open upload proxy.
 */
export function createRateLimiter(
  uploadsPerHour: number,
  maxActive: number,
  now: () => number = Date.now,
) {
  const history = new Map<string, number[]>();
  const active = new Map<string, number>();

  function acquire(key: string): AcquireResult {
    const time = now();
    const recent = (history.get(key) ?? []).filter((t) => time - t < HOUR_MS);
    const running = active.get(key) ?? 0;

    if (running >= maxActive) {
      history.set(key, recent);
      return {
        ok: false,
        error: "Too many simultaneous uploads",
        retryAfterSec: 5,
      };
    }
    if (recent.length >= uploadsPerHour) {
      history.set(key, recent);
      return {
        ok: false,
        error: "Upload limit reached, try again later",
        retryAfterSec: Math.ceil((recent[0] + HOUR_MS - time) / 1000),
      };
    }

    recent.push(time);
    history.set(key, recent);
    active.set(key, running + 1);

    let released = false;
    return {
      ok: true,
      release: () => {
        if (released) return;
        released = true;
        const left = (active.get(key) ?? 1) - 1;
        if (left > 0) active.set(key, left);
        else active.delete(key);
      },
    };
  }

  /** Drops clients with no uploads in the last hour. */
  function prune() {
    const time = now();
    for (const [key, times] of history) {
      if (!times.some((t) => time - t < HOUR_MS) && !active.has(key)) {
        history.delete(key);
      }
    }
  }

  return { acquire, prune };
}

/**
 * Client IP. With `trustProxy` (Render, which sits behind Cloudflare), uses
 * True-Client-IP / CF-Connecting-IP: Cloudflare overwrites them with the real
 * client IP, so they can't be spoofed. X-Forwarded-For is not used because
 * its first entry is client-controlled and its last one is an internal proxy.
 */
export function clientIp(req: IncomingMessage, trustProxy: boolean): string {
  if (trustProxy) {
    for (const name of ["true-client-ip", "cf-connecting-ip"]) {
      const value = req.headers[name];
      if (typeof value === "string" && value.trim()) return value.trim();
    }
  }
  return req.socket.remoteAddress ?? "unknown";
}
