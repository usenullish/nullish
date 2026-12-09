import { createSelectSchema } from "drizzle-orm/zod";
import * as z from "zod";
import { EmploymentsSchema } from "../../../db/schemas/payroll/employments";
import { WorkingTime } from "../../../db";

// Drizzle does not correctly infer the enum
const refineEmploymentsEnums = {
  workingTime: z.enum(WorkingTime),
};

export const SelectEmploymentsSchema = createSelectSchema(
  EmploymentsSchema,
  refineEmploymentsEnums,
);
