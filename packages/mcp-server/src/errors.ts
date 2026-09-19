export interface McpErrorData {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export class McpAdapterError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "McpAdapterError";
  }
}

export function serializeMcpError(error: unknown): McpErrorData {
  if (error && typeof error === "object" && "code" in error && "message" in error) {
    return {
      code: String(error.code),
      message: String(error.message),
      ...("details" in error && error.details && typeof error.details === "object"
        ? { details: error.details as Record<string, unknown> }
        : {})
    };
  }
  return {
    code: "MCP_INTERNAL_ERROR",
    message: error instanceof Error ? error.message : "The MCP operation failed."
  };
}
