import { describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { DbSchema, PeriodStatus } from "@usenullish/nullish-schema/db";
import { JournalsHandlers } from "../../../src/api/resources/_organizations+journal";
import {
  createJournalEntry,
  createPeriod,
  ResourceTest,
  testDelete,
  testGet,
  testList,
  testStreamId,
} from "./_test-utils";

const periods = DbSchema.Ledger.Periods.PeriodsSchema;

describe("organization journal", () => {
  const context = ResourceTest.init({ resource: JournalsHandlers });

  const rootPath = "/accounting/journal";
  const childPath = (organizationId: string): string =>
    `/organizations/${organizationId}/accounting/journal`;

  const seed = async (organizationId: string): Promise<string> => {
    await createPeriod({ db: context.db, organizationId });

    const { id } = await createJournalEntry(context);
    return id;
  };

  const idOf = ({ entry }: Record<string, unknown>): unknown => (entry as { id: string }).id;

  const item = {
    context,
    schema: ApiSchema.Journal.GetJournalEntryResponseSchema,
    rootPath,
    resourceKey: "journalEntry",
    seed,
    idOf,
  };

  testList({
    context,
    schema: ApiSchema.Journal.GetJournalEntriesResponseSchema,
    childPath,
    seed,
    idOf,
  });

  testGet(item);

  testDelete(item);

  test("refuses to delete an entry of a closed period", async () => {
    const { db, organizationId } = context;
    const entryId = await seed(organizationId);

    await db
      .update(periods)
      .set({ status: PeriodStatus.CLOSED })
      .where(eq(periods.organizationId, organizationId));

    const response = await context.request({
      path: `${rootPath}/${entryId}`,
      method: "DELETE",
      user: context.owner,
    });

    expect(response.ok).toBeFalse();
    expect(context.consoleError).toHaveBeenCalled();

    const found = await context.request({ path: `${rootPath}/${entryId}`, user: context.owner });

    expect(found.status).toBe(200);
  });

  testStreamId({
    name: "deleting a journal entry",
    db: () => context.db,
    tables: ["journal_entries"],
    seed: () => seed(context.organizationId),
    request: ({ seeded: entryId, streamId }) =>
      context.request({
        path: `${rootPath}/${entryId}`,
        method: "DELETE",
        user: context.owner,
        streamId,
      }),
  });
});
