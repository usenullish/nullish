import { describe } from "bun:test";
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
});
