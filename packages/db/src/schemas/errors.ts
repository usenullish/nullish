import * as z from "zod";
import {
  CheckConstraint,
  CHECK_CONSTRAINT_MESSAGES,
  ExclusionConstraint,
  EXCLUSION_CONSTRAINT_MESSAGES,
  UniqueConstraint,
  UNIQUE_CONSTRAINT_MESSAGES,
} from "@usenullish/nullish-schema/db";

const RULE_VIOLATION = "R0001";
const CONSTRAINT_VIOLATION = "23514";
const UNIQUE_VIOLATION = "23505";
const EXCLUSION_VIOLATION = "23P01";

const RuleViolationErrorSchema = z
  .object({
    errno: z.literal(RULE_VIOLATION),
    message: z.string().min(1),
  })
  .transform(({ message }) => ({ message, constraint: undefined }));

const ConstraintViolationErrorSchema = z
  .object({
    errno: z.literal(CONSTRAINT_VIOLATION),
    constraint: z.enum(CheckConstraint),
  })
  .transform(({ constraint }) => ({
    message: CHECK_CONSTRAINT_MESSAGES[constraint],
    constraint,
  }));

const UniqueViolationErrorSchema = z
  .object({
    errno: z.literal(UNIQUE_VIOLATION),
    constraint: z.enum(UniqueConstraint),
  })
  .transform(({ constraint }) => ({
    message: UNIQUE_CONSTRAINT_MESSAGES[constraint],
    constraint,
  }));

const ExclusionViolationErrorSchema = z
  .object({
    errno: z.literal(EXCLUSION_VIOLATION),
    constraint: z.enum(ExclusionConstraint),
  })
  .transform(({ constraint }) => ({
    message: EXCLUSION_CONSTRAINT_MESSAGES[constraint],
    constraint,
  }));

const ErrorSchema = z.discriminatedUnion("errno", [
  RuleViolationErrorSchema,
  ConstraintViolationErrorSchema,
  UniqueViolationErrorSchema,
  ExclusionViolationErrorSchema,
]);

export const ViolationSchema = z.union([
  ErrorSchema,
  z.object({ cause: ErrorSchema }).transform(({ cause }) => cause),
]);
