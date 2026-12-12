import crypto from "crypto";
import { createUploadHandler } from "./_shared";

export default createUploadHandler(
  "Filebin",
  100,
  async ({ blob, name, signal }) => {
    const binId = crypto.randomBytes(8).toString("hex");
    const fileUrl = `https://filebin.net/${binId}/${encodeURIComponent(name)}`;

    const response = await fetch(fileUrl, {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: blob,
      signal,
    });

    if (response.status !== 201) {
      throw new Error(`Filebin: HTTP ${response.status}`);
    }

    return fileUrl;
  },
);
