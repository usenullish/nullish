import { describe } from "bun:test";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { BankRelationSummariesHandlers } from "../../../src/api/resources/_organizations+bank-relation-summaries";
import { createBankRelation } from "../../../../engine/tests/_test-utils";
import { ResourceTest, testList } from "./_test-utils";

describe("organization bank relation summaries", () => {
  const context = ResourceTest.init({ resource: BankRelationSummariesHandlers });

  testList({
    context,
    schema: ApiSchema.BankRelationSummaries.GetBankRelationSummariesResponseSchema,
    childPath: (organizationId) => `/organizations/${organizationId}/banking/relation-summaries`,
    seed: (organizationId) => createBankRelation(context.db, organizationId),
    idOf: ({ bankRelation }) => (bankRelation as { id: string }).id,
  });
});
