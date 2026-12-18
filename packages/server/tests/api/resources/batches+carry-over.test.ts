import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import {
  BatchStatus,
  CivilStatus,
  DbSchema,
  LegalSex,
  PayslipStatus,
} from "@usenullish/nullish-schema/db";
import { eq } from "drizzle-orm";
import { BatchesCarryOverHandlers } from "../../../src/api/resources/_batches+carry-over";
import { insertEmployment, ResourceTest, type TestUser, workingScheduleIdOf } from "./_test-utils";

const batches = DbSchema.Payroll.Batches.BatchesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;

describe("batch carry over", () => {
  const context = ResourceTest.init({
    resource: BatchesCarryOverHandlers,
  });

  const seed = async (): Promise<string> => {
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

  const createPayslip = async ({ batchId }: { batchId: string }): Promise<string> => {
    const [employee] = await context.db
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
    assertNonNullish(employee);

    const employmentId = await insertEmployment({
      db: context.db,
      organizationId: context.organizationId,
      employeeId: employee.id,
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
        exchangeRate: 1,
      })
      .returning();
    assertNonNullish(payslip);
    return payslip.id;
  };

  const carryOver = ({
    batchId,
    payslipIds,
    status = PayslipStatus.PAID,
    user,
  }: {
    batchId: string;
    payslipIds: string[];
    status?: PayslipStatus;
    user?: TestUser;
  }): Promise<Response> =>
    context.request({
      path: `/payroll/batches/${batchId}/carry-over`,
      method: "POST",
      body: { payslipIds, status },
      user,
    });

  const payslipStatus = async (id: string) => {
    const [row] = await context.db.select().from(payslips).where(eq(payslips.id, id));
    return row?.status;
  };

  test("answers 401 without a session", async () => {
    const batchId = await seed();
    const payslipId = await createPayslip({ batchId });

    const response = await carryOver({ batchId, payslipIds: [payslipId] });

    expect(response.status).toBe(401);
    expect(await payslipStatus(payslipId)).toBe(PayslipStatus.DRAFT);
  });

  test("carries over the payslips as paid and returns the batch", async () => {
    const batchId = await seed();
    const payslipId = await createPayslip({ batchId });

    const response = await carryOver({ batchId, payslipIds: [payslipId], user: context.owner });

    expect(response.status).toBe(200);
    const { batch } = ApiSchema.BatchesCarryOver.CarryOverPayslipsResponseSchema.parse(
      await response.json(),
    );
    expect(batch).toMatchObject({ id: batchId, status: BatchStatus.PAID });
    expect(await payslipStatus(payslipId)).toBe(PayslipStatus.PAID);
  });

  test("carries over the given payslips as issued and keeps the others as drafts", async () => {
    const batchId = await seed();
    const payslipId = await createPayslip({ batchId });
    const otherId = await createPayslip({ batchId });

    const response = await carryOver({
      batchId,
      payslipIds: [payslipId],
      status: PayslipStatus.ISSUED,
      user: context.owner,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ batch: { status: BatchStatus.DRAFT } });
    expect(await payslipStatus(payslipId)).toBe(PayslipStatus.ISSUED);
    expect(await payslipStatus(otherId)).toBe(PayslipStatus.DRAFT);
  });

  test("answers 422 for a payslip of another batch", async () => {
    const batchId = await seed();

    const response = await carryOver({
      batchId,
      payslipIds: [crypto.randomUUID()],
      user: context.owner,
    });

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      error: `Some payslips are not draft payslips of batch ${batchId}`,
    });
    expect(context.consoleError).toHaveBeenCalled();
  });

  test("answers 400 without payslip", async () => {
    const response = await carryOver({
      batchId: await seed(),
      payslipIds: [],
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });

  test("answers 400 for the draft status", async () => {
    const batchId = await seed();
    const payslipId = await createPayslip({ batchId });

    const response = await carryOver({
      batchId,
      payslipIds: [payslipId],
      status: PayslipStatus.DRAFT,
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });

  test("changes nothing for a user outside the organization", async () => {
    const batchId = await seed();
    const payslipId = await createPayslip({ batchId });

    const response = await carryOver({ batchId, payslipIds: [payslipId], user: context.outsider });

    expect(response.status).toBe(500);
    expect(context.consoleError).toHaveBeenCalled();
    expect(await payslipStatus(payslipId)).toBe(PayslipStatus.DRAFT);
  });

  test("answers 400 for an invalid batch id", async () => {
    const response = await carryOver({
      batchId: "not-a-uuid",
      payslipIds: [crypto.randomUUID()],
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });
});
