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
  payslips,
  positionOf,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("check_payslips_position", () => {
  let payslipId: string;
  let otherPositionId: string;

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
    const employmentId = await createEmployment(
      db,
      organizationId,
      await createEmployee(db, organizationId),
    );
    const otherEmploymentId = await createEmployment(
      db,
      organizationId,
      await createEmployee(db, organizationId),
    );

    payslipId = await createPayslip(db, organizationId, employmentId);
    ({ id: otherPositionId } = await positionOf(db, otherEmploymentId));
  });

  const updatePosition = () =>
    db
      .update(payslips)
      .set({ positionId: otherPositionId })
      .where(eq(payslips.id, payslipId))
      .catch((e: unknown) => e);

  test("rejects a position of another employment", async () => {
    expect(causeMessage(await updatePosition())).toContain(
      "position_id must be a position of the employment of payslip",
    );
  });

  test("rejects changing the position of an issued payslip", async () => {
    await db
      .update(payslips)
      .set({ status: PayslipStatus.ISSUED })
      .where(eq(payslips.id, payslipId));

    expect(causeMessage(await updatePosition())).toContain("cannot be modified");
  });
});
