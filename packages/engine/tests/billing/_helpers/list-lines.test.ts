import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { asc } from "drizzle-orm";
import { DbSchema, InvoiceLineType } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import { getInvoice } from "../../../src/billing/_helpers/invoices";
import {
  insertLines,
  listAllLines,
  listLinesWithFilters,
} from "../../../src/billing/_helpers/lines";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  createClient,
  createDraftInvoice,
  createOrganization,
  resetDb,
  seedUsers,
  TEST_USER_ID,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("listLines", () => {
  let invoice: Records["Billing"]["Invoices"]["Select"];

  const queryArgs = {
    filters: undefined,
    orderBy: [asc(DbSchema.Billing.Invoices.LinesSchema.createdAt)],
    pagination: { limit: 100, offset: 0 },
  };

  const line = (description: string) => ({
    type: InvoiceLineType.ITEM,
    description,
    quantity: 1,
    unitPrice: 1000n,
  });

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  beforeEach(async () => {
    const organizationId = await createOrganization(db, TEST_USER_ID);
    const clientId = await createClient(db, organizationId);
    const invoiceId = await createDraftInvoice(db, {
      organizationId,
      clientId,
    });

    invoice = await db.transaction((tx) => getInvoice({ tx, id: invoiceId }));
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  test("inserts the lines of the invoice", async () => {
    const lines = await db.transaction((tx) =>
      insertLines({ tx, invoice, values: [line("First"), line("Second")] }),
    );

    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatchObject(line("First"));
  });

  test("gives each line a later creation date than the one before", async () => {
    const lines = await db.transaction((tx) =>
      insertLines({
        tx,
        invoice,
        values: [line("First"), line("Second"), line("Third")],
      }),
    );

    const created = lines.map(({ createdAt }) => createdAt.getTime());

    expect(new Set(created).size).toBe(3);
    expect(created).toEqual(created.toSorted((a, b) => a - b));
  });

  test("lists the lines in the order they were inserted", async () => {
    const descriptions = ["E", "B", "D", "A", "C"];
    const [first, ...others] = descriptions.map(line);

    await db.transaction((tx) =>
      insertLines({ tx, invoice, values: [first ?? line("E"), ...others] }),
    );

    const lines = await db.transaction((tx) => listAllLines({ tx, invoiceId: invoice.id }));

    expect(lines.map(({ description }) => description)).toEqual(descriptions);
  });

  test("lists a page of the lines", async () => {
    const descriptions = ["E", "B", "D", "A", "C"];
    const [first, ...others] = descriptions.map(line);

    await db.transaction((tx) =>
      insertLines({ tx, invoice, values: [first ?? line("E"), ...others] }),
    );

    const lines = await db.transaction((tx) =>
      listLinesWithFilters({
        tx,
        invoiceId: invoice.id,
        ...queryArgs,
        pagination: { limit: 2, offset: 1 },
      }),
    );

    expect(lines.map(({ description }) => description)).toEqual(["B", "D"]);
  });

  test("lists only the lines of the filtered type", async () => {
    await db.transaction((tx) =>
      insertLines({
        tx,
        invoice,
        values: [line("Item"), { ...line("Discount"), type: InvoiceLineType.DISCOUNT }],
      }),
    );

    const lines = await db.transaction((tx) =>
      listLinesWithFilters({
        tx,
        invoiceId: invoice.id,
        ...queryArgs,
        filters: { type: InvoiceLineType.DISCOUNT },
      }),
    );

    expect(lines.map(({ description }) => description)).toEqual(["Discount"]);
  });

  test("lists nothing for an invoice without lines", async () => {
    const lines = await db.transaction((tx) => listAllLines({ tx, invoiceId: invoice.id }));

    expect(lines).toEqual([]);
  });
});
