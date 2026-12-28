import type { Result } from "@usenullish/nullish-common";
import type { Records } from "../records";
import type { Api } from "../server";

export interface JoinArgs {
  channel: string;
  userId: Records["Auth"]["Users"]["Select"]["id"];
}

export interface JoinedChannel<StreamEvent> {
  stream: (args: { signal: AbortSignal }) => AsyncGenerator<StreamEvent>;
}

export interface StreamOrganizationEvents {
  join(
    args: JoinArgs,
  ): Promise<
    Result<JoinedChannel<Api["OrganizationsEvents"]["Server"]["OrganizationChangedEvent"]>>
  >;
}
