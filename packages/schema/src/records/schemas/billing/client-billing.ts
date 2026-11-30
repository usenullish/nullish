import { createInsertSchema, createSelectSchema, createUpdateSchema } from "drizzle-orm/zod";
import { ClientBillingSettingsSchema } from "../../../db/schemas/billing/client-billing";
import {
  INSERT_OMIT_FIELDS,
  ORGANIZATION_ID_OMIT_FIELD,
  UPDATE_OMIT_FIELDS,
  UPDATE_REQUIRED_FIELDS,
} from "../../../primitives";

export const SelectClientBillingSettingsSchema = createSelectSchema(
  ClientBillingSettingsSchema,
).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  clientId: true,
});
export const InsertClientBillingSettingsSchema = createInsertSchema(
  ClientBillingSettingsSchema,
).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  ...INSERT_OMIT_FIELDS,
  clientId: true,
});
export const UpdateClientBillingSettingsSchema = createUpdateSchema(ClientBillingSettingsSchema)
  .omit({
    ...ORGANIZATION_ID_OMIT_FIELD,
    ...UPDATE_OMIT_FIELDS,
    clientId: true,
  })
  .required(UPDATE_REQUIRED_FIELDS);
