import { createUploadHandler, readJson } from "./_shared";

export default createUploadHandler(
  "Tmpfiles",
  100,
  async ({ blob, name, fields, signal }) => {
    const form = new FormData();
    form.append("file", blob, name);
    // Optional expire parameter (60-172800 seconds, default 3600 = 1 hour)
    form.append("expire", fields.expire || "3600");

    const response = await fetch("https://tmpfiles.org/api/v1/upload", {
      method: "POST",
      body: form,
      signal,
    });
    const result = await readJson(response);

    if (!response.ok || result.status !== "success" || !result.data?.url) {
      throw new Error(`Tmpfiles: ${result.error || `HTTP ${response.status}`}`);
    }

    return result.data.url;
  },
);
