import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { PayslipStatus } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createEmployee,
  createEmployment,
  createOrganization,
  createPayslip,
  employments,
  payslips,
  resetDb,
  seedUsers,
  workingSchedules,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("check_working_schedules_editable", () => {
  let workingScheduleId: string;
  let payslipId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    const organizationId = await createOrganization(db);
    const employeeId = await createEmployee(db, organizationId);
    const employmentId = await createEmployment(db, organizationId, employeeId);

    const [employment] = await db
      .select()
      .from(employments)
      .where(eq(employments.id, employmentId));
    workingScheduleId = employment?.workingScheduleId ?? "";

    payslipId = await createPayslip(db, organizationId, employmentId);
  });

  const issue = () =>
    db.update(payslips).set({ status: PayslipStatus.ISSUED }).where(eq(payslips.id, payslipId));

  const updateWorkingSchedule = (values: Partial<typeof workingSchedules.$inferInsert>) =>
    db
      .update(workingSchedules)
      .set(values)
      .where(eq(workingSchedules.id, workingScheduleId))
      .returning()
      .catch((e: unknown) => e);

  test("accepts changing the weekly hours while the payslip is a draft", async () => {
    expect(await updateWorkingSchedule({ weeklyHours: 40 })).not.toBeInstanceOf(Error);
  });

  test("rejects changing the weekly hours once the payslip is issued", async () => {
    await issue();

    expect(causeMessage(await updateWorkingSchedule({ weeklyHours: 40 }))).toContain(
      "is used by an issued payslip and its weekly hours cannot be modified",
    );
  });

  test("accepts changing the description once the payslip is issued", async () => {
    await issue();

    expect(await updateWorkingSchedule({ description: "Kader" })).not.toBeInstanceOf(Error);
  });
});
