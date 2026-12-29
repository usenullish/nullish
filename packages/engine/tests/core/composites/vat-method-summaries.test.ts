import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { DbSchema, VatPaymentMethod, VatRemunerationMethod } from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import { DbCollectionVatMethodSummaries } from "../../../src/core/composites/vat-method-summaries";
import {
  createOrganization,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../_test-utils";

const vatSettings = DbSchema.Core.Vat.VatSettingsSchema;
const vatMethods = DbSchema.Core.Vat.VatMethodsSchema;
const periods = DbSchema.Ledger.Periods.PeriodsSchema;

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("DbCollectionVatMethodSummaries", () => {
  let organizationId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    organizationId = await createOrganization(db, TEST_USER_ID);

    await db.insert(vatSettings).values({ organizationId, vatNumber: "CHE-123.456.789 MWST" });

    const rows = await db
      .insert(periods)
      .values(
        [2025, 2023, 2024].map((year) => ({
          organizationId,
          startOn: new Date(`${year}-01-01`),
          endOn: new Date(`${year}-12-31`),
        })),
      )
      .returning();

    await db.insert(vatMethods).values(
      rows.map(({ id }) => ({
        organizationId,
        periodId: id,
        remunerationMethod: VatRemunerationMethod.AGREED,
        paymentMethod: VatPaymentMethod.NET_RATE,
      })),
    );
  });

  afterAll(async () => {
    await resetDb(db);
  });

  const list = ({
    userId = TEST_USER_ID,
    field = "startOn",
    direction = "desc",
    limit = 10,
    offset = 0,
  }: {
    userId?: string;
    field?: string;
    direction?: "asc" | "desc";
    limit?: number;
    offset?: number;
  } = {}) =>
    DbCollectionVatMethodSummaries.create({ db, userId, foreignKeyId: organizationId }).list({
      pagination: { limit, offset },
      sort: { field, direction },
    });

  test("lists the VAT methods with their period", async () => {
    const result = await list();

    if (result.status === "error") {
      throw result.err;
    }

    expect(result.result.data).toHaveLength(3);

    for (const { vatMethod, period } of result.result.data) {
      expect(period.id).toBe(vatMethod.periodId);
    }
  });

  test("sorts by the start of the period, newest first", async () => {
    const result = await list();

    if (result.status === "error") {
      throw result.err;
    }

    expect(result.result.data.map(({ period }) => period.startOn.getUTCFullYear())).toEqual([
      2025, 2024, 2023,
    ]);
  });

  test("sorts by the start of the period, oldest first", async () => {
    const result = await list({ direction: "asc" });

    if (result.status === "error") {
      throw result.err;
    }

    expect(result.result.data.map(({ period }) => period.startOn.getUTCFullYear())).toEqual([
      2023, 2024, 2025,
    ]);
  });

  test("paginates", async () => {
    const result = await list({ limit: 1, offset: 1 });

    if (result.status === "error") {
      throw result.err;
    }

    expect(result.result.data.map(({ period }) => period.startOn.getUTCFullYear())).toEqual([2024]);
  });

  test("returns the total of the VAT methods beyond the page", async () => {
    const result = await DbCollectionVatMethodSummaries.create({
      db,
      userId: TEST_USER_ID,
      foreignKeyId: organizationId,
    }).list({
      pagination: { limit: 1, offset: 0 },
      sort: { field: "startOn", direction: "desc" },
      count: { mode: "exact" },
    });

    if (result.status === "error") {
      throw result.err;
    }

    expect(result.result.data).toHaveLength(1);
    expect(result.result.pagination).toEqual({ total: 3 });
  });

  test("returns an error Result for a field that is not a column of the period", async () => {
    const result = await list({ field: "paymentMethod" });

    expect(result.status).toBe("error");
  });

  test("lists nothing to a user outside the organization", async () => {
    const result = await list({ userId: TEST_OTHER_USER_ID });

    if (result.status === "error") {
      throw result.err;
    }

    expect(result.result.data).toEqual([]);
  });
});
