import React, { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { UploadResult } from "../hooks/useFileUpload";

interface Props {
  result: UploadResult;
}

type CopyState = "idle" | "copied" | "failed";

export const ResultLink = React.memo<Props>(({ result }) => {
  const [copyState, setCopyState] = useState<CopyState>("idle");

  useEffect(() => {
    if (copyState === "idle") return;
    const timer = setTimeout(() => setCopyState("idle"), 2000);
    return () => clearTimeout(timer);
  }, [copyState]);

  // New result: reset feedback
  useEffect(() => setCopyState("idle"), [result.url]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(result.url);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  };

  return (
    <div className="result-link">
      <div className="result-row">
        <a
          href={result.url}
          target="_blank"
          rel="noopener noreferrer"
          className="result-url"
          title={result.url}
        >
          {result.url}
        </a>
        <button
          className={`btn btn-primary copy-btn ${copyState}`}
          onClick={handleCopy}
          aria-label="Copy link"
        >
          {copyState === "copied" ? (
            <Check size={16} aria-hidden="true" />
          ) : (
            <Copy size={16} aria-hidden="true" />
          )}
          {copyState === "copied"
            ? "Copied!"
            : copyState === "failed"
              ? "Copy failed"
              : "Copy link"}
        </button>
      </div>
      <span className="expire-text">
        {result.provider} · expires: {result.expire}
      </span>
      <span className="sr-only" aria-live="polite">
        {copyState === "copied" ? "Link copied to clipboard" : ""}
      </span>
    </div>
  );
});
