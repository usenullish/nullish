import { isNullish, type Result } from "@usenullish/nullish-common";
import { EngineError } from "@usenullish/nullish-engine";
import { DbOrganizations } from "@usenullish/nullish-engine/core";
import type {
  JoinOrganizationArgs,
  StreamOrganizationEvents,
} from "@usenullish/nullish-schema/events";
import type { Api } from "@usenullish/nullish-schema/server";
import { Events, type EventsArgs, EventsError } from "./events";
import type { ListenerArgs } from "./listeners/_listener";
import { OrganizationStreamer } from "./listeners/organizations/streamer";
import { OrganizationListener } from "./listeners/organizations/listener";

type OrganizationChangedEvent = Api["OrganizationsEvents"]["Server"]["OrganizationChangedEvent"];

export class OrganizationsEvents
  extends Events<OrganizationChangedEvent>
  implements StreamOrganizationEvents
{
  readonly #db: ListenerArgs["db"];

  private constructor({ db, ...args }: EventsArgs<OrganizationChangedEvent> & ListenerArgs) {
    super(args);
    this.#db = db;
  }

  static async start(args: ListenerArgs): Promise<OrganizationsEvents> {
    const streamer = OrganizationStreamer.create();
    const listener = OrganizationListener.create({ ...args, streamer });

    await listener.listen();

    return new this({ ...args, streamer, listener });
  }

  protected override async _assertJoin({
    channel: organizationId,
    userId,
  }: JoinOrganizationArgs): Promise<Result<void>> {
    // Assert the user is allowed to listen to the selected organization
    const organization = await DbOrganizations.create({
      db: this.#db.connection,
      userId,
    }).find({ pKey: organizationId });

    if (organization.status === "error") {
      return organization;
    }

    if (isNullish(organization.result)) {
      return {
        status: "error",
        err: new EventsError(`Organization ${organizationId} not found`),
      };
    }

    return { status: "success", result: undefined };
  }
}
