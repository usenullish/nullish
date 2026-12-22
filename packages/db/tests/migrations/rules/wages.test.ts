import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { WageRecurrence } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createEmployee,
  createEmployment,
  createWage,
  createOrganization,
  wages,
  resetDb,
  seedUsers,
  wageTypeByCode,
  wageTypes,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("wages", () => {
  let organizationId: string;
  let employmentId: string;
  let monthlySalaryId: string;

  const insertWage = (values: Partial<typeof wages.$inferInsert>) =>
    db
      .insert(wages)
      .values({
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        startOn: new Date("2026-01-01"),
        quantity: 1,
        unitPrice: 700000n,
        currency: "CHF",
        recurrence: WageRecurrence.MONTHLY,
        ...values,
      })
      .returning();

  const errorOf = (values: Partial<typeof wages.$inferInsert>) =>
    insertWage(values).catch((e: unknown) => e);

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
    const employeeId = await createEmployee(db, organizationId);
    employmentId = await createEmployment(db, organizationId, employeeId);
    ({ id: monthlySalaryId } = await wageTypeByCode(db, organizationId, "1000"));
  });

  describe("wages_quantity_non_negative", () => {
    test("accepts the child allowance of two children", async () => {
      const { id: childAllowanceId } = await wageTypeByCode(db, organizationId, "3000");

      const [row] = await insertWage({
        wageTypeId: childAllowanceId,
        quantity: 2,
        unitPrice: 21500n,
      });

      expect(row?.unitPrice).toBe(21500n);
    });

    test("rejects a negative quantity", async () => {
      expect(causeMessage(await errorOf({ quantity: -1 }))).toContain(
        "wages_quantity_non_negative",
      );
    });
  });

  describe("wages_unit_price_non_negative", () => {
    test("rejects a negative unit price", async () => {
      expect(causeMessage(await errorOf({ unitPrice: -1n }))).toContain(
        "wages_unit_price_non_negative",
      );
    });
  });

  describe("wages_one_time_single_day", () => {
    test("accepts a one-time wage on a single day", async () => {
      const { id: bonusId } = await wageTypeByCode(db, organizationId, "1210");

      const [row] = await insertWage({
        wageTypeId: bonusId,
        startOn: new Date("2026-03-20"),
        endOn: new Date("2026-03-20"),
        recurrence: WageRecurrence.ONE_TIME,
      });

      expect(row?.recurrence).toBe(WageRecurrence.ONE_TIME);
    });

    test("rejects a one-time wage over several days", async () => {
      expect(
        causeMessage(
          await errorOf({
            startOn: new Date("2026-03-20"),
            endOn: new Date("2026-03-21"),
            recurrence: WageRecurrence.ONE_TIME,
          }),
        ),
      ).toContain("wages_one_time_single_day");
    });

    test("rejects a one-time wage without an end", async () => {
      expect(
        causeMessage(
          await errorOf({ startOn: new Date("2026-03-20"), recurrence: WageRecurrence.ONE_TIME }),
        ),
      ).toContain("wages_one_time_single_day");
    });
  });

  describe("wages_end_after_start", () => {
    test("rejects a line ending before it starts", async () => {
      expect(causeMessage(await errorOf({ endOn: new Date("2025-12-31") }))).toContain(
        "wages_end_after_start",
      );
    });
  });

  describe("wages_no_overlap", () => {
    test("rejects the same wage type twice at the same time", async () => {
      await createWage(db, organizationId, employmentId, monthlySalaryId);

      expect(causeMessage(await errorOf({ startOn: new Date("2026-07-01") }))).toContain(
        "wages_no_overlap",
      );
    });

    test("accepts a raise starting the day after the previous amount ends", async () => {
      await createWage(db, organizationId, employmentId, monthlySalaryId, {
        endOn: new Date("2026-06-30"),
      });

      const [row] = await insertWage({
        startOn: new Date("2026-07-01"),
        unitPrice: 750000n,
      });

      expect(row?.unitPrice).toBe(750000n);
    });

    test("accepts two wage types at the same time", async () => {
      await createWage(db, organizationId, employmentId, monthlySalaryId);
      const { id: lumpSumExpensesId } = await wageTypeByCode(db, organizationId, "6070");

      const [row] = await insertWage({ wageTypeId: lumpSumExpensesId });

      expect(row?.wageTypeId).toBe(lumpSumExpensesId);
    });
  });

  describe("check_wages_organization", () => {
    test("rejects a line with another organization than its employment", async () => {
      const otherOrganizationId = await createOrganization(db);

      expect(causeMessage(await errorOf({ organizationId: otherOrganizationId }))).toContain(
        "organization_id must match the parent payroll.employments",
      );
    });
  });

  describe("check_wages_wage_type", () => {
    test("rejects a generated wage type", async () => {
      const { id: socialSecurityId } = await wageTypeByCode(db, organizationId, "5010");

      expect(causeMessage(await errorOf({ wageTypeId: socialSecurityId }))).toContain(
        "is generated and cannot be the wage type of wage",
      );
    });

    test("accepts a deduction entered by hand", async () => {
      const { id: withholdingTaxId } = await wageTypeByCode(db, organizationId, "5060");

      const [row] = await insertWage({ wageTypeId: withholdingTaxId });

      expect(row?.wageTypeId).toBe(withholdingTaxId);
    });

    test("rejects a wage type of another organization", async () => {
      const otherOrganizationId = await createOrganization(db);
      const { id: otherWageTypeId } = await wageTypeByCode(db, otherOrganizationId, "1000");

      expect(causeMessage(await errorOf({ wageTypeId: otherWageTypeId }))).toContain(
        "does not belong to the organization of wage",
      );
    });

    test("rejects moving a line to a wage type of another organization", async () => {
      const lineId = await createWage(db, organizationId, employmentId, monthlySalaryId);
      const otherOrganizationId = await createOrganization(db);
      const { id: otherWageTypeId } = await wageTypeByCode(db, otherOrganizationId, "1000");

      const error = await db
        .update(wages)
        .set({ wageTypeId: otherWageTypeId })
        .where(eq(wages.id, lineId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("does not belong to the organization of wage");
    });
  });

  describe("wage type in use", () => {
    test("rejects deleting a wage type paid to an employment", async () => {
      await createWage(db, organizationId, employmentId, monthlySalaryId);

      const error = await db
        .delete(wageTypes)
        .where(eq(wageTypes.id, monthlySalaryId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("wages_wage_type_id");
    });
  });

  describe("check_wages_currency", () => {
    test("rejects a wage in another currency than an overlapping wage of the employment", async () => {
      await createWage(db, organizationId, employmentId, monthlySalaryId);
      const { id: lumpSumExpensesId } = await wageTypeByCode(db, organizationId, "6070");

      expect(
        causeMessage(await errorOf({ wageTypeId: lumpSumExpensesId, currency: "EUR" })),
      ).toContain("must be in the currency of the other wages of its employment");
    });

    test("accepts another currency once the previous wages ended", async () => {
      await createWage(db, organizationId, employmentId, monthlySalaryId, {
        endOn: new Date("2026-06-30"),
      });

      const [row] = await insertWage({ startOn: new Date("2026-07-01"), currency: "EUR" });

      expect(row?.currency).toBe("EUR");
    });

    test("rejects another currency within the same month", async () => {
      await createWage(db, organizationId, employmentId, monthlySalaryId, {
        endOn: new Date("2026-03-15"),
      });

      expect(
        causeMessage(await errorOf({ startOn: new Date("2026-03-16"), currency: "EUR" })),
      ).toContain(
        "must be in the currency of the other wages of its employment in the same months",
      );
    });
  });
});
