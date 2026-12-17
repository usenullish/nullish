import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  LegalForm,
  SalaryCertificateBox,
  WageTypeContribution,
  WageTypeKind,
  SystemWageTypePurpose,
} from "@usenullish/nullish-schema/db";
import {
  accountByCode,
  contributionsOf,
  createOrganization,
  resetDb,
  seedUsers,
  systemWageTypes,
  wageTypeByCode,
  wageTypes,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("seed_wage_types_for_organization", () => {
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

  test("seeds the wage types of the template", async () => {
    const rows = await db
      .select({ code: wageTypes.code })
      .from(wageTypes)
      .where(eq(wageTypes.organizationId, organizationId));

    expect(rows.map(({ code }) => code).toSorted()).toEqual([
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
    ]);
  });

  test("books a wage type on the account of the organization with the code of the template", async () => {
    const wageType = await wageTypeByCode(db, organizationId, "1000");
    const account = await accountByCode(db, organizationId, "5000");

    expect(wageType.accountId).toBe(account.id);
  });

  test("copies how the monthly salary counts", async () => {
    const wageType = await wageTypeByCode(db, organizationId, "1000");

    expect(wageType.kind).toBe(WageTypeKind.EARNING);
    expect(wageType.inGrossSalary).toBeTrue();
    expect(await contributionsOf(db, wageType.id)).toEqual([
      WageTypeContribution.ACCIDENT_INSURANCE,
      WageTypeContribution.SICKNESS_INSURANCE,
      WageTypeContribution.SOCIAL_SECURITY,
    ]);
    expect(wageType.salaryCertificateBox).toBe(SalaryCertificateBox.BOX_1);
    expect(wageType.name).toBeNull();
  });

  test("seeds the child allowance outside of the social security", async () => {
    const wageType = await wageTypeByCode(db, organizationId, "3000");
    const account = await accountByCode(db, organizationId, "5700");

    expect(wageType.inGrossSalary).toBeTrue();
    expect(await contributionsOf(db, wageType.id)).toEqual([]);
    expect(wageType.accountId).toBe(account.id);
  });

  test("seeds the contributions the payroll calculates as system wage types", async () => {
    const rows = await db
      .select({ purpose: systemWageTypes.purpose, code: wageTypes.code })
      .from(systemWageTypes)
      .innerJoin(wageTypes, eq(wageTypes.id, systemWageTypes.wageTypeId))
      .where(eq(systemWageTypes.organizationId, organizationId));

    expect(rows.toSorted((a, b) => a.code.localeCompare(b.code))).toEqual([
      { purpose: SystemWageTypePurpose.SOCIAL_SECURITY_CONTRIBUTION, code: "5010" },
      { purpose: SystemWageTypePurpose.UNEMPLOYMENT_INSURANCE_CONTRIBUTION, code: "5012" },
      { purpose: SystemWageTypePurpose.ACCIDENT_INSURANCE_CONTRIBUTION, code: "5020" },
      { purpose: SystemWageTypePurpose.SICKNESS_INSURANCE_CONTRIBUTION, code: "5040" },
      { purpose: SystemWageTypePurpose.OCCUPATIONAL_PENSION_CONTRIBUTION, code: "5050" },
    ]);
  });

  test("seeds the social security contribution as a deduction in box 9", async () => {
    const wageType = await wageTypeByCode(db, organizationId, "5010");

    expect(wageType.kind).toBe(WageTypeKind.DEDUCTION);
    expect(wageType.salaryCertificateBox).toBe(SalaryCertificateBox.BOX_9);
  });

  test("seeds the wage types of a sole proprietorship", async () => {
    const soleProprietorshipId = await createOrganization(db, {
      legalForm: LegalForm.SOLE_PROPRIETORSHIP,
    });

    const rows = await db
      .select({ code: wageTypes.code })
      .from(wageTypes)
      .where(eq(wageTypes.organizationId, soleProprietorshipId));

    expect(rows).toHaveLength(90);
  });
});
