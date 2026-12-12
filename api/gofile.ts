import { createUploadHandler, readJson } from "./_shared";

export default createUploadHandler(
  "Gofile",
  10240,
  async ({ blob, name, signal }) => {
    const form = new FormData();
    form.append("file", blob, name);

    const response = await fetch("https://upload.gofile.io/uploadFile", {
      method: "POST",
      body: form,
      signal,
    });
    const result = await readJson(response);

    if (!response.ok || result.status !== "ok" || !result.data?.downloadPage) {
      throw new Error(
        `Gofile: ${result.message || result.status || `HTTP ${response.status}`}`,
      );
    }

    return result.data.downloadPage;
  },
);
