import * as z from "zod";
import { DateCodec } from "@usenullish/nullish-common";
import { RecordsSchema } from "../../records";
import { PaginationResponseSchema } from "../common/query";

export const StatutorySettingSchema =
  RecordsSchema.Payroll.StatutorySettingsSchema.SelectStatutorySettingsSchema.extend({
    startOn: DateCodec,
    endOn: DateCodec.nullable(),
  });

export const GetStatutorySettingsResponseSchema = z.strictObject({
  data: z.array(StatutorySettingSchema),
  pagination: PaginationResponseSchema.optional(),
});
