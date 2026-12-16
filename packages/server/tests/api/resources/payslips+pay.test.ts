import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema, CommonSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import { CivilStatus, DbSchema, LegalSex, PayslipStatus } from "@usenullish/nullish-schema/db";
import { and, eq } from "drizzle-orm";
import { PayslipsPayHandlers } from "../../../src/api/resources/_payslips+pay";
import {
  createPeriod,
  insertEmployment,
  ResourceTest,
  type TestUser,
  workingScheduleIdOf,
} from "./_test-utils";

const batches = DbSchema.Payroll.Batches.BatchesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const lines = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const wageTypes = DbSchema.Payroll.WageTypes.WageTypesSchema;

describe("payslip pay", () => {
  const context = ResourceTest.init({ resource: PayslipsPayHandlers });

  const body = { currency: "CHF", exchangeRate: 1, validOn: { __date__: "2026-03-25" } };

  const createDraftPayslip = async (): Promise<string> => {
    const { db, organizationId } = context;

    await createPeriod({ db, organizationId });

    const [batch] = await db
      .insert(batches)
      .values({
        organizationId,
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-03-31"),
      })
      .returning();
    assertNonNullish(batch);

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
      startOn: new Date("2026-01-01"),
      workingScheduleId: await workingScheduleIdOf({ db, organizationId }),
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
        batchId: batch.id,
        employmentId,
        positionId: position.id,
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-03-31"),
        currency: "CHF",
        exchangeRate: 1,
      })
      .returning();
    assertNonNullish(payslip);

    const [wageType] = await db
      .select({ id: wageTypes.id })
      .from(wageTypes)
      .where(and(eq(wageTypes.organizationId, organizationId), eq(wageTypes.code, "1000")));
    assertNonNullish(wageType);

    await db.insert(lines).values({
      organizationId,
      payslipId: payslip.id,
      wageTypeId: wageType.id,
      quantity: 1,
      unitPrice: 600000n,
    });

    return payslip.id;
  };

  const createIssuedPayslip = async (): Promise<string> => {
    const payslipId = await createDraftPayslip();

    await context.db
      .update(payslips)
      .set({ status: PayslipStatus.ISSUED })
      .where(eq(payslips.id, payslipId));

    return payslipId;
  };

  const payslipStatus = async (payslipId: string): Promise<PayslipStatus | undefined> => {
    const [row] = await context.db.select().from(payslips).where(eq(payslips.id, payslipId));
    return row?.status;
  };

  const pay = ({
    payslipId,
    user,
    payment = body,
  }: {
    payslipId: string;
    user?: TestUser;
    payment?: Record<string, unknown>;
  }): Promise<Response> =>
    context.request({
      path: `/payroll/payslips/${payslipId}/pay`,
      method: "POST",
      user,
      body: payment,
    });

  test("answers 401 without a session", async () => {
    const payslipId = await createIssuedPayslip();

    const response = await pay({ payslipId });

    expect(response.status).toBe(401);
    expect(await payslipStatus(payslipId)).toBe(PayslipStatus.ISSUED);
  });

  test("answers 400 for an invalid payslip id", async () => {
    const response = await pay({ payslipId: "not-a-uuid", user: context.owner });

    expect(response.status).toBe(400);
  });

  test("answers 400 without a currency", async () => {
    const payslipId = await createIssuedPayslip();

    const response = await pay({
      payslipId,
      user: context.owner,
      payment: { exchangeRate: 1, validOn: body.validOn },
    });

    expect(response.status).toBe(400);
    expect(await payslipStatus(payslipId)).toBe(PayslipStatus.ISSUED);
  });

  test("sets an issued payslip as paid", async () => {
    const payslipId = await createIssuedPayslip();

    const response = await pay({ payslipId, user: context.owner });

    expect(response.status).toBe(200);

    const { payslip } = ApiSchema.PayslipsPay.PayPayslipResponseSchema.parse(await response.json());

    expect(payslip.id).toBe(payslipId);
    expect(payslip.status).toBe(PayslipStatus.PAID);
    expect(await payslipStatus(payslipId)).toBe(PayslipStatus.PAID);
  });

  test("answers 422 with the reason for a draft payslip", async () => {
    const payslipId = await createDraftPayslip();

    const response = await pay({ payslipId, user: context.owner });

    expect(response.status).toBe(422);

    const { code, error } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(code).toBe(ErrorCode.REJECTED);
    expect(error).toContain(`Payslip ${payslipId} is draft`);
    expect(context.consoleError).toHaveBeenCalled();
    expect(await payslipStatus(payslipId)).toBe(PayslipStatus.DRAFT);
  });

  test("answers 422 with the reason for a currency other than the payslip", async () => {
    const payslipId = await createIssuedPayslip();

    const response = await pay({
      payslipId,
      user: context.owner,
      payment: { ...body, currency: "EUR", exchangeRate: 0.93 },
    });

    expect(response.status).toBe(422);

    const { code, error } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(code).toBe(ErrorCode.REJECTED);
    expect(error).toBe("Payment currency (EUR) must match payslip currency (CHF)");
    expect(context.consoleError).toHaveBeenCalled();
    expect(await payslipStatus(payslipId)).toBe(PayslipStatus.ISSUED);
  });

  test("answers 422 with the reason for a rate other than one in the base currency", async () => {
    const payslipId = await createIssuedPayslip();

    const response = await pay({
      payslipId,
      user: context.owner,
      payment: { ...body, exchangeRate: 0.95 },
    });

    expect(response.status).toBe(422);

    const { error } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(error).toContain("expected 1");
    expect(await payslipStatus(payslipId)).toBe(PayslipStatus.ISSUED);
  });

  test("changes nothing for a user outside the organization", async () => {
    const payslipId = await createIssuedPayslip();

    const response = await pay({ payslipId, user: context.outsider });

    expect(response.status).toBe(500);
    expect(context.consoleError).toHaveBeenCalled();
    expect(await payslipStatus(payslipId)).toBe(PayslipStatus.ISSUED);
  });
});
