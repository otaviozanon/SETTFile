import { createProxyUpload } from "./base";

export interface Provider {
  id: string;
  name: string;
  maxMB: number;
  expire: string;
  imageOnly?: boolean;
  upload: (
    file: File,
    signal?: AbortSignal,
    onProgress?: (percent: number) => void,
  ) => Promise<string>;
}

const provider = (
  id: string,
  name: string,
  maxMB: number,
  expire: string,
  extra: Partial<Provider> = {},
): Provider => ({
  id,
  name,
  maxMB,
  expire,
  upload: createProxyUpload(id, name),
  ...extra,
});

export const PROVIDERS: Provider[] = [
  provider("freeimage", "Freeimage.host", 64, "Indefinite", {
    imageOnly: true,
  }),
  provider("tmpfiles", "tmpfiles.org", 100, "1 hour"), // expire field: 60s-48h
  provider("filebin", "Filebin.net", 100, "7 days"),
  provider("safenote", "SafeNote.co", 100, "72 hours"), // lifetime field: 1h-30 days
  provider("stocare", "sto.care", 100, "7 days"),
  provider("catbox", "catbox.moe", 200, "Indefinite"),
  provider("litterbox", "Litterbox", 1024, "72 hours"),
  provider("ufile", "Ufile.io", 5120, "30 days"),
  provider("gofile", "gofile.io", 10240, "Inactive cleanup"),
];

/**
 * Returns the providers able to receive the file (size, type, not yet tried),
 * smallest limit first, with the selected provider (if compatible) at the front.
 */
export function orderProviders(
  providers: Provider[],
  file: Pick<File, "size" | "type">,
  triedIds: Set<string>,
  selectedId: string | null,
): Provider[] {
  const sizeMB = file.size / (1024 * 1024);
  const isImage = file.type.startsWith("image/");

  const compatible = providers
    .filter(
      (p) =>
        p.maxMB >= sizeMB && (!p.imageOnly || isImage) && !triedIds.has(p.id),
    )
    .sort((a, b) => a.maxMB - b.maxMB);

  const selected = compatible.find((p) => p.id === selectedId);
  return selected
    ? [selected, ...compatible.filter((p) => p !== selected)]
    : compatible;
}
