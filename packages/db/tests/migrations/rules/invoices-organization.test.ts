import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  causeMessage,
  createClient,
  createDraftInvoice,
  createOrganization,
  invoices,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("check_invoices_organization", () => {
  let organizationId: string;
  let clientId: string;
  let otherClientId: string;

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

    const otherOrganizationId = await createOrganization(db);
    otherClientId = await createClient(db, otherOrganizationId);
  });

  test("accepts an invoice with the organization of its client", async () => {
    const invoiceId = await createDraftInvoice(db, organizationId, clientId);

    const [row] = await db.select().from(invoices).where(eq(invoices.id, invoiceId));

    expect(row?.organizationId).toBe(organizationId);
  });

  test("accepts updating an invoice with the organization of its client", async () => {
    const invoiceId = await createDraftInvoice(db, organizationId, clientId);

    await db
      .update(invoices)
      .set({ issueOn: new Date("2026-02-01") })
      .where(eq(invoices.id, invoiceId));

    const [row] = await db.select().from(invoices).where(eq(invoices.id, invoiceId));

    expect(row?.issueOn).toEqual(new Date("2026-02-01"));
  });

  test("rejects an invoice with another organization than its client", async () => {
    const error = await createDraftInvoice(db, organizationId, otherClientId).catch(
      (e: unknown) => e,
    );

    expect(causeMessage(error)).toContain("organization_id must match the parent billing.clients");
    expect(
      await db.select().from(invoices).where(eq(invoices.organizationId, organizationId)),
    ).toEqual([]);
  });
});
