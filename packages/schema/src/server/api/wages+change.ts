import { CreateWageRequestSchema, CreateWageResponseSchema } from "./employments+wages";

export const ChangeWageRequestSchema = CreateWageRequestSchema.omit({
  endOn: true,
  wageTypeId: true,
  recurrence: true,
});

export const ChangeWageResponseSchema = CreateWageResponseSchema;
