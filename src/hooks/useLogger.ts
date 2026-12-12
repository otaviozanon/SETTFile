import { useState, useCallback } from "react";

export interface LogEntry {
  id: string;
  timestamp: string;
  message: string;
  level: "info" | "success" | "error" | "warning";
}

let nextId = 0;

export function useLogger(maxLogs = 50) {
  const [logs, setLogs] = useState<LogEntry[]>([]);

  const addLog = useCallback(
    (message: string, level: LogEntry["level"] = "info") => {
      const entry: LogEntry = {
        id: String(nextId++),
        timestamp: new Date().toLocaleTimeString("en-US", { hour12: false }),
        message,
        level,
      };

      setLogs((prev) => [entry, ...prev].slice(0, maxLogs));
    },
    [maxLogs],
  );

  const clearLogs = useCallback(() => setLogs([]), []);

  return { logs, addLog, clearLogs };
}
