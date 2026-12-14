import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  CivilStatus,
  DbSchema,
  LegalSex,
  OrganizationContribution,
} from "@usenullish/nullish-schema/db";
import {
  deleteEmploymentContributions,
  insertEmploymentContributions,
} from "../../../src/payroll/_helpers/employment-contributions";
import {
  createOrganization,
  insertEmployment,
  resetDb,
  seedUsers,
  TEST_USER_ID,
  workingScheduleIdOf,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const employmentContributions =
  DbSchema.Payroll.EmploymentContributions.EmploymentContributionsSchema;

describe("payroll/_helpers/employment-contributions", () => {
  let organizationId: string;
  let employmentId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    organizationId = await createOrganization(db, TEST_USER_ID);

    const [employee] = await db
      .insert(employees)
      .values({
        organizationId,
        lastName: "Muster",
        firstName: "Anne",
        legalSex: LegalSex.FEMALE,
        bornOn: new Date("1990-01-01"),
        nationality: "CH",
        civilStatus: CivilStatus.SINGLE,
        postalCode: "3000",
        city: "Bern",
        country: "CH",
        language: "de",
      })
      .returning();
    assertNonNullish(employee);

    employmentId = await insertEmployment({
      db,
      organizationId,
      employeeId: employee.id,
      startOn: new Date("2026-01-01"),
      workingScheduleId: await workingScheduleIdOf(db, organizationId),
    });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  const contributionsOf = async () =>
    await db
      .select()
      .from(employmentContributions)
      .where(eq(employmentContributions.employmentId, employmentId));

  describe("insertEmploymentContributions", () => {
    test("inserts the contributions and returns them", async () => {
      const inserted = await db.transaction((tx) =>
        insertEmploymentContributions({
          tx,
          values: [
            {
              organizationId,
              employmentId,
              contribution: OrganizationContribution.SICKNESS_INSURANCE,
              code: "A1",
            },
            {
              organizationId,
              employmentId,
              contribution: OrganizationContribution.FAMILY_ALLOWANCE,
              code: null,
            },
          ],
        }),
      );

      expect(inserted.map(({ contribution, code }) => ({ contribution, code }))).toEqual([
        { contribution: OrganizationContribution.SICKNESS_INSURANCE, code: "A1" },
        { contribution: OrganizationContribution.FAMILY_ALLOWANCE, code: null },
      ]);
      expect((await contributionsOf()).map(({ id }) => id).toSorted()).toEqual(
        inserted.map(({ id }) => id).toSorted(),
      );
    });
  });

  describe("deleteEmploymentContributions", () => {
    test("deletes the contributions of the ids and returns them", async () => {
      const [first, second] = await contributionsOf();
      assertNonNullish(first);
      assertNonNullish(second);

      const deleted = await db.transaction((tx) =>
        deleteEmploymentContributions({ tx, ids: [first.id] }),
      );

      expect(deleted.map(({ id }) => id)).toEqual([first.id]);
      expect((await contributionsOf()).map(({ id }) => id)).toEqual([second.id]);
    });

    test("returns nothing for an id without contribution", async () => {
      const deleted = await db.transaction((tx) =>
        deleteEmploymentContributions({ tx, ids: [crypto.randomUUID()] }),
      );

      expect(deleted).toEqual([]);
    });
  });
});
