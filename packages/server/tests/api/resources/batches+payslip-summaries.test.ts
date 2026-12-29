import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { CivilStatus, DbSchema, LegalSex, PayslipStatus } from "@usenullish/nullish-schema/db";
import { eq } from "drizzle-orm";
import { PayslipSummariesHandlers } from "../../../src/api/resources/_batches+payslip-summaries";
import { insertEmployment, ResourceTest, workingScheduleIdOf } from "./_test-utils";

const LIST_QUERY = "limit=100&offset=0&sort=createdAt&direction=asc";

const batches = DbSchema.Payroll.Batches.BatchesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;

describe("batch payslip summaries", () => {
  const context = ResourceTest.init({ resource: PayslipSummariesHandlers });

  const path = ({ batchId, query = LIST_QUERY }: { batchId: string; query?: string }) =>
    `/payroll/batches/${batchId}/payslip-summaries?${query}`;

  const { GetPayslipSummariesResponseSchema: schema } = ApiSchema.PayslipSummaries;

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

  const createPayslip = async (batchId: string): Promise<string> => {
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

    const [row] = await context.db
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
    assertNonNullish(row);
    return row.id;
  };

  test("answers 401 without a session", async () => {
    const response = await context.request({ path: path({ batchId: await createBatch() }) });

    expect(response.status).toBe(401);
  });

  test("lists the payslips of the batch with their employee, decoded", async () => {
    const batchId = await createBatch();
    const payslipId = await createPayslip(batchId);

    const response = await context.request({ path: path({ batchId }), user: context.owner });

    expect(response.status).toBe(200);

    const { data } = schema.parse(await response.json());

    expect(data).toHaveLength(1);

    const [summary] = data;

    expect(summary?.payslip.id).toBe(payslipId);
    expect(summary?.payslip.status).toBe(PayslipStatus.DRAFT);
    expect(summary?.payslip.startOn).toBeInstanceOf(Date);
    expect(summary?.employee.lastName).toBe("Muster");
    expect(summary?.aggregates).toEqual({ grossAmount: 0n, toPayAmount: 0n });
  });

  test("returns the total of the payslips with count=exact", async () => {
    const batchId = await createBatch();
    await createPayslip(batchId);
    await createPayslip(batchId);

    const response = await context.request({
      path: path({
        batchId,
        query: "limit=1&offset=0&sort=createdAt&direction=asc&count=exact",
      }),
      user: context.owner,
    });

    expect(response.status).toBe(200);

    const { data, pagination } = schema.parse(await response.json());

    expect(data).toHaveLength(1);
    expect(pagination).toEqual({ total: 2 });
  });

  test("lists nothing for a batch without payslips", async () => {
    const batchId = await createBatch();
    await createPayslip(await createBatch());

    const response = await context.request({ path: path({ batchId }), user: context.owner });

    expect(response.status).toBe(200);

    const { data } = schema.parse(await response.json());

    expect(data).toEqual([]);
  });

  test("lists nothing to a user outside the organization", async () => {
    const batchId = await createBatch();
    await createPayslip(batchId);

    const response = await context.request({ path: path({ batchId }), user: context.outsider });

    expect(response.status).toBe(200);

    const { data } = schema.parse(await response.json());

    expect(data).toEqual([]);
  });

  test("answers 400 for an unknown sort field", async () => {
    const response = await context.request({
      path: path({
        batchId: await createBatch(),
        query: "limit=100&offset=0&sort=unknown&direction=asc",
      }),
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });

  test("answers 400 without the list query", async () => {
    const response = await context.request({
      path: path({ batchId: await createBatch(), query: "" }),
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });

  test("answers 400 for an invalid batch id", async () => {
    const response = await context.request({
      path: path({ batchId: "not-a-uuid" }),
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });

  describe("get by id", () => {
    const getPath = (payslipId: string): string => `/payroll/payslip-summaries/${payslipId}`;

    const { GetPayslipSummaryResponseSchema: getSchema } = ApiSchema.PayslipSummaries;

    test("answers 401 without a session", async () => {
      const response = await context.request({
        path: getPath(await createPayslip(await createBatch())),
      });

      expect(response.status).toBe(401);
    });

    test("returns the payslip with its employee and its aggregates, decoded", async () => {
      const payslipId = await createPayslip(await createBatch());

      const response = await context.request({ path: getPath(payslipId), user: context.owner });

      expect(response.status).toBe(200);

      const { payslipSummary } = getSchema.parse(await response.json());

      expect(payslipSummary?.payslip.id).toBe(payslipId);
      expect(payslipSummary?.payslip.status).toBe(PayslipStatus.DRAFT);
      expect(payslipSummary?.payslip.startOn).toBeInstanceOf(Date);
      expect(payslipSummary?.employee.lastName).toBe("Muster");
      expect(payslipSummary?.aggregates).toEqual({ grossAmount: 0n, toPayAmount: 0n });
    });

    test("answers 404 to a user outside the organization", async () => {
      const response = await context.request({
        path: getPath(await createPayslip(await createBatch())),
        user: context.outsider,
      });

      expect(response.status).toBe(404);
    });

    test("answers 404 for a payslip that does not exist", async () => {
      const response = await context.request({
        path: getPath(crypto.randomUUID()),
        user: context.owner,
      });

      expect(response.status).toBe(404);
    });

    test("answers 400 for an invalid id", async () => {
      const response = await context.request({ path: getPath("not-a-uuid"), user: context.owner });

      expect(response.status).toBe(400);
    });
  });
});
