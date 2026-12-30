import { createMiddleware } from "hono/factory";
import * as z from "zod";
import { tryCatch } from "@usenullish/nullish-common";
import { CommonSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import type { ApiEnv } from "../types/api";
import { errorResponse, toApiError } from "../_errors";

const InvalidPasswordSchema = z.object({
  body: z.object({ code: z.literal("INVALID_PASSWORD") }),
});

export const assertPasswordMiddleware = createMiddleware<ApiEnv>(async (context, next) => {
  const {
    req,
    var: { auth, caller },
  } = context;

  if (caller?.type !== "user") {
    return errorResponse({
      context,
      error: "Unauthorized",
      code: ErrorCode.UNAUTHORIZED,
      status: 401,
    });
  }

  const request: unknown = await req.json().catch(() => undefined);

  const { success, data } = CommonSchema.Password.PasswordRequestSchema.safeParse(request);

  if (!success) {
    return errorResponse({
      context,
      error: "Bad Request",
      code: ErrorCode.VALIDATION,
      status: 400,
    });
  }

  const result = await tryCatch(() =>
    auth.api.verifyPassword({
      body: data,
      headers: req.raw.headers,
    }),
  );

  if (result.status === "error") {
    if (InvalidPasswordSchema.validate(result.err)) {
      return errorResponse({
        context,
        error: "Invalid password",
        code: ErrorCode.INVALID_PASSWORD,
        status: 422,
      });
    }

    console.error(result.err);
    return errorResponse({
      context,
      ...toApiError({ err: result.err, fallback: "Internal server error" }),
    });
  }

  await next();
});
