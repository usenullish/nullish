import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { BatchStatus, CivilStatus, DbSchema, LegalSex } from "@usenullish/nullish-schema/db";
import { and, eq } from "drizzle-orm";
import { BatchSummariesHandlers } from "../../../src/api/resources/_payroll+batch-summaries";
import { insertEmployment, ResourceTest, workingScheduleIdOf } from "./_test-utils";

const batches = DbSchema.Payroll.Batches.BatchesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const payslipLines = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const wageTypes = DbSchema.Payroll.WageTypes.WageTypesSchema;

describe("payroll batch summaries", () => {
  const context = ResourceTest.init({ resource: BatchSummariesHandlers });

  const path = (batchId: string): string => `/payroll/batch-summaries/${batchId}`;

  const { GetBatchSummaryResponseSchema: schema } = ApiSchema.BatchSummaries;

  const createBatch = async (): Promise<string> => {
    const [row] = await context.db
      .insert(batches)
      .values({
        organizationId: context.organizationId,
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-03-31"),
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const createEmployee = async (): Promise<string> => {
    const [row] = await context.db
      .insert(employees)
      .values({
        organizationId: context.organizationId,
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
    assertNonNullish(row);
    return row.id;
  };

  const monthlySalaryId = async (): Promise<string> => {
    const [row] = await context.db
      .select()
      .from(wageTypes)
      .where(and(eq(wageTypes.organizationId, context.organizationId), eq(wageTypes.code, "1000")));
    assertNonNullish(row);
    return row.id;
  };

  const createPayslipWithLine = async (batchId: string): Promise<void> => {
    const employmentId = await insertEmployment({
      db: context.db,
      organizationId: context.organizationId,
      employeeId: await createEmployee(),
      startOn: new Date("2026-01-01"),
      workingScheduleId: await workingScheduleIdOf({
        db: context.db,
        organizationId: context.organizationId,
      }),
    });

    const [position] = await context.db
      .select()
      .from(positions)
      .where(eq(positions.employmentId, employmentId));
    assertNonNullish(position);

    const [payslip] = await context.db
      .insert(payslips)
      .values({
        organizationId: context.organizationId,
        batchId,
        employmentId,
        positionId: position.id,
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-03-31"),
        currency: "CHF",
      })
      .returning();
    assertNonNullish(payslip);

    await context.db.insert(payslipLines).values({
      organizationId: context.organizationId,
      payslipId: payslip.id,
      wageTypeId: await monthlySalaryId(),
      quantity: 1,
      unitPrice: 600000n,
      amount: 0n,
    });
  };

  test("answers 401 without a session", async () => {
    const response = await context.request({ path: path(await createBatch()) });

    expect(response.status).toBe(401);
  });

  test("returns the batch with the totals of its payslips, decoded", async () => {
    const batchId = await createBatch();
    await createPayslipWithLine(batchId);

    const response = await context.request({ path: path(batchId), user: context.owner });

    expect(response.status).toBe(200);

    const { batchSummary } = schema.parse(await response.json());

    expect(batchSummary?.batch.id).toBe(batchId);
    expect(batchSummary?.batch.status).toBe(BatchStatus.OPEN);
    expect(batchSummary?.batch.startOn).toBeInstanceOf(Date);
    expect(batchSummary?.payslips).toEqual({ count: 1, drafts: 1 });
    expect(batchSummary?.baseCurrency).toBe("CHF");
    expect(batchSummary?.totals).toEqual({ gross: 600000n, toPay: 600000n });
  });

  test("returns empty totals for a batch without payslips", async () => {
    const batchId = await createBatch();

    const response = await context.request({ path: path(batchId), user: context.owner });

    expect(response.status).toBe(200);

    const { batchSummary } = schema.parse(await response.json());

    expect(batchSummary?.payslips).toEqual({ count: 0, drafts: 0 });
    expect(batchSummary?.totals).toEqual({ gross: 0n, toPay: 0n });
  });

  test("answers 404 to a user outside the organization", async () => {
    const response = await context.request({
      path: path(await createBatch()),
      user: context.outsider,
    });

    expect(response.status).toBe(404);
  });

  test("answers 404 for a batch that does not exist", async () => {
    const response = await context.request({
      path: path(crypto.randomUUID()),
      user: context.owner,
    });

    expect(response.status).toBe(404);
  });

  test("answers 400 for an invalid id", async () => {
    const response = await context.request({ path: path("not-a-uuid"), user: context.owner });

    expect(response.status).toBe(400);
  });
});
