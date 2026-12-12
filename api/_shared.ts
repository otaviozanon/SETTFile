import { IncomingMessage, ServerResponse } from "http";
import formidable from "formidable";
import fs from "fs";

export interface UploadInput {
  blob: Blob;
  name: string;
  size: number;
  fields: Record<string, string | undefined>;
  signal: AbortSignal;
}

type UploadFn = (input: UploadInput) => Promise<string>;

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(body));
}

function isNetworkError(err: unknown): boolean {
  return err instanceof TypeError && err.message === "fetch failed";
}

function describeError(err: unknown): string {
  const cause = (err as { cause?: { code?: string; message?: string } }).cause;
  const detail = cause?.message || cause?.code;
  return (
    (err instanceof Error ? err.message : String(err)) +
    (detail ? ` (${detail})` : "")
  );
}

/**
 * Parses the response body as JSON without throwing on HTML/text error pages.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function readJson(response: Response): Promise<any> {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`HTTP ${response.status}: unexpected non-JSON response`);
  }
}

/**
 * Wraps a provider upload function with the shared request handling:
 * method check, multipart parsing (streamed to disk), size limit,
 * client-abort propagation, JSON responses and temp file cleanup.
 */
export function createUploadHandler(
  provider: string,
  maxMB: number,
  upload: UploadFn,
) {
  return async function handler(req: IncomingMessage, res: ServerResponse) {
    if (req.method !== "POST") {
      sendJson(res, 405, { success: false, error: "Method not allowed" });
      return;
    }

    const controller = new AbortController();
    res.on("close", () => {
      if (!res.writableEnded) controller.abort();
    });

    let filepath: string | undefined;
    try {
      const form = formidable({
        maxFiles: 1,
        maxFileSize: maxMB * 1024 * 1024,
        allowEmptyFiles: false,
      });
      const [fields, files] = await form.parse(req);
      const file = files.file?.[0];

      if (!file) {
        sendJson(res, 400, { success: false, error: "No file provided" });
        return;
      }

      filepath = file.filepath;
      const name = file.originalFilename || "upload.bin";
      console.log(`${provider}: uploading "${name}" (${file.size} bytes)`);

      const input: UploadInput = {
        blob: await fs.openAsBlob(filepath),
        name,
        size: file.size,
        fields: Object.fromEntries(
          Object.entries(fields).map(([key, value]) => [key, value?.[0]]),
        ),
        signal: controller.signal,
      };

      let url: string;
      try {
        url = await upload(input);
      } catch (err) {
        // fetch() network failure (DNS, reset socket): retry once
        if (!isNetworkError(err) || controller.signal.aborted) throw err;
        console.warn(`${provider}: ${describeError(err)}, retrying once`);
        url = await upload(input);
      }

      console.log(`${provider}: upload success → ${url}`);
      sendJson(res, 200, { success: true, url });
    } catch (err) {
      const message = describeError(err);
      console.error(`${provider}: upload failed:`, message);
      if (!res.writableEnded) {
        const status = (err as { httpCode?: number }).httpCode ?? 502;
        sendJson(res, status, { success: false, error: message });
      }
    } finally {
      if (filepath) fs.promises.unlink(filepath).catch(() => {});
    }
  };
}
