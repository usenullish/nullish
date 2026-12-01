import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import type { Nullable } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  billingSettings,
  causeMessage,
  createOrganization,
  createVatRate,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("check_billing_settings_vat_rate", () => {
  let organizationId: string;
  let vatRateId: string;

  const setVatRate = (vatRateId: Nullable<string>) =>
    db
      .update(billingSettings)
      .set({ vatRateId })
      .where(eq(billingSettings.organizationId, organizationId))
      .returning();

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
    vatRateId = await createVatRate(db, organizationId);
  });

  test("accepts a VAT rate of the organization", async () => {
    const [row] = await setVatRate(vatRateId);

    expect(row?.vatRateId).toBe(vatRateId);
  });

  test("rejects a VAT rate of another organization", async () => {
    const otherOrganizationId = await createOrganization(db);
    const otherVatRateId = await createVatRate(db, otherOrganizationId);

    const error = await setVatRate(otherVatRateId).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain(
      "does not belong to the organization of billing settings",
    );
  });

  test("allows clearing the VAT rate", async () => {
    await setVatRate(vatRateId);

    const [row] = await setVatRate(null);

    expect(row?.vatRateId).toBeNull();
  });
});
