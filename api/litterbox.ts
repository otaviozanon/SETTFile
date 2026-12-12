import { createUploadHandler } from "./_shared";

export default createUploadHandler(
  "Litterbox",
  1024,
  async ({ blob, name, signal }) => {
    const form = new FormData();
    form.append("reqtype", "fileupload");
    form.append("time", "72h");
    form.append("fileToUpload", blob, name);

    const response = await fetch(
      "https://litterbox.catbox.moe/resources/internals/api.php",
      { method: "POST", body: form, signal },
    );
    const text = (await response.text()).trim();

    if (!response.ok || !text.startsWith("https://")) {
      throw new Error(
        `Litterbox: ${text.slice(0, 100) || `HTTP ${response.status}`}`,
      );
    }

    return text;
  },
);
