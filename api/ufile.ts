import { createUploadHandler, readJson } from "./_shared";

const BASE_URL = "https://store-eu-hz-3.ufile.io/v1/upload";

export default createUploadHandler(
  "Ufile",
  5120,
  async ({ blob, name, size, signal }) => {
    // 1. Create session
    const sessionResp = await fetch(`${BASE_URL}/create_session`, {
      method: "POST",
      body: new URLSearchParams({ file_size: String(size) }),
      signal,
    });
    const session = await readJson(sessionResp);
    if (!sessionResp.ok || !session.fuid) {
      throw new Error(
        `Ufile session: ${session.error || `HTTP ${sessionResp.status}`}`,
      );
    }

    // 2. Upload chunk
    const form = new FormData();
    form.append("chunk_index", "1");
    form.append("fuid", session.fuid);
    form.append("file", blob, name);

    const chunkResp = await fetch(`${BASE_URL}/chunk`, {
      method: "POST",
      body: form,
      signal,
    });
    const chunkText = await chunkResp.text();
    if (!chunkResp.ok || !chunkText.includes("Uploaded successfully")) {
      throw new Error(`Ufile chunk: HTTP ${chunkResp.status}`);
    }

    // 3. Finalize
    const finalResp = await fetch(`${BASE_URL}/finalise`, {
      method: "POST",
      body: new URLSearchParams({
        fuid: session.fuid,
        file_name: name,
        file_type: name.split(".").pop() || "bin",
        total_chunks: "1",
      }),
      signal,
    });
    const final = await readJson(finalResp);
    if (!finalResp.ok || !final.url) {
      throw new Error(
        `Ufile finalise: ${final.error || `HTTP ${finalResp.status}`}`,
      );
    }

    return final.url;
  },
);
