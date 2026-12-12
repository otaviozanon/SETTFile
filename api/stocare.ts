import { createUploadHandler, readJson } from "./_shared";

export default createUploadHandler(
  "sto.care",
  100,
  async ({ blob, name, signal }) => {
    const response = await fetch(
      `https://ul.sto.care/${encodeURIComponent(name)}`,
      {
        method: "PUT",
        headers: { "Max-Days": "7" },
        body: blob,
        signal,
      },
    );
    const result = await readJson(response);

    if (!response.ok || !result.url) {
      throw new Error(
        `sto.care: ${result.error || `HTTP ${response.status}`}`,
      );
    }

    return result.url;
  },
);
