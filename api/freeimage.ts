import { createUploadHandler, readJson } from "./_shared";

// Public key from the freeimage.host API docs; override via env if banned.
const API_KEY =
  process.env.FREEIMAGE_API_KEY || "6d207e02198a847aa98d0a2a901485a5";

export default createUploadHandler(
  "FreeImage",
  64,
  async ({ blob, name, signal }) => {
    const form = new FormData();
    form.append("key", API_KEY);
    form.append("action", "upload");
    form.append("source", blob, name);
    form.append("format", "json");

    const response = await fetch("https://freeimage.host/api/1/upload", {
      method: "POST",
      body: form,
      signal,
    });
    const result = await readJson(response);

    if (!response.ok || !result.image?.url) {
      throw new Error(
        `FreeImage: ${result.error?.message || `HTTP ${response.status}`}`,
      );
    }

    return result.image.url;
  },
);
