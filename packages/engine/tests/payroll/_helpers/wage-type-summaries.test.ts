import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { asc, desc } from "drizzle-orm";
import {
  AccountType,
  DbSchema,
  SystemWageTypePurpose,
  WageRecurrence,
  WageTypeContribution,
  WageTypeKind,
} from "@usenullish/nullish-schema/db";
import { assertNonNullish, type Nullable } from "@usenullish/nullish-common";
import {
  countWageTypeSummaries,
  listWageTypeSummaries,
} from "../../../src/payroll/_helpers/wage-type-summaries";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  createOrganization,
  leafAccountId,
  resetDb,
  seedUsers,
  TEST_USER_ID,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("payroll/_helpers/wage-type-summaries", () => {
  const wageTypes = DbSchema.Payroll.WageTypes.WageTypesSchema;
  const wageTypeContributions = DbSchema.Payroll.WageTypes.WageTypeContributionsSchema;

  let organizationId: string;
  let otherOrganizationId: string;

  const insertWageType = async ({
    organizationId,
    code,
    name = null,
    contributions,
  }: {
    organizationId: string;
    code: string;
    name?: Nullable<string>;
    contributions: WageTypeContribution[];
  }): Promise<string> => {
    const accountId = await leafAccountId(db, organizationId, AccountType.EXPENSE);

    const [row] = await db
      .insert(wageTypes)
      .values({ organizationId, code, name, kind: WageTypeKind.EARNING, accountId })
      .returning();
    assertNonNullish(row);

    for (const contribution of contributions) {
      await db
        .insert(wageTypeContributions)
        .values({ organizationId, wageTypeId: row.id, contribution });
    }

    return row.id;
  };

  const list = ({
    organizationId: id = organizationId,
    direction = "asc",
    limit = 100,
    offset = 0,
    filters,
  }: {
    organizationId?: string;
    direction?: "asc" | "desc";
    limit?: number;
    offset?: number;
    filters?: Parameters<typeof listWageTypeSummaries>[0]["filters"];
  } = {}) =>
    db.transaction((tx) =>
      listWageTypeSummaries({
        tx,
        organizationId: id,
        filters,
        orderBy: [direction === "asc" ? asc(wageTypes.code) : desc(wageTypes.code)],
        pagination: { limit, offset },
      }),
    );

  const codes = (summaries: Awaited<ReturnType<typeof listWageTypeSummaries>>): string[] =>
    summaries.map(({ wageType: { code } }) => code);

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    organizationId = await createOrganization(db, TEST_USER_ID);
    otherOrganizationId = await createOrganization(db, TEST_USER_ID);

    await insertWageType({
      organizationId,
      code: "9001",
      contributions: [WageTypeContribution.ACCIDENT_INSURANCE],
    });
    await insertWageType({
      organizationId: otherOrganizationId,
      code: "9001",
      contributions: [
        WageTypeContribution.SOCIAL_SECURITY,
        WageTypeContribution.SICKNESS_INSURANCE,
      ],
    });
    await insertWageType({ organizationId, code: "9002", contributions: [] });
    await insertWageType({
      organizationId,
      code: "9003",
      name: "Special Bonus Plan",
      contributions: [],
    });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("listWageTypeSummaries", () => {
    test("returns each wage type of the organization once", async () => {
      const result = await list();

      expect(codes(result)).toEqual([...new Set(codes(result))]);
      expect(codes(result)).toContain("9001");
      expect(result.every(({ wageType }) => wageType.organizationId === organizationId)).toBeTrue();
    });

    test("returns the contributions of the wage type, not those of another organization", async () => {
      const result = await list();

      const summary = result.find(({ wageType: { code } }) => code === "9001");

      expect(summary?.contributions).toEqual([WageTypeContribution.ACCIDENT_INSURANCE]);
    });

    test("returns no contributions for a wage type without any", async () => {
      const result = await list();

      const summary = result.find(({ wageType: { code } }) => code === "9002");

      expect(summary?.contributions).toEqual([]);
    });

    test("returns the recurrences of the wage type, sorted from every month to one time", async () => {
      const result = await list();

      const recurrences = new Map(
        result.map(({ wageType: { code }, recurrences }) => [code, recurrences]),
      );

      expect(recurrences.get("1000")).toEqual([WageRecurrence.MONTHLY]);
      expect(recurrences.get("1200")).toEqual([WageRecurrence.YEARLY, WageRecurrence.ONE_TIME]);
      expect(recurrences.get("1500")).toEqual([WageRecurrence.MONTHLY, WageRecurrence.YEARLY]);
      expect(recurrences.get("1210")).toEqual([WageRecurrence.ONE_TIME]);
    });

    test("returns the system purpose of a system wage type and null otherwise", async () => {
      const result = await list();

      const purposes = new Map(
        result.map(({ wageType: { code }, systemPurpose }) => [code, systemPurpose]),
      );

      expect(purposes.get("5012")).toBe(SystemWageTypePurpose.UNEMPLOYMENT_INSURANCE_CONTRIBUTION);
      expect(purposes.get("9001")).toBeNull();
    });

    test("orders by the given column of the wage type", async () => {
      const ascending = await list();
      const descending = await list({ direction: "desc" });

      expect(codes(descending)).toEqual(codes(ascending).toReversed());
    });

    test("applies the limit and the offset, with the contributions of the page", async () => {
      const result = await list({ limit: 1, offset: 0 });

      expect(codes(result)).toEqual(["1000"]);
      expect(result[0]?.contributions).toHaveLength(3);
    });

    test("filters by kind", async () => {
      const result = await list({ filters: { kind: WageTypeKind.DEDUCTION } });

      expect(result).not.toHaveLength(0);
      expect(result.every(({ wageType: { kind } }) => kind === WageTypeKind.DEDUCTION)).toBeTrue();
      expect(codes(result)).not.toContain("1000");
    });

    test("searches the code", async () => {
      const result = await list({ filters: { search: "9002" } });

      expect(codes(result)).toEqual(["9002"]);
    });

    test("searches the name, case insensitive", async () => {
      const result = await list({ filters: { search: "bonus p" } });

      expect(codes(result)).toEqual(["9003"]);
    });

    test("combines the filters", async () => {
      const result = await list({ filters: { kind: WageTypeKind.DEDUCTION, search: "900" } });

      expect(result).toEqual([]);
    });

    test("returns an empty list past the last page", async () => {
      const result = await list({ limit: 10, offset: 1000 });

      expect(result).toEqual([]);
    });
  });

  describe("countWageTypeSummaries", () => {
    test("counts each wage type of the organization once", async () => {
      const total = await db.transaction((tx) =>
        countWageTypeSummaries({ tx, organizationId, filters: undefined }),
      );

      expect(total).toBe((await list()).length);
    });

    test("counts the wage types matching the filters", async () => {
      const total = await db.transaction((tx) =>
        countWageTypeSummaries({
          tx,
          organizationId,
          filters: { kind: WageTypeKind.EARNING, search: "9001" },
        }),
      );

      expect(total).toBe(1);
    });
  });
});
