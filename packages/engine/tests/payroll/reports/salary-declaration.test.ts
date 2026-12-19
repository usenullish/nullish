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
import { SalaryDeclarationReport } from "../../../src/payroll/reports/salary-declaration";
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
const ZERO = {
  socialSecurity: 0n,
  unemploymentInsurance: 0n,
  unemploymentInsuranceAboveMax: 0n,
  familyAllowance: 0n,
};

describe("payroll/reports/salary-declaration", () => {
  let organizationId: string;

  const createEmployee = async ({
    lastName = "Muster",
    firstName = "Anne",
    bornOn = "1990-01-01",
    socialInsuranceNumber = null,
  }: {
    lastName?: string;
    firstName?: string;
    bornOn?: string;
    socialInsuranceNumber?: Nullable<string>;
  } = {}): Promise<string> => {
    const [row] = await db
      .insert(employees)
      .values({
        organizationId,
        lastName,
        firstName,
        socialInsuranceNumber,
        legalSex: LegalSex.MALE,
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
    contribution = EmploymentAggregateContribution.SOCIAL_SECURITY,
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
    userId = TEST_USER_ID,
    pagination = { limit: 100, offset: 0 },
    sort = { field: "lastName", direction: "asc" },
  }: Partial<Parameters<SalaryDeclarationReport["list"]>[0]> & { userId?: string } = {}) => {
    const result = await SalaryDeclarationReport.create({ db, userId, organizationId }).list({
      year,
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

  test("returns no lines and zero totals for a year without salaries", async () => {
    expect(await get()).toEqual({ lines: [], totals: ZERO });
  });

  describe("lines", () => {
    test("returns the employee, the whole year and the salary of an employment", async () => {
      const employeeId = await createEmployee({ socialInsuranceNumber: "756.1234.5678.97" });
      const employmentId = await employ({ employeeId });
      await addAggregate({ employmentId, base: 8400000n });

      const { lines } = await get();

      expect(lines).toEqual([
        {
          employmentId,
          employee: {
            id: employeeId,
            socialInsuranceNumber: "756.1234.5678.97",
            lastName: "Muster",
            firstName: "Anne",
            bornOn: new Date("1990-01-01"),
          },
          startOn: new Date("2026-01-01"),
          endOn: new Date("2026-12-31"),
          afterRetirement: false,
          base: 8400000n,
        },
      ]);
    });

    test("starts and ends with the employment within the year", async () => {
      const employmentId = await employ({
        employeeId: await createEmployee(),
        startOn: "2026-03-15",
        endOn: "2026-09-30",
      });
      await addAggregate({ employmentId, base: 4200000n });

      expect((await get()).lines).toMatchObject([
        { startOn: new Date("2026-03-15"), endOn: new Date("2026-09-30") },
      ]);
    });

    test("ends with the year for an employment ending later", async () => {
      const employmentId = await employ({
        employeeId: await createEmployee(),
        endOn: "2027-06-30",
      });
      await addAggregate({ employmentId, base: 8400000n });

      expect((await get()).lines).toMatchObject([{ endOn: new Date("2026-12-31") }]);
    });

    test("returns a line per employment of an employee", async () => {
      const employeeId = await createEmployee();
      const second = await employ({ employeeId, startOn: "2026-08-01" });
      const first = await employ({ employeeId, endOn: "2026-03-31" });
      await addAggregate({ employmentId: second, base: 3500000n });
      await addAggregate({ employmentId: first, base: 2100000n });

      expect((await get()).lines).toMatchObject([
        { employmentId: first, base: 2100000n },
        { employmentId: second, base: 3500000n },
      ]);
    });

    test("returns two lines for an employee who retires during the year", async () => {
      const employmentId = await employ({
        employeeId: await createEmployee({ bornOn: "1961-03-15" }),
      });
      await addAggregate({ employmentId, afterRetirement: true, base: 5040000n });
      await addAggregate({ employmentId, base: 2100000n });

      expect((await get()).lines).toMatchObject([
        {
          startOn: new Date("2026-01-01"),
          endOn: new Date("2026-03-31"),
          afterRetirement: false,
          base: 2100000n,
        },
        {
          startOn: new Date("2026-04-01"),
          endOn: new Date("2026-12-31"),
          afterRetirement: true,
          base: 5040000n,
        },
      ]);
    });

    test("returns the whole year for an employee retired earlier", async () => {
      const employmentId = await employ({
        employeeId: await createEmployee({ bornOn: "1955-03-15" }),
      });
      await addAggregate({ employmentId, afterRetirement: true, base: 5040000n });

      expect((await get()).lines).toMatchObject([
        { startOn: new Date("2026-01-01"), endOn: new Date("2026-12-31") },
      ]);
    });

    test("sorts the employees by name", async () => {
      const names = [
        { lastName: "Zimmer", firstName: "Anne" },
        { lastName: "Aebi", firstName: "Paul" },
        { lastName: "Muster", firstName: "Paul" },
        { lastName: "Muster", firstName: "Anne" },
      ];

      for (const name of names) {
        const employmentId = await employ({ employeeId: await createEmployee(name) });
        await addAggregate({ employmentId, base: 100n });
      }

      const { lines } = await get();

      expect(lines.map(({ employee }) => `${employee.lastName} ${employee.firstName}`)).toEqual([
        "Aebi Paul",
        "Muster Anne",
        "Muster Paul",
        "Zimmer Anne",
      ]);
    });

    test("returns no line for an employee without AHV", async () => {
      const employmentId = await employ({ employeeId: await createEmployee() });
      await addAggregate({
        employmentId,
        contribution: EmploymentAggregateContribution.FAMILY_ALLOWANCE,
        base: 100n,
      });

      expect((await get()).lines).toEqual([]);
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

      expect(totals.socialSecurity).toBe(600n);
    });

    test("sorts the lines in the other direction", async () => {
      expect(await listNames({ sort: { field: "lastName", direction: "desc" } })).toEqual(
        names.toReversed(),
      );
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
    test("sums each contribution over the employments", async () => {
      const first = await employ({ employeeId: await createEmployee() });
      const second = await employ({ employeeId: await createEmployee({ lastName: "Keller" }) });

      await addAggregate({ employmentId: first, base: 16000000n });
      await addAggregate({ employmentId: second, base: 8400000n });
      await addAggregate({
        employmentId: first,
        contribution: EmploymentAggregateContribution.UNEMPLOYMENT_INSURANCE,
        base: 14820000n,
      });
      await addAggregate({
        employmentId: second,
        contribution: EmploymentAggregateContribution.UNEMPLOYMENT_INSURANCE,
        base: 8400000n,
      });
      await addAggregate({
        employmentId: first,
        contribution: EmploymentAggregateContribution.FAMILY_ALLOWANCE,
        base: 16000000n,
      });

      expect((await get()).totals).toEqual({
        socialSecurity: 24400000n,
        unemploymentInsurance: 23220000n,
        unemploymentInsuranceAboveMax: 1180000n,
        familyAllowance: 16000000n,
      });
    });

    test("leaves the salary after the retirement out of the ALV above the maximum", async () => {
      const employmentId = await employ({
        employeeId: await createEmployee({ bornOn: "1961-03-15" }),
      });
      await addAggregate({ employmentId, base: 4000000n });
      await addAggregate({ employmentId, afterRetirement: true, base: 12000000n });
      await addAggregate({
        employmentId,
        contribution: EmploymentAggregateContribution.UNEMPLOYMENT_INSURANCE,
        base: 3705000n,
      });

      expect((await get()).totals).toMatchObject({
        socialSecurity: 16000000n,
        unemploymentInsurance: 3705000n,
        unemploymentInsuranceAboveMax: 295000n,
      });
    });

    test("sums the codes of a contribution", async () => {
      const employmentId = await employ({ employeeId: await createEmployee() });
      const contribution = EmploymentAggregateContribution.FAMILY_ALLOWANCE;
      await addAggregate({ employmentId, contribution, code: "BE", base: 100n });
      await addAggregate({ employmentId, contribution, code: "ZH", base: 200n });

      expect((await get()).totals.familyAllowance).toBe(300n);
    });

    test("ignores the other insurances", async () => {
      const employmentId = await employ({ employeeId: await createEmployee() });
      await addAggregate({
        employmentId,
        contribution: EmploymentAggregateContribution.SICKNESS_INSURANCE,
        base: 100n,
      });

      expect(await get()).toEqual({ lines: [], totals: ZERO });
    });
  });

  test("ignores the other years", async () => {
    const employmentId = await employ({ employeeId: await createEmployee() });
    await addAggregate({ employmentId, year: 2025, base: 100n });

    expect(await get()).toEqual({ lines: [], totals: ZERO });
    expect((await get({ year: 2025 })).totals.socialSecurity).toBe(100n);
  });

  test("ignores the other organizations", async () => {
    const employmentId = await employ({ employeeId: await createEmployee() });
    await addAggregate({ employmentId, base: 100n });

    organizationId = await createOrganization(db, TEST_USER_ID);

    expect(await get()).toEqual({ lines: [], totals: ZERO });
  });

  test("returns nothing to a user outside the organization", async () => {
    const employmentId = await employ({ employeeId: await createEmployee() });
    await addAggregate({ employmentId, base: 100n });

    expect(await get({ userId: TEST_OTHER_USER_ID })).toEqual({ lines: [], totals: ZERO });
  });

  test("rejects a year that is not an integer", async () => {
    await expect(get({ year: 2026.5 })).rejects.toThrow();
  });
});
