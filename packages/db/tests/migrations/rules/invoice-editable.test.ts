import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { AccountType, InvoiceStatus } from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  causeMessage,
  createClient,
  createDraftInvoice,
  createOrganization,
  createVatRate,
  invoices,
  leafAccountId,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("check_invoice_editable", () => {
  let organizationId: string;
  let invoiceId: string;

  const update = (values: Partial<typeof invoices.$inferInsert>) =>
    db.update(invoices).set(values).where(eq(invoices.id, invoiceId)).returning();

  const changes: {
    field: string;
    values: () => Promise<Partial<typeof invoices.$inferInsert>>;
  }[] = [
    { field: "issue_on", values: async () => ({ issueOn: new Date("2026-02-01") }) },
    { field: "due_on", values: async () => ({ dueOn: new Date("2026-03-01") }) },
    {
      field: "vat_rate_id",
      values: async () => ({ vatRateId: await createVatRate(db, organizationId) }),
    },
    { field: "currency", values: async () => ({ currency: "USD" }) },
    { field: "exchange_rate", values: async () => ({ exchangeRate: 0.9 }) },
    {
      field: "income_account_id",
      values: async () => ({
        incomeAccountId: await leafAccountId(db, organizationId, AccountType.INCOME),
      }),
    },
  ];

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
    const clientId = await createClient(db, organizationId);
    invoiceId = await createDraftInvoice(db, organizationId, clientId, {
      currency: "EUR",
      exchangeRate: 0.95,
    });
  });

  test.each(changes)("allows changing $field of a draft", async ({ values }) => {
    const changed = await values();

    const [updated] = await update(changed);

    expect(updated).toMatchObject(changed);
  });

  test.each(changes)("rejects changing $field of an open invoice", async ({ values }) => {
    const changed = await values();
    await update({ status: InvoiceStatus.OPEN });

    const error = await update(changed).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("is open and cannot be modified");
  });

  test.each(changes)("rejects changing $field of a paid invoice", async ({ values }) => {
    const changed = await values();
    await update({ status: InvoiceStatus.OPEN });
    await update({ status: InvoiceStatus.PAID });

    const error = await update(changed).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("is paid and cannot be modified");
  });

  test("allows changing the status of an open invoice", async () => {
    await update({ status: InvoiceStatus.OPEN });

    const [updated] = await update({ status: InvoiceStatus.PAID });

    expect(updated?.status).toBe(InvoiceStatus.PAID);
  });
});
