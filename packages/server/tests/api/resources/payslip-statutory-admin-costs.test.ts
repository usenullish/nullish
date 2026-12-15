import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import {
  CivilStatus,
  ContributionPayer,
  DbSchema,
  LegalSex,
  PayslipContributionPayer,
  PayslipStatus,
  StatutoryContribution,
} from "@usenullish/nullish-schema/db";
import { eq } from "drizzle-orm";
import { PayslipStatutoryAdminCostsHandlers } from "../../../src/api/resources/_payslip-statutory-admin-costs";
import { insertEmployment, ResourceTest, workingScheduleIdOf } from "./_test-utils";

const batches = DbSchema.Payroll.Batches.BatchesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const adminCosts = DbSchema.Payroll.Payslips.PayslipStatutoryAdminCostsSchema;
const rates = DbSchema.Payroll.StatutoryAdminCostRates.StatutoryAdminCostRatesSchema;

const rootPath = "/payroll/payslip-admin-costs";

describe("payslip admin costs", () => {
  const context = ResourceTest.init({ resource: PayslipStatutoryAdminCostsHandlers });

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

  const seed = async (): Promise<{ id: string; payslipId: string }> => {
    const payslipId = await createPayslip();

    const [rate] = await context.db
      .insert(rates)
      .values({
        organizationId: context.organizationId,
        contribution: StatutoryContribution.SOCIAL_SECURITY,
        payer: ContributionPayer.EMPLOYER,
        rate: 2.55,
        startOn: new Date("2026-01-01"),
      })
      .returning();
    assertNonNullish(rate);

    const [row] = await context.db
      .insert(adminCosts)
      .values({
        organizationId: context.organizationId,
        payslipId,
        statutoryAdminCostRateId: rate.id,
        payer: PayslipContributionPayer.EMPLOYER,
        base: 100000n,
      })
      .returning();
    assertNonNullish(row);
    return { id: row.id, payslipId };
  };

  const read = async (id: string) => {
    const [row] = await context.db.select().from(adminCosts).where(eq(adminCosts.id, id));
    return row;
  };

  const issue = (payslipId: string) =>
    context.db
      .update(payslips)
      .set({ status: PayslipStatus.ISSUED })
      .where(eq(payslips.id, payslipId));

  describe("get", () => {
    test("returns the admin costs", async () => {
      const { id } = await seed();

      const response = await context.request({ path: `${rootPath}/${id}`, user: context.owner });

      expect(response.status).toBe(200);

      const { contribution } =
        ApiSchema.PayslipStatutoryAdminCosts.GetPayslipStatutoryAdminCostResponseSchema.parse(
          await response.json(),
        );

      expect(contribution?.id).toBe(id);
      expect(contribution?.base).toBe(100000n);
    });

    test("answers 404 to a user outside the organization", async () => {
      const { id } = await seed();

      const response = await context.request({
        path: `${rootPath}/${id}`,
        user: context.outsider,
      });

      expect(response.status).toBe(404);
    });

    test("answers 400 for an invalid id", async () => {
      const response = await context.request({
        path: `${rootPath}/not-a-uuid`,
        user: context.owner,
      });

      expect(response.status).toBe(400);
    });
  });

  describe("update", () => {
    test("answers 401 without a session", async () => {
      const { id } = await seed();
      const row = await read(id);
      assertNonNullish(row);

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "PATCH",
        body: { version: row.version, base: { __bigint__: "200000" } },
      });

      expect(response.status).toBe(401);
      expect((await read(id))?.base).toBe(100000n);
    });

    test("changes the base, recomputes the amount and bumps the version", async () => {
      const { id } = await seed();
      const row = await read(id);
      assertNonNullish(row);

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "PATCH",
        user: context.owner,
        body: { version: row.version, base: { __bigint__: "200000" } },
      });

      expect(response.status).toBe(200);

      const { contribution } =
        ApiSchema.PayslipStatutoryAdminCosts.UpdatePayslipStatutoryAdminCostResponseSchema.parse(
          await response.json(),
        );

      expect(contribution.base).toBe(200000n);
      expect(contribution.amount).toBe(5100n);
      expect(contribution.version).toBe(row.version + 1);
    });

    test("refuses a user outside the organization", async () => {
      const { id } = await seed();
      const row = await read(id);
      assertNonNullish(row);

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "PATCH",
        user: context.outsider,
        body: { version: row.version, base: { __bigint__: "200000" } },
      });

      expect(response.ok).toBeFalse();
      expect(context.consoleError).toHaveBeenCalled();
      expect((await read(id))?.base).toBe(100000n);
    });

    test("refuses the admin costs of an issued payslip", async () => {
      const { id, payslipId } = await seed();
      const row = await read(id);
      assertNonNullish(row);
      await issue(payslipId);

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "PATCH",
        user: context.owner,
        body: { version: row.version, base: { __bigint__: "200000" } },
      });

      expect(response.ok).toBeFalse();
      expect(context.consoleError).toHaveBeenCalled();
      expect((await read(id))?.base).toBe(100000n);
    });
  });

  describe("delete", () => {
    test("answers 401 without a session", async () => {
      const { id } = await seed();

      const response = await context.request({ path: `${rootPath}/${id}`, method: "DELETE" });

      expect(response.status).toBe(401);
      expect(await read(id)).toBeDefined();
    });

    test("deletes the admin costs", async () => {
      const { id } = await seed();

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "DELETE",
        user: context.owner,
      });

      expect(response.status).toBe(204);
      expect(await read(id)).toBeUndefined();
    });

    test("answers 404 to a user outside the organization", async () => {
      const { id } = await seed();

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "DELETE",
        user: context.outsider,
      });

      expect(response.status).toBe(404);
      expect(await read(id)).toBeDefined();
    });

    test("refuses the admin costs of an issued payslip", async () => {
      const { id, payslipId } = await seed();
      await issue(payslipId);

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
