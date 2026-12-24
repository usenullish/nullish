import { createContext, useContext } from "react";
import { assertNonNullish, type Option } from "@usenullish/nullish-common";
import type { OrganizationEventsStream } from "~/lib/streams/organization-events.stream";

export const NonNullishOrganizationStreamContext =
  createContext<Option<OrganizationEventsStream>>(undefined);

// TODO: review NonNullish, Optional or not naming
export const useOptionalOrganizationStream = () =>
  useContext(NonNullishOrganizationStreamContext);

export const useOrganizationStream = () => {
  const stream = useContext(NonNullishOrganizationStreamContext);
  assertNonNullish(
    stream,
    "useOrganizationStream must be used within an OrganizationStreamProvider",
  );
  return stream;
};
