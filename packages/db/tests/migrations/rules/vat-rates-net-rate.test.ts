import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { drizzle } from "drizzle-orm/bun-sql";
import { VatType } from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  causeMessage,
  createOrganization,
  createVatRate,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("net_rate_required_for_net_rate_tax", () => {
  let organizationId: string;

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
  });

  test("accepts a net rate tax with its net rate", async () => {
    const vatRateId = await createVatRate(db, organizationId, {
      type: VatType.NET_RATE_TAX,
      rate: 8.1,
      netRate: 6.2,
    });

    expect(vatRateId).toBeDefined();
  });

  test("rejects a net rate tax without a net rate", async () => {
    const error = await createVatRate(db, organizationId, {
      type: VatType.NET_RATE_TAX,
      rate: 8.1,
    }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("net_rate_required_for_net_rate_tax");
  });

  test("rejects a rate of another type with a net rate", async () => {
    const error = await createVatRate(db, organizationId, { netRate: 6.2 }).catch(
      (e: unknown) => e,
    );

    expect(causeMessage(error)).toContain("net_rate_required_for_net_rate_tax");
  });
});
