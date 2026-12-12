import React from "react";
import { Trash2 } from "lucide-react";
import { LogEntry } from "../hooks/useLogger";

interface Props {
  logs: LogEntry[];
  onClear: () => void;
}

export const LogPanel = React.memo<Props>(({ logs, onClear }) => {
  return (
    <div className="log-panel-wrapper">
      <div className="log-panel-header">
        <span className="log-title">System logs</span>
        <button
          onClick={onClear}
          className="clear-logs-btn"
          title="Clear logs"
          aria-label="Clear logs"
          disabled={logs.length === 0}
        >
          <Trash2 size={14} aria-hidden="true" />
        </button>
      </div>
      <div className="log-panel" aria-live="polite">
        {logs.length === 0 && (
          <div className="log-empty">
            <span className="prompt">$</span> waiting for a file...
          </div>
        )}
        {logs.map((log) => (
          <div key={log.id} className={`log-${log.level}`}>
            <span className="log-time">[{log.timestamp}]</span> {log.message}
          </div>
        ))}
      </div>
    </div>
  );
});
