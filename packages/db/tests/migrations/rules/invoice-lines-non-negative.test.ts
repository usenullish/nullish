import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  causeMessage,
  createClient,
  createDraftInvoice,
  createLine,
  createOrganization,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("invoice lines non-negative", () => {
  let invoiceId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    const organizationId = await createOrganization(db);
    const clientId = await createClient(db, organizationId);
    invoiceId = await createDraftInvoice(db, organizationId, clientId);
  });

  test("accepts a line with a zero quantity and a zero unit price", async () => {
    const lineId = await createLine(db, invoiceId, { quantity: 0, unitPrice: 0n });

    expect(lineId).toBeDefined();
  });

  test("rejects a negative quantity", async () => {
    const error = await createLine(db, invoiceId, { quantity: -1 }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("lines_quantity_non_negative");
  });

  test("rejects a negative unit price", async () => {
    const error = await createLine(db, invoiceId, { unitPrice: -1n }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("lines_unit_price_non_negative");
  });
});
