import * as z from "zod";
import { RecordsSchema } from "../../records";
import { INSERT_OMIT_FIELDS, UPDATE_OMIT_FIELDS, UPDATE_REQUIRED_FIELDS } from "../../primitives";

// Settings and accounts special cases we need to know their IDs
// i.e. we cannot use the ID of the record/composite class
const { id: _, ...accountsUpdate } = UPDATE_OMIT_FIELDS;

export const SelectProfilesSchema = z.strictObject({
  profile: RecordsSchema.Billing.ProfilesSchema.SelectProfilesSchema,
  settings: RecordsSchema.Billing.ProfilesSchema.SelectProfileSettingsSchema.nullable(),
  accounts: z.array(RecordsSchema.Billing.ProfilesSchema.SelectProfileAccountsSchema),
});

const InsertProfilesSettingsSchema =
  RecordsSchema.Billing.ProfilesSchema.InsertProfileSettingsSchema.omit({ profileId: true });

const UpdateProfilesSettingsSchema =
  RecordsSchema.Billing.ProfilesSchema.UpdateProfileSettingsSchema.extend({
    id: RecordsSchema.Billing.ProfilesSchema.SelectProfileSettingsSchema.shape.id,
  });

const InsertProfilesAccountSchema =
  RecordsSchema.Billing.ProfilesSchema.SelectProfileAccountsSchema.omit({
    ...INSERT_OMIT_FIELDS,
    profileId: true,
  });

const UpdateProfilesAccountSchema =
  RecordsSchema.Billing.ProfilesSchema.SelectProfileAccountsSchema.omit({
    ...accountsUpdate,
    profileId: true,
  }).required(UPDATE_REQUIRED_FIELDS);

export const InsertProfilesSchema = z.strictObject({
  profile: RecordsSchema.Billing.ProfilesSchema.InsertProfilesSchema,
  settings: InsertProfilesSettingsSchema.nullable(),
  accounts: z.array(InsertProfilesAccountSchema),
});

export const UpdateProfilesSchema = z.strictObject({
  profile: RecordsSchema.Billing.ProfilesSchema.UpdateProfilesSchema,
  settings: z.union([UpdateProfilesSettingsSchema, InsertProfilesSettingsSchema]).nullable(),
  accounts: z.array(z.union([UpdateProfilesAccountSchema, InsertProfilesAccountSchema])),
});
