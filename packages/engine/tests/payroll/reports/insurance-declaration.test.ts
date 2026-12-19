import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish, type Nullable } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  CivilStatus,
  DbSchema,
  EmploymentAggregateContribution,
  LegalSex,
} from "@usenullish/nullish-schema/db";
import { DeclarationInsurance, type Reports } from "@usenullish/nullish-schema/reports";
import { InsuranceDeclarationReport } from "../../../src/payroll/reports/insurance-declaration";
import {
  createOrganization,
  insertEmployment,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  workingScheduleIdOf,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const aggregates = DbSchema.Payroll.EmploymentAggregates.EmploymentAggregatesSchema;

const YEAR = 2026;
const NOTHING = { lines: [], totals: [] };
const {
  OCCUPATIONAL_ACCIDENT_INSURANCE,
  NON_OCCUPATIONAL_ACCIDENT_INSURANCE,
  SUPPLEMENTARY_ACCIDENT_INSURANCE,
  SICKNESS_INSURANCE,
} = EmploymentAggregateContribution;

describe("payroll/reports/insurance-declaration", () => {
  let organizationId: string;

  const createEmployee = async ({
    lastName = "Muster",
    firstName = "Anne",
    bornOn = "1990-01-01",
    legalSex = LegalSex.MALE,
  }: {
    lastName?: string;
    firstName?: string;
    bornOn?: string;
    legalSex?: LegalSex;
  } = {}): Promise<string> => {
    const [row] = await db
      .insert(employees)
      .values({
        organizationId,
        lastName,
        firstName,
        legalSex,
        bornOn: new Date(bornOn),
        nationality: "CH",
        civilStatus: CivilStatus.SINGLE,
        postalCode: "3000",
        city: "Bern",
        country: "CH",
        language: "de",
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const employ = async ({
    employeeId,
    startOn = "2020-01-01",
    endOn,
  }: {
    employeeId: string;
    startOn?: string;
    endOn?: string;
  }): Promise<string> =>
    await insertEmployment({
      db,
      organizationId,
      employeeId,
      startOn: new Date(startOn),
      endOn: endOn === undefined ? null : new Date(endOn),
      workingScheduleId: await workingScheduleIdOf(db, organizationId),
    });

  const addAggregate = async ({
    employmentId,
    contribution = OCCUPATIONAL_ACCIDENT_INSURANCE,
    base,
    year = YEAR,
    afterRetirement = false,
    code = null,
  }: {
    employmentId: string;
    contribution?: (typeof aggregates.$inferInsert)["contribution"];
    base: bigint;
    year?: number;
    afterRetirement?: boolean;
    code?: Nullable<string>;
  }) => {
    await db
      .insert(aggregates)
      .values({ organizationId, employmentId, contribution, base, year, afterRetirement, code });
  };

  const get = async ({
    year = YEAR,
    insurance = DeclarationInsurance.ACCIDENT_INSURANCE,
    userId = TEST_USER_ID,
    pagination = { limit: 100, offset: 0 },
    sort = { field: "lastName", direction: "asc" },
  }: Partial<Parameters<InsuranceDeclarationReport["list"]>[0]> & { userId?: string } = {}) => {
    const result = await InsuranceDeclarationReport.create({ db, userId, organizationId }).list({
      year,
      insurance,
      pagination,
      sort,
    });

    if (result.status === "error") {
      throw result.err;
    }

    return result.result;
  };

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  beforeEach(async () => {
    organizationId = await createOrganization(db, TEST_USER_ID);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  test("returns nothing for a year without insured salaries", async () => {
    expect(await get()).toEqual(NOTHING);
  });

  describe("lines", () => {
    test("returns a line per contribution and code of an employment", async () => {
      const employeeId = await createEmployee();
      const employmentId = await employ({ employeeId, startOn: "2026-03-15" });
      await addAggregate({ employmentId, code: "A1", base: 8400000n });
      await addAggregate({
        employmentId,
        contribution: NON_OCCUPATIONAL_ACCIDENT_INSURANCE,
        code: "A1",
        base: 8000000n,
      });

      const line = {
        employmentId,
        employee: {
          id: employeeId,
          socialInsuranceNumber: null,
          lastName: "Muster",
          firstName: "Anne",
          bornOn: new Date("1990-01-01"),
        },
        startOn: new Date("2026-03-15"),
        endOn: new Date("2026-12-31"),
        code: "A1",
      };

      expect((await get()).lines).toEqual([
        { ...line, contribution: OCCUPATIONAL_ACCIDENT_INSURANCE, base: 8400000n },
        { ...line, contribution: NON_OCCUPATIONAL_ACCIDENT_INSURANCE, base: 8000000n },
      ]);
    });

    test("returns a single line for an employee who retires during the year", async () => {
      const employmentId = await employ({
        employeeId: await createEmployee({ bornOn: "1961-03-15" }),
      });
      await addAggregate({ employmentId, base: 2100000n });
      await addAggregate({ employmentId, afterRetirement: true, base: 5040000n });

      expect((await get()).lines).toMatchObject([
        {
          startOn: new Date("2026-01-01"),
          endOn: new Date("2026-12-31"),
          base: 7140000n,
        },
      ]);
    });

    test("leaves out a salary of zero", async () => {
      const employmentId = await employ({ employeeId: await createEmployee() });
      await addAggregate({ employmentId, base: 0n });

      expect(await get()).toEqual(NOTHING);
    });
  });

  describe("insurance", () => {
    test("returns only the salaries of the insurance", async () => {
      const employmentId = await employ({ employeeId: await createEmployee() });
      await addAggregate({ employmentId, base: 100n });
      await addAggregate({
        employmentId,
        contribution: SUPPLEMENTARY_ACCIDENT_INSURANCE,
        base: 200n,
      });
      await addAggregate({ employmentId, contribution: SICKNESS_INSURANCE, base: 300n });
      await addAggregate({
        employmentId,
        contribution: EmploymentAggregateContribution.SOCIAL_SECURITY,
        base: 400n,
      });

      const listBases = async (insurance: Reports["InsuranceDeclaration"]["Args"]["insurance"]) =>
        (await get({ insurance })).lines.map(({ base }) => base);

      expect(await listBases(DeclarationInsurance.ACCIDENT_INSURANCE)).toEqual([100n]);
      expect(await listBases(DeclarationInsurance.SUPPLEMENTARY_ACCIDENT_INSURANCE)).toEqual([
        200n,
      ]);
      expect(await listBases(DeclarationInsurance.SICKNESS_INSURANCE)).toEqual([300n]);
    });
  });

  describe("pagination and sort", () => {
    const names = ["Aebi", "Muster", "Zimmer"];

    const listNames = async (args: Parameters<typeof get>[0]) =>
      (await get(args)).lines.map(({ employee: { lastName } }) => lastName);

    beforeEach(async () => {
      for (const [index, lastName] of names.entries()) {
        const employmentId = await employ({ employeeId: await createEmployee({ lastName }) });
        await addAggregate({ employmentId, base: BigInt(300 - index * 100) });
      }
    });

    test("returns a page of the lines", async () => {
      expect(await listNames({ pagination: { limit: 2, offset: 0 } })).toEqual(["Aebi", "Muster"]);
      expect(await listNames({ pagination: { limit: 2, offset: 2 } })).toEqual(["Zimmer"]);
    });

    test("sums the whole year whatever the page", async () => {
      const { totals } = await get({ pagination: { limit: 1, offset: 2 } });

      expect(totals).toMatchObject([{ employeesCount: 3, base: 600n }]);
    });

    test("sorts the lines by salary", async () => {
      expect(await listNames({ sort: { field: "base", direction: "asc" } })).toEqual(
        names.toReversed(),
      );
    });

    test("rejects an unknown sort field", async () => {
      await expect(get({ sort: { field: "unknown", direction: "asc" } })).rejects.toThrow();
    });
  });

  describe("totals", () => {
    test("sums the women and the men apart", async () => {
      const employees = [
        { legalSex: LegalSex.FEMALE, base: 100n },
        { legalSex: LegalSex.FEMALE, base: 200n },
        { legalSex: LegalSex.MALE, base: 400n },
      ];

      for (const { legalSex, base } of employees) {
        const employmentId = await employ({ employeeId: await createEmployee({ legalSex }) });
        await addAggregate({ employmentId, base });
      }

      const total = { contribution: OCCUPATIONAL_ACCIDENT_INSURANCE, code: null };

      expect((await get()).totals).toEqual([
        { ...total, legalSex: LegalSex.FEMALE, employeesCount: 2, base: 300n },
        { ...total, legalSex: LegalSex.MALE, employeesCount: 1, base: 400n },
      ]);
    });

    test("sums the codes of a contribution apart", async () => {
      const employmentId = await employ({ employeeId: await createEmployee() });
      const contribution = SUPPLEMENTARY_ACCIDENT_INSURANCE;
      await addAggregate({ employmentId, contribution, code: "10", base: 14820000n });
      await addAggregate({ employmentId, contribution, code: "20", base: 1180000n });

      const { totals } = await get({
        insurance: DeclarationInsurance.SUPPLEMENTARY_ACCIDENT_INSURANCE,
      });

      expect(totals).toMatchObject([
        { contribution, code: "10", base: 14820000n },
        { contribution, code: "20", base: 1180000n },
      ]);
    });

    test("counts an employee with two employments once", async () => {
      const employeeId = await createEmployee();
      const first = await employ({ employeeId, endOn: "2026-03-31" });
      const second = await employ({ employeeId, startOn: "2026-08-01" });
      await addAggregate({ employmentId: first, base: 100n });
      await addAggregate({ employmentId: second, base: 200n });

      const { lines, totals } = await get();

      expect(lines).toHaveLength(2);
      expect(totals).toMatchObject([{ employeesCount: 1, base: 300n }]);
    });
  });

  test("ignores the other years", async () => {
    const employmentId = await employ({ employeeId: await createEmployee() });
    await addAggregate({ employmentId, year: 2025, base: 100n });

    expect(await get()).toEqual(NOTHING);
    expect((await get({ year: 2025 })).totals).toMatchObject([{ base: 100n }]);
  });

  test("ignores the other organizations", async () => {
    const employmentId = await employ({ employeeId: await createEmployee() });
    await addAggregate({ employmentId, base: 100n });

    organizationId = await createOrganization(db, TEST_USER_ID);

    expect(await get()).toEqual(NOTHING);
  });

  test("returns nothing to a user outside the organization", async () => {
    const employmentId = await employ({ employeeId: await createEmployee() });
    await addAggregate({ employmentId, base: 100n });

    expect(await get({ userId: TEST_OTHER_USER_ID })).toEqual(NOTHING);
  });
});
