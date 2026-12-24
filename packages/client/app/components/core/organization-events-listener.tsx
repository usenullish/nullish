import type { ReactNode } from "react";
import { useRevalidator } from "react-router";
import type { OrganizationStreamEvent } from "@usenullish/nullish-schema/events";
import { useOrganizationStream } from "~/context/contexts/organization-stream.context";
import { useOrganizationEvent } from "~/context/hooks/organization-events.hooks";

export const OrganizationEventsListener = ({ children }: { children: ReactNode }) => {
  const { revalidate } = useRevalidator();
  const stream = useOrganizationStream();

  const onOrganizationChange = ({ streamId }: OrganizationStreamEvent) => {
    if (streamId === stream.streamId) {
      return;
    }

    void revalidate();
  };

  useOrganizationEvent({ key: "clients.changed", callback: onOrganizationChange });

  return <>{children}</>;
};
