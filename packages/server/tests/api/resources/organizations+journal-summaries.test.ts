import { describe, expect, test } from "bun:test";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { JournalSummariesHandlers } from "../../../src/api/resources/_organizations+journal-summaries";
import { createJournalEntry, createPeriod, ResourceTest, testGet, testList } from "./_test-utils";

describe("organization journal summaries", () => {
  const context = ResourceTest.init({ resource: JournalSummariesHandlers });

  const seed = async (organizationId: string): Promise<string> => {
    await createPeriod({ db: context.db, organizationId });

    const { id } = await createJournalEntry(context);
    return id;
  };

  const idOf = ({ entry }: Record<string, unknown>): unknown => (entry as { id: string }).id;

  testList({
    context,
    schema: ApiSchema.JournalSummaries.GetJournalSummariesResponseSchema,
    childPath: (organizationId) => `/organizations/${organizationId}/accounting/journal-summaries`,
    seed,
    idOf,
  });

  testGet({
    context,
    schema: ApiSchema.JournalSummaries.GetJournalSummaryResponseSchema,
    rootPath: "/accounting/journal-summaries",
    resourceKey: "journalSummary",
    seed,
    idOf,
  });

  test("returns the total of the entries with count=exact", async () => {
    await seed(context.organizationId);
    await createJournalEntry(context);

    const response = await context.request({
      path: `/organizations/${context.organizationId}/accounting/journal-summaries?limit=1&offset=0&sort=createdAt&direction=asc&count=exact`,
      user: context.owner,
    });

    expect(response.status).toBe(200);

    const { data, pagination } = ApiSchema.JournalSummaries.GetJournalSummariesResponseSchema.parse(
      await response.json(),
    );

    expect(data).toHaveLength(1);
    expect(pagination).toEqual({ total: 2 });
  });
});
