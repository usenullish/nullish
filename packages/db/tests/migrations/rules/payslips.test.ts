import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { assertNonNullish } from "@usenullish/nullish-common";
import {
  OrganizationContribution,
  ContributionPayer,
  PayslipStatus,
  Rounding,
  StatutoryContribution,
} from "@usenullish/nullish-schema/db";
import {
  accountingSettings,
  accountingSettingsRow,
  causeMessage,
  organizationContributionRates,
  createEmployee,
  createEmployment,
  createOrganization,
  createPayslip,
  createWage,
  employments,
  payslipContributions,
  payslipLines,
  payslips,
  payslipStatutoryContributions,
  payrollSettings,
  payrollSettingsRow,
  resetDb,
  seedUsers,
  statutoryContributionRates,
  wageTypeByCode,
  wages,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("payslips", () => {
  let organizationId: string;
  let employmentId: string;
  let monthlySalaryId: string;
  let statutoryRateId: string;
  let organizationContributionRateId: string;

  const setStatus = (payslipId: string, status: PayslipStatus) =>
    db.update(payslips).set({ status }).where(eq(payslips.id, payslipId)).returning();

  const issuedPayslip = async (): Promise<string> => {
    const payslipId = await createPayslip(db, organizationId, employmentId);
    await setStatus(payslipId, PayslipStatus.ISSUED);
    return payslipId;
  };

  const insertLine = (values: Partial<typeof payslipLines.$inferInsert> & { payslipId: string }) =>
    db
      .insert(payslipLines)
      .values({
        organizationId,
        wageTypeId: monthlySalaryId,
        quantity: 1,
        unitPrice: 700000n,
        amount: 0n,
        ...values,
      })
      .returning();

  const insertStatutoryContribution = (
    values: Partial<typeof payslipStatutoryContributions.$inferInsert> & { payslipId: string },
  ) =>
    db
      .insert(payslipStatutoryContributions)
      .values({
        organizationId,
        statutoryContributionRateId: statutoryRateId,
        payer: ContributionPayer.EMPLOYEE,
        base: 700000n,
        amount: 0n,
        ...values,
      })
      .returning();

  const insertContribution = (
    values: Partial<typeof payslipContributions.$inferInsert> & { payslipId: string },
  ) =>
    db
      .insert(payslipContributions)
      .values({
        organizationId,
        organizationContributionRateId,
        payer: ContributionPayer.EMPLOYEE,
        base: 700000n,
        amount: 0n,
        ...values,
      })
      .returning();

  const insertOrganizationContributionRate = async (
    rateOrganizationId: string,
  ): Promise<string> => {
    const [row] = await db
      .insert(organizationContributionRates)
      .values({
        organizationId: rateOrganizationId,
        contribution: OrganizationContribution.SICKNESS_INSURANCE,
        startOn: new Date("2026-01-01"),
        payer: ContributionPayer.EMPLOYEE,
        rate: 1.05,
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    const [rate] = await db
      .select()
      .from(statutoryContributionRates)
      .where(eq(statutoryContributionRates.contribution, StatutoryContribution.SOCIAL_SECURITY));
    assertNonNullish(rate);
    statutoryRateId = rate.id;
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization(db);
    const employeeId = await createEmployee(db, organizationId);
    employmentId = await createEmployment(db, organizationId, employeeId);
    ({ id: monthlySalaryId } = await wageTypeByCode(db, organizationId, "1000"));
    organizationContributionRateId = await insertOrganizationContributionRate(organizationId);
  });

  describe("payslips_end_after_start", () => {
    test("rejects a payslip ending before it starts", async () => {
      const error = await createPayslip(db, organizationId, employmentId, {
        startOn: new Date("2026-01-31"),
        endOn: new Date("2026-01-01"),
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("payslips_end_after_start");
    });
  });

  describe("payslips_no_overlap", () => {
    test("rejects a second payslip of the employment for the same days", async () => {
      await createPayslip(db, organizationId, employmentId);

      const error = await createPayslip(db, organizationId, employmentId, {
        startOn: new Date("2026-01-15"),
        endOn: new Date("2026-01-31"),
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("payslips_no_overlap");
    });

    test("accepts the payslip of the next month", async () => {
      await createPayslip(db, organizationId, employmentId);

      const payslipId = await createPayslip(db, organizationId, employmentId, {
        startOn: new Date("2026-02-01"),
        endOn: new Date("2026-02-28"),
      });

      expect(payslipId).toBeString();
    });

    test("accepts a payslip after the employment ended", async () => {
      await db
        .update(employments)
        .set({ endOn: new Date("2026-01-31") })
        .where(eq(employments.id, employmentId));

      const payslipId = await createPayslip(db, organizationId, employmentId, {
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-03-31"),
      });

      expect(payslipId).toBeString();
    });
  });

  describe("check_payslips_organization", () => {
    test("rejects a payslip with another organization than its employment", async () => {
      const otherOrganizationId = await createOrganization(db);

      const error = await createPayslip(db, otherOrganizationId, employmentId).catch(
        (e: unknown) => e,
      );

      expect(causeMessage(error)).toContain(
        "organization_id must match the parent payroll.employments",
      );
    });
  });

  describe("check_new_payslip_is_draft", () => {
    test("rejects a payslip created as issued", async () => {
      const error = await db
        .insert(payslips)
        .values({
          organizationId,
          employmentId,
          startOn: new Date("2026-01-01"),
          endOn: new Date("2026-01-31"),
          currency: "CHF",
          status: PayslipStatus.ISSUED,
        })
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("New payslips must be created with status draft");
    });
  });

  describe("check_payslip_status_transition", () => {
    test("issues a draft and pays it", async () => {
      const payslipId = await issuedPayslip();

      const [row] = await setStatus(payslipId, PayslipStatus.PAID);

      expect(row?.status).toBe(PayslipStatus.PAID);
    });

    test("rejects paying a draft", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);

      const error = await setStatus(payslipId, PayslipStatus.PAID).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("Invalid payslip status transition: draft -> paid");
    });

    test("rejects turning an issued payslip back into a draft", async () => {
      const payslipId = await issuedPayslip();

      const error = await setStatus(payslipId, PayslipStatus.DRAFT).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("Invalid payslip status transition: issued -> draft");
    });

    test("rejects turning a paid payslip back into issued", async () => {
      const payslipId = await issuedPayslip();
      await setStatus(payslipId, PayslipStatus.PAID);

      const error = await setStatus(payslipId, PayslipStatus.ISSUED).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("Invalid payslip status transition: paid -> issued");
    });
  });

  describe("check_payslips_employment_immutable", () => {
    test("rejects moving a draft to another employment", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      const otherEmployeeId = await createEmployee(db, organizationId);
      const otherEmploymentId = await createEmployment(db, organizationId, otherEmployeeId);

      const error = await db
        .update(payslips)
        .set({ employmentId: otherEmploymentId })
        .where(eq(payslips.id, payslipId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("employment_id cannot be changed once set");
    });
  });

  describe("check_payslip_editable", () => {
    test("accepts changing the dates of a draft", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);

      const [row] = await db
        .update(payslips)
        .set({ endOn: new Date("2026-01-15") })
        .where(eq(payslips.id, payslipId))
        .returning();

      expect(row?.endOn).toEqual(new Date("2026-01-15"));
    });

    test("rejects changing the dates of an issued payslip", async () => {
      const payslipId = await issuedPayslip();

      const error = await db
        .update(payslips)
        .set({ endOn: new Date("2026-01-15") })
        .where(eq(payslips.id, payslipId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("is issued and cannot be modified");
    });
  });

  describe("check_payslip_deletable_only_if_draft", () => {
    test("deletes a draft with its lines and contributions", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      await insertLine({ payslipId });
      await insertStatutoryContribution({ payslipId });
      await insertContribution({ payslipId });

      await db.delete(payslips).where(eq(payslips.id, payslipId));

      const rows = await db
        .select()
        .from(payslipLines)
        .where(eq(payslipLines.payslipId, payslipId));

      expect(rows).toEqual([]);
    });

    test("rejects deleting an issued payslip", async () => {
      const payslipId = await issuedPayslip();

      const error = await db
        .delete(payslips)
        .where(eq(payslips.id, payslipId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("is issued and cannot be deleted");
    });
  });

  describe("check_payslip_row_editable", () => {
    test("accepts a line on a draft", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);

      const [row] = await insertLine({ payslipId });

      expect(row?.amount).toBe(700000n);
    });

    test("rejects a line on an issued payslip", async () => {
      const payslipId = await issuedPayslip();

      const error = await insertLine({ payslipId }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("is issued and its rows cannot be modified");
    });

    test("rejects changing a line of an issued payslip", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      const [line] = await insertLine({ payslipId });
      assertNonNullish(line);
      await setStatus(payslipId, PayslipStatus.ISSUED);

      const error = await db
        .update(payslipLines)
        .set({ amount: 1n })
        .where(eq(payslipLines.id, line.id))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("is issued and its rows cannot be modified");
    });

    test("rejects deleting a statutory contribution of an issued payslip", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      const [contribution] = await insertStatutoryContribution({ payslipId });
      assertNonNullish(contribution);
      await setStatus(payslipId, PayslipStatus.ISSUED);

      const error = await db
        .delete(payslipStatutoryContributions)
        .where(eq(payslipStatutoryContributions.id, contribution.id))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("is issued and its rows cannot be modified");
    });

    test("rejects a contribution on a paid payslip", async () => {
      const payslipId = await issuedPayslip();
      await setStatus(payslipId, PayslipStatus.PAID);

      const error = await insertContribution({ payslipId }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("is paid and its rows cannot be modified");
    });
  });

  describe("check_lines_organization", () => {
    test("rejects a line with another organization than its payslip", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      const otherOrganizationId = await createOrganization(db);

      const error = await insertLine({ payslipId, organizationId: otherOrganizationId }).catch(
        (e: unknown) => e,
      );

      expect(causeMessage(error)).toContain(
        "organization_id must match the parent payroll.payslips",
      );
    });

    test("rejects a wage type of another organization", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      const otherOrganizationId = await createOrganization(db);
      const { id: otherWageTypeId } = await wageTypeByCode(db, otherOrganizationId, "1000");

      const error = await insertLine({ payslipId, wageTypeId: otherWageTypeId }).catch(
        (e: unknown) => e,
      );

      expect(causeMessage(error)).toContain("organization_id must match the payroll.wage_types");
    });
  });

  describe("check_statutory_contributions_organization", () => {
    test("rejects a statutory contribution with another organization than its payslip", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      const otherOrganizationId = await createOrganization(db);

      const error = await insertStatutoryContribution({
        payslipId,
        organizationId: otherOrganizationId,
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain(
        "organization_id must match the parent payroll.payslips",
      );
    });
  });

  describe("check_contributions_organization", () => {
    test("rejects a rate of another organization", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      const otherOrganizationId = await createOrganization(db);
      const otherRateId = await insertOrganizationContributionRate(otherOrganizationId);

      const error = await insertContribution({
        payslipId,
        organizationContributionRateId: otherRateId,
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain(
        "organization_id must match the payroll.organization_contribution_rates",
      );
    });
  });

  describe("contributions_payer_single", () => {
    test("rejects a statutory contribution paid by the employee and the employer", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);

      const error = await insertStatutoryContribution({
        payslipId,
        payer: ContributionPayer.EMPLOYEE_AND_EMPLOYER,
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("statutory_contributions_payer_single");
    });

    test("rejects a contribution paid by the employee and the employer", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);

      const error = await insertContribution({
        payslipId,
        payer: ContributionPayer.EMPLOYEE_AND_EMPLOYER,
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("contributions_payer_single");
    });
  });

  describe("employment with payslips", () => {
    test("rejects deleting an employment that has a payslip", async () => {
      await createPayslip(db, organizationId, employmentId);

      const error = await db
        .delete(employments)
        .where(eq(employments.id, employmentId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("payslips_employment_id");
    });
  });

  describe("check_wages_no_draft_payslip", () => {
    test("rejects a wage starting during a draft", async () => {
      await createPayslip(db, organizationId, employmentId);

      const error = await createWage(db, organizationId, employmentId, monthlySalaryId).catch(
        (e: unknown) => e,
      );

      expect(causeMessage(error)).toContain("A draft payslip covers the dates of the wage");
    });

    test("rejects changing a wage covered by a draft", async () => {
      const wageId = await createWage(db, organizationId, employmentId, monthlySalaryId);
      await createPayslip(db, organizationId, employmentId);

      const error = await db
        .update(wages)
        .set({ unitPrice: 750000n })
        .where(eq(wages.id, wageId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("A draft payslip covers the wage");
    });

    test("rejects deleting a wage covered by a draft", async () => {
      const wageId = await createWage(db, organizationId, employmentId, monthlySalaryId);
      await createPayslip(db, organizationId, employmentId);

      const error = await db
        .delete(wages)
        .where(eq(wages.id, wageId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("A draft payslip covers the wage");
    });

    test("accepts a raise starting after the draft", async () => {
      await createWage(db, organizationId, employmentId, monthlySalaryId, {
        endOn: new Date("2026-01-31"),
      });
      await createPayslip(db, organizationId, employmentId);

      const wageId = await createWage(db, organizationId, employmentId, monthlySalaryId, {
        startOn: new Date("2026-02-01"),
      });

      expect(wageId).toBeString();
    });

    test("accepts changing a wage once its payslip is issued", async () => {
      const wageId = await createWage(db, organizationId, employmentId, monthlySalaryId);
      await issuedPayslip();

      const [row] = await db
        .update(wages)
        .set({ endOn: new Date("2026-06-30") })
        .where(eq(wages.id, wageId))
        .returning();

      expect(row?.endOn).toEqual(new Date("2026-06-30"));
    });
  });

  describe("check_payslips_base_currency_rate", () => {
    test("rejects an exchange rate other than 1 in the base currency", async () => {
      const error = await createPayslip(db, organizationId, employmentId, {
        exchangeRate: 2,
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain(
        "exchange_rate must be 1 when currency (CHF) matches base currency (CHF)",
      );
    });

    test("accepts an exchange rate in another currency", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId, {
        currency: "EUR",
        exchangeRate: 0.93,
      });

      const [row] = await db.select().from(payslips).where(eq(payslips.id, payslipId));

      expect(row?.exchangeRate).toBe(0.93);
    });
  });

  describe("check_payslips_exchange_rate_positive", () => {
    test("rejects an exchange rate of zero", async () => {
      const error = await createPayslip(db, organizationId, employmentId, {
        currency: "EUR",
        exchangeRate: 0,
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("exchange_rate must be greater than 0");
    });
  });

  describe("check_payslip_editable currency", () => {
    test("rejects changing the currency of an issued payslip", async () => {
      const payslipId = await issuedPayslip();

      const error = await db
        .update(payslips)
        .set({ currency: "EUR", exchangeRate: 0.93 })
        .where(eq(payslips.id, payslipId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("is issued and cannot be modified");
    });
  });

  describe("check_accounting_settings_base_currency_payslips", () => {
    test("rejects changing the base currency once the organization has a payslip", async () => {
      await createPayslip(db, organizationId, employmentId);
      const settings = await accountingSettingsRow(db, organizationId);

      const error = await db
        .update(accountingSettings)
        .set({ baseCurrency: "EUR" })
        .where(eq(accountingSettings.id, settings.id))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain(
        "base_currency cannot be changed once the organization has payslips",
      );
    });
  });

  describe("compute_lines_amount", () => {
    const setRounding = async (rounding: Rounding) => {
      const settings = await payrollSettingsRow(db, organizationId);
      await db.update(payrollSettings).set({ rounding }).where(eq(payrollSettings.id, settings.id));
    };

    test("computes the quantity × the unit price whatever the caller sets", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);

      const [line] = await insertLine({ payslipId, unitPrice: 700000n, amount: 1n });

      expect(line?.amount).toBe(700000n);
    });

    test("rounds to five units by default", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);

      const [line] = await insertLine({ payslipId, quantity: 1.5, unitPrice: 1234n });

      expect(line?.amount).toBe(1850n);
    });

    test("rounds half away from zero", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);

      const [line] = await insertLine({ payslipId, quantity: 0.5, unitPrice: 2475n });

      expect(line?.amount).toBe(1240n);
    });

    test("rounds a negative correction", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);

      const [line] = await insertLine({ payslipId, quantity: 1, unitPrice: -1237n });

      expect(line?.amount).toBe(-1235n);
    });

    test("rounds to the unit when the settings say so", async () => {
      await setRounding(Rounding.UNIT);
      const payslipId = await createPayslip(db, organizationId, employmentId);

      const [line] = await insertLine({ payslipId, quantity: 1.5, unitPrice: 1234n });

      expect(line?.amount).toBe(1851n);
    });

    test("rounds to the unit a payslip in another currency than the base currency", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId, {
        currency: "EUR",
        exchangeRate: 0.93,
      });

      const [line] = await insertLine({ payslipId, quantity: 1.5, unitPrice: 1234n });

      expect(line?.amount).toBe(1851n);
    });

    test("recomputes the amount when the quantity changes", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      const [line] = await insertLine({ payslipId, unitPrice: 700000n });
      assertNonNullish(line);

      const [updated] = await db
        .update(payslipLines)
        .set({ quantity: 2 })
        .where(eq(payslipLines.id, line.id))
        .returning();

      expect(updated?.amount).toBe(1400000n);
    });

    test("ignores an amount set by hand on update", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      const [line] = await insertLine({ payslipId, unitPrice: 700000n });
      assertNonNullish(line);

      const [updated] = await db
        .update(payslipLines)
        .set({ amount: 1n })
        .where(eq(payslipLines.id, line.id))
        .returning();

      expect(updated?.amount).toBe(700000n);
    });
  });

  describe("compute_statutory_contributions_amount", () => {
    test("computes the base × the statutory rate whatever the caller sets", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);

      const [row] = await insertStatutoryContribution({ payslipId, base: 700000n, amount: 1n });

      expect(row?.amount).toBe(37100n);
    });

    test("rounds to five units", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);

      const [row] = await insertStatutoryContribution({ payslipId, base: 123456n });

      expect(row?.amount).toBe(6545n);
    });
  });

  describe("compute_contributions_amount", () => {
    test("computes the base × the rate of the organization whatever the caller sets", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);

      const [row] = await insertContribution({ payslipId, base: 700000n, amount: 1n });

      expect(row?.amount).toBe(7350n);
    });

    test("rounds to five units", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);

      const [row] = await insertContribution({ payslipId, base: 123456n });

      expect(row?.amount).toBe(1295n);
    });
  });

  describe("check_payslips_wages_currency", () => {
    test("rejects a payslip in another currency than the wages of its period", async () => {
      await createWage(db, organizationId, employmentId, monthlySalaryId);

      const error = await createPayslip(db, organizationId, employmentId, {
        currency: "EUR",
        exchangeRate: 0.93,
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain(
        "must be in the currency of the wages of its employment over its period",
      );
    });

    test("accepts a payslip in any currency when its period has no wages", async () => {
      await createWage(db, organizationId, employmentId, monthlySalaryId, {
        endOn: new Date("2026-01-31"),
      });

      const payslipId = await createPayslip(db, organizationId, employmentId, {
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-03-31"),
        currency: "EUR",
        exchangeRate: 0.93,
      });

      const [row] = await db.select().from(payslips).where(eq(payslips.id, payslipId));

      expect(row?.currency).toBe("EUR");
    });
  });

  describe("check_wages_currency payslips", () => {
    test("rejects a wage in another currency than an issued payslip of its dates", async () => {
      await issuedPayslip();

      const error = await db
        .insert(wages)
        .values({
          organizationId,
          employmentId,
          wageTypeId: monthlySalaryId,
          startOn: new Date("2026-01-01"),
          quantity: 1,
          unitPrice: 700000n,
          currency: "EUR",
        })
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain(
        "must be in the currency of the payslips of its employment",
      );
    });
  });

  describe("check_payroll_settings_no_draft_payslip", () => {
    const setRounding = async (rounding: Rounding) => {
      const settings = await payrollSettingsRow(db, organizationId);
      return db
        .update(payrollSettings)
        .set({ rounding })
        .where(eq(payrollSettings.id, settings.id))
        .returning();
    };

    test("rejects changing the rounding while a draft exists", async () => {
      await createPayslip(db, organizationId, employmentId);

      const error = await setRounding(Rounding.UNIT).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain(
        "The rounding cannot be changed while the organization has draft payslips",
      );
    });

    test("accepts changing the rounding once the payslips are issued", async () => {
      await issuedPayslip();

      const [row] = await setRounding(Rounding.UNIT);

      expect(row?.rounding).toBe(Rounding.UNIT);
    });
  });

  describe("check_payslip_currency_no_rows", () => {
    test("rejects changing the currency of a draft that has lines", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      await insertLine({ payslipId });

      const error = await db
        .update(payslips)
        .set({ currency: "EUR", exchangeRate: 0.93 })
        .where(eq(payslips.id, payslipId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("cannot be changed once it has lines or contributions");
    });

    test("accepts changing the currency of a draft without lines or contributions", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);

      const [row] = await db
        .update(payslips)
        .set({ currency: "EUR", exchangeRate: 0.93 })
        .where(eq(payslips.id, payslipId))
        .returning();

      expect(row?.currency).toBe("EUR");
    });
  });

  describe("check_organization_contribution_rates_no_draft_payslip", () => {
    const setRate = (rate: number) =>
      db
        .update(organizationContributionRates)
        .set({ rate })
        .where(eq(organizationContributionRates.id, organizationContributionRateId))
        .returning();

    test("rejects changing a rate used by a draft", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      await insertContribution({ payslipId });

      const error = await setRate(1.1).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("cannot be changed while draft payslips use it");
    });

    test("accepts changing a rate no draft uses", async () => {
      const [row] = await setRate(1.1);

      expect(row?.rate).toBe(1.1);
    });
  });
});
