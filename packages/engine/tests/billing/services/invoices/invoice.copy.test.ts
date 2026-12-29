import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { asc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish } from "@usenullish/nullish-common";
import {
  AccountType,
  DbSchema,
  InvoiceLineType,
  InvoiceStatus,
  VatPaymentMethod,
  VatRemunerationMethod,
  VatType,
} from "@usenullish/nullish-schema/db";
import type { Services } from "@usenullish/nullish-schema/services";
import { CopyInvoiceService } from "../../../../src/billing/services/invoices/invoice.copy";
import { OpenInvoiceService } from "../../../../src/billing/services/invoices/invoice.open";
import type { InvoiceServiceArgs } from "../../../../src/billing/services/invoices/_invoice";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  changesDuring,
  createClient,
  createClientBillingSettings,
  createDraftInvoice,
  createLine,
  createOrganization,
  createVatSettings,
  leafAccountId,
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../../_test-utils";

const invoices = DbSchema.Billing.Invoices.InvoicesSchema;
const lines = DbSchema.Billing.Invoices.LinesSchema;
const periods = DbSchema.Ledger.Periods.PeriodsSchema;
const vatRates = DbSchema.Core.Vat.VatRatesSchema;
const billingSettings = DbSchema.Core.Billing.BillingSettingsSchema;
const clientBillingSettings = DbSchema.Billing.ClientBilling.ClientBillingSettingsSchema;

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const serviceArgs = ({
  invoiceId,
  userId = TEST_USER_ID,
}: {
  invoiceId: string;
  userId?: string;
}): InvoiceServiceArgs => ({
  db: db as unknown as InvoiceServiceArgs["db"],
  userId,
  invoiceId: invoiceId as InvoiceServiceArgs["invoiceId"],
});

const linesOf = async (invoiceId: string) => {
  const rows = await db
    .select()
    .from(lines)
    .where(eq(lines.invoiceId, invoiceId))
    .orderBy(asc(lines.createdAt));

  return rows.map(({ type, description, quantity, unitPrice }) => ({
    type,
    description,
    quantity,
    unitPrice,
  }));
};

const invoicesOf = (organizationId: string) =>
  db.select().from(invoices).where(eq(invoices.organizationId, organizationId));

