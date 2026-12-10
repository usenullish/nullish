import { CreateWageRequestSchema, CreateWageResponseSchema } from "./employments+wages";

export const ChangeWageRequestSchema = CreateWageRequestSchema.omit({
  endOn: true,
  wageTypeId: true,
});

export const ChangeWageResponseSchema = CreateWageResponseSchema;
