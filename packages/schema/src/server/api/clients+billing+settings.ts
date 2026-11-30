import { RecordsSchema } from "../../records";
import * as z from "zod";
import { PaginationResponseSchema } from "../common/query";
import { withAuditFieldsCodecs } from "./_audit";

export const ClientBillingSettingsResponseSchema = withAuditFieldsCodecs(
  RecordsSchema.Billing.ClientBillingSchema.SelectClientBillingSettingsSchema,
);

export const GetClientBillingSettingsResponseSchema = z.strictObject({
  data: z.array(ClientBillingSettingsResponseSchema),
  pagination: PaginationResponseSchema.optional(),
});
export const GetClientBillingSettingResponseSchema = z.strictObject({
  setting: ClientBillingSettingsResponseSchema.nullish(),
});
export const CreateClientBillingSettingResponseSchema = z.strictObject({
  setting: ClientBillingSettingsResponseSchema,
});
export const UpdateClientBillingSettingResponseSchema = CreateClientBillingSettingResponseSchema;

export const GetClientBillingSettingsRequestSchema =
  RecordsSchema.Billing.ClientBillingSchema.SelectClientBillingSettingsSchema;
export const CreateClientBillingSettingRequestSchema =
  RecordsSchema.Billing.ClientBillingSchema.InsertClientBillingSettingsSchema;
export const UpdateClientBillingSettingRequestSchema =
  RecordsSchema.Billing.ClientBillingSchema.UpdateClientBillingSettingsSchema;
