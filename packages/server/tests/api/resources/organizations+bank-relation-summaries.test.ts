import { describe, expect, test } from "bun:test";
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

  test("returns the total of the bank relations with count=exact", async () => {
    const { db, organizationId } = context;

    await createBankRelation(db, organizationId);
    await createBankRelation(db, organizationId, { iban: "CH5604835012345678009" });

    const response = await context.request({
      path: `/organizations/${organizationId}/banking/relation-summaries?limit=1&offset=0&sort=createdAt&direction=asc&count=exact`,
      user: context.owner,
    });

    expect(response.status).toBe(200);

    const { data, pagination } =
      ApiSchema.BankRelationSummaries.GetBankRelationSummariesResponseSchema.parse(
        await response.json(),
      );

    expect(data).toHaveLength(1);
    expect(pagination).toEqual({ total: 2 });
  });
});
