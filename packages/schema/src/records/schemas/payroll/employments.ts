import { createInsertSchema, createSelectSchema, createUpdateSchema } from "drizzle-orm/zod";
import * as z from "zod";
import { EmploymentsSchema } from "../../../db/schemas/payroll/employments";
import {
  INSERT_OMIT_FIELDS,
  ORGANIZATION_ID_OMIT_FIELD,
  UPDATE_OMIT_FIELDS,
  UPDATE_REQUIRED_FIELDS,
} from "../../../primitives";

export const SelectEmploymentsSchema = createSelectSchema(EmploymentsSchema);

export const InsertEmploymentsSchema = createInsertSchema(EmploymentsSchema).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  ...INSERT_OMIT_FIELDS,
  employeeId: true,
});

export const UpdateEmploymentsSchema = createUpdateSchema(EmploymentsSchema)
  .omit({
    ...ORGANIZATION_ID_OMIT_FIELD,
    ...UPDATE_OMIT_FIELDS,
    employeeId: true,
  })
  .partial()
  .required(UPDATE_REQUIRED_FIELDS);

export const FilterEmploymentsSchema = z.strictObject({
  includeEnded: z.boolean().optional(),
});
