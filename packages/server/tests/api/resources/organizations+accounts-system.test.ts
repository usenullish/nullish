import { describe, expect, test } from "bun:test";
import { and, eq } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import {
  AccountType,
  DbSchema,
  SystemAccountPurpose,
  UniqueConstraint,
} from "@usenullish/nullish-schema/db";
import { SystemAccountsHandlers } from "../../../src/api/resources/_organizations+accounts-system";
import { systemAccountIdByPurpose } from "../../../../engine/tests/_test-utils";
import { ResourceTest, testCreate, testGet, testList, testUpdate } from "./_test-utils";

const accounts = DbSchema.Ledger.Accounts.AccountsSchema;
const systemAccounts = DbSchema.Ledger.SystemAccounts.SystemAccountsSchema;

describe("organization system accounts", () => {
  const context = ResourceTest.init({ resource: SystemAccountsHandlers });

  const rootPath = "/accounting/system-accounts";
  const childPath = (organizationId: string): string =>
    `/organizations/${organizationId}/accounting/system-accounts`;

  const whereDefaultIncome = (organizationId: string) =>
    and(
      eq(systemAccounts.organizationId, organizationId),
      eq(systemAccounts.purpose, SystemAccountPurpose.DEFAULT_INCOME),
    );

  const seed = async (organizationId: string): Promise<string> => {
    const [row] = await context.db
      .select()
      .from(systemAccounts)
      .where(whereDefaultIncome(organizationId));
    assertNonNullish(row);
    return row.id;
  };

  const createAccount = async (organizationId: string): Promise<string> => {
    const [row] = await context.db
      .insert(accounts)
      .values({ organizationId, code: crypto.randomUUID(), type: AccountType.INCOME })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const { GetSystemAccountsResponseSchema: listSchema, GetSystemAccountResponseSchema: schema } =
    ApiSchema.SystemAccounts;

  const item = { context, schema, rootPath, resourceKey: "account", seed };

  testList({ context, schema: listSchema, childPath, seed });

  testGet(item);

  testCreate({
    context,
    schemas: { list: listSchema, item: schema },
    childPath,
    resourceKey: "account",
    values: async (organizationId) => {
      await context.db.delete(systemAccounts).where(whereDefaultIncome(organizationId));

      return {
        purpose: SystemAccountPurpose.DEFAULT_INCOME,
        accountId: await createAccount(organizationId),
      };
    },
    invalid: { purpose: "unknown" },
  });

  testUpdate({
    ...item,
    values: async (organizationId) => ({ accountId: await createAccount(organizationId) }),
  });

  test("refuses a second account for the same purpose", async () => {
    const { organizationId } = context;

    const response = await context.request({
      path: childPath(organizationId),
      method: "POST",
      user: context.owner,
      body: {
        purpose: SystemAccountPurpose.DEFAULT_INCOME,
        accountId: await createAccount(organizationId),
      },
    });

    expect(response.status).toBe(422);

    const { constraint } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(constraint).toBe(UniqueConstraint.SYSTEM_ACCOUNTS_ORG_PURPOSE_UIDX);
    expect(context.consoleError).toHaveBeenCalled();
  });

  test("refuses a second purpose for the same account", async () => {
    const { db, organizationId } = context;

    await db.delete(systemAccounts).where(whereDefaultIncome(organizationId));

    const response = await context.request({
      path: childPath(organizationId),
      method: "POST",
      user: context.owner,
      body: {
        purpose: SystemAccountPurpose.DEFAULT_INCOME,
        accountId: await systemAccountIdByPurpose(db, {
          organizationId,
          purpose: SystemAccountPurpose.INCOME_REDUCTION,
        }),
      },
    });

    expect(response.status).toBe(422);

    const { constraint } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(constraint).toBe(UniqueConstraint.SYSTEM_ACCOUNTS_ORG_ACCOUNT_UIDX);
    expect(context.consoleError).toHaveBeenCalled();
  });
});
