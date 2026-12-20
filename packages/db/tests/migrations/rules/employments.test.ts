import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { ExemptionWaiverType, PayslipStatus, WorkingTime } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createEmployee,
  createEmployment,
  createOrganization,
  createPayslip,
  createWorkingSchedule,
  employees,
  employments,
  exemptionWaivers,
  payslips,
  positionOf,
  positions,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("employments", () => {
  let organizationId: string;
  let employeeId: string;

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
  });

  describe("statutory_contributions_exempt", () => {
    test("owes the statutory contributions by default", async () => {
      const employmentId = await createEmployment(db, organizationId, employeeId);

      const [row] = await db.select().from(employments).where(eq(employments.id, employmentId));

      expect(row?.statutoryContributionsExempt).toBeFalse();
    });

    test("accepts an employment exempt from the statutory contributions", async () => {
      const employmentId = await createEmployment(db, organizationId, employeeId);

      const [row] = await db
        .update(employments)
        .set({ statutoryContributionsExempt: true })
        .where(eq(employments.id, employmentId))
        .returning();

      expect(row?.statutoryContributionsExempt).toBeTrue();
    });
  });

  describe("check_employments_employee_immutable", () => {
    test("rejects moving an employment to another employee", async () => {
      const employmentId = await createEmployment(db, organizationId, employeeId);
      const otherEmployeeId = await createEmployee(db, organizationId);

      const error = await db
        .update(employments)
        .set({ employeeId: otherEmployeeId })
        .where(eq(employments.id, employmentId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("employee_id cannot be changed once set");
    });
  });

  describe("check_employments_exempt_no_payslip", () => {
    const updateEmployment = ({
      employmentId,
      ...values
    }: { employmentId: string } & Partial<
      Pick<typeof employments.$inferInsert, "statutoryContributionsExempt" | "endOn">
    >) => db.update(employments).set(values).where(eq(employments.id, employmentId)).returning();

    test("rejects an exemption once the employment has a draft", async () => {
      const employmentId = await createEmployment(db, organizationId, employeeId);
      await createPayslip(db, organizationId, employmentId);

      const error = await updateEmployment({
        employmentId,
        statutoryContributionsExempt: true,
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("cannot be changed once it has payslips");
    });

    test("rejects an exemption once the employment has an issued payslip", async () => {
      const employmentId = await createEmployment(db, organizationId, employeeId);
      const payslipId = await createPayslip(db, organizationId, employmentId);
      await db
        .update(payslips)
        .set({ status: PayslipStatus.ISSUED })
        .where(eq(payslips.id, payslipId));

      const error = await updateEmployment({
        employmentId,
        statutoryContributionsExempt: true,
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("cannot be changed once it has payslips");
    });

    test("rejects ending an exemption once the employment has payslips", async () => {
      const employmentId = await createEmployment(db, organizationId, employeeId);
      await updateEmployment({ employmentId, statutoryContributionsExempt: true });
      await createPayslip(db, organizationId, employmentId);

      const error = await updateEmployment({
        employmentId,
        statutoryContributionsExempt: false,
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("cannot be changed once it has payslips");
    });

    test("accepts the same exemption with another change once the employment has payslips", async () => {
      const employmentId = await createEmployment(db, organizationId, employeeId);
      await createPayslip(db, organizationId, employmentId);

      const [row] = await updateEmployment({
        employmentId,
        statutoryContributionsExempt: false,
        endOn: new Date("2026-12-31"),
      });

      expect(row?.endOn).toEqual(new Date("2026-12-31"));
    });
  });

  describe("employments_end_after_start", () => {
    test("accepts an employment ending on the day it starts", async () => {
      const employmentId = await createEmployment(db, organizationId, employeeId, {
        startOn: new Date("2026-01-01"),
        endOn: new Date("2026-01-01"),
      });

      const [row] = await db.select().from(employments).where(eq(employments.id, employmentId));

      expect(row?.endOn).toEqual(new Date("2026-01-01"));
    });

    test("rejects an employment ending before it starts", async () => {
      const error = await db
        .insert(employments)
        .values({
          organizationId,
          employeeId,
          startOn: new Date("2026-01-01"),
          endOn: new Date("2025-12-31"),
        })
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("employments_end_after_start");
    });
  });

  describe("check_employments_have_position", () => {
    test("rejects an employment without position", async () => {
      const error = await db
        .insert(employments)
        .values({ organizationId, employeeId, startOn: new Date("2026-01-01") })
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("needs at least one position");
    });

    test("accepts an employment inserted with its position", async () => {
      const workingScheduleId = await createWorkingSchedule(db, organizationId);

      const employmentId = await db.transaction(async (tx) => {
        const [row] = await tx
          .insert(employments)
          .values({ organizationId, employeeId, startOn: new Date("2026-01-01") })
          .returning();

        await tx.insert(positions).values({
          organizationId,
          employmentId: row?.id ?? "",
          startOn: new Date("2026-01-01"),
          workingTime: WorkingTime.STEADY,
          workingScheduleId,
          activityRate: 100,
        });

        return row?.id;
      });

      expect(employmentId).toBeDefined();
    });

    test("rejects deleting the only position of an employment", async () => {
      const employmentId = await createEmployment(db, organizationId, employeeId);
      const { id } = await positionOf(db, employmentId);

      const error = await db
        .delete(positions)
        .where(eq(positions.id, id))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("needs at least one position");
    });

    test("accepts deleting an employment with its positions", async () => {
      const employmentId = await createEmployment(db, organizationId, employeeId);

      await db.delete(employees).where(eq(employees.id, employeeId));

      expect(
        await db.select().from(positions).where(eq(positions.employmentId, employmentId)),
      ).toEqual([]);
    });
  });

  describe("check_employment_dates", () => {
    let employmentId: string;

    beforeEach(async () => {
      employmentId = await createEmployment(db, organizationId, employeeId);

      await db
        .update(positions)
        .set({ endOn: new Date("2026-06-30") })
        .where(eq(positions.employmentId, employmentId));

      await db.insert(positions).values({
        organizationId,
        employmentId,
        startOn: new Date("2026-07-01"),
        workingTime: WorkingTime.UNSTEADY,
        workingScheduleId: await createWorkingSchedule(db, organizationId),
      });
    });

    const updateDates = (values: Partial<typeof employments.$inferInsert>) =>
      db
        .update(employments)
        .set(values)
        .where(eq(employments.id, employmentId))
        .catch((e: unknown) => e);

    test("rejects a start after the end of the first position", async () => {
      expect(causeMessage(await updateDates({ startOn: new Date("2026-07-01") }))).toContain(
        "cannot start after its first position ends",
      );
    });

    test("rejects an end before the start of the last position", async () => {
      expect(causeMessage(await updateDates({ endOn: new Date("2026-06-30") }))).toContain(
        "cannot end before its last position starts",
      );
    });
  });

  describe("check_employment_dates with exemption waivers", () => {
    let employmentId: string;

    beforeEach(async () => {
      employmentId = await createEmployment(db, organizationId, employeeId);

      await db.insert(exemptionWaivers).values({
        organizationId,
        employmentId,
        type: ExemptionWaiverType.RETIREE,
        startYear: 2027,
        endYear: null,
      });
    });

    const updateDates = (values: Partial<typeof employments.$inferInsert>) =>
      db
        .update(employments)
        .set(values)
        .where(eq(employments.id, employmentId))
        .returning()
        .catch((e: unknown) => e);

    test("rejects a start after the start year of a waiver", async () => {
      expect(causeMessage(await updateDates({ startOn: new Date("2028-01-01") }))).toContain(
        "cannot leave out the start year of an exemption waiver",
      );
    });

    test("rejects an end before the start year of a waiver", async () => {
      expect(causeMessage(await updateDates({ endOn: new Date("2026-12-31") }))).toContain(
        "cannot leave out the start year of an exemption waiver",
      );
    });

    test("accepts an end after the start year of a waiver without end", async () => {
      expect(await updateDates({ endOn: new Date("2029-06-30") })).toMatchObject([
        { endOn: new Date("2029-06-30") },
      ]);
    });

    test("accepts an end within the start year of a waiver", async () => {
      expect(await updateDates({ endOn: new Date("2027-03-31") })).toMatchObject([
        { endOn: new Date("2027-03-31") },
      ]);
    });
  });

  describe("align_positions_for_employment_dates", () => {
    const datesOf = async (employmentId: string) =>
      (
        await db
          .select()
          .from(positions)
          .where(eq(positions.employmentId, employmentId))
          .orderBy(positions.startOn)
      ).map(({ startOn, endOn }) => ({ startOn, endOn }));

    const updateDates = ({
      employmentId,
      values,
    }: {
      employmentId: string;
      values: Partial<typeof employments.$inferInsert>;
    }) => db.update(employments).set(values).where(eq(employments.id, employmentId));

    test.each([
      { endOn: new Date("2026-12-31") },
      { endOn: new Date("2026-03-31") },
      { startOn: new Date("2025-06-01") },
      { startOn: new Date("2026-03-01") },
      { startOn: new Date("2026-03-01"), endOn: new Date("2026-09-30") },
    ])("moves the position with %p", async (values) => {
      const employmentId = await createEmployment(db, organizationId, employeeId, {
        endOn: new Date("2026-06-30"),
      });

      await updateDates({ employmentId, values });

      expect(await datesOf(employmentId)).toEqual([
        {
          startOn: values.startOn ?? new Date("2026-01-01"),
          endOn: values.endOn ?? new Date("2026-06-30"),
        },
      ]);
    });

    test("removes the end of the position", async () => {
      const employmentId = await createEmployment(db, organizationId, employeeId, {
        endOn: new Date("2026-06-30"),
      });

      await updateDates({ employmentId, values: { endOn: null } });

      expect(await datesOf(employmentId)).toEqual([
        { startOn: new Date("2026-01-01"), endOn: null },
      ]);
    });

    test("moves only the start of the first and the end of the last position", async () => {
      const employmentId = await createEmployment(db, organizationId, employeeId);

      await db
        .update(positions)
        .set({ endOn: new Date("2026-06-30") })
        .where(eq(positions.employmentId, employmentId));

      await db.insert(positions).values({
        organizationId,
        employmentId,
        startOn: new Date("2026-07-01"),
        workingTime: WorkingTime.UNSTEADY,
        workingScheduleId: await createWorkingSchedule(db, organizationId),
      });

      await updateDates({
        employmentId,
        values: { startOn: new Date("2026-02-01"), endOn: new Date("2026-12-31") },
      });

      expect(await datesOf(employmentId)).toEqual([
        { startOn: new Date("2026-02-01"), endOn: new Date("2026-06-30") },
        { startOn: new Date("2026-07-01"), endOn: new Date("2026-12-31") },
      ]);
    });
  });
});
