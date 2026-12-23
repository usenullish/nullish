import type { Result } from "@usenullish/nullish-common";
import type * as z from "zod";
import type { Records } from "../records";
import type { EventsSchema } from "./_schemas";

export interface JoinArgs {
  channel: string;
  userId: Records["Auth"]["Users"]["Select"]["id"];
}

export interface JoinedChannel<StreamEvent> {
  stream: (args: { signal: AbortSignal }) => AsyncGenerator<StreamEvent>;
  quit: () => void;
}

export interface OrganizationStreamEvent {
  type: z.infer<typeof EventsSchema.OrganizationsSchema.OrganizationEventTypeSchema>;
}

export interface StreamOrganizationEvents {
  join(args: JoinArgs): Promise<Result<JoinedChannel<OrganizationStreamEvent>>>;
}
