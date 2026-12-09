import { createInsertSchema, createSelectSchema, createUpdateSchema } from "drizzle-orm/zod";
import { WorkingSchedulesSchema } from "../../../db/schemas/payroll/working-schedules";
import {
  INSERT_OMIT_FIELDS,
  ORGANIZATION_ID_OMIT_FIELD,
  UPDATE_OMIT_FIELDS,
  UPDATE_REQUIRED_FIELDS,
} from "../../../primitives";

export const SelectWorkingSchedulesSchema = createSelectSchema(WorkingSchedulesSchema);

export const InsertWorkingSchedulesSchema = createInsertSchema(WorkingSchedulesSchema).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  ...INSERT_OMIT_FIELDS,
});

export const UpdateWorkingSchedulesSchema = createUpdateSchema(WorkingSchedulesSchema)
  .omit({
    ...ORGANIZATION_ID_OMIT_FIELD,
    ...UPDATE_OMIT_FIELDS,
  })
  .partial()
  .required(UPDATE_REQUIRED_FIELDS);
