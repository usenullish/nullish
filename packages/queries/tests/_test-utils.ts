import { type DbInstance, openDb } from "@usenullish/nullish-db";

export const openTestDb = async (): Promise<DbInstance> => {
  const opened = await openDb();

  if (opened.status === "error") {
    throw opened.err;
  }

  return opened.result;
};