describe("CopyInvoiceService", () => {
  let organizationId: string;
  let clientId: string;
  let invoiceId: string;
  let args: Services["Invoices"]["Copy"]["Args"];

  const copy = async (
    overrides: Partial<Services["Invoices"]["Copy"]["Args"]> = {},
    sourceId: string = invoiceId,
  ) => {
    const result = await CopyInvoiceService.create(serviceArgs({ invoiceId: sourceId })).copy({
      ...args,
      ...overrides,
    });

    if (result.status === "error") {
      throw result.err;
    }

    return result.result;
  };

  const setClientSettings = async ({
    clientId,
    values,
  }: {
    clientId: string;
    values: Partial<typeof clientBillingSettings.$inferInsert>;
  }): Promise<void> => {
    const settingsId = await createClientBillingSettings(db, clientId);

    await db
      .update(clientBillingSettings)
      .set(values)
      .where(eq(clientBillingSettings.id, settingsId));
  };

  const createVatRate = async ({
    type = VatType.NET_RATE_TAX,
    endOn,
  }: { type?: VatType; endOn?: Date } = {}): Promise<string> => {
    const [row] = await db
      .insert(vatRates)
      .values({
        organizationId,
        code: crypto.randomUUID().slice(0, 8),
        type,
        rate: type === VatType.NET_RATE_TAX ? 8.1 : 0,
        netRate: type === VatType.NET_RATE_TAX ? 6.2 : null,
        startOn: new Date("2026-01-01"),
        endOn,
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  beforeEach(async () => {
    organizationId = await createOrganization(db, TEST_USER_ID);
    clientId = await createClient(db, organizationId);

    await db.insert(periods).values({
      organizationId,
      startOn: new Date("2026-01-01"),
      endOn: new Date("2026-12-31"),
    });

    invoiceId = await createDraftInvoice(db, { organizationId, clientId });

    args = { clientId, issueOn: new Date("2026-06-01") };
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  test("creates a draft for the client on the date, in the currency of the invoice", async () => {
    const foreignId = await createDraftInvoice(db, {
      organizationId,
      clientId,
      currency: "EUR",
      exchangeRate: 0.95,
    });
    const otherClientId = await createClient(db, organizationId);

    const copied = await copy({ clientId: otherClientId }, foreignId);

    expect(copied.id).not.toBe(foreignId);
    expect(copied).toMatchObject({
      organizationId,
      clientId: otherClientId,
      status: InvoiceStatus.DRAFT,
      number: null,
      paymentReference: null,
      issueOn: new Date("2026-06-01"),
      currency: "EUR",
      exchangeRate: 0.95,
    });
  });

  test("copies the lines in their order", async () => {
    await createLine(db, invoiceId, "First", { quantity: 1.5, unitPrice: 333n });
    await createLine(db, invoiceId, "Second", { quantity: 2, unitPrice: 5000n });
    await createLine(db, invoiceId, "Third", {
      type: InvoiceLineType.DISCOUNT,
      unitPrice: 100n,
    });

    const { id } = await copy();

    const copied = await linesOf(id);

    expect(copied.map(({ description }) => description)).toEqual(["First", "Second", "Third"]);
    expect(copied).toEqual(await linesOf(invoiceId));
  });

  test("leaves the copied invoice and its lines untouched", async () => {
    await createLine(db, invoiceId, "Item line");

    const [before] = await db.select().from(invoices).where(eq(invoices.id, invoiceId));
    const linesBefore = await linesOf(invoiceId);

    await copy();

    const [after] = await db.select().from(invoices).where(eq(invoices.id, invoiceId));

    expect(after).toEqual(before);
    expect(await linesOf(invoiceId)).toEqual(linesBefore);
  });

  test("copies an invoice without lines", async () => {
    const { id } = await copy();

    expect(await linesOf(id)).toEqual([]);
  });

  test("copies an open invoice to a draft", async () => {
    await createLine(db, invoiceId, "Item line");

    const opened = await OpenInvoiceService.create(serviceArgs({ invoiceId })).open();
    expect(opened.status).toBe("success");

    const copied = await copy();

    expect(copied.status).toBe(InvoiceStatus.DRAFT);
    expect(copied.number).toBeNull();
    expect(copied.paymentReference).toBeNull();
    expect(await linesOf(copied.id)).toEqual(await linesOf(invoiceId));
  });

  test("does not wait for a lock on the copied invoice", async () => {
    const result = await db.transaction(async (tx) => {
      await tx.select().from(invoices).where(eq(invoices.id, invoiceId)).for("no key update");

      return await Promise.race([
        CopyInvoiceService.create(serviceArgs({ invoiceId })).copy(args),
        Bun.sleep(2000).then(() => ({ status: "blocked" as const })),
      ]);
    });

    expect(result.status).toBe("success");
  });

  describe("due date", () => {
    test("follows the payment term of the client", async () => {
      await setClientSettings({ clientId, values: { paymentTermDays: 10 } });

      const { dueOn } = await copy();

      expect(dueOn).toEqual(new Date("2026-06-11"));
    });

    test("follows the payment term of the organization without one of the client", async () => {
      await db
        .update(billingSettings)
        .set({ paymentTermDays: 20 })
        .where(eq(billingSettings.organizationId, organizationId));

      const { dueOn } = await copy();

      expect(dueOn).toEqual(new Date("2026-06-21"));
    });

    test("falls in the next year when the payment term crosses it", async () => {
      await setClientSettings({ clientId, values: { paymentTermDays: 30 } });

      const { dueOn } = await copy({ issueOn: new Date("2026-12-15") });

      expect(dueOn).toEqual(new Date("2027-01-14"));
    });

    test("is the issue date for a payment term of zero days", async () => {
      await setClientSettings({ clientId, values: { paymentTermDays: 0 } });

      const { dueOn } = await copy();

      expect(dueOn).toEqual(new Date("2026-06-01"));
    });
  });

  describe("income account", () => {
    test("is the one of the client and not of the invoice", async () => {
      const incomeAccountId = await leafAccountId(db, organizationId, AccountType.INCOME);
      const otherClientId = await createClient(db, organizationId);
      await setClientSettings({ clientId: otherClientId, values: { incomeAccountId } });

      const copied = await copy({ clientId: otherClientId });

      expect(copied.incomeAccountId).toBe(incomeAccountId);
    });

    test("is empty without one of the client, even if the invoice has one", async () => {
      const sourceId = await createDraftInvoice(db, {
        organizationId,
        clientId,
        incomeAccountId: await leafAccountId(db, organizationId, AccountType.INCOME),
      });

      const copied = await copy({}, sourceId);

      expect(copied.incomeAccountId).toBeNull();
    });
  });

  describe("VAT rate", () => {
    beforeEach(async () => {
      await createVatSettings(db, {
        organizationId,
        remunerationMethod: VatRemunerationMethod.AGREED,
        paymentMethod: VatPaymentMethod.NET_RATE,
      });
    });

    const setOrganizationRate = (vatRateId: string) =>
      db
        .update(billingSettings)
        .set({ vatRateId })
        .where(eq(billingSettings.organizationId, organizationId));

    test("is the one of the client", async () => {
      const vatRateId = await createVatRate();
      await setOrganizationRate(await createVatRate());
      await setClientSettings({ clientId, values: { vatRateId } });

      const copied = await copy();

      expect(copied.vatRateId).toBe(vatRateId);
    });

    test("is the one of the organization without one of the client", async () => {
      const vatRateId = await createVatRate();
      await setOrganizationRate(vatRateId);

      const copied = await copy();

      expect(copied.vatRateId).toBe(vatRateId);
    });

    test("is empty without one of the client nor of the organization", async () => {
      const sourceId = await createDraftInvoice(db, {
        organizationId,
        clientId,
        vatRateId: await createVatRate(),
      });

      const copied = await copy({}, sourceId);

      expect(copied.vatRateId).toBeNull();
    });

    test("is the one of the client even when it ended before the issue date", async () => {
      const vatRateId = await createVatRate({ endOn: new Date("2026-03-31") });
      await setClientSettings({ clientId, values: { vatRateId } });

      const copied = await copy();

      expect(copied.vatRateId).toBe(vatRateId);
    });

    test("is the one of the client even when its type cannot be used on an invoice", async () => {
      const vatRateId = await createVatRate({ type: VatType.NON_CONSIDERATION });
      await setClientSettings({ clientId, values: { vatRateId } });

      const copied = await copy();

      expect(copied.vatRateId).toBe(vatRateId);
    });
  });

  test("creates nothing for a client that does not exist", async () => {
    await createLine(db, invoiceId, "Item line");

    const result = await CopyInvoiceService.create(serviceArgs({ invoiceId })).copy({
      ...args,
      clientId: TEST_MISSING_ID,
    });

    expect(result.status).toBe("error");
    expect(await invoicesOf(organizationId)).toHaveLength(1);
  });

  test("creates nothing for a client of another organization of the user", async () => {
    const otherOrganizationId = await createOrganization(db, TEST_USER_ID);
    const otherClientId = await createClient(db, otherOrganizationId);

    const result = await CopyInvoiceService.create(serviceArgs({ invoiceId })).copy({
      ...args,
      clientId: otherClientId,
    });

    expect(result.status).toBe("error");
    expect(await invoicesOf(organizationId)).toHaveLength(1);
    expect(await invoicesOf(otherOrganizationId)).toEqual([]);
  });

  test("returns an error Result when the invoice does not exist", async () => {
    const result = await CopyInvoiceService.create(
      serviceArgs({ invoiceId: TEST_MISSING_ID }),
    ).copy(args);

    expect(result.status).toBe("error");
  });

  test("creates nothing for a user outside the organization", async () => {
    const result = await CopyInvoiceService.create(
      serviceArgs({ invoiceId, userId: TEST_OTHER_USER_ID }),
    ).copy(args);

    expect(result.status).toBe("error");
    expect(await invoicesOf(organizationId)).toHaveLength(1);
  });

  describe.each([crypto.randomUUID(), undefined])("with the stream id %p", (streamId) => {
    test("notifies the changes when copying an invoice", async () => {
      await createLine(db, invoiceId, "Item line");

      const result = await changesDuring({
        client,
        fn: () => CopyInvoiceService.create({ ...serviceArgs({ invoiceId }), streamId }).copy(args),
      });

      expect(result).toEqual({
        status: "success",
        changes: [
          { table: "invoices", streamId: streamId ?? null },
          { table: "lines", streamId: streamId ?? null },
        ],
      });
    });
  });
});
