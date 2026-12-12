import { createUploadHandler, readJson } from "./_shared";

export default createUploadHandler(
  "SafeNote",
  100,
  async ({ blob, name, fields, signal }) => {
    const form = new FormData();
    form.append("file", blob, name);
    form.append("lifetime", fields.lifetime || "72");
    form.append("read_count", fields.read_count || "10");
    if (fields.password) form.append("password", fields.password);

    const response = await fetch("https://safenote.co/api/file", {
      method: "POST",
      body: form,
      signal,
    });
    const result = await readJson(response);

    if (!response.ok || !result?.link) {
      throw new Error(`SafeNote: HTTP ${response.status}, no link returned`);
    }

    return result.link;
  },
);
