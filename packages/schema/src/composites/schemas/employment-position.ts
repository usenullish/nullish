import * as z from "zod";
import { RecordsSchema } from "../../records";

const {
  SelectEmploymentsSchema,
  InsertEmploymentsSchema,
  SelectPositionsSchema,
  InsertPositionsSchema,
} = RecordsSchema.Payroll.EmploymentsSchema;

export const SelectEmploymentPositionSchema = z.strictObject({
  employment: SelectEmploymentsSchema,
  positions: z.array(SelectPositionsSchema).min(1),
});

export const InsertEmploymentPositionSchema = z.strictObject({
  employment: InsertEmploymentsSchema.extend({
    employeeId: SelectEmploymentsSchema.shape.employeeId,
  }),
  position: InsertPositionsSchema.omit({ startOn: true, endOn: true }),
});
