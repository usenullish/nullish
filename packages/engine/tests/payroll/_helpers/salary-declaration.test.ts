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
import {
  listSalaryDeclarationLines,
  totalSalaryDeclaration,
} from "../../../src/payroll/_helpers/salary-declaration";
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

describe("payroll/_helpers/salary-declaration", () => {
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

  const list = ({
    userId,
    ...args
  }: Partial<Omit<Parameters<typeof listSalaryDeclarationLines>[0], "tx">> & {
    userId?: string;
  } = {}) =>
    asUser({
      userId,
      fn: (tx) =>
        listSalaryDeclarationLines({
          tx,
          organizationId,
          year: YEAR,
          pagination: { limit: 100, offset: 0 },
          sort: { field: "lastName", direction: "asc" },
          ...args,
        }),
    });

  const total = ({
    userId,
    ...args
  }: Partial<Omit<Parameters<typeof totalSalaryDeclaration>[0], "tx">> & {
    userId?: string;
  } = {}) =>
    asUser({
      userId,
      fn: (tx) => totalSalaryDeclaration({ tx, organizationId, year: YEAR, ...args }),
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

  describe("listSalaryDeclarationLines", () => {
    test("returns only the AHV salaries", async () => {
      const employmentId = await employ();
      await addAggregate({ employmentId, base: 700n });
      await addAggregate({
        employmentId,
        contribution: EmploymentAggregateContribution.UNEMPLOYMENT_INSURANCE,
        base: 600n,
      });

      expect(await list()).toMatchObject([{ employmentId, base: 700n }]);
    });

    test("splits the year at the end of the month the employee retires", async () => {
      const employmentId = await employ({ bornOn: "1961-03-15", legalSex: LegalSex.MALE });
      await addAggregate({ employmentId, base: 100n });
      await addAggregate({ employmentId, base: 200n, afterRetirement: true });

      expect(await list()).toMatchObject([
        { endOn: new Date("2026-03-31"), afterRetirement: false, base: 100n },
        { startOn: new Date("2026-04-01"), afterRetirement: true, base: 200n },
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

      const listNames = async (sort: Parameters<typeof listSalaryDeclarationLines>[0]["sort"]) =>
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

  describe("totalSalaryDeclaration", () => {
    const ZERO = {
      socialSecurity: 0n,
      unemploymentInsurance: 0n,
      unemploymentInsuranceAboveMax: 0n,
      familyAllowance: 0n,
    };

    test("returns zeros without salaries", async () => {
      expect(await total()).toEqual(ZERO);
    });

    test("returns the AHV salary before the retirement without ALV as above the maximum", async () => {
      const employmentId = await employ();
      await addAggregate({ employmentId, base: 1000n });
      await addAggregate({ employmentId, base: 500n, afterRetirement: true });
      await addAggregate({
        employmentId,
        contribution: EmploymentAggregateContribution.UNEMPLOYMENT_INSURANCE,
        base: 800n,
      });
      await addAggregate({
        employmentId,
        contribution: EmploymentAggregateContribution.FAMILY_ALLOWANCE,
        code: "ZH",
        base: 1500n,
      });

      expect(await total()).toEqual({
        socialSecurity: 1500n,
        unemploymentInsurance: 800n,
        unemploymentInsuranceAboveMax: 200n,
        familyAllowance: 1500n,
      });
    });

    test("ignores the other years and organizations", async () => {
      await addAggregate({ employmentId: await employ(), base: 100n, year: 2025 });

      expect(await total()).toEqual(ZERO);

      await addAggregate({ employmentId: await employ(), base: 200n });

      organizationId = await createOrganization(db, TEST_USER_ID);

      expect(await total()).toEqual(ZERO);
    });

    test("returns zeros to a user who is not a member", async () => {
      await addAggregate({ employmentId: await employ(), base: 100n });

      expect(await total({ userId: TEST_OTHER_USER_ID })).toEqual(ZERO);
    });
  });
});
