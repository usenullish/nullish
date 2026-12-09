import { createInsertSchema, createSelectSchema, createUpdateSchema } from "drizzle-orm/zod";
import * as z from "zod";
import { EmploymentsSchema } from "../../../db/schemas/payroll/employments";
import { WorkingTime } from "../../../db";
import {
  INSERT_OMIT_FIELDS,
  ORGANIZATION_ID_OMIT_FIELD,
  UPDATE_OMIT_FIELDS,
  UPDATE_REQUIRED_FIELDS,
} from "../../../primitives";

// Drizzle does not correctly infer the enum
const refineEmploymentsEnums = {
  workingTime: z.enum(WorkingTime),
};

export const SelectEmploymentsSchema = createSelectSchema(
  EmploymentsSchema,
  refineEmploymentsEnums,
);

export const InsertEmploymentsSchema = createInsertSchema(
  EmploymentsSchema,
  refineEmploymentsEnums,
).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  ...INSERT_OMIT_FIELDS,
  employeeId: true,
});

export const UpdateEmploymentsSchema = createUpdateSchema(EmploymentsSchema, refineEmploymentsEnums)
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
