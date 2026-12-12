import http from "http";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { clientIp, createRateLimiter } from "./api/_rateLimit";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isDev = !process.argv.includes("--prod");
const PORT = parseInt(process.env.PORT || "3000", 10);
const TRUST_PROXY = process.env.TRUST_PROXY === "1";

const limiter = createRateLimiter(
  parseInt(process.env.UPLOADS_PER_HOUR || "60", 10),
  parseInt(process.env.MAX_ACTIVE_UPLOADS || "2", 10),
);
setInterval(limiter.prune, 10 * 60 * 1000).unref();

const MIME: Record<string, string> = {
  ".html": "text/html",
  ".js": "application/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon",
};

async function serveStatic(
  res: http.ServerResponse,
  filePath: string,
  cacheControl: string,
) {
  try {
    const data = await fs.promises.readFile(filePath);
    res.writeHead(200, {
      "Content-Type":
        MIME[path.extname(filePath)] || "application/octet-stream",
      "Cache-Control": cacheControl,
    });
    res.end(data);
  } catch {
    return false;
  }
  return true;
}

async function handleApi(req: http.IncomingMessage, res: http.ServerResponse) {
  const url = req.url || "";
  const route = url.split("?")[0];

  const routeMap: Record<string, string> = {
    "/api/catbox": "./api/catbox.ts",
    "/api/filebin": "./api/filebin.ts",
    "/api/freeimage": "./api/freeimage.ts",
    "/api/gofile": "./api/gofile.ts",
    "/api/litterbox": "./api/litterbox.ts",
    "/api/safenote": "./api/safenote.ts",
    "/api/stocare": "./api/stocare.ts",
    "/api/tmpfiles": "./api/tmpfiles.ts",
    "/api/ufile": "./api/ufile.ts",
  };

  const handlerPath = routeMap[route];
  if (!handlerPath) {
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ success: false, error: "API route not found" }));
    return;
  }

  const slot = limiter.acquire(clientIp(req, TRUST_PROXY));
  if (!slot.ok) {
    res.writeHead(429, {
      "Content-Type": "application/json",
      "Retry-After": String(slot.retryAfterSec),
    });
    res.end(JSON.stringify({ success: false, error: slot.error }));
    req.resume();
    return;
  }
  res.on("close", slot.release);

  try {
    const mod = await import(handlerPath);
    const handler = mod.default;

    if (!handler || typeof handler !== "function") {
      throw new Error(`Invalid handler for route ${route}`);
    }

    await handler(req, res);
  } catch (err) {
    console.error(`[server] API ${route} error:`, err);
    if (!res.headersSent) {
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          success: false,
          error:
            (err instanceof Error && err.message) || "Internal server error",
        }),
      );
    }
  }
}

async function serveSPA(dir: string, res: http.ServerResponse, reqUrl: string) {
  let pathname = reqUrl.split("?")[0];
  try {
    pathname = decodeURIComponent(pathname);
  } catch {
    // keep raw pathname
  }

  // Resolve inside dist/ only, blocking "../" path traversal.
  const filePath = path.resolve(dir, "." + pathname);
  if (filePath.startsWith(dir + path.sep) && MIME[path.extname(filePath)]) {
    const cache = pathname.startsWith("/assets/")
      ? "public, max-age=31536000, immutable"
      : "no-cache";
    if (await serveStatic(res, filePath, cache)) return;
  }

  if (!(await serveStatic(res, path.join(dir, "index.html"), "no-cache"))) {
    res.writeHead(404);
    res.end("Not found");
  }
}

async function start() {
  if (isDev) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });

    http
      .createServer((req, res) => {
        const url = req.url || "";
        if (url.startsWith("/api/")) {
          handleApi(req, res);
        } else {
          vite.middlewares(req, res, () => {
            if (!res.headersSent) {
              res.writeHead(404);
              res.end("Not found");
            }
          });
        }
      })
      .listen(PORT, () => {
        console.log(`[server] dev mode → http://localhost:${PORT}`);
      });
  } else {
    const distDir = path.join(__dirname, "dist");

    if (!fs.existsSync(distDir)) {
      console.error("[server] dist/ not found. Run `npm run build` first.");
      process.exit(1);
    }

    http
      .createServer((req, res) => {
        const url = req.url || "";
        if (url.startsWith("/api/")) {
          handleApi(req, res);
        } else {
          serveSPA(distDir, res, url);
        }
      })
      .listen(PORT, () => {
        console.log(`[server] production → http://localhost:${PORT}`);
      });
  }
}

start().catch((err) => {
  console.error("[server] failed to start:", err);
  process.exit(1);
});
