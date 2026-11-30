import { RecordsSchema } from "../../records";
import { CompositesSchema } from "../../composites";
import * as z from "zod";
import { PaginationResponseSchema } from "../common/query";
import { withAuditFieldsCodecs } from "./_audit";

export const ProfilesResponseSchema = z.strictObject({
  profile: withAuditFieldsCodecs(RecordsSchema.Billing.ProfilesSchema.SelectProfilesSchema),
  settings: withAuditFieldsCodecs(
    RecordsSchema.Billing.ProfilesSchema.SelectProfileSettingsSchema,
  ).nullable(),
  accounts: z.array(
    withAuditFieldsCodecs(RecordsSchema.Billing.ProfilesSchema.SelectProfileAccountsSchema),
  ),
});

export const GetProfilesResponseSchema = z.strictObject({
  data: z.array(ProfilesResponseSchema),
  pagination: PaginationResponseSchema.optional(),
});
export const GetProfileResponseSchema = z.strictObject({
  profile: ProfilesResponseSchema.nullish(),
});
export const CreateProfileResponseSchema = z.strictObject({
  profile: ProfilesResponseSchema,
});
export const UpdateProfileResponseSchema = CreateProfileResponseSchema;

export const GetProfilesRequestSchema = CompositesSchema.ProfilesSchema.SelectProfilesSchema;
export const CreateProfileRequestSchema = CompositesSchema.ProfilesSchema.InsertProfilesSchema;
export const UpdateProfileRequestSchema = CompositesSchema.ProfilesSchema.UpdateProfilesSchema;
