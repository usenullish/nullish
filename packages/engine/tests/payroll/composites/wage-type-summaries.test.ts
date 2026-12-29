import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import {
  SystemWageTypePurpose,
  WageTypeContribution,
  WageTypeKind,
} from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import { DbCollectionWageTypeSummaries } from "../../../src/payroll/composites/wage-type-summaries";
import {
  createOrganization,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const SEEDED_CODES = [
  "1000",
  "1001",
  "1005",
  "1010",
  "1015",
  "1018",
  "1020",
  "1030",
  "1031",
  "1033",
  "1050",
  "1055",
  "1060",
  "1061",
  "1065",
  "1070",
  "1071",
  "1073",
  "1075",
  "1076",
  "1160",
  "1161",
  "1166",
  "1200",
  "1201",
  "1203",
  "1204",
  "1205",
  "1210",
  "1211",
  "1218",
  "1230",
  "1231",
  "1300",
  "1301",
  "1302",
  "1400",
  "1401",
  "1500",
  "1501",
  "1503",
  "1510",
  "1900",
  "1901",
  "1902",
  "1910",
  "1955",
  "1960",
  "1961",
  "1962",
  "1971",
  "1972",
  "1973",
  "1974",
  "1975",
  "1976",
  "1977",
  "1978",
  "1979",
  "1980",
  "2000",
  "2001",
  "2002",
  "2030",
  "2035",
  "2050",
  "3000",
  "3010",
  "3034",
  "3035",
  "5010",
  "5012",
  "5020",
  "5040",
  "5050",
  "5052",
  "5060",
  "5150",
  "5200",
  "5210",
  "5212",
  "5214",
  "6000",
  "6001",
  "6002",
  "6010",
  "6030",
  "6040",
  "6050",
  "6070",
];

describe("DbCollectionWageTypeSummaries", () => {
  let organizationId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    organizationId = await createOrganization(db, TEST_USER_ID);
    await createOrganization(db, TEST_USER_ID);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  const list = ({
    userId = TEST_USER_ID,
    field = "code",
    direction = "asc",
    limit = 100,
    offset = 0,
    filters,
  }: {
    userId?: string;
    field?: string;
    direction?: "asc" | "desc";
    limit?: number;
    offset?: number;
    filters?: { kind?: WageTypeKind; search?: string };
  } = {}) =>
    DbCollectionWageTypeSummaries.create({ db, userId, foreignKeyId: organizationId }).list({
      pagination: { limit, offset },
      sort: { field, direction },
      filters,
    });

  test("lists the wage types of the organization only", async () => {
    const result = await list();

    if (result.status === "error") {
      throw result.err;
    }

    expect(result.result.data.map(({ wageType: { code } }) => code)).toEqual(SEEDED_CODES);
    expect(
      result.result.data.every(({ wageType }) => wageType.organizationId === organizationId),
    ).toBeTrue();
  });

  test("returns the contributions of each wage type, empty when it has none", async () => {
    const result = await list();

    if (result.status === "error") {
      throw result.err;
    }

    const byCode = new Map(result.result.data.map((summary) => [summary.wageType.code, summary]));

    expect(byCode.get("1000")?.contributions.toSorted()).toEqual(
      [
        WageTypeContribution.ACCIDENT_INSURANCE,
        WageTypeContribution.SICKNESS_INSURANCE,
        WageTypeContribution.SOCIAL_SECURITY,
      ].toSorted(),
    );
    expect(byCode.get("6000")?.contributions).toEqual([]);
  });

  test("returns the system purpose of a system wage type, null otherwise", async () => {
    const result = await list();

    if (result.status === "error") {
      throw result.err;
    }

    const byCode = new Map(result.result.data.map((summary) => [summary.wageType.code, summary]));

    expect(byCode.get("5010")?.systemPurpose).toBe(
      SystemWageTypePurpose.SOCIAL_SECURITY_CONTRIBUTION,
    );
    expect(byCode.get("5050")?.systemPurpose).toBe(
      SystemWageTypePurpose.OCCUPATIONAL_PENSION_CONTRIBUTION,
    );
    expect(byCode.get("1000")?.systemPurpose).toBeNull();
    expect(byCode.get("5060")?.systemPurpose).toBeNull();
  });

  test("parses the wage type fields", async () => {
    const result = await list();

    if (result.status === "error") {
      throw result.err;
    }

    const salary = result.result.data.find(({ wageType: { code } }) => code === "1000");

    expect(salary?.wageType.kind).toBe(WageTypeKind.EARNING);
    expect(salary?.wageType.inGrossSalary).toBeTrue();
    expect(salary?.wageType.name).toBeNull();
    expect(salary?.wageType.createdAt).toBeInstanceOf(Date);
  });

  test("sorts by a field of the wage type", async () => {
    const result = await list({ direction: "desc" });

    if (result.status === "error") {
      throw result.err;
    }

    expect(result.result.data.map(({ wageType: { code } }) => code)).toEqual(
      SEEDED_CODES.toReversed(),
    );
  });

  test("paginates", async () => {
    const result = await list({ limit: 2, offset: 1 });

    if (result.status === "error") {
      throw result.err;
    }

    expect(result.result.data.map(({ wageType: { code } }) => code)).toEqual(["1001", "1005"]);
    expect(result.result.data[0]?.contributions).toHaveLength(3);
  });

  test("filters by kind", async () => {
    const result = await list({ filters: { kind: WageTypeKind.DEDUCTION } });

    if (result.status === "error") {
      throw result.err;
    }

    const codes = result.result.data.map(({ wageType: { code } }) => code);

    expect(codes).toContain("5010");
    expect(codes).not.toContain("1000");
    expect(
      result.result.data.every(({ wageType: { kind } }) => kind === WageTypeKind.DEDUCTION),
    ).toBeTrue();
  });

  test("searches the code", async () => {
    const result = await list({ filters: { search: "1005" } });

    if (result.status === "error") {
      throw result.err;
    }

    expect(result.result.data.map(({ wageType: { code } }) => code)).toEqual(["1005"]);
  });

  describe("count", () => {
    const listWithCount = (filters?: { kind?: WageTypeKind; search?: string }) =>
      DbCollectionWageTypeSummaries.create({
        db,
        userId: TEST_USER_ID,
        foreignKeyId: organizationId,
      }).list({
        pagination: { limit: 1, offset: 0 },
        sort: { field: "code", direction: "asc" },
        filters,
        count: { mode: "exact" },
      });

    test("returns the total of the wage types beyond the page", async () => {
      const result = await listWithCount();

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result.data).toHaveLength(1);
      expect(result.result.pagination).toEqual({ total: SEEDED_CODES.length });
    });

    test("counts only the wage types matching the filters", async () => {
      const result = await listWithCount({ search: "1005" });

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result.pagination).toEqual({ total: 1 });
    });
  });

  test("returns an error Result for a field that is not a column of the wage type", async () => {
    const result = await list({ field: "purpose" });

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
