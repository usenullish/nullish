import * as z from "zod";
import {
  ConnectedEventTypeSchema,
  OrganizationEventTypeSchema,
  StreamIdSchema,
} from "../../events/schemas/organizations";

export const OrganizationUpdateSchema = z.strictObject({
  type: OrganizationEventTypeSchema,
  streamId: StreamIdSchema.nullable(),
});

export const OrganizationEventSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: ConnectedEventTypeSchema, streamId: StreamIdSchema }),
  OrganizationUpdateSchema,
]);
