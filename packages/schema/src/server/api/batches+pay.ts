import * as z from "zod";
import { DateCodec } from "@usenullish/nullish-common";
import { JobsSchema } from "../../jobs";
import { ServicesSchema } from "../../services";

export const PayPayslipsRequestSchema = ServicesSchema.PayrollSchema.PayPayslipsArgsSchema.extend({
  validOn: DateCodec.nullable(),
});

export const PayPayslipsJobStateResponseSchema =
  JobsSchema.PayPayslipsSchema.PayPayslipsJobStateSchema;

export const PayPayslipsResponseSchema = z.strictObject({
  status: z.literal("queued"),
  ...JobsSchema.CommonSchema.ScheduledJobSchema.shape,
});
