import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { PayslipStatus, WorkingTime } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createEmployee,
  createEmployment,
  createOrganization,
  createPayslip,
  createWorkingSchedule,
  payslips,
  positionOf,
  positions,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("positions", () => {
  let organizationId: string;
  let employmentId: string;
  let positionId: string;
  let workingScheduleId: string;

  const insertPosition = (values: Partial<typeof positions.$inferInsert>) =>
    db
      .insert(positions)
      .values({
        organizationId,
        employmentId,
        startOn: new Date("2026-07-01"),
        workingTime: WorkingTime.STEADY,
        workingScheduleId,
        activityRate: 80,
        ...values,
      })
      .returning();

  const errorOf = (values: Partial<typeof positions.$inferInsert>) =>
    insertPosition(values).catch((e: unknown) => e);

  const endFirstPosition = () =>
    db
      .update(positions)
      .set({ endOn: new Date("2026-06-30") })
      .where(eq(positions.id, positionId));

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
    ({ id: positionId, workingScheduleId } = await positionOf(db, employmentId));
  });

  describe("positions_no_overlap", () => {
    test("accepts a position starting after the previous one ended", async () => {
      await endFirstPosition();

      const [row] = await insertPosition({});

      expect(row?.startOn).toEqual(new Date("2026-07-01"));
    });

    test("rejects a position overlapping another of the same employment", async () => {
      expect(causeMessage(await errorOf({}))).toContain("positions_no_overlap");
    });
  });

  describe("positions_end_after_start", () => {
    test("rejects a position ending before it starts", async () => {
      await endFirstPosition();

      expect(causeMessage(await errorOf({ endOn: new Date("2026-06-30") }))).toContain(
        "positions_end_after_start",
      );
    });
  });

  describe("working time", () => {
    beforeEach(async () => {
      await endFirstPosition();
    });

    test("accepts an unsteady position without rate", async () => {
      const [row] = await insertPosition({ workingTime: WorkingTime.UNSTEADY, activityRate: null });

      expect(row?.workingTime).toBe(WorkingTime.UNSTEADY);
    });

    test("rejects a steady position without activity rate", async () => {
      expect(causeMessage(await errorOf({ activityRate: null }))).toContain(
        "positions_activity_rate_if_steady",
      );
    });

    test("rejects an unsteady position with an activity rate", async () => {
      expect(causeMessage(await errorOf({ workingTime: WorkingTime.UNSTEADY }))).toContain(
        "positions_activity_rate_if_steady",
      );
    });

    test("rejects a zero activity rate", async () => {
      expect(causeMessage(await errorOf({ activityRate: 0 }))).toContain(
        "positions_activity_rate_positive",
      );
    });
  });

  describe("check_positions_within_employment", () => {
    test("rejects a position starting before the entry", async () => {
      expect(causeMessage(await errorOf({ startOn: new Date("2025-12-01") }))).toContain(
        "must lie within the dates of its employment",
      );
    });
  });

  describe("check_positions_organization", () => {
    test("rejects a position with another organization than its employment", async () => {
      await endFirstPosition();
      const otherOrganizationId = await createOrganization(db);

      expect(
        causeMessage(
          await errorOf({
            organizationId: otherOrganizationId,
            workingScheduleId: await createWorkingSchedule(db, otherOrganizationId),
          }),
        ),
      ).toContain("organization_id must match the parent payroll.employments");
    });
  });

  describe("check_positions_working_schedule", () => {
    test("rejects a working schedule of another organization", async () => {
      await endFirstPosition();
      const otherWorkingScheduleId = await createWorkingSchedule(db, await createOrganization(db));

      expect(causeMessage(await errorOf({ workingScheduleId: otherWorkingScheduleId }))).toContain(
        "working_schedule_id must belong to the organization of position",
      );
    });
  });

  describe("check_positions_employment_immutable", () => {
    test("rejects moving a position to another employment", async () => {
      const otherEmploymentId = await createEmployment(
        db,
        organizationId,
        await createEmployee(db, organizationId),
      );

      const error = await db
        .update(positions)
        .set({ employmentId: otherEmploymentId })
        .where(eq(positions.id, positionId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("employment_id cannot be changed once set");
    });
  });

  describe("check_positions_editable", () => {
    let payslipId: string;

    beforeEach(async () => {
      payslipId = await createPayslip(db, organizationId, employmentId);
    });

    const issue = () =>
      db.update(payslips).set({ status: PayslipStatus.ISSUED }).where(eq(payslips.id, payslipId));

    const updatePosition = (values: Partial<typeof positions.$inferInsert>) =>
      db
        .update(positions)
        .set(values)
        .where(eq(positions.id, positionId))
        .returning()
        .catch((e: unknown) => e);

    test("accepts changing the rate while the payslip is a draft", async () => {
      expect(await updatePosition({ activityRate: 80 })).not.toBeInstanceOf(Error);
    });

    test.each([
      { activityRate: 80 },
      { workingTime: WorkingTime.UNSTEADY, activityRate: null },
      { startOn: new Date("2026-01-02") },
    ])("rejects changing %p once the payslip is issued", async (values) => {
      await issue();

      expect(causeMessage(await updatePosition(values))).toContain(
        "is used by an issued payslip and cannot be modified",
      );
    });

    test("accepts ending the position once the payslip is issued", async () => {
      await issue();

      expect(await updatePosition({ endOn: new Date("2026-06-30") })).not.toBeInstanceOf(Error);
    });

    test("rejects deleting the position of an issued payslip", async () => {
      await issue();

      const error = await db
        .delete(positions)
        .where(eq(positions.id, positionId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("foreign key");
    });
  });
});
