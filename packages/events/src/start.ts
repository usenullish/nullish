import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { DbInstance } from "@usenullish/nullish-db";
import { OrganizationsEvents } from "./events.organizations";

export interface StartedEvents {
  events: {
    organizations: OrganizationsEvents;
  };

  close: () => Promise<void>;
}

export const startEvents = async ({ db }: { db: DbInstance }): Promise<Result<StartedEvents>> => {
  return await tryCatch(async () => {
    const organizations = await OrganizationsEvents.start({ db });

    const close = async () => {
      await organizations.close();
    };

    return { events: { organizations }, close };
  });
};
