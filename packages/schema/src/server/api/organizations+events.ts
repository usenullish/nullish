import * as z from "zod";
import { DbNotificationSchema } from "../../db";

export const OrganizationEventTypeSchema = z.enum([
  "clients.changed",
  "contacts.changed",
  "invoices.changed",
  "invoice_lines.changed",
  "movements.changed",
  "journal_entries.changed",
  "memberships.deleted",
]);

export const OrganizationChangedEventSchema = z.strictObject({
  type: OrganizationEventTypeSchema,
  streamId: DbNotificationSchema.Core.StreamIdSchema.nullable(),
});

export const ConnectedEventSchema = z.strictObject({
  type: z.literal("connected"),
  streamId: DbNotificationSchema.Core.StreamIdSchema,
});

export const OrganizationEventSchema = z.discriminatedUnion("type", [
  ConnectedEventSchema,
  OrganizationChangedEventSchema,
]);
