import * as z from "zod";

const RULE_VIOLATION = "R0001";

const RuleViolationErrorSchema = z.object({
  errno: z.literal(RULE_VIOLATION),
  message: z.string().min(1),
});

export const RuleViolationSchema = z.union([
  RuleViolationErrorSchema,
  z.object({ cause: RuleViolationErrorSchema }).transform(({ cause }) => cause),
]);
