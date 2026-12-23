import type { Result } from "@usenullish/nullish-common";
import type { Records } from "../records";

export interface JoinArgs {
  channel: string;
  userId: Records["Auth"]["Users"]["Select"]["id"];
}

export interface JoinedChannel<StreamEvent> {
  stream: (args: { signal: AbortSignal }) => AsyncGenerator<StreamEvent>;
  quit: () => void;
}

export interface OrganizationStreamEvent {
  type: "changed";
}

export interface StreamOrganizationEvents {
  join(args: JoinArgs): Promise<Result<JoinedChannel<OrganizationStreamEvent>>>;
}
