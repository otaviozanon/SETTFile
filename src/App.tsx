import React, { useState, useMemo, useCallback } from "react";
import { PROVIDERS } from "./providers";
import { FileDrop } from "./components/FileDrop";
import { UploadButtons } from "./components/UploadButtons";
import { ProgressBar } from "./components/ProgressBar";
import { LogPanel } from "./components/LogPanel";
import { ProvidersTable } from "./components/ProvidersTable";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { ResultLink } from "./components/ResultLink";
import { useFileUpload } from "./hooks/useFileUpload";
import { useLogger } from "./hooks/useLogger";
import { formatFileSize } from "./utils/format";
import "./App.css";

function App() {
  const [dragActive, setDragActive] = useState(false);

  const { logs, addLog, clearLogs } = useLogger(50);

  const {
    state: uploadState,
    selectFile,
    setSelectedProviderId,
    upload,
    cancelUpload,
    clearUpload,
    retryWithAnotherProvider,
  } = useFileUpload({
    onLog: addLog,
    onSuccess: (result) => {
      addLog(`Upload successful: ${result.url}`, "success");
    },
    onError: (error) => {
      addLog(`Upload error: ${error.message}`, "error");
    },
  });

  const selectedProviderName = useMemo(() => {
    if (!uploadState.selectedProviderId) return "Auto (Recommended)";
    return (
      PROVIDERS.find((p) => p.id === uploadState.selectedProviderId)?.name ||
      "Unknown"
    );
  }, [uploadState.selectedProviderId]);

  const fileInfo = useMemo(() => {
    const file = uploadState.selectedFile;
    if (!file) return null;

    // "README" or ".env" have no extension
    const dot = file.name.lastIndexOf(".");
    return {
      name: file.name,
      size: formatFileSize(file.size),
      type: file.type || "unknown",
      extension: dot > 0 ? file.name.slice(dot + 1).toUpperCase() : "none",
    };
  }, [uploadState.selectedFile]);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragActive(false);
      const file = e.dataTransfer.files[0];
      if (file) selectFile(file);
    },
    [selectFile],
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
  }, []);

  return (
    <ErrorBoundary>
      <div className="window">
        <header className="titlebar">
          <div className="titlebar-tab">
            <span className="titlebar-icon" aria-hidden="true">
              &gt;_
            </span>
            <h1 className="titlebar-title">settfile</h1>
          </div>
          <span className="titlebar-sub">multi-host smart uploader</span>
          <div className="titlebar-controls" aria-hidden="true">
            <span>─</span>
            <span>☐</span>
            <span>✕</span>
          </div>
        </header>

        <main className="window-body">
          <div className="column column-upload">
            <FileDrop
              dragActive={dragActive}
              handleFileSelect={selectFile}
              handleDrop={handleDrop}
              handleDragOver={handleDragOver}
              handleDragLeave={handleDragLeave}
            />

            {fileInfo && (
              <div className="file-info">
                <span className="pill-name" title={fileInfo.name}>
                  <b>name</b>{" "}
                  <span className="pill-value">{fileInfo.name}</span>
                </span>
                <span>
                  <b>size</b> {fileInfo.size}
                </span>
                <span title={fileInfo.type}>
                  <b>type</b>{" "}
                  <span className="pill-value">{fileInfo.type}</span>
                </span>
                <span title={fileInfo.extension}>
                  <b>ext</b>{" "}
                  <span className="pill-value">{fileInfo.extension}</span>
                </span>
              </div>
            )}

            <UploadButtons
              uploading={uploadState.uploading}
              selectedFile={uploadState.selectedFile}
              handleUpload={upload}
              handleCancel={cancelUpload}
              currentAttempt={uploadState.currentAttempt}
              clearUpload={clearUpload}
              uploadResult={uploadState.uploadResult}
              handleUploadAnotherHost={retryWithAnotherProvider}
            />

            <ProgressBar progress={uploadState.progress} />
            <div className="status-text">{uploadState.statusText}</div>

            {uploadState.uploadResult && (
              <ResultLink result={uploadState.uploadResult} />
            )}

            <LogPanel logs={logs} onClear={clearLogs} />
          </div>

          <aside className="column column-hosts">
            <ProvidersTable
              providers={PROVIDERS}
              selectedProviderId={uploadState.selectedProviderId}
              onSelectProvider={setSelectedProviderId}
            />

            <div className="selected-host-info">
              Target Host: <strong>{selectedProviderName}</strong>
            </div>
          </aside>
        </main>
      </div>
    </ErrorBoundary>
  );
}

export default App;
