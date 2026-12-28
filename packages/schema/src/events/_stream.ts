import type { Result } from "@usenullish/nullish-common";
import type { Records } from "../records";
import type { Api } from "../server";

export interface JoinOrganizationArgs {
  channel: Records["Core"]["Organizations"]["Select"]["id"];
  userId: Records["Auth"]["Users"]["Select"]["id"];
}

export interface JoinedChannel<StreamEvent> {
  stream: (args: { signal: AbortSignal }) => AsyncGenerator<StreamEvent>;
}

export interface StreamOrganizationEvents {
  join(
    args: JoinOrganizationArgs,
  ): Promise<
    Result<JoinedChannel<Api["OrganizationsEvents"]["Server"]["OrganizationChangedEvent"]>>
  >;
}
