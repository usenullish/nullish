import {
  assertNotEmptyString,
  isNullish,
  nonNullish,
  type Option,
  type Result,
} from "@usenullish/nullish-common";
import type { DbNotification } from "@usenullish/nullish-schema/db";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { API_URL } from "~/env";
import type { ApiOrganizationsWritableArgs } from "~/lib/api/_organizations";

const { ConnectedEventSchema, OrganizationEventTypeSchema } = ApiSchema.OrganizationsEvents;

type StreamId = DbNotification["Core"]["StreamId"];
type OrganizationChangedEvent = Api["OrganizationsEvents"]["Client"]["OrganizationChangedEvent"];

export class OrganizationEventsAlreadyConnectingError extends Error {}
export class OrganizationEventsAlreadyOpenError extends Error {}
export class OrganizationEventsAlreadyClosedError extends Error {}
export class OrganizationEventsNotInitializedError extends Error {}
export class OrganizationEventsAlreadySubscribedError extends Error {}

export interface OrganizationEventSubscription {
  key: OrganizationChangedEvent["type"];
  callback: (event: OrganizationChangedEvent) => void;
}

type Unsubscriber = () => void;

export class OrganizationEventsStream {
  readonly #callbacks = new Map<
    OrganizationEventSubscription["key"],
    OrganizationEventSubscription["callback"]
  >();
  #eventSource: Option<EventSource>;
  #streamId: Option<StreamId>;

  private constructor() {}

  static create(): OrganizationEventsStream {
    return new this();
  }

  get streamId(): Option<StreamId> {
    return this.#streamId;
  }

  open({ orgId }: ApiOrganizationsWritableArgs): Result<void> {
    if (nonNullish(this.#eventSource) && this.#eventSource.readyState !== EventSource.CLOSED) {
      switch (this.#eventSource.readyState) {
        case EventSource.CONNECTING:
          return {
            status: "error",
            err: new OrganizationEventsAlreadyConnectingError("The events are already connecting"),
          };
        default:
          return {
            status: "error",
            err: new OrganizationEventsAlreadyOpenError("The events are already open"),
          };
      }
    }

    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    this.#eventSource = new EventSource(`${apiUrl}/organizations/${orgId}/events`, {
      withCredentials: true,
    });

    this.#eventSource.onerror = ($event) => {
      console.error("Unexpected error received while streaming the events:", $event);
    };

    this.#eventSource.addEventListener(ConnectedEventSchema.shape.type.value, this.#connected);

    for (const type of OrganizationEventTypeSchema.options) {
      this.#eventSource.addEventListener(type, this.#dispatch);
    }

    return { status: "success", result: undefined };
  }

  close(): Result<void> {
    if (isNullish(this.#eventSource)) {
      return {
        status: "error",
        err: new OrganizationEventsNotInitializedError("The events are not initialized"),
      };
    }

    if (this.#eventSource.readyState === EventSource.CLOSED) {
      return {
        status: "error",
        err: new OrganizationEventsAlreadyClosedError("The events are already closed"),
      };
    }

    this.#eventSource.close();
    this.#streamId = undefined;

    return { status: "success", result: undefined };
  }

  subscribe({ key, callback }: OrganizationEventSubscription): Result<Unsubscriber> {
    if (this.#callbacks.has(key)) {
      return {
        status: "error",
        err: new OrganizationEventsAlreadySubscribedError("Callback already subscribed", {
          cause: key,
        }),
      };
    }

    this.#callbacks.set(key, callback);

    return {
      status: "success",
      result: () => {
        this.#callbacks.delete(key);
      },
    };
  }

  #connected = ({ data }: MessageEvent<string>) => {
    const parsed = ApiSchema.OrganizationsEvents.OrganizationEventSchema.safeParse(
      JSON.parse(data),
    );

    if (!parsed.success || parsed.data.type !== ConnectedEventSchema.shape.type.value) {
      console.error("Received an unexpected event:", parsed.error);
      return;
    }

    this.#streamId = parsed.data.streamId;
  };

  #dispatch = ($event: MessageEvent<string | unknown>) => {
    const parsed =
      nonNullish($event.data) && typeof $event.data === "string"
        ? ApiSchema.OrganizationsEvents.OrganizationChangedEventSchema.safeParse(
            JSON.parse($event.data),
          )
        : undefined;

    if (parsed?.success !== true) {
      console.error("Received an unexpected event:", parsed?.error);
      return;
    }

    const { data: event } = parsed;

    this.#callbacks.get(event.type)?.(event);
  };
}
