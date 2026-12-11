import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { assertNonNullish } from "@usenullish/nullish-common";
import {
  causeMessage,
  createEmployee,
  createEmployment,
  createOrganization,
  createPayslip,
  employments,
  exemptionWaivers,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("exemption waivers", () => {
  let organizationId: string;
  let employeeId: string;
  let employmentId: string;

  const insertWaiver = (values: Partial<typeof exemptionWaivers.$inferInsert>) =>
    db
      .insert(exemptionWaivers)
      .values({ organizationId, employmentId, year: 2026, ...values })
      .returning();

  const errorOf = (values: Partial<typeof exemptionWaivers.$inferInsert>) =>
    insertWaiver(values).catch((e: unknown) => e);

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
    employeeId = await createEmployee(db, organizationId);
    employmentId = await createEmployment(db, organizationId, employeeId);
  });

  describe("exemption_waivers_unique", () => {
    test("rejects the same year twice", async () => {
      await insertWaiver({});

      expect(causeMessage(await errorOf({}))).toContain("exemption_waivers_unique");
    });
  });

  describe("check_exemption_waivers_organization", () => {
    test("rejects a waiver with another organization than its employment", async () => {
      const otherOrganizationId = await createOrganization(db);

      expect(causeMessage(await errorOf({ organizationId: otherOrganizationId }))).toContain(
        "organization_id must match the parent payroll.employments",
      );
    });
  });

  describe("check_exemption_waivers_within_employment", () => {
    test("rejects a year before the entry", async () => {
      expect(causeMessage(await errorOf({ year: 2025 }))).toContain(
        "must be for a year of its employment",
      );
    });

    test("rejects a year after the exit", async () => {
      const endedEmploymentId = await createEmployment(db, organizationId, employeeId, {
        startOn: new Date("2024-01-01"),
        endOn: new Date("2025-06-30"),
      });

      expect(
        causeMessage(await errorOf({ employmentId: endedEmploymentId, year: 2026 })),
      ).toContain("must be for a year of its employment");
    });

    test("accepts the year of the exit", async () => {
      const endedEmploymentId = await createEmployment(db, organizationId, employeeId, {
        startOn: new Date("2024-01-01"),
        endOn: new Date("2025-06-30"),
      });

      const [row] = await insertWaiver({ employmentId: endedEmploymentId, year: 2025 });

      expect(row?.year).toBe(2025);
    });

    test("accepts any year after the entry without exit", async () => {
      const [row] = await insertWaiver({ year: 2030 });

      expect(row?.year).toBe(2030);
    });
  });

  describe("check_exemption_waivers_no_payslip", () => {
    test("rejects a waiver for a year with a payslip", async () => {
      await createPayslip(db, organizationId, employmentId);

      expect(causeMessage(await errorOf({}))).toContain("has a payslip in 2026");
    });

    test("rejects deleting a waiver of a year with a payslip", async () => {
      const [row] = await insertWaiver({});
      assertNonNullish(row);
      await createPayslip(db, organizationId, employmentId);

      const error = await db
        .delete(exemptionWaivers)
        .where(eq(exemptionWaivers.id, row.id))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("has a payslip in 2026");
    });

    test("rejects moving a waiver to a year with a payslip", async () => {
      const [row] = await insertWaiver({ year: 2027 });
      assertNonNullish(row);
      await createPayslip(db, organizationId, employmentId);

      const error = await db
        .update(exemptionWaivers)
        .set({ year: 2026 })
        .where(eq(exemptionWaivers.id, row.id))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("has a payslip in 2026");
    });

    test("accepts a waiver for a year without payslip", async () => {
      await createPayslip(db, organizationId, employmentId);

      const [row] = await insertWaiver({ year: 2027 });

      expect(row?.year).toBe(2027);
    });
  });

  test("deletes the waivers with their employment", async () => {
    await insertWaiver({});

    await db.delete(employments).where(eq(employments.id, employmentId));

    const rows = await db
      .select()
      .from(exemptionWaivers)
      .where(eq(exemptionWaivers.employmentId, employmentId));

    expect(rows).toHaveLength(0);
  });
});
