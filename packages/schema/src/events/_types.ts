import type { EventsSchema } from "./_schemas";
import type {
  JoinArgs,
  JoinedChannel,
  OrganizationStreamEvent,
  StreamId,
  StreamOrganizationEvents,
} from "./_stream";
import type { z } from "zod";

interface Events {
  Organizations: {
    Payload: z.infer<typeof EventsSchema.OrganizationsSchema.OrganizationChangesPayloadSchema>;
  };
}

export type {
  Events,
  JoinArgs,
  JoinedChannel,
  OrganizationStreamEvent,
  StreamId,
  StreamOrganizationEvents,
};
