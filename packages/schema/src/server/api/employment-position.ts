import * as z from "zod";
import { DateCodec } from "@usenullish/nullish-common";
import { CompositesSchema } from "../../composites";
import { PaginationResponseSchema } from "../common/query";
import { EmploymentResponseSchema } from "./employee-summaries";
import { PositionResponseSchema } from "./employments+positions";

const { InsertEmploymentPositionSchema } = CompositesSchema.EmploymentPositionSchema;

export const EmploymentPositionResponseSchema = z.strictObject({
  employment: EmploymentResponseSchema,
  positions: z.array(PositionResponseSchema).min(1),
});

export const GetEmploymentPositionsResponseSchema = z.strictObject({
  data: z.array(EmploymentPositionResponseSchema),
  pagination: PaginationResponseSchema.optional(),
});
export const CreateEmploymentPositionResponseSchema = z.strictObject({
  employmentPosition: EmploymentPositionResponseSchema,
});

export const CreateEmploymentPositionRequestSchema = z.strictObject({
  employment: InsertEmploymentPositionSchema.shape.employment.extend({
    startOn: DateCodec,
    endOn: DateCodec.nullish(),
  }),
  position: InsertEmploymentPositionSchema.shape.position,
});
