import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { envDbUrl } from "@usenullish/nullish-env";
import { InvoiceLineType, QUERY_MAX_PAGINATION } from "@usenullish/nullish-schema/db";
import { DbCollectionLineSummaries } from "../../../src/billing/composites/line-summaries";
import { getInvoice } from "../../../src/billing/_helpers/invoices";
import { insertLines } from "../../../src/billing/_helpers/lines";
import {
  createClient,
  createDraftInvoice,
  createLine,
  createOrganization,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("DbCollectionLineSummaries", () => {
  let organizationId: string;
  let clientId: string;
  let invoiceId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    organizationId = await createOrganization(db, TEST_USER_ID);
    clientId = await createClient(db, organizationId);
    invoiceId = await createDraftInvoice(db, { organizationId, clientId });

    await createLine(db, invoiceId, "Consulting", { quantity: 2.5, unitPrice: 1250n });
    await createLine(db, invoiceId, "Loyalty", {
      type: InvoiceLineType.DISCOUNT,
      quantity: 1,
      unitPrice: 500n,
    });
    await createLine(db, invoiceId, "Stamp", { quantity: 1.5, unitPrice: 1n });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  const listAll = ({
    userId = TEST_USER_ID,
    foreignKeyId = invoiceId,
  }: {
    userId?: string;
    foreignKeyId?: string;
  } = {}) => DbCollectionLineSummaries.create({ db, userId, foreignKeyId }).listAll();

  test("lists the lines in their order with their amount, negative for a discount", async () => {
    const result = await listAll();

    if (result.status === "error") {
      throw result.err;
    }

    expect(result.result.map(({ description, amount }) => ({ description, amount }))).toEqual([
      { description: "Consulting", amount: 3125n },
      { description: "Loyalty", amount: -500n },
      { description: "Stamp", amount: 1n },
    ]);
  });

  test("lists nothing to a user outside the organization", async () => {
    const result = await listAll({ userId: TEST_OTHER_USER_ID });

    if (result.status === "error") {
      throw result.err;
    }

    expect(result.result).toEqual([]);
  });

  test("lists all the lines when they fill a whole page", async () => {
    const manyLinesInvoiceId = await createDraftInvoice(db, { organizationId, clientId });
    const invoice = await db.transaction((tx) => getInvoice({ tx, id: manyLinesInvoiceId }));

    const line = (index: number) => ({
      type: InvoiceLineType.ITEM,
      description: `Line ${index}`,
      quantity: 1,
      unitPrice: 100n,
    });

    const [first, ...others] = Array.from({ length: QUERY_MAX_PAGINATION }, (_, index) =>
      line(index),
    );

    await db.transaction((tx) =>
      insertLines({ tx, invoice, values: [first ?? line(0), ...others] }),
    );

    const result = await listAll({ foreignKeyId: manyLinesInvoiceId });

    if (result.status === "error") {
      throw result.err;
    }

    expect(result.result).toHaveLength(QUERY_MAX_PAGINATION);
    expect(result.result.at(-1)?.description).toBe(`Line ${QUERY_MAX_PAGINATION - 1}`);
  });

  const list = ({
    userId = TEST_USER_ID,
    filters,
  }: {
    userId?: string;
    filters?: { type?: InvoiceLineType };
  } = {}) =>
    DbCollectionLineSummaries.create({ db, userId, foreignKeyId: invoiceId }).list({
      pagination: { limit: 2, offset: 0 },
      sort: { field: "unitPrice", direction: "asc" },
      filters,
    });

  test("lists a sorted page of the lines with their amount", async () => {
    const result = await list();

    if (result.status === "error") {
      throw result.err;
    }

    expect(result.result.data.map(({ description, amount }) => ({ description, amount }))).toEqual([
      { description: "Stamp", amount: 1n },
      { description: "Loyalty", amount: -500n },
    ]);
  });

  test("lists only the lines of the filtered type", async () => {
    const result = await list({ filters: { type: InvoiceLineType.DISCOUNT } });

    if (result.status === "error") {
      throw result.err;
    }

    expect(result.result.data.map(({ description }) => description)).toEqual(["Loyalty"]);
  });

  test("lists no page of lines to a user outside the organization", async () => {
    const result = await list({ userId: TEST_OTHER_USER_ID });

    if (result.status === "error") {
      throw result.err;
    }

    expect(result.result.data).toEqual([]);
  });
});
