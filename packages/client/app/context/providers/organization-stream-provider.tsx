import { useEffect, useState } from "react";
import type { Api } from "@usenullish/nullish-schema/server";
import { NonNullishOrganizationStreamContext } from "~/context/contexts/organization-stream.context";
import { OrganizationEventsStream } from "~/lib/streams/organization-events.stream";

export const OrganizationStreamProvider = ({
  organizationId,
  children,
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  children: React.ReactNode;
}) => {
  const [stream] = useState(() => OrganizationEventsStream.create());

  useEffect(() => {
    const opened = stream.open({ orgId: organizationId });

    if (opened.status === "error") {
      console.error(opened.err);
      return;
    }

    return () => {
      stream.close();
    };
  }, [stream, organizationId]);

  return (
    <NonNullishOrganizationStreamContext.Provider value={stream}>
      {children}
    </NonNullishOrganizationStreamContext.Provider>
  );
};
