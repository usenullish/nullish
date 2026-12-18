import { RecordsSchema } from "../../records";
import * as z from "zod";
import { PaginationResponseSchema } from "../common/query";
import { withAuditFieldsCodecs } from "./_audit";

export const OrganizationContactsResponseSchema = withAuditFieldsCodecs(
  RecordsSchema.Core.OrganizationContactsSchema.SelectOrganizationContactsSchema,
);

export const GetOrganizationContactsResponseSchema = z.strictObject({
  data: z.array(OrganizationContactsResponseSchema),
  pagination: PaginationResponseSchema.optional(),
});
export const GetOrganizationContactResponseSchema = z.strictObject({
  contact: OrganizationContactsResponseSchema.nullish(),
});
export const CreateOrganizationContactResponseSchema = z.strictObject({
  contact: OrganizationContactsResponseSchema,
});
export const UpdateOrganizationContactResponseSchema = CreateOrganizationContactResponseSchema;

export const GetOrganizationContactsRequestSchema =
  RecordsSchema.Core.OrganizationContactsSchema.SelectOrganizationContactsSchema;
export const CreateOrganizationContactRequestSchema =
  RecordsSchema.Core.OrganizationContactsSchema.InsertOrganizationContactsSchema;
export const UpdateOrganizationContactRequestSchema =
  RecordsSchema.Core.OrganizationContactsSchema.UpdateOrganizationContactsSchema;

export const GetOrganizationContactsFiltersSchema =
  RecordsSchema.Core.OrganizationContactsSchema.FilterOrganizationContactsSchema;
export const GetOrganizationContactsFiltersQuerySchema = GetOrganizationContactsFiltersSchema;
