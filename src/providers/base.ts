/**
 * Shared XHR upload logic (progress, cancel, timeout, error mapping).
 * Providers are created with `createProxyUpload(id, name)`, which posts the
 * file to the local `/api/{id}` route handled by `api/{id}.ts`.
 */

import { UploadError, ErrorCode } from "../types/errors";

export interface XHRUploadOptions {
  url: string;
  formData: FormData;
  signal?: AbortSignal;
  onProgress?: (percent: number) => void;
  timeout?: number;
  providerName: string;
}

/**
 * POSTs form data via XHR; resolves with the parsed JSON body (if any).
 */
export function createXHRUpload<TResponse>(
  options: XHRUploadOptions,
): Promise<TResponse | undefined> {
  const {
    url,
    formData,
    signal,
    onProgress,
    timeout = 30000,
    providerName,
  } = options;

  return new Promise((resolve, reject) => {
    try {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", url);
      xhr.timeout = timeout;

      // Cancellation support (listener removed when the request ends)
      const abort = () => xhr.abort();
      signal?.addEventListener("abort", abort, { once: true });
      xhr.onloadend = () => signal?.removeEventListener("abort", abort);

      // Progress tracking
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) {
          const percent = (event.loaded / event.total) * 100;
          onProgress(percent);
        }
      };

      xhr.onload = () => {
        let json: TResponse | undefined;
        try {
          json = xhr.responseText ? JSON.parse(xhr.responseText) : undefined;
        } catch {
          /* not JSON */
        }

        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(json);
          return;
        }

        const detail =
          (json as { error?: string } | undefined)?.error || xhr.statusText;
        reject(
          new UploadError(
            xhr.status === 429
              ? ErrorCode.RATE_LIMIT
              : ErrorCode.PROVIDER_ERROR,
            `HTTP ${xhr.status}: ${detail}`,
            providerName,
          ),
        );
      };

      xhr.onerror = () => {
        reject(
          new UploadError(
            ErrorCode.NETWORK_ERROR,
            "Network error occurred",
            providerName,
          ),
        );
      };

      xhr.onabort = () => {
        reject(
          new UploadError(
            ErrorCode.UPLOAD_CANCELED,
            "Upload was canceled",
            providerName,
          ),
        );
      };

      xhr.ontimeout = () => {
        reject(
          new UploadError(
            ErrorCode.TIMEOUT_ERROR,
            `Upload timeout (${timeout / 1000}s)`,
            providerName,
          ),
        );
      };

      if (signal?.aborted) {
        signal.removeEventListener("abort", abort);
        reject(
          new UploadError(
            ErrorCode.UPLOAD_CANCELED,
            "Upload was canceled",
            providerName,
          ),
        );
        return;
      }
      xhr.send(formData);
    } catch (error) {
      reject(
        new UploadError(
          ErrorCode.UNKNOWN_ERROR,
          "Unexpected error during upload",
          providerName,
          error,
        ),
      );
    }
  });
}

interface ProxyResponse {
  success: boolean;
  url?: string;
  error?: string;
}

/**
 * Creates an upload function that sends the file to the local `/api/{id}`
 * proxy route. Timeout scales with file size (min. ~100 KB/s, at least 2 min).
 */
export function createProxyUpload(id: string, providerName: string) {
  return async (
    file: File,
    signal?: AbortSignal,
    onProgress?: (percent: number) => void,
  ): Promise<string> => {
    const formData = new FormData();
    formData.append("file", file, file.name);

    const response = await createXHRUpload<ProxyResponse>({
      url: `/api/${id}`,
      formData,
      signal,
      onProgress,
      timeout: Math.max(120_000, file.size / 100),
      providerName,
    });

    if (!response) {
      throw new UploadError(
        ErrorCode.INVALID_RESPONSE,
        "Empty response from server",
        providerName,
      );
    }

    if (!response.success || !response.url) {
      throw new UploadError(
        ErrorCode.PROVIDER_ERROR,
        response.error || "Upload failed",
        providerName,
      );
    }

    return response.url;
  };
}
