import * as z from "zod";
import { RecordsSchema } from "../../records";

export const SelectClientSummariesSchema = z.strictObject({
  client: RecordsSchema.Billing.ClientsSchema.SelectClientsSchema,
  billingSettings:
    RecordsSchema.Billing.ClientBillingSchema.SelectClientBillingSettingsSchema.nullable(),
});
