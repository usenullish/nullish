import { type Result, tryCatch } from "@usenullish/nullish-common";
import { DbAdminContext } from "@usenullish/nullish-db";
import { OrganizationListener } from "./listeners/organizations";

export interface StartedListeners {
  organizations: OrganizationListener;

  close: () => Promise<void>;
}

export const startListeners = async (): Promise<Result<StartedListeners>> => {
  return await tryCatch(async () => {
    const db = await DbAdminContext.open();

    const organizationsResult = await tryCatch(() => OrganizationListener.start({ db }));

    if (organizationsResult.status === "error") {
      await db.close();
      throw organizationsResult.err;
    }

    const { result: organizations } = organizationsResult;

    const close = async () => {
      await organizations.stop();
      await db.close();
    };

    return { organizations, close };
  });
};
