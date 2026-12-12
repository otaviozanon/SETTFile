import { createUploadHandler } from "./_shared";

export default createUploadHandler(
  "Catbox",
  200,
  async ({ blob, name, signal }) => {
    const form = new FormData();
    form.append("reqtype", "fileupload");
    form.append("fileToUpload", blob, name);

    const response = await fetch("https://catbox.moe/user/api.php", {
      method: "POST",
      body: form,
      signal,
    });
    const text = (await response.text()).trim();

    if (!response.ok || !text.startsWith("https://")) {
      throw new Error(`Catbox: ${text.slice(0, 100) || `HTTP ${response.status}`}`);
    }

    return text;
  },
);
