import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { and, eq } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { CivilStatus, DbSchema, LegalSex } from "@usenullish/nullish-schema/db";
import { DbCollectionPayslipLines } from "../../../src/payroll/records/payslip-lines";
import { EngineError } from "../../../src/errors";
import {
  createOrganization,
  insertEmployment,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  workingScheduleIdOf,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const batches = DbSchema.Payroll.Batches.BatchesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const payslipLines = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const wageTypes = DbSchema.Payroll.WageTypes.WageTypesSchema;

const march = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };

const createPayslip = async ({
  organizationId,
  batchId,
}: {
  organizationId: string;
  batchId: string;
}): Promise<string> => {
  const [employee] = await db
    .insert(employees)
    .values({
      organizationId,
      lastName: "Muster",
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
      ...march,
      currency: "CHF",
    })
    .returning();
  assertNonNullish(payslip);
  return payslip.id;
};

describe("payroll/records/payslip-lines", () => {
  let monthlySalaryId: string;
  let payslipId: string;
  let otherPayslipId: string;
  let lineId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    const organizationId = await createOrganization(db, TEST_USER_ID);

    const [batch] = await db
      .insert(batches)
      .values({ organizationId, ...march })
      .returning();
    assertNonNullish(batch);

    payslipId = await createPayslip({ organizationId, batchId: batch.id });
    otherPayslipId = await createPayslip({ organizationId, batchId: batch.id });

    const [wageType] = await db
      .select()
      .from(wageTypes)
      .where(and(eq(wageTypes.organizationId, organizationId), eq(wageTypes.code, "1000")));
    assertNonNullish(wageType);
    monthlySalaryId = wageType.id;

    const [line] = await db
      .insert(payslipLines)
      .values({
        organizationId,
        payslipId,
        wageTypeId: monthlySalaryId,
        quantity: 1,
        unitPrice: 600000n,
      })
      .returning();
    assertNonNullish(line);
    lineId = line.id;
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  const list = async ({
    userId = TEST_USER_ID,
    foreignKeyId = payslipId,
  }: {
    userId?: string;
    foreignKeyId?: string;
  } = {}) => {
    const result = await DbCollectionPayslipLines.create({ db, userId, foreignKeyId }).list({
      pagination: { limit: 100, offset: 0 },
      sort: { field: "createdAt", direction: "asc" },
    });

    if (result.status === "error") {
      throw result.err;
    }

    return result.result.data;
  };

  describe("list", () => {
    test("returns the lines of the payslip with their amount", async () => {
      const data = await list();

      expect(data.map(({ id, amount }) => ({ id, amount }))).toEqual([
        { id: lineId, amount: 600000n },
      ]);
    });

    test("returns nothing for a payslip without lines", async () => {
      expect(await list({ foreignKeyId: otherPayslipId })).toEqual([]);
    });

    test("returns nothing to a user outside the organization", async () => {
      expect(await list({ userId: TEST_OTHER_USER_ID })).toEqual([]);
    });
  });

  describe("insert", () => {
    test("returns an EngineError and adds no line", async () => {
      const result = await DbCollectionPayslipLines.create({
        db,
        userId: TEST_USER_ID,
        foreignKeyId: otherPayslipId,
      }).insert({
        values: { wageTypeId: monthlySalaryId, quantity: 2, unitPrice: 50000n },
      });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(EngineError);
      expect(await list({ foreignKeyId: otherPayslipId })).toEqual([]);
    });
  });
});
