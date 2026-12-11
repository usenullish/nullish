import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { asc, eq } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { CivilStatus, DbSchema, LegalSex, PayslipStatus } from "@usenullish/nullish-schema/db";
import { listPayslipSummaries } from "../../../src/payroll/_helpers/payslip-summaries";
import {
  createOrganization,
  insertEmployment,
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
  TEST_USER_ID,
  workingScheduleIdOf,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const batches = DbSchema.Payroll.Batches.BatchesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;

const march = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };
const april = { startOn: new Date("2026-04-01"), endOn: new Date("2026-04-30") };

const insertBatch = async ({
  organizationId,
  startOn = march.startOn,
  endOn = march.endOn,
}: {
  organizationId: string;
  startOn?: Date;
  endOn?: Date;
}): Promise<string> => {
  const [row] = await db.insert(batches).values({ organizationId, startOn, endOn }).returning();
  assertNonNullish(row);
  return row.id;
};

const createPayslip = async ({
  organizationId,
  batchId,
  lastName,
  startOn = march.startOn,
  endOn = march.endOn,
}: {
  organizationId: string;
  batchId: string;
  lastName: string;
  startOn?: Date;
  endOn?: Date;
}): Promise<{ payslipId: string; employeeId: string }> => {
  const [employee] = await db
    .insert(employees)
    .values({
      organizationId,
      lastName,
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

  const employmentId = await insertEmployment({
    db,
    organizationId,
    employeeId: employee.id,
    startOn: new Date("2024-01-01"),
    workingScheduleId: await workingScheduleIdOf(db, organizationId),
  });

  const [position] = await db
    .select()
    .from(positions)
    .where(eq(positions.employmentId, employmentId));
  assertNonNullish(position);

  const [payslip] = await db
    .insert(payslips)
    .values({
      organizationId,
      batchId,
      employmentId,
      positionId: position.id,
      startOn,
      endOn,
      currency: "CHF",
    })
    .returning();
  assertNonNullish(payslip);
  return { payslipId: payslip.id, employeeId: employee.id };
};

describe("payroll/_helpers/payslip-summaries", () => {
  const pagination = { limit: 100, offset: 0 };
  const byCreation = [asc(payslips.createdAt), asc(payslips.id)];

  const list = (args: Omit<Parameters<typeof listPayslipSummaries>[0], "tx">) =>
    db.transaction((tx) => listPayslipSummaries({ tx, ...args }));

  let batchId: string;
  let emptyBatchId: string;
  let muster: { payslipId: string; employeeId: string };
  let keller: { payslipId: string; employeeId: string };

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    const organizationId = await createOrganization(db, TEST_USER_ID);

    batchId = await insertBatch({ organizationId });
    emptyBatchId = await insertBatch({ organizationId });
    const aprilBatchId = await insertBatch({ organizationId, ...april });

    muster = await createPayslip({ organizationId, batchId, lastName: "Muster" });
    keller = await createPayslip({ organizationId, batchId, lastName: "Keller" });
    await db
      .update(payslips)
      .set({ status: PayslipStatus.ISSUED })
      .where(eq(payslips.id, keller.payslipId));

    await createPayslip({ organizationId, batchId: aprilBatchId, lastName: "Other", ...april });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("listPayslipSummaries", () => {
    test("returns the payslips of the batch with their employee", async () => {
      const summaries = await list({ batchId, orderBy: byCreation, pagination });

      expect(
        summaries.map(({ payslip, employee }) => ({
          payslipId: payslip.id,
          employeeId: employee.id,
        })),
      ).toEqual([muster, keller]);
    });

    test("returns the payslip and the employee records", async () => {
      const [summary] = await list({ batchId, orderBy: byCreation, pagination });

      expect(summary?.payslip).toMatchObject({
        id: muster.payslipId,
        batchId,
        status: PayslipStatus.DRAFT,
        currency: "CHF",
        ...march,
      });
      expect(summary?.employee).toMatchObject({ id: muster.employeeId, lastName: "Muster" });
    });

    test("returns the aggregates of the payslip", async () => {
      const [summary] = await list({ batchId, orderBy: byCreation, pagination });

      expect(summary?.aggregates).toEqual({ grossAmount: 0n, toPayAmount: 0n });
    });

    test("returns the payslips in the given order", async () => {
      const summaries = await list({
        batchId,
        orderBy: [asc(employees.lastName)],
        pagination,
      });

      expect(summaries.map(({ employee: { lastName } }) => lastName)).toEqual(["Keller", "Muster"]);
    });

    test("pages the payslips", async () => {
      const summaries = await list({
        batchId,
        orderBy: byCreation,
        pagination: { limit: 1, offset: 1 },
      });

      expect(summaries.map(({ payslip: { id } }) => id)).toEqual([keller.payslipId]);
    });

    test("returns nothing for a batch without payslips", async () => {
      expect(await list({ batchId: emptyBatchId, orderBy: byCreation, pagination })).toEqual([]);
    });

    test("returns nothing for a missing batch", async () => {
      expect(await list({ batchId: TEST_MISSING_ID, orderBy: byCreation, pagination })).toEqual([]);
    });
  });
});
