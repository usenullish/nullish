import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { CivilStatus, DbSchema, LegalSex, PayslipStatus } from "@usenullish/nullish-schema/db";
import { eq } from "drizzle-orm";
import { PayslipsHandlers } from "../../../src/api/resources/_payslips";
import { insertEmployment, ResourceTest, workingScheduleIdOf } from "./_test-utils";

const batches = DbSchema.Payroll.Batches.BatchesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;

const rootPath = "/payroll/payslips";

describe("payslips", () => {
  const context = ResourceTest.init({ resource: PayslipsHandlers });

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

  const read = async (id: string) => {
    const [row] = await context.db.select().from(payslips).where(eq(payslips.id, id));
    return row;
  };

  const issue = (id: string) =>
    context.db.update(payslips).set({ status: PayslipStatus.ISSUED }).where(eq(payslips.id, id));

  describe("delete", () => {
    test("answers 401 without a session", async () => {
      const id = await createPayslip();

      const response = await context.request({ path: `${rootPath}/${id}`, method: "DELETE" });

      expect(response.status).toBe(401);
      expect(await read(id)).toBeDefined();
    });

    test("deletes a draft payslip", async () => {
      const id = await createPayslip();

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "DELETE",
        user: context.owner,
      });

      expect(response.status).toBe(204);
      expect(await read(id)).toBeUndefined();
    });

    test("answers 404 to a user outside the organization", async () => {
      const id = await createPayslip();

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "DELETE",
        user: context.outsider,
      });

      expect(response.status).toBe(404);
      expect(await read(id)).toBeDefined();
    });

    test("refuses an issued payslip", async () => {
      const id = await createPayslip();
      await issue(id);

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "DELETE",
        user: context.owner,
      });

      expect(response.ok).toBeFalse();
      expect(context.consoleError).toHaveBeenCalled();
      expect(await read(id)).toBeDefined();
    });

    test("answers 400 for an invalid id", async () => {
      const response = await context.request({
        path: `${rootPath}/not-a-uuid`,
        method: "DELETE",
        user: context.owner,
      });

      expect(response.status).toBe(400);
    });
  });
});
