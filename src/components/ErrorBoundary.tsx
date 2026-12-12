import { Component, ErrorInfo, ReactNode } from "react";
import { AppError } from "../types/errors";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Catches render errors in the component tree and displays a fallback UI
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("ErrorBoundary caught error:", error, errorInfo);
  }

  reset = () => {
    this.setState({ error: null });
  };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    const isAppError = error instanceof AppError;
    const isDevelopment = import.meta.env.DEV;
    const reset = this.reset;

    return (
      <div
        style={{
          padding: "2rem",
          maxWidth: "600px",
          margin: "2rem auto",
          backgroundColor: "var(--surface)",
          border: "1px solid rgba(231, 72, 86, 0.5)",
          borderRadius: "8px",
        }}
      >
        <h2 style={{ color: "var(--red)", marginBottom: "0.5rem" }}>
          Something went wrong
        </h2>

        <p style={{ color: "var(--text-2)" }}>
          {isAppError
            ? error.message
            : "An unexpected error occurred. Please try again."}
        </p>

        {error instanceof AppError && (
          <p style={{ fontSize: "0.9rem", color: "var(--text-3)" }}>
            Error code: <code>{error.code}</code>
          </p>
        )}

        {isDevelopment && !isAppError && (
          <details style={{ marginTop: "1rem" }}>
            <summary style={{ cursor: "pointer", color: "var(--text-3)" }}>
              Error details (dev only)
            </summary>
            <pre
              style={{
                marginTop: "0.5rem",
                padding: "0.5rem",
                backgroundColor: "var(--terminal)",
                color: "var(--text-term)",
                borderRadius: "4px",
                overflow: "auto",
                fontSize: "0.85rem",
              }}
            >
              {error.stack}
            </pre>
          </details>
        )}

        <button
          onClick={reset}
          className="btn btn-primary"
          style={{ marginTop: "1rem" }}
        >
          Try again
        </button>
      </div>
    );
  }
}
