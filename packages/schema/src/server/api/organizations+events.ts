import * as z from "zod";

export const OrganizationEventSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("connected") }),
  z.strictObject({ type: z.literal("changed") }),
]);
