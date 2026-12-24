import { useEffect, useEffectEvent } from "react";
import { useOrganizationStream } from "~/context/contexts/organization-stream.context";
import type { OrganizationEventSubscription } from "~/lib/streams/organization-events.stream";

export const useOrganizationEvent = ({ key, callback }: OrganizationEventSubscription) => {
  const stream = useOrganizationStream();
  const onEvent = useEffectEvent(callback);

  useEffect(() => {
    const subscribed = stream.subscribe({
      key,
      callback: (event) => onEvent(event),
    });

    if (subscribed.status === "error") {
      console.error(subscribed.err);
      return;
    }

    return subscribed.result;
  }, [stream, key]);
};
