import * as z from "zod";
import { createSelectSchema } from "drizzle-orm/zod";
import { MembershipsSchema, OrganizationsSchema } from "./schemas";

const StreamIdSchema = z.uuid();

// Duplicate to avoid references from db to records
const SelectOrganizationsSchema = createSelectSchema(OrganizationsSchema);
const SelectMembershipsSchema = createSelectSchema(MembershipsSchema);

const OrganizationChangesSchema = z.strictObject({
  streamId: StreamIdSchema.nullable(),
  organizationId: SelectOrganizationsSchema.shape.id,
  schema: z.string().min(1),
  table: z.string().min(1),
});

const MembershipDeletionsSchema = z.strictObject({
  streamId: StreamIdSchema.nullable(),
  organizationId: SelectMembershipsSchema.shape.organizationId,
  userId: SelectMembershipsSchema.shape.userId,
});

const DbNotificationSchema = {
  Core: {
    StreamIdSchema,
    OrganizationChangesSchema,
    MembershipDeletionsSchema,
  },
};

interface DbNotification {
  Core: {
    StreamId: z.infer<typeof DbNotificationSchema.Core.StreamIdSchema>;
    OrganizationChanges: z.infer<typeof DbNotificationSchema.Core.OrganizationChangesSchema>;
    MembershipDeletions: z.infer<typeof DbNotificationSchema.Core.MembershipDeletionsSchema>;
  };
}

export { DbNotificationSchema, type DbNotification };
