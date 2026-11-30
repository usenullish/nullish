import { RecordsSchema } from "../../records";
import * as z from "zod";
import { PaginationResponseSchema } from "../common/query";
import { withAuditFieldsCodecs } from "./_audit";

export const ProfilesResponseSchema = withAuditFieldsCodecs(
  RecordsSchema.Billing.ProfilesSchema.SelectProfilesSchema,
);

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

export const GetProfilesRequestSchema = RecordsSchema.Billing.ProfilesSchema.SelectProfilesSchema;
export const CreateProfileRequestSchema = RecordsSchema.Billing.ProfilesSchema.InsertProfilesSchema;
export const UpdateProfileRequestSchema = RecordsSchema.Billing.ProfilesSchema.UpdateProfilesSchema;
