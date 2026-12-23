import * as z from "zod";
import { OrganizationEventTypeSchema } from "../../events/schemas/organizations";

export const OrganizationEventSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("connected") }),
  z.strictObject({ type: OrganizationEventTypeSchema }),
]);
