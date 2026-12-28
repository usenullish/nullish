import { createContext, useContext } from "react";
import { assertNonNullish, type Option } from "@usenullish/nullish-common";
import type { OrganizationEventsStream } from "~/lib/streams/organization-events.stream";

export const OrganizationStreamContext = createContext<Option<OrganizationEventsStream>>(undefined);

export const useOptionalOrganizationStream = () => useContext(OrganizationStreamContext);

export const useOrganizationStream = () => {
  const stream = useContext(OrganizationStreamContext);
  assertNonNullish(
    stream,
    "useOrganizationStream must be used within an OrganizationStreamProvider",
  );
  return stream;
};
