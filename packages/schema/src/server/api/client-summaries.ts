import * as z from "zod";
import { PaginationResponseSchema } from "../common/query";
import { ClientsResponseSchema } from "./clients";
import { ClientBillingSettingsResponseSchema } from "./clients+billing+settings";

export const ClientSummarySchema = z.strictObject({
  client: ClientsResponseSchema,
  billingSettings: ClientBillingSettingsResponseSchema.nullable(),
});

export const GetClientSummariesResponseSchema = z.strictObject({
  data: z.array(ClientSummarySchema),
  pagination: PaginationResponseSchema.optional(),
});
