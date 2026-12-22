import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { and, asc, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { WageRecurrence } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createEmployee,
  createEmployment,
  createOrganization,
  resetDb,
  seedUsers,
  wageTypeByCode,
  wageTypeRecurrences,
  wages,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("wage type recurrences", () => {
  let organizationId: string;

  const recurrencesOf = async (code: string) => {
    const { id } = await wageTypeByCode(db, organizationId, code);

    const rows = await db
      .select({ recurrence: wageTypeRecurrences.recurrence })
      .from(wageTypeRecurrences)
      .where(eq(wageTypeRecurrences.wageTypeId, id))
      .orderBy(asc(wageTypeRecurrences.recurrence));

    return rows.map(({ recurrence }) => recurrence);
  };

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

  describe("templates", () => {
    test("gives every wage type of the template but the system ones at least one recurrence", async () => {
      const rows = await db.execute<{ code: string }>(
        sql`SELECT w.code FROM templates.wage_types w WHERE w.purpose IS NULL AND NOT EXISTS (
          SELECT 1 FROM templates.wage_type_recurrences tr WHERE tr.wage_type_id = w.id
        )`,
      );

      expect([...rows]).toEqual([]);
    });
  });

  describe("seed_wage_types_for_organization", () => {
    test.each<{ code: string; recurrences: WageRecurrence[] }>([
      { code: "1000", recurrences: [WageRecurrence.MONTHLY] },
      { code: "1200", recurrences: [WageRecurrence.YEARLY, WageRecurrence.ONE_TIME] },
      { code: "1205", recurrences: [WageRecurrence.YEARLY, WageRecurrence.ONE_TIME] },
      { code: "1500", recurrences: [WageRecurrence.MONTHLY, WageRecurrence.YEARLY] },
      { code: "1210", recurrences: [WageRecurrence.ONE_TIME] },
    ])(
      "gives the wage type $code of a new organization its recurrences",
      async ({ code, recurrences }) => {
        expect(await recurrencesOf(code)).toEqual(recurrences);
      },
    );

    test("gives no recurrence to a system wage type", async () => {
      expect(await recurrencesOf("5010")).toEqual([]);
    });
  });

  describe("wage_type_recurrences_wage_type_recurrence_uidx", () => {
    test("rejects the same recurrence twice for a wage type", async () => {
      const { id: monthlySalaryId } = await wageTypeByCode(db, organizationId, "1000");

      const error = await db
        .insert(wageTypeRecurrences)
        .values({ organizationId, wageTypeId: monthlySalaryId, recurrence: WageRecurrence.MONTHLY })
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("wage_type_recurrences_wage_type_recurrence_uidx");
    });
  });

  describe("check_wage_type_recurrences_organization", () => {
    test("rejects a recurrence with another organization than its wage type", async () => {
      const { id: monthlySalaryId } = await wageTypeByCode(db, organizationId, "1000");
      const otherOrganizationId = await createOrganization(db);

      const error = await db
        .insert(wageTypeRecurrences)
        .values({
          organizationId: otherOrganizationId,
          wageTypeId: monthlySalaryId,
          recurrence: WageRecurrence.YEARLY,
        })
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain(
        "organization_id must match the parent payroll.wage_types",
      );
    });
  });

  describe("wages_wage_type_recurrence_fkey", () => {
    let employmentId: string;

    const insertWage = async ({
      code,
      recurrence,
    }: {
      code: string;
      recurrence: WageRecurrence;
    }) => {
      const { id: wageTypeId } = await wageTypeByCode(db, organizationId, code);

      return db
        .insert(wages)
        .values({
          organizationId,
          employmentId,
          wageTypeId,
          startOn: new Date("2026-12-01"),
          quantity: 1,
          unitPrice: 600000n,
          currency: "CHF",
          recurrence,
        })
        .returning();
    };

    beforeEach(async () => {
      const employeeId = await createEmployee(db, organizationId);
      employmentId = await createEmployment(db, organizationId, employeeId);
    });

    test("accepts a wage with a recurrence of its wage type", async () => {
      const [row] = await insertWage({ code: "1200", recurrence: WageRecurrence.YEARLY });

      expect(row?.recurrence).toBe(WageRecurrence.YEARLY);
    });

    test("rejects a wage with a recurrence its wage type does not allow", async () => {
      const error = await insertWage({ code: "1000", recurrence: WageRecurrence.YEARLY }).catch(
        (e: unknown) => e,
      );

      expect(causeMessage(error)).toContain("wages_wage_type_recurrence_fkey");
    });

    test("rejects removing a recurrence a wage still uses", async () => {
      await insertWage({ code: "1200", recurrence: WageRecurrence.YEARLY });
      const { id: thirteenthSalaryId } = await wageTypeByCode(db, organizationId, "1200");

      const error = await db
        .delete(wageTypeRecurrences)
        .where(
          and(
            eq(wageTypeRecurrences.wageTypeId, thirteenthSalaryId),
            eq(wageTypeRecurrences.recurrence, WageRecurrence.YEARLY),
          ),
        )
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("wages_wage_type_recurrence_fkey");
    });

    test("accepts removing a recurrence no wage uses", async () => {
      await insertWage({ code: "1200", recurrence: WageRecurrence.YEARLY });

      await db
        .delete(wageTypeRecurrences)
        .where(
          and(
            eq(
              wageTypeRecurrences.wageTypeId,
              (await wageTypeByCode(db, organizationId, "1200")).id,
            ),
            eq(wageTypeRecurrences.recurrence, WageRecurrence.ONE_TIME),
          ),
        );

      expect(await recurrencesOf("1200")).toEqual([WageRecurrence.YEARLY]);
    });
  });
});
