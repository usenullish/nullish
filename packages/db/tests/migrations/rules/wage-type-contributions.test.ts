import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { PayslipStatus, WageTypeContribution } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  contributionsOf,
  createEmployeePayslip,
  createOrganization,
  payslipLines,
  payslips,
  resetDb,
  seedUsers,
  wageTypeByCode,
  wageTypeContributions,
  wageTypes,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("wage type contributions", () => {
  let organizationId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization(db);
  });

  describe("wage_type_contributions_wage_type_contribution_uidx", () => {
    test("rejects the same contribution twice for a wage type", async () => {
      const { id: monthlySalaryId } = await wageTypeByCode(db, organizationId, "1000");

      const error = await db
        .insert(wageTypeContributions)
        .values({
          organizationId,
          wageTypeId: monthlySalaryId,
          contribution: WageTypeContribution.SOCIAL_SECURITY,
        })
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("wage_type_contributions_wage_type_contribution_uidx");
    });
  });

  describe("check_wage_type_contributions_organization", () => {
    test("rejects a contribution with another organization than its wage type", async () => {
      const { id: childAllowanceId } = await wageTypeByCode(db, organizationId, "3000");
      const otherOrganizationId = await createOrganization(db);

      const error = await db
        .insert(wageTypeContributions)
        .values({
          organizationId: otherOrganizationId,
          wageTypeId: childAllowanceId,
          contribution: WageTypeContribution.SOCIAL_SECURITY,
        })
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain(
        "organization_id must match the parent payroll.wage_types",
      );
    });
  });

  describe("check_wage_type_contributions_no_payslip", () => {
    const createPayslipWithLine = async (wageTypeId: string): Promise<string> => {
      const payslipId = await createEmployeePayslip(db, organizationId);
      await db
        .insert(payslipLines)
        .values({ organizationId, payslipId, wageTypeId, quantity: 1, unitPrice: 700000n });
      return payslipId;
    };

    const issue = (payslipId: string) =>
      db.update(payslips).set({ status: PayslipStatus.ISSUED }).where(eq(payslips.id, payslipId));

    const insertSocialSecurity = (wageTypeId: string) =>
      db.insert(wageTypeContributions).values({
        organizationId,
        wageTypeId,
        contribution: WageTypeContribution.SOCIAL_SECURITY,
      });

    const deleteContributions = (wageTypeId: string) =>
      db.delete(wageTypeContributions).where(eq(wageTypeContributions.wageTypeId, wageTypeId));

    test("rejects adding a contribution to a wage type used by a draft", async () => {
      const { id: childAllowanceId } = await wageTypeByCode(db, organizationId, "3000");
      await createPayslipWithLine(childAllowanceId);

      const error = await insertSocialSecurity(childAllowanceId).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("cannot be changed while payslips use it");
    });

    test("rejects adding a contribution to a wage type used by an issued payslip", async () => {
      const { id: childAllowanceId } = await wageTypeByCode(db, organizationId, "3000");
      await issue(await createPayslipWithLine(childAllowanceId));

      const error = await insertSocialSecurity(childAllowanceId).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("cannot be changed while payslips use it");
    });

    test("rejects removing the contributions of a wage type used by a draft", async () => {
      const { id: monthlySalaryId } = await wageTypeByCode(db, organizationId, "1000");
      await createPayslipWithLine(monthlySalaryId);

      const error = await deleteContributions(monthlySalaryId).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("cannot be changed while payslips use it");
    });

    test("rejects removing the contributions of a wage type used by an issued payslip", async () => {
      const { id: monthlySalaryId } = await wageTypeByCode(db, organizationId, "1000");
      await issue(await createPayslipWithLine(monthlySalaryId));

      const error = await deleteContributions(monthlySalaryId).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("cannot be changed while payslips use it");
    });

    test("accepts saving again the contributions of a wage type used by a payslip", async () => {
      const { id: monthlySalaryId } = await wageTypeByCode(db, organizationId, "1000");
      await createPayslipWithLine(monthlySalaryId);
      const contributions = await contributionsOf(db, monthlySalaryId);

      await insertSocialSecurity(monthlySalaryId).onConflictDoNothing({
        target: [wageTypeContributions.wageTypeId, wageTypeContributions.contribution],
      });

      expect(await contributionsOf(db, monthlySalaryId)).toEqual(contributions);
    });

    test("accepts changing the contributions of a wage type no payslip uses", async () => {
      const { id: monthlySalaryId } = await wageTypeByCode(db, organizationId, "1000");
      const { id: childAllowanceId } = await wageTypeByCode(db, organizationId, "3000");
      await createPayslipWithLine(childAllowanceId);

      await deleteContributions(monthlySalaryId);

      expect(await contributionsOf(db, monthlySalaryId)).toEqual([]);
    });
  });

  test("deletes the contributions with their wage type", async () => {
    const { id: monthlySalaryId } = await wageTypeByCode(db, organizationId, "1000");

    await db.delete(wageTypes).where(eq(wageTypes.id, monthlySalaryId));

    expect(await contributionsOf(db, monthlySalaryId)).toEqual([]);
  });
});
