import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import http from "http";
import fs from "fs";
import os from "os";
import path from "path";
import type { AddressInfo } from "net";
import { createUploadHandler, type UploadInput } from "./_shared";

type UploadImpl = (input: UploadInput) => Promise<string>;

let impl: UploadImpl;
let server: http.Server;
let baseUrl: string;

before(async () => {
  const handler = createUploadHandler("Test", 1, (input) => impl(input));
  server = http.createServer((req, res) => handler(req, res));
  await new Promise<void>((resolve) => server.listen(0, resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(() => {
  server.close();
});

beforeEach(() => {
  impl = async () => "https://example.com/file";
});

// Finds formidable temp files (written to os.tmpdir()) holding `marker`.
function tempFilesWith(marker: string) {
  const dir = os.tmpdir();
  return fs.readdirSync(dir).filter((name) => {
    try {
      const file = path.join(dir, name);
      const stat = fs.statSync(file);
      return (
        stat.isFile() &&
        stat.size === marker.length &&
        fs.readFileSync(file, "utf8") === marker
      );
    } catch {
      return false;
    }
  });
}

const uniqueMarker = () => `settfile-test-${crypto.randomUUID()}`;

function formWith(
  content: string | Uint8Array<ArrayBuffer>,
  name = "test.txt",
) {
  const form = new FormData();
  form.append("file", new Blob([content]), name);
  return form;
}

async function post(body: FormData, signal?: AbortSignal) {
  const res = await fetch(baseUrl, { method: "POST", body, signal });
  const json = (await res.json()) as {
    success: boolean;
    url?: string;
    error?: string;
  };
  return { status: res.status, json };
}

test("rejects non-POST requests with 405", async () => {
  const res = await fetch(baseUrl);
  assert.equal(res.status, 405);
  assert.deepEqual(await res.json(), {
    success: false,
    error: "Method not allowed",
  });
});

test("returns 400 when no file field is sent", async () => {
  const form = new FormData();
  form.append("other", "value");
  const { status, json } = await post(form);
  assert.equal(status, 400);
  assert.equal(json.error, "No file provided");
});

test("returns 413 when the file exceeds the provider limit", async () => {
  let called = false;
  impl = async () => {
    called = true;
    return "";
  };
  const { status, json } = await post(
    formWith(new Uint8Array(2 * 1024 * 1024)),
  );
  assert.equal(status, 413);
  assert.equal(json.success, false);
  assert.equal(called, false);
});

test("passes file data and fields to the provider and returns its URL", async () => {
  let received:
    | { text: string; name: string; size: number; expire?: string }
    | undefined;
  impl = async ({ blob, name, size, fields }) => {
    received = { text: await blob.text(), name, size, expire: fields.expire };
    return "https://host/abc";
  };

  const form = formWith("hello world", "doc.txt");
  form.append("expire", "60");
  const { status, json } = await post(form);

  assert.equal(status, 200);
  assert.deepEqual(json, { success: true, url: "https://host/abc" });
  assert.deepEqual(received, {
    text: "hello world",
    name: "doc.txt",
    size: 11,
    expire: "60",
  });
});

test("streams the upload through a temp file and deletes it afterwards", async () => {
  const marker = uniqueMarker();
  let filesDuringUpload: string[] = [];
  impl = async () => {
    filesDuringUpload = tempFilesWith(marker);
    return "https://host/abc";
  };

  await post(formWith(marker));
  assert.equal(filesDuringUpload.length, 1);
  await new Promise((r) => setTimeout(r, 50));
  assert.deepEqual(tempFilesWith(marker), []);
});

test("returns 502 with the provider error and still deletes the temp file", async () => {
  const marker = uniqueMarker();
  impl = async () => {
    throw new Error("Host: HTTP 500", { cause: { code: "ECONNRESET" } });
  };

  const { status, json } = await post(formWith(marker));
  assert.equal(status, 502);
  assert.deepEqual(json, {
    success: false,
    error: "Host: HTTP 500 (ECONNRESET)",
  });
  await new Promise((r) => setTimeout(r, 50));
  assert.deepEqual(tempFilesWith(marker), []);
});

test("retries once on a fetch network failure", async () => {
  let calls = 0;
  impl = async () => {
    calls++;
    if (calls === 1) {
      throw new TypeError("fetch failed", {
        cause: new Error("getaddrinfo ENOENT host"),
      });
    }
    return "https://host/retried";
  };

  const { status, json } = await post(formWith("data"));
  assert.equal(status, 200);
  assert.equal(json.url, "https://host/retried");
  assert.equal(calls, 2);
});

test("does not retry provider (non-network) errors", async () => {
  let calls = 0;
  impl = async () => {
    calls++;
    throw new Error("Host: HTTP 500");
  };

  const { status } = await post(formWith("data"));
  assert.equal(status, 502);
  assert.equal(calls, 1);
});

test("aborts the provider upload when the client disconnects", async () => {
  let started!: () => void;
  const uploadStarted = new Promise<void>((r) => (started = r));
  const providerAborted = new Promise<boolean>((resolve) => {
    impl = ({ signal }) =>
      new Promise((_, reject) => {
        signal.addEventListener("abort", () => {
          resolve(true);
          reject(new Error("aborted"));
        });
        started();
      });
  });

  const client = new AbortController();
  const request = post(formWith("data"), client.signal).catch(() => null);
  await uploadStarted;
  client.abort();

  assert.equal(await providerAborted, true);
  await request;
});
