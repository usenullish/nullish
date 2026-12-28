import * as z from "zod";
import { createSelectSchema } from "drizzle-orm/zod";
import { OrganizationsSchema } from "./schemas";

const StreamIdSchema = z.uuid();

// Duplicate to avoid references from db to records
const SelectOrganizationsSchema = createSelectSchema(OrganizationsSchema);

const OrganizationChangesSchema = z.strictObject({
  streamId: StreamIdSchema.nullable(),
  organizationId: SelectOrganizationsSchema.shape.id,
  schema: z.string().min(1),
  table: z.string().min(1),
});

const DbNotificationSchema = {
  Core: {
    StreamIdSchema,
    OrganizationChangesSchema,
  },
};

interface DbNotification {
  Core: {
    StreamId: z.infer<typeof DbNotificationSchema.Core.StreamIdSchema>;
    OrganizationChanges: z.infer<typeof DbNotificationSchema.Core.OrganizationChangesSchema>;
  };
}

export { DbNotificationSchema, type DbNotification };
