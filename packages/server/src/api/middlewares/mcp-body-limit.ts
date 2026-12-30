import { bodyLimit } from "hono/body-limit";
import { ErrorCode } from "@usenullish/nullish-schema/server";
import { errorResponse } from "../_errors";

// Same limit as applied in the official modelcontextprotocol patch for hono
// @see https://github.com/modelcontextprotocol/typescript-sdk/blob/main/packages/middleware/hono/src/hono.ts#L85
const MCP_BODY_MAX_SIZE = 4 * 1024 * 1024; // 4Mb

export const mcpBodyLimitMiddleware = bodyLimit({
  maxSize: MCP_BODY_MAX_SIZE,
  onError: (context) =>
    errorResponse({
      context,
      error: "The request is too large.",
      code: ErrorCode.LIMITED,
      status: 413,
    }),
});
