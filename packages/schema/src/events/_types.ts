import type { EventsSchema } from "./_schemas";
import type { OrganizationStreamEvent, StreamOrganizationEvents } from "./_stream";
import type { z } from "zod";

interface Events {
  Organizations: {
    Payload: z.infer<typeof EventsSchema.OrganizationsSchema.OrganizationChangesPayloadSchema>;
  };
}

export type { Events, OrganizationStreamEvent, StreamOrganizationEvents };
