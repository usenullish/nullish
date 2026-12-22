import type { z } from "zod";
import type { EventsSchema } from "./_schemas";

type OrganizationChangesPayload = z.infer<
  typeof EventsSchema.OrganizationsSchema.OrganizationChangesPayloadSchema
>;

export interface OrganizationStreamEvent {
  type: "changed";
}

export interface StreamOrganizationEvents {
  stream(
    args: Pick<OrganizationChangesPayload, "organizationId"> & { signal: AbortSignal },
  ): AsyncGenerator<OrganizationStreamEvent>;
}
