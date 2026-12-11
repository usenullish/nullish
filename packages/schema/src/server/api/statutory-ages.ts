import * as z from "zod";
import { DateCodec } from "@usenullish/nullish-common";
import { RecordsSchema } from "../../records";
import { PaginationResponseSchema } from "../common/query";

export const StatutoryAgeSchema =
  RecordsSchema.Payroll.StatutoryAgesSchema.SelectStatutoryAgesSchema.extend({
    startOn: DateCodec,
    endOn: DateCodec.nullable(),
  });

export const GetStatutoryAgesResponseSchema = z.strictObject({
  data: z.array(StatutoryAgeSchema),
  pagination: PaginationResponseSchema.optional(),
});
