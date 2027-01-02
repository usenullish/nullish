import * as z from "zod";
import { CheckConstraint, ExclusionConstraint, UniqueConstraint } from "../../db";
import { ErrorCode } from "../constants/errors";

export const ErrorCodeSchema = z.enum(ErrorCode);

export const ErrorSchema = z.strictObject({
  error: z.string(),
  code: ErrorCodeSchema,
  constraint: z
    .enum({ ...CheckConstraint, ...UniqueConstraint, ...ExclusionConstraint })
    .optional(),
});
