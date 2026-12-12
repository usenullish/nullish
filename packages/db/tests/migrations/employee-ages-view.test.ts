import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq, type SQL, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { assertNonNullish } from "@usenullish/nullish-common";
import { DbView, LegalSex } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createOrganization,
  employeeValues,
  employees,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "./_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const employeeAges = DbView.Payroll.EmployeeAges.EmployeeAgesView;

const listAs = ({ userId, where }: { userId: string; where: SQL }) =>
  db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
    await tx.execute(sql`SELECT auth.set_current_user_id(${userId})`);
    return tx.select().from(employeeAges).where(where);
  });

describe("payroll.employee_ages", () => {
  let organizationId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
    organizationId = await createOrganization(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  const createEmployee = async ({ legalSex, bornOn }: { legalSex: LegalSex; bornOn: string }) => {
    const [row] = await db
      .insert(employees)
      .values({ ...employeeValues(organizationId), legalSex, bornOn: new Date(bornOn) })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const agesOf = async ({
    legalSex = LegalSex.MALE,
    bornOn,
  }: {
    legalSex?: LegalSex;
    bornOn: string;
  }) => {
    const employeeId = await createEmployee({ legalSex, bornOn });

    const [row] = await listAs({
      userId: TEST_USER_ID,
      where: eq(employeeAges.employeeId, employeeId),
    });

    return row;
  };

  test("returns the employee and its organization", async () => {
    const employeeId = await createEmployee({ legalSex: LegalSex.MALE, bornOn: "1990-05-15" });

    const rows = await listAs({
      userId: TEST_USER_ID,
      where: eq(employeeAges.employeeId, employeeId),
    });

    expect(rows).toEqual([
      {
        employeeId,
        organizationId,
        contributionsStartOn: new Date("2008-01-01"),
        retiresOn: new Date("2055-05-15"),
      },
    ]);
  });

  describe("contributions start", () => {
    test("starts on the 1st of January after the employee turns 17", async () => {
      expect((await agesOf({ bornOn: "2009-01-01" }))?.contributionsStartOn).toEqual(
        new Date("2027-01-01"),
      );
    });

    test("starts on the 1st of January after the 17th birthday on the last day of the year", async () => {
      expect((await agesOf({ bornOn: "2008-12-31" }))?.contributionsStartOn).toEqual(
        new Date("2026-01-01"),
      );
    });

    test("starts on the 1st of January after the employee turned 17 before 2005", async () => {
      expect((await agesOf({ bornOn: "1970-06-30" }))?.contributionsStartOn).toEqual(
        new Date("1988-01-01"),
      );
    });

    test("starts at the same age for a woman", async () => {
      expect(
        (await agesOf({ legalSex: LegalSex.FEMALE, bornOn: "2009-06-30" }))?.contributionsStartOn,
      ).toEqual(new Date("2027-01-01"));
    });
  });

  describe("retirement", () => {
    test("retires a man at 65", async () => {
      expect((await agesOf({ bornOn: "1961-03-10" }))?.retiresOn).toEqual(new Date("2026-03-10"));
    });

    test("retires a woman born in 1959 at 64", async () => {
      expect(
        (await agesOf({ legalSex: LegalSex.FEMALE, bornOn: "1959-03-10" }))?.retiresOn,
      ).toEqual(new Date("2023-03-10"));
    });

    test("retires a woman born in 1962 at 64 years and 6 months", async () => {
      expect(
        (await agesOf({ legalSex: LegalSex.FEMALE, bornOn: "1962-03-10" }))?.retiresOn,
      ).toEqual(new Date("2026-09-10"));
    });

    test("retires a woman born in 1963 at the earlier age of the two applying", async () => {
      expect(
        (await agesOf({ legalSex: LegalSex.FEMALE, bornOn: "1963-01-15" }))?.retiresOn,
      ).toEqual(new Date("2027-10-15"));
    });

    test("retires a woman born in 1964 at 65", async () => {
      expect(
        (await agesOf({ legalSex: LegalSex.FEMALE, bornOn: "1964-07-01" }))?.retiresOn,
      ).toEqual(new Date("2029-07-01"));
    });

    test("retires on the last day of a shorter month", async () => {
      expect(
        (await agesOf({ legalSex: LegalSex.FEMALE, bornOn: "1962-08-31" }))?.retiresOn,
      ).toEqual(new Date("2027-02-28"));
    });
  });

  describe("access", () => {
    test("returns nothing to a user outside the organization", async () => {
      await createEmployee({ legalSex: LegalSex.MALE, bornOn: "1990-01-01" });

      const rows = await listAs({
        userId: TEST_OTHER_USER_ID,
        where: eq(employeeAges.organizationId, organizationId),
      });

      expect(rows).toEqual([]);
    });

    test("returns nothing without a current user", async () => {
      await createEmployee({ legalSex: LegalSex.MALE, bornOn: "1990-01-01" });

      const rows = await db.transaction(async (tx) => {
        await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
        return tx.select().from(employeeAges);
      });

      expect(rows).toEqual([]);
    });

    test("rejects writes", async () => {
      const error = await db
        .transaction(async (tx) => {
          await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
          await tx.execute(sql`SELECT auth.set_current_user_id(${TEST_USER_ID})`);
          return tx.execute(sql`UPDATE payroll.employee_ages SET retires_on = current_date`);
        })
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("cannot update view");
    });
  });
});
