import type { ReactNode } from "react";
import { useRevalidator } from "react-router";
import { useOrganizationEvent } from "~/context/hooks/organization-events.hooks";

export const OrganizationEventsListener = ({ children }: { children: ReactNode }) => {
  const { revalidate } = useRevalidator();

  useOrganizationEvent({ key: "clients.changed", callback: revalidate });

  return <>{children}</>;
};
