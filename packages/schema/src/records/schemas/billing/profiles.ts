import { createInsertSchema, createSelectSchema, createUpdateSchema } from "drizzle-orm/zod";
import {
  ProfileAccountsSchema,
  ProfileSettingsSchema,
  ProfilesSchema,
} from "../../../db/schemas/billing/profiles";
import {
  INSERT_OMIT_FIELDS,
  ORGANIZATION_ID_OMIT_FIELD,
  UPDATE_OMIT_FIELDS,
  UPDATE_REQUIRED_FIELDS,
} from "../../../primitives";
import * as z from "zod";
import { SystemAccountPurpose } from "../../../db";
import { InsertClientsSchema } from "./clients";

const ProfileNameSchema = InsertClientsSchema.shape.name;

export const SelectProfilesSchema = createSelectSchema(ProfilesSchema).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  clientId: true,
});
export const InsertProfilesSchema = createInsertSchema(ProfilesSchema)
  .omit({
    ...ORGANIZATION_ID_OMIT_FIELD,
    ...INSERT_OMIT_FIELDS,
    clientId: true,
  })
  .extend({ name: ProfileNameSchema });
export const UpdateProfilesSchema = createUpdateSchema(ProfilesSchema)
  .omit({
    ...ORGANIZATION_ID_OMIT_FIELD,
    ...UPDATE_OMIT_FIELDS,
    clientId: true,
  })
  .extend({ name: ProfileNameSchema })
  .partial()
  .required(UPDATE_REQUIRED_FIELDS);

export const SelectProfileSettingsSchema = createSelectSchema(ProfileSettingsSchema).omit(
  ORGANIZATION_ID_OMIT_FIELD,
);
export const InsertProfileSettingsSchema = createInsertSchema(ProfileSettingsSchema).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  ...INSERT_OMIT_FIELDS,
});
export const UpdateProfileSettingsSchema = createUpdateSchema(ProfileSettingsSchema)
  .omit({
    ...ORGANIZATION_ID_OMIT_FIELD,
    ...UPDATE_OMIT_FIELDS,
    profileId: true,
  })
  .required(UPDATE_REQUIRED_FIELDS);

// A profile only overrides a subset of the system accounts (see the check of the table)
const refineProfileAccountsEnums = {
  purpose: z.literal(SystemAccountPurpose.DEFAULT_INCOME),
};

export const SelectProfileAccountsSchema = createSelectSchema(
  ProfileAccountsSchema,
  refineProfileAccountsEnums,
).omit(ORGANIZATION_ID_OMIT_FIELD);
export const InsertProfileAccountsSchema = createInsertSchema(
  ProfileAccountsSchema,
  refineProfileAccountsEnums,
).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  ...INSERT_OMIT_FIELDS,
});
export const UpdateProfileAccountsSchema = createUpdateSchema(
  ProfileAccountsSchema,
  refineProfileAccountsEnums,
)
  .omit({
    ...ORGANIZATION_ID_OMIT_FIELD,
    ...UPDATE_OMIT_FIELDS,
    profileId: true,
  })
  .partial()
  .required(UPDATE_REQUIRED_FIELDS);
