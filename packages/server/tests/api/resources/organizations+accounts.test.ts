import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import {
  AccountType,
  DbSchema,
  SystemAccountPurpose,
  UniqueConstraint,
} from "@usenullish/nullish-schema/db";
import { AccountsHandlers } from "../../../src/api/resources/_organizations+accounts";
import { systemAccountIdByPurpose } from "../../../../engine/tests/_test-utils";
import { ResourceTest, testCreate, testDelete, testGet, testList, testUpdate } from "./_test-utils";

const accounts = DbSchema.Ledger.Accounts.AccountsSchema;

describe("organization accounts", () => {
  const context = ResourceTest.init({ resource: AccountsHandlers });

  const rootPath = "/accounting/accounts";
  const childPath = (organizationId: string): string =>
    `/organizations/${organizationId}/accounting/accounts`;

  const seed = async (organizationId: string): Promise<string> => {
    const [row] = await context.db
      .insert(accounts)
      .values({ organizationId, code: "TEST-SEED", type: AccountType.INCOME })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const { GetAccountsResponseSchema: listSchema, GetAccountResponseSchema: schema } =
    ApiSchema.Accounts;

  const item = { context, schema, rootPath, resourceKey: "account", seed };

  testList({ context, schema: listSchema, childPath, seed });

  testGet(item);

  testCreate({
    context,
    schemas: { list: listSchema, item: schema },
    childPath,
    resourceKey: "account",
    values: async () => ({ code: "TEST-NEW", type: AccountType.INCOME, name: "New account" }),
    invalid: { type: "unknown" },
  });

  testUpdate({ ...item, values: async () => ({ name: "Renamed account" }) });

  testDelete(item);

  test("refuses an account whose number already exists", async () => {
    await seed(context.organizationId);

    const response = await context.request({
      path: childPath(context.organizationId),
      method: "POST",
      user: context.owner,
      body: { code: "TEST-SEED", type: AccountType.INCOME },
    });

    expect(response.status).toBe(422);

    const { error, constraint } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(error).toBe("An account with this number already exists");
    expect(constraint).toBe(UniqueConstraint.ACCOUNTS_ORG_CODE_UIDX);
    expect(context.consoleError).toHaveBeenCalled();
  });

  test("refuses to delete a system account", async () => {
    const accountId = await systemAccountIdByPurpose(context.db, {
      organizationId: context.organizationId,
      purpose: SystemAccountPurpose.DEFAULT_INCOME,
    });

    const response = await context.request({
      path: `${rootPath}/${accountId}`,
      method: "DELETE",
      user: context.owner,
    });

    expect(response.status).toBe(500);
    expect(context.consoleError).toHaveBeenCalled();
  });
});
