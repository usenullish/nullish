import { describe, expect, test } from "bun:test";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import { AccountType } from "@usenullish/nullish-schema/db";
import { BankRelationsHandlers } from "../../../src/api/resources/_organizations+bank-relations";
import { createBankRelation, leafAccountId } from "../../../../engine/tests/_test-utils";
import { ResourceTest, testCreate, testDelete, testGet, testList, testUpdate } from "./_test-utils";

describe("organization bank relations", () => {
  const context = ResourceTest.init({ resource: BankRelationsHandlers });

  const childPath = (organizationId: string): string =>
    `/organizations/${organizationId}/banking/relations`;

  const seed = (organizationId: string): Promise<string> =>
    createBankRelation(context.db, organizationId);

  const valuesWith = async ({ type }: { type: AccountType }) => ({
    name: "Bank",
    iban: "CH9300762011623852957",
    currency: "CHF",
    accountId: await leafAccountId(context.db, context.organizationId, type),
  });

  const { GetBankRelationsResponseSchema: listSchema, GetBankRelationResponseSchema: schema } =
    ApiSchema.BankRelations;

  const item = {
    context,
    schema,
    rootPath: "/banking/relations",
    resourceKey: "bankRelation",
    seed,
  };

  testList({ context, schema: listSchema, childPath, seed });

  testGet(item);

  testCreate({
    context,
    schemas: { list: listSchema, item: schema },
    childPath,
    resourceKey: "bankRelation",
    values: () => valuesWith({ type: AccountType.ASSET }),
    invalid: { iban: "not-an-iban" },
  });

  testUpdate({ ...item, values: async () => ({ name: "Renamed bank" }) });

  testDelete(item);

  test("answers 422 with the reason for an account that is not an asset account", async () => {
    const response = await context.request({
      path: childPath(context.organizationId),
      method: "POST",
      user: context.owner,
      body: await valuesWith({ type: AccountType.EXPENSE }),
    });

    expect(response.status).toBe(422);

    const { error } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(error).toContain("is not an asset account of the organization");
    expect(context.consoleError).toHaveBeenCalled();
  });
});
