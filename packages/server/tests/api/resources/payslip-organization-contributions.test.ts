import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import {
  CivilStatus,
  ContributionPayer,
  DbSchema,
  LegalSex,
  OrganizationContribution,
  PayslipContributionPayer,
  PayslipStatus,
} from "@usenullish/nullish-schema/db";
import { eq } from "drizzle-orm";
import { PayslipOrganizationContributionsHandlers } from "../../../src/api/resources/_payslip-organization-contributions";
import { insertEmployment, ResourceTest, workingScheduleIdOf } from "./_test-utils";

const batches = DbSchema.Payroll.Batches.BatchesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const contributions = DbSchema.Payroll.Payslips.PayslipOrganizationContributionsSchema;
const rates = DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;

const rootPath = "/payroll/payslip-organization-contributions";

describe("payslip organization contributions", () => {
  const context = ResourceTest.init({ resource: PayslipOrganizationContributionsHandlers });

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

  const rateId = async (): Promise<string> => {
    const [rate] = await context.db
      .insert(rates)
      .values({
        organizationId: context.organizationId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        startOn: new Date("2026-01-01"),
        payer: ContributionPayer.EMPLOYER,
        rate: 0.5,
      })
      .returning();
    assertNonNullish(rate);
    return rate.id;
  };

  const seed = async (): Promise<{ id: string; payslipId: string }> => {
    const payslipId = await createPayslip();

    const [row] = await context.db
      .insert(contributions)
      .values({
        organizationId: context.organizationId,
        payslipId,
        organizationContributionRateId: await rateId(),
        payer: PayslipContributionPayer.EMPLOYER,
        base: 600000n,
      })
      .returning();
    assertNonNullish(row);
    return { id: row.id, payslipId };
  };

  const read = async (id: string) => {
    const [row] = await context.db.select().from(contributions).where(eq(contributions.id, id));
    return row;
  };

  const issue = (payslipId: string) =>
    context.db
      .update(payslips)
      .set({ status: PayslipStatus.ISSUED })
      .where(eq(payslips.id, payslipId));

  describe("get", () => {
    test("returns the contribution", async () => {
      const { id } = await seed();

      const response = await context.request({ path: `${rootPath}/${id}`, user: context.owner });

      expect(response.status).toBe(200);

      const { contribution } =
        ApiSchema.PayslipOrganizationContributions.GetPayslipOrganizationContributionResponseSchema.parse(
          await response.json(),
        );

      expect(contribution?.id).toBe(id);
      expect(contribution?.base).toBe(600000n);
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
        body: { version: row.version, base: { __bigint__: "300000" } },
      });

      expect(response.status).toBe(401);
      expect((await read(id))?.base).toBe(600000n);
    });

    test("changes the base, recomputes the amount and bumps the version", async () => {
      const { id } = await seed();
      const row = await read(id);
      assertNonNullish(row);

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "PATCH",
        user: context.owner,
        body: { version: row.version, base: { __bigint__: "300000" } },
      });

      expect(response.status).toBe(200);

      const { contribution } =
        ApiSchema.PayslipOrganizationContributions.UpdatePayslipOrganizationContributionResponseSchema.parse(
          await response.json(),
        );

      expect(contribution.base).toBe(300000n);
      expect(contribution.amount).toBe(1500n);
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
        body: { version: row.version, base: { __bigint__: "300000" } },
      });

      expect(response.ok).toBeFalse();
      expect(context.consoleError).toHaveBeenCalled();
      expect((await read(id))?.base).toBe(600000n);
    });

    test("refuses a contribution of an issued payslip", async () => {
      const { id, payslipId } = await seed();
      const row = await read(id);
      assertNonNullish(row);
      await issue(payslipId);

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "PATCH",
        user: context.owner,
        body: { version: row.version, base: { __bigint__: "300000" } },
      });

      expect(response.ok).toBeFalse();
      expect(context.consoleError).toHaveBeenCalled();
      expect((await read(id))?.base).toBe(600000n);
    });
  });

  describe("delete", () => {
    test("answers 401 without a session", async () => {
      const { id } = await seed();

      const response = await context.request({ path: `${rootPath}/${id}`, method: "DELETE" });

      expect(response.status).toBe(401);
      expect(await read(id)).toBeDefined();
    });

    test("deletes the contribution", async () => {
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

    test("refuses a contribution of an issued payslip", async () => {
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
