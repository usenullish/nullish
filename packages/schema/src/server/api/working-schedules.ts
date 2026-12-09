import * as z from "zod";
import { RecordsSchema } from "../../records";
import { PaginationResponseSchema } from "../common/query";
import { withAuditFieldsCodecs } from "./_audit";

const { SelectWorkingSchedulesSchema, InsertWorkingSchedulesSchema, UpdateWorkingSchedulesSchema } =
  RecordsSchema.Payroll.WorkingSchedulesSchema;

export const WorkingSchedulesResponseSchema = withAuditFieldsCodecs(SelectWorkingSchedulesSchema);

export const GetWorkingSchedulesResponseSchema = z.strictObject({
  data: z.array(WorkingSchedulesResponseSchema),
  pagination: PaginationResponseSchema.optional(),
});
export const GetWorkingScheduleResponseSchema = z.strictObject({
  workingSchedule: WorkingSchedulesResponseSchema.nullish(),
});
export const CreateWorkingScheduleResponseSchema = z.strictObject({
  workingSchedule: WorkingSchedulesResponseSchema,
});
export const UpdateWorkingScheduleResponseSchema = CreateWorkingScheduleResponseSchema;

export const GetWorkingSchedulesRequestSchema = SelectWorkingSchedulesSchema;
export const CreateWorkingScheduleRequestSchema = InsertWorkingSchedulesSchema;
export const UpdateWorkingScheduleRequestSchema = UpdateWorkingSchedulesSchema;
