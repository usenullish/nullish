import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { sql } from "drizzle-orm";
import { assertNonNullish, type Nullable } from "@usenullish/nullish-common";
import type { Tx } from "@usenullish/nullish-db";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  CivilStatus,
  DbSchema,
  EmploymentAggregateContribution,
  LegalSex,
} from "@usenullish/nullish-schema/db";
import { DeclarationInsurance } from "@usenullish/nullish-schema/reports";
import {
  listInsuranceDeclarationLines,
  totalInsuranceDeclaration,
} from "../../../src/payroll/_helpers/insurance-declaration";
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

const asUser = <T>({
  userId = TEST_USER_ID,
  fn,
}: {
  userId?: string;
  fn: (tx: Tx) => Promise<T>;
}): Promise<T> =>
  db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
    await tx.execute(sql`SELECT auth.set_current_user_id(${userId})`);
    return await fn(tx);
  });

describe("payroll/_helpers/insurance-declaration", () => {
  let organizationId: string;

  const employ = async ({
    lastName = "Muster",
    firstName = "Anne",
    bornOn = "1990-01-01",
    legalSex = LegalSex.FEMALE,
    socialInsuranceNumber = null,
    startOn = "2020-01-01",
    endOn = null,
  }: {
    lastName?: string;
    firstName?: string;
    bornOn?: string;
    legalSex?: LegalSex;
    socialInsuranceNumber?: Nullable<string>;
    startOn?: string;
    endOn?: Nullable<string>;
  } = {}): Promise<string> => {
    const [employee] = await db
      .insert(employees)
      .values({
        organizationId,
        lastName,
        firstName,
        legalSex,
        socialInsuranceNumber,
        bornOn: new Date(bornOn),
        nationality: "CH",
        civilStatus: CivilStatus.SINGLE,
        postalCode: "3000",
        city: "Bern",
        country: "CH",
        language: "de",
      })
      .returning();
    assertNonNullish(employee);

    return await insertEmployment({
      db,
      organizationId,
      employeeId: employee.id,
      startOn: new Date(startOn),
      endOn: endOn === null ? null : new Date(endOn),
      workingScheduleId: await workingScheduleIdOf(db, organizationId),
    });
  };

  const addAggregate = async ({
    employmentId,
    contribution = EmploymentAggregateContribution.OCCUPATIONAL_ACCIDENT_INSURANCE,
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

  const list = ({
    userId,
    ...args
  }: Partial<Omit<Parameters<typeof listInsuranceDeclarationLines>[0], "tx">> & {
    userId?: string;
  } = {}) =>
    asUser({
      userId,
      fn: (tx) =>
        listInsuranceDeclarationLines({
          tx,
          organizationId,
          year: YEAR,
          insurance: DeclarationInsurance.ACCIDENT_INSURANCE,
          pagination: { limit: 100, offset: 0 },
          sort: { field: "lastName", direction: "asc" },
          ...args,
        }),
    });

  const total = ({
    userId,
    ...args
  }: Partial<Omit<Parameters<typeof totalInsuranceDeclaration>[0], "tx">> & {
    userId?: string;
  } = {}) =>
    asUser({
      userId,
      fn: (tx) =>
        totalInsuranceDeclaration({
          tx,
          organizationId,
          year: YEAR,
          insurance: DeclarationInsurance.ACCIDENT_INSURANCE,
          ...args,
        }),
    });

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

  const addEveryContribution = async (employmentId: string) => {
    for (const contribution of Object.values(EmploymentAggregateContribution)) {
      await addAggregate({ employmentId, contribution, base: 100n });
    }
  };

  const CONTRIBUTIONS = [
    {
      insurance: DeclarationInsurance.ACCIDENT_INSURANCE,
      contributions: [
        EmploymentAggregateContribution.OCCUPATIONAL_ACCIDENT_INSURANCE,
        EmploymentAggregateContribution.NON_OCCUPATIONAL_ACCIDENT_INSURANCE,
      ],
    },
    {
      insurance: DeclarationInsurance.SUPPLEMENTARY_ACCIDENT_INSURANCE,
      contributions: [EmploymentAggregateContribution.SUPPLEMENTARY_ACCIDENT_INSURANCE],
    },
    {
      insurance: DeclarationInsurance.SICKNESS_INSURANCE,
      contributions: [EmploymentAggregateContribution.SICKNESS_INSURANCE],
    },
  ];

  describe("listInsuranceDeclarationLines", () => {
    test.each(CONTRIBUTIONS)(
      "returns the contributions of $insurance",
      async ({ insurance, contributions }) => {
        await addEveryContribution(await employ());

        const lines = await list({ insurance });

        expect(lines.map(({ contribution }) => `${contribution}`)).toEqual(contributions);
      },
    );

    test("adds up the salaries before and after the retirement", async () => {
      const employmentId = await employ();
      await addAggregate({ employmentId, base: 100n });
      await addAggregate({ employmentId, base: 200n, afterRetirement: true });

      expect(await list()).toMatchObject([{ employmentId, base: 300n }]);
    });

    test("returns the codes of a contribution apart", async () => {
      const employmentId = await employ();
      await addAggregate({ employmentId, code: "A2", base: 200n });
      await addAggregate({ employmentId, code: "A1", base: 100n });

      expect(await list()).toMatchObject([
        { code: "A1", base: 100n },
        { code: "A2", base: 200n },
      ]);
    });

    test("leaves out a salary of zero", async () => {
      await addAggregate({ employmentId: await employ(), base: 0n });

      expect(await list()).toEqual([]);
    });

    test("returns the days of the employment within the year", async () => {
      await addAggregate({
        employmentId: await employ({ startOn: "2026-03-15", endOn: "2026-09-30" }),
        base: 100n,
      });

      expect(await list()).toMatchObject([
        { startOn: new Date("2026-03-15"), endOn: new Date("2026-09-30") },
      ]);
    });

    test("sorts each field in both directions", async () => {
      const people = [
        {
          lastName: "Aebi",
          firstName: "Zoe",
          bornOn: "1992-01-01",
          socialInsuranceNumber: "756.1234.5678.97",
          base: 200n,
        },
        {
          lastName: "Keller",
          firstName: "Anne",
          bornOn: "1991-01-01",
          socialInsuranceNumber: "756.9217.0769.85",
          base: 100n,
        },
      ];

      for (const { base, ...person } of people) {
        await addAggregate({ employmentId: await employ(person), base });
      }

      const listNames = async (sort: Parameters<typeof listInsuranceDeclarationLines>[0]["sort"]) =>
        (await list({ sort })).map(({ employee: { lastName } }) => lastName);

      const firstAscending = {
        lastName: "Aebi",
        firstName: "Keller",
        bornOn: "Keller",
        socialInsuranceNumber: "Aebi",
        base: "Keller",
      } as const;

      for (const field of [
        "lastName",
        "firstName",
        "bornOn",
        "socialInsuranceNumber",
        "base",
      ] as const) {
        const ascending = await listNames({ field, direction: "asc" });

        expect(ascending[0]).toBe(firstAscending[field]);
        expect(await listNames({ field, direction: "desc" })).toEqual(ascending.toReversed());
      }
    });

    test("sorts by name the employees with the same value", async () => {
      for (const lastName of ["Zimmer", "Aebi", "Muster"]) {
        await addAggregate({ employmentId: await employ({ lastName }), base: 100n });
      }

      const lines = await list({ sort: { field: "base", direction: "desc" } });

      expect(lines.map(({ employee: { lastName } }) => lastName)).toEqual([
        "Aebi",
        "Muster",
        "Zimmer",
      ]);
    });

    test("returns the lines of the page", async () => {
      for (const lastName of ["Aebi", "Muster", "Zimmer"]) {
        await addAggregate({ employmentId: await employ({ lastName }), base: 100n });
      }

      const lines = await list({ pagination: { limit: 1, offset: 1 } });

      expect(lines.map(({ employee: { lastName } }) => lastName)).toEqual(["Muster"]);
    });

    test("ignores the other years and organizations", async () => {
      await addAggregate({ employmentId: await employ(), base: 100n, year: 2025 });

      expect(await list()).toEqual([]);

      await addAggregate({ employmentId: await employ(), base: 200n });

      organizationId = await createOrganization(db, TEST_USER_ID);

      expect(await list()).toEqual([]);
    });

    test("returns nothing to a user who is not a member", async () => {
      await addAggregate({ employmentId: await employ(), base: 100n });

      expect(await list({ userId: TEST_OTHER_USER_ID })).toEqual([]);
    });
  });

  describe("totalInsuranceDeclaration", () => {
    test("returns nothing without salaries", async () => {
      expect(await total()).toEqual([]);
    });

    test.each(CONTRIBUTIONS)(
      "returns the contributions of $insurance",
      async ({ insurance, contributions }) => {
        await addEveryContribution(await employ());

        const totals = await total({ insurance });

        expect(totals.map(({ contribution }) => `${contribution}`)).toEqual(contributions);
      },
    );

    test("returns a total per code and legal sex", async () => {
      const people = [
        { legalSex: LegalSex.FEMALE, code: "A1", base: 100n },
        { legalSex: LegalSex.FEMALE, code: "A1", base: 200n },
        { legalSex: LegalSex.MALE, code: "A1", base: 400n },
        { legalSex: LegalSex.MALE, code: "A2", base: 800n },
      ];

      for (const { legalSex, code, base } of people) {
        await addAggregate({ employmentId: await employ({ legalSex }), code, base });
      }

      expect(await total()).toMatchObject([
        { code: "A1", legalSex: LegalSex.FEMALE, employeesCount: 2, base: 300n },
        { code: "A1", legalSex: LegalSex.MALE, employeesCount: 1, base: 400n },
        { code: "A2", legalSex: LegalSex.MALE, employeesCount: 1, base: 800n },
      ]);
    });

    test("does not count an employee with a salary of zero", async () => {
      await addAggregate({ employmentId: await employ(), base: 100n });
      await addAggregate({ employmentId: await employ(), base: 0n });

      expect(await total()).toMatchObject([{ employeesCount: 1, base: 100n }]);
    });

    test("counts an employee who retires during the year once", async () => {
      const employmentId = await employ();
      await addAggregate({ employmentId, base: 100n });
      await addAggregate({ employmentId, base: 200n, afterRetirement: true });

      expect(await total()).toMatchObject([{ employeesCount: 1, base: 300n }]);
    });

    test("ignores the other years and organizations", async () => {
      await addAggregate({ employmentId: await employ(), base: 100n, year: 2025 });

      expect(await total()).toEqual([]);

      await addAggregate({ employmentId: await employ(), base: 200n });

      organizationId = await createOrganization(db, TEST_USER_ID);

      expect(await total()).toEqual([]);
    });

    test("returns nothing to a user who is not a member", async () => {
      await addAggregate({ employmentId: await employ(), base: 100n });

      expect(await total({ userId: TEST_OTHER_USER_ID })).toEqual([]);
    });
  });
});
