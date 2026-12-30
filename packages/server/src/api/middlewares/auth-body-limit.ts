import { bodyLimit } from "hono/body-limit";
import { ErrorCode } from "@usenullish/nullish-schema/server";
import { errorResponse } from "../_errors";

const AUTH_BODY_MAX_SIZE = 64 * 1024; // 64Kb

export const authBodyLimitMiddleware = bodyLimit({
  maxSize: AUTH_BODY_MAX_SIZE,
  onError: (context) =>
    errorResponse({
      context,
      error: "The request is too large.",
      code: ErrorCode.LIMITED,
      status: 413,
    }),
});
