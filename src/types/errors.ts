/**
 * Standard error codes for the application
 */
export enum ErrorCode {
  UPLOAD_CANCELED = "upload_canceled",
  NETWORK_ERROR = "network_error",
  TIMEOUT_ERROR = "timeout_error",
  RATE_LIMIT = "rate_limit_exceeded",
  PROVIDER_ERROR = "provider_error",
  INVALID_RESPONSE = "invalid_response",
  UNKNOWN_ERROR = "unknown_error",
}

/**
 * Base application error with structured format
 */
export class AppError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

/**
 * Upload-specific error
 */
export class UploadError extends AppError {
  constructor(
    code: ErrorCode,
    message: string,
    public provider?: string,
    details?: unknown,
  ) {
    super(code, message, details);
    this.name = "UploadError";
    Object.setPrototypeOf(this, UploadError.prototype);
  }
}
