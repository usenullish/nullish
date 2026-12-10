import { CreatePositionRequestSchema, CreatePositionResponseSchema } from "./employments+positions";

export const ChangePositionRequestSchema = CreatePositionRequestSchema.omit({ endOn: true });

export const ChangePositionResponseSchema = CreatePositionResponseSchema;
