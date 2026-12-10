import { createInsertSchema, createSelectSchema, createUpdateSchema } from "drizzle-orm/zod";
import * as z from "zod";
import { EmploymentsSchema, PositionsSchema } from "../../../db/schemas/payroll/employments";
import { WorkingTime } from "../../../db";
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

// Drizzle does not correctly infer the enum
const refinePositionsEnums = {
  workingTime: z.enum(WorkingTime),
};

export const SelectPositionsSchema = createSelectSchema(PositionsSchema, refinePositionsEnums);

export const FilterPositionsSchema = FilterEmploymentsSchema;

export const InsertPositionsSchema = createInsertSchema(PositionsSchema, refinePositionsEnums).omit(
  {
    ...ORGANIZATION_ID_OMIT_FIELD,
    ...INSERT_OMIT_FIELDS,
    employmentId: true,
  },
);

export const UpdatePositionsSchema = createUpdateSchema(PositionsSchema, refinePositionsEnums)
  .omit({
    ...ORGANIZATION_ID_OMIT_FIELD,
    ...UPDATE_OMIT_FIELDS,
    employmentId: true,
  })
  .partial()
  .required(UPDATE_REQUIRED_FIELDS);
