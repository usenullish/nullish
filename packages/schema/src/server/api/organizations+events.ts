import * as z from "zod";
import { OrganizationEventTypeSchema } from "../../events/schemas/organizations";

export const OrganizationUpdateSchema = z.strictObject({ type: OrganizationEventTypeSchema });

export const OrganizationEventSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("connected") }),
  OrganizationUpdateSchema,
]);
