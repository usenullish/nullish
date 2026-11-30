import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { AccountType } from "@usenullish/nullish-schema/db";
import type { Nullable, Option } from "@usenullish/nullish-common";
import {
  accountByCode,
  causeMessage,
  createClient,
  createDraftInvoice,
  createOrganization,
  invoices,
  leafAccountId,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("check_invoices_income_account", () => {
  let organizationId: string;
  let clientId: string;
  let incomeAccountId: string;
  let expenseAccountId: string;

  const incomeAccountOf = async (invoiceId: string): Promise<Option<Nullable<string>>> => {
    const [row] = await db.select().from(invoices).where(eq(invoices.id, invoiceId));
    return row?.incomeAccountId;
  };

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization(db);
    clientId = await createClient(db, organizationId);
    incomeAccountId = await leafAccountId(db, organizationId, AccountType.INCOME);
    expenseAccountId = await leafAccountId(db, organizationId, AccountType.EXPENSE);
  });

  test("accepts an invoice without income account", async () => {
    const invoiceId = await createDraftInvoice(db, organizationId, clientId);

    expect(await incomeAccountOf(invoiceId)).toBeNull();
  });

  test("accepts an income account of the organization without child accounts", async () => {
    const invoiceId = await createDraftInvoice(db, organizationId, clientId, { incomeAccountId });

    expect(await incomeAccountOf(invoiceId)).toBe(incomeAccountId);
  });

  test("rejects an account that is not an income account", async () => {
    const error = await createDraftInvoice(db, organizationId, clientId, {
      incomeAccountId: expenseAccountId,
    }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("is not an income account of the organization");
  });

  test("rejects an account of another organization", async () => {
    const otherOrganizationId = await createOrganization(db);
    const otherAccountId = await leafAccountId(db, otherOrganizationId, AccountType.INCOME);

    const error = await createDraftInvoice(db, organizationId, clientId, {
      incomeAccountId: otherAccountId,
    }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("is not an income account of the organization");
  });

  test("rejects an account that has child accounts", async () => {
    const { id: parentAccountId } = await accountByCode(db, organizationId, "340");

    const error = await createDraftInvoice(db, organizationId, clientId, {
      incomeAccountId: parentAccountId,
    }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("has child accounts");
  });

  test("rejects changing the account to one that is not an income account", async () => {
    const invoiceId = await createDraftInvoice(db, organizationId, clientId, { incomeAccountId });

    const error = await db
      .update(invoices)
      .set({ incomeAccountId: expenseAccountId })
      .where(eq(invoices.id, invoiceId))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("is not an income account of the organization");
  });

  test("allows clearing the account", async () => {
    const invoiceId = await createDraftInvoice(db, organizationId, clientId, { incomeAccountId });

    await db.update(invoices).set({ incomeAccountId: null }).where(eq(invoices.id, invoiceId));

    expect(await incomeAccountOf(invoiceId)).toBeNull();
  });
});
