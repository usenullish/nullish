import * as z from "zod";
import { SelectOrganizationsSchema } from "../../records/schemas/core/organizations";

export const OrganizationChangesPayloadSchema = z.strictObject({
  organizationId: SelectOrganizationsSchema.shape.id,
  schema: z.string().min(1),
  table: z.string().min(1),
});

export const ConnectedEventTypeSchema = z.literal("connected");

export const OrganizationEventTypeSchema = z.enum(["clients.changed"]);
