import React from "react";
import { Upload } from "lucide-react";

interface Props {
  dragActive: boolean;
  handleFileSelect: (file: File) => void;
  handleDrop: (e: React.DragEvent) => void;
  handleDragOver: (e: React.DragEvent) => void;
  handleDragLeave: (e: React.DragEvent) => void;
}

export const FileDrop = React.memo<Props>(
  ({
    dragActive,
    handleFileSelect,
    handleDrop,
    handleDragOver,
    handleDragLeave,
  }) => {
    return (
      <div
        className={`file-drop ${dragActive ? "active" : ""}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        title="Click or drag a file"
      >
        <input
          type="file"
          aria-label="Select a file to upload"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            opacity: 0,
            cursor: "pointer",
          }}
          onChange={(e) =>
            e.target.files?.[0] && handleFileSelect(e.target.files[0])
          }
        />
        <Upload className="file-drop-icon" size={22} aria-hidden="true" />
        <div>
          <span className="prompt">$</span> drop a file here or click to select
        </div>
        <div className="file-drop-hint">up to 10 GB · auto host selection</div>
      </div>
    );
  },
);
