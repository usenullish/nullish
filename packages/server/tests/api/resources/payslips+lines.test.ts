import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { CivilStatus, DbSchema, LegalSex } from "@usenullish/nullish-schema/db";
import { and, eq } from "drizzle-orm";
import { PayslipLinesHandlers } from "../../../src/api/resources/_payslips+lines";
import { insertEmployment, ResourceTest, workingScheduleIdOf } from "./_test-utils";

const LIST_QUERY = "limit=100&offset=0&sort=createdAt&direction=asc";

const batches = DbSchema.Payroll.Batches.BatchesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const payslipLines = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const wageTypes = DbSchema.Payroll.WageTypes.WageTypesSchema;

describe("payslip lines", () => {
  const context = ResourceTest.init({ resource: PayslipLinesHandlers });

  const path = ({ payslipId, query = LIST_QUERY }: { payslipId: string; query?: string }) =>
    `/payroll/payslips/${payslipId}/lines?${query}`;

  const { GetPayslipLinesResponseSchema: schema } = ApiSchema.PayslipLines;

  const createPayslip = async (): Promise<string> => {
    const [batch] = await context.db
      .insert(batches)
      .values({
        organizationId: context.organizationId,
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-03-31"),
      })
      .returning();
    assertNonNullish(batch);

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
        batchId: batch.id,
        employmentId,
        positionId: position.id,
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-03-31"),
        currency: "CHF",
      })
      .returning();
    assertNonNullish(payslip);
    return payslip.id;
  };

  const insertLine = async (payslipId: string): Promise<string> => {
    const [wageType] = await context.db
      .select()
      .from(wageTypes)
      .where(and(eq(wageTypes.organizationId, context.organizationId), eq(wageTypes.code, "1000")));
    assertNonNullish(wageType);

    const [line] = await context.db
      .insert(payslipLines)
      .values({
        organizationId: context.organizationId,
        payslipId,
        wageTypeId: wageType.id,
        quantity: 1,
        unitPrice: 600000n,
      })
      .returning();
    assertNonNullish(line);
    return line.id;
  };

  test("answers 401 without a session", async () => {
    const response = await context.request({ path: path({ payslipId: await createPayslip() }) });

    expect(response.status).toBe(401);
  });

  test("lists the lines of the payslip, decoded", async () => {
    const payslipId = await createPayslip();
    const lineId = await insertLine(payslipId);

    const response = await context.request({ path: path({ payslipId }), user: context.owner });

    expect(response.status).toBe(200);

    const { data } = schema.parse(await response.json());

    expect(data.map(({ id, unitPrice, amount }) => ({ id, unitPrice, amount }))).toEqual([
      { id: lineId, unitPrice: 600000n, amount: 600000n },
    ]);
  });

  test("lists nothing to a user outside the organization", async () => {
    const payslipId = await createPayslip();
    await insertLine(payslipId);

    const response = await context.request({ path: path({ payslipId }), user: context.outsider });

    expect(response.status).toBe(200);

    const { data } = schema.parse(await response.json());

    expect(data).toEqual([]);
  });

  test("answers 400 for an unknown sort field", async () => {
    const response = await context.request({
      path: path({
        payslipId: await createPayslip(),
        query: "limit=100&offset=0&sort=unknown&direction=asc",
      }),
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });

  test("answers 400 for an invalid payslip id", async () => {
    const response = await context.request({
      path: path({ payslipId: "not-a-uuid" }),
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });
});
