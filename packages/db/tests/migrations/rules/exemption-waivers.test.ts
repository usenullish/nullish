import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ExemptionWaiverType } from "@usenullish/nullish-schema/db";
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
      .values({
        organizationId,
        employmentId,
        type: ExemptionWaiverType.RETIREE,
        startYear: 2026,
        endYear: null,
        ...values,
      })
      .returning();

  const errorOf = (values: Partial<typeof exemptionWaivers.$inferInsert>) =>
    insertWaiver(values).catch((e: unknown) => e);

  const updateWaiver = ({
    id,
    values,
  }: {
    id: string;
    values: Partial<typeof exemptionWaivers.$inferInsert>;
  }) =>
    db
      .update(exemptionWaivers)
      .set(values)
      .where(eq(exemptionWaivers.id, id))
      .returning()
      .catch((e: unknown) => e);

  const deleteWaiver = (id: string) =>
    db
      .delete(exemptionWaivers)
      .where(eq(exemptionWaivers.id, id))
      .returning()
      .catch((e: unknown) => e);

  const payslipIn = (year: number) =>
    createPayslip(db, organizationId, employmentId, {
      startOn: new Date(`${year}-01-01`),
      endOn: new Date(`${year}-01-31`),
    });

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

  describe("exemption_waivers_end_after_start", () => {
    test("rejects an end year before the start year", async () => {
      expect(causeMessage(await errorOf({ startYear: 2027, endYear: 2026 }))).toContain(
        "exemption_waivers_end_after_start",
      );
    });

    test("accepts a single year", async () => {
      const [row] = await insertWaiver({ startYear: 2026, endYear: 2026 });

      expect(row).toMatchObject({ startYear: 2026, endYear: 2026 });
    });
  });

  describe("exemption_waivers_no_overlap", () => {
    test("rejects a second waiver while one runs without end", async () => {
      await insertWaiver({});

      expect(causeMessage(await errorOf({ startYear: 2030 }))).toContain(
        "exemption_waivers_no_overlap",
      );
    });

    test("rejects a second waiver sharing a year", async () => {
      await insertWaiver({ startYear: 2026, endYear: 2028 });

      expect(causeMessage(await errorOf({ startYear: 2028, endYear: 2029 }))).toContain(
        "exemption_waivers_no_overlap",
      );
    });

    test("accepts a new waiver after a revoked one", async () => {
      await insertWaiver({ startYear: 2026, endYear: 2027 });

      const [row] = await insertWaiver({ startYear: 2029 });

      expect(row).toMatchObject({ startYear: 2029, endYear: null });
    });

    test("accepts a small salary waiver in a year the retiree waiver covers", async () => {
      await insertWaiver({});

      const [row] = await insertWaiver({
        type: ExemptionWaiverType.SMALL_SALARY,
        startYear: 2027,
        endYear: 2027,
      });

      expect(row?.type).toBe(ExemptionWaiverType.SMALL_SALARY);
    });

    test("rejects a second small salary waiver of the same year", async () => {
      await insertWaiver({
        type: ExemptionWaiverType.SMALL_SALARY,
        startYear: 2027,
        endYear: 2027,
      });

      expect(
        causeMessage(
          await errorOf({ type: ExemptionWaiverType.SMALL_SALARY, startYear: 2027, endYear: 2027 }),
        ),
      ).toContain("exemption_waivers_no_overlap");
    });

    test("accepts the same years for another employment", async () => {
      await insertWaiver({});
      const otherEmploymentId = await createEmployment(
        db,
        organizationId,
        await createEmployee(db, organizationId),
      );

      const [row] = await insertWaiver({ employmentId: otherEmploymentId });

      expect(row?.employmentId).toBe(otherEmploymentId);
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
    test("rejects a start year before the entry", async () => {
      expect(causeMessage(await errorOf({ startYear: 2025 }))).toContain(
        "must start in a year of its employment",
      );
    });

    test("rejects a start year after the exit", async () => {
      const endedEmploymentId = await createEmployment(db, organizationId, employeeId, {
        startOn: new Date("2024-01-01"),
        endOn: new Date("2025-06-30"),
      });

      expect(
        causeMessage(await errorOf({ employmentId: endedEmploymentId, startYear: 2026 })),
      ).toContain("must start in a year of its employment");
    });

    test("accepts a start in the year of the exit and no end", async () => {
      const endedEmploymentId = await createEmployment(db, organizationId, employeeId, {
        startOn: new Date("2024-01-01"),
        endOn: new Date("2025-06-30"),
      });

      const [row] = await insertWaiver({ employmentId: endedEmploymentId, startYear: 2025 });

      expect(row).toMatchObject({ startYear: 2025, endYear: null });
    });

    test("accepts any start year after the entry without exit", async () => {
      const [row] = await insertWaiver({ startYear: 2030 });

      expect(row?.startYear).toBe(2030);
    });
  });

  describe("check_exemption_waivers_no_payslip", () => {
    test("rejects a waiver starting in a year with a payslip", async () => {
      await payslipIn(2026);

      expect(causeMessage(await errorOf({}))).toContain(
        "cannot change the years of payslips already calculated",
      );
    });

    test("rejects a waiver starting before a year with a payslip", async () => {
      await payslipIn(2027);

      expect(causeMessage(await errorOf({ startYear: 2026 }))).toContain(
        "cannot change the years of payslips already calculated",
      );
    });

    test("accepts a waiver starting after the years with a payslip", async () => {
      await payslipIn(2026);

      const [row] = await insertWaiver({ startYear: 2027 });

      expect(row?.startYear).toBe(2027);
    });

    test("accepts a waiver ending before the years with a payslip", async () => {
      await payslipIn(2027);

      const [row] = await insertWaiver({ startYear: 2026, endYear: 2026 });

      expect(row?.endYear).toBe(2026);
    });

    test("rejects deleting a waiver covering a year with a payslip", async () => {
      const [row] = await insertWaiver({});
      assertNonNullish(row);
      await payslipIn(2026);

      expect(causeMessage(await deleteWaiver(row.id))).toContain(
        "cannot change the years of payslips already calculated",
      );
    });

    test("accepts deleting a waiver without payslip in its years", async () => {
      const [row] = await insertWaiver({ startYear: 2027 });
      assertNonNullish(row);
      await payslipIn(2026);

      expect(await deleteWaiver(row.id)).toHaveLength(1);
    });

    test("accepts revoking a waiver after the years with a payslip", async () => {
      const [row] = await insertWaiver({});
      assertNonNullish(row);
      await payslipIn(2026);

      expect(await updateWaiver({ id: row.id, values: { endYear: 2026 } })).toMatchObject([
        { startYear: 2026, endYear: 2026 },
      ]);
    });

    test("rejects revoking a waiver before a year with a payslip", async () => {
      const [row] = await insertWaiver({});
      assertNonNullish(row);
      await payslipIn(2027);

      expect(causeMessage(await updateWaiver({ id: row.id, values: { endYear: 2026 } }))).toContain(
        "cannot change the years of payslips already calculated",
      );
    });

    test("rejects moving the start of a waiver over a year with a payslip", async () => {
      const [row] = await insertWaiver({ startYear: 2027 });
      assertNonNullish(row);
      await payslipIn(2026);

      expect(
        causeMessage(await updateWaiver({ id: row.id, values: { startYear: 2026 } })),
      ).toContain("cannot change the years of payslips already calculated");
    });

    test("ignores the payslips of another employment", async () => {
      const otherEmploymentId = await createEmployment(
        db,
        organizationId,
        await createEmployee(db, organizationId),
      );
      await createPayslip(db, organizationId, otherEmploymentId, {
        startOn: new Date("2026-01-01"),
        endOn: new Date("2026-01-31"),
      });

      const [row] = await insertWaiver({});

      expect(row?.startYear).toBe(2026);
    });
  });

  describe("check_exemption_waivers_type_immutable", () => {
    test("rejects changing the type of a waiver", async () => {
      const [row] = await insertWaiver({});
      assertNonNullish(row);

      expect(
        causeMessage(
          await updateWaiver({ id: row.id, values: { type: ExemptionWaiverType.SMALL_SALARY } }),
        ),
      ).toContain("type cannot be changed once set");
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
