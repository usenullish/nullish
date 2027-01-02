import * as z from "zod";
import { CheckConstraint } from "../../db";
import { ErrorCode } from "../constants/errors";

export const ErrorCodeSchema = z.enum(ErrorCode);

export const ErrorSchema = z.strictObject({
  error: z.string(),
  code: ErrorCodeSchema,
  constraint: z.enum(CheckConstraint).optional(),
});
