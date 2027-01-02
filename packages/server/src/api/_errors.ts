import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { ViolationSchema } from "@usenullish/nullish-db";
import { EngineError } from "@usenullish/nullish-engine";
import { LlmUsageLimitError } from "@usenullish/nullish-metering";
import { type Common, ErrorCode } from "@usenullish/nullish-schema/server";
import * as z from "zod";
import { EventsError } from "@usenullish/nullish-events";

const SERIALIZATION_FAILURE = "40001";

const VersionConflictSchema = z.object({
  cause: z.object({ errno: z.literal(SERIALIZATION_FAILURE) }),
});

type ApiError = Common["Error"] & { status: 400 | 409 | 422 | 429 | 500 };

export const errorResponse = <Status extends ContentfulStatusCode>({
  context,
  error,
  code,
  constraint,
  status,
}: Common["Error"] & { context: Pick<Context, "json">; status: Status }) =>
  context.json({ error, code, constraint }, status);

// Only business errors raised by the engine or the events and validation issues are exposed to the
// caller, so it can correct its next call. Unexpected errors (e.g. database errors) are only logged.
export const toApiError = ({ err, fallback }: { err: unknown; fallback: string }): ApiError => {
  if (err instanceof z.ZodError) {
    return { status: 400, code: ErrorCode.VALIDATION, error: z.prettifyError(err) };
  }

  if (err instanceof EngineError && err.message !== "") {
    return { status: 422, code: ErrorCode.REJECTED, error: err.message };
  }

  if (err instanceof EventsError && err.message !== "") {
    return { status: 422, code: ErrorCode.REJECTED, error: err.message };
  }

  if (err instanceof LlmUsageLimitError) {
    return { status: 429, code: ErrorCode.LIMITED, error: err.message };
  }

  const violation = ViolationSchema.safeParse(err);

  if (violation.success) {
    const {
      data: { message: error, constraint },
    } = violation;
    return { status: 422, code: ErrorCode.REJECTED, error, constraint };
  }

  if (VersionConflictSchema.safeParse(err).success) {
    return {
      status: 409,
      code: ErrorCode.CONFLICT,
      error:
        "The record was modified since it was read. Read it again to get its current version, then retry.",
    };
  }

  return { status: 500, code: ErrorCode.UNEXPECTED, error: fallback };
};
