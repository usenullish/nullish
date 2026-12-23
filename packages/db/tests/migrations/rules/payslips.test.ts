import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { assertNonNullish, type Nullable } from "@usenullish/nullish-common";
import {
  OrganizationContribution,
  ContributionAmountMethod,
  ContributionPayer,
  ContributionPeriodicity,
  IndividualContribution,
  PayslipContributionPayer,
  PayslipStatus,
  Rounding,
  StatutoryContribution,
  WageTypeKind,
  WageRecurrence,
} from "@usenullish/nullish-schema/db";
import {
  accountingSettings,
  batchExchangeRates,
  accountingSettingsRow,
  causeMessage,
  organizationContributionRates,
  createEmployee,
  createEmployment,
  createBatch,
  createOrganization,
  createPayslip,
  createWage,
  employments,
  individualContributionAmounts,
  organizations,
  payslipIndividualContributions,
  payslipOrganizationContributions,
  payslipAggregates,
  payslipLines,
  payslips,
  payslipStatutoryContributions,
  payrollSettings,
  payrollSettingsRow,
  resetDb,
  seedUsers,
  statutoryContributionRates,
  wageTypeByCode,
  wageTypes,
  wages,
  positionOf,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("payslips", () => {
  let organizationId: string;
  let employmentId: string;
  let monthlySalaryId: string;
  let statutoryRateId: string;
  let organizationContributionRateId: string;
  let individualContributionAmountId: string;

  const setStatus = (payslipId: string, status: PayslipStatus) =>
    db.update(payslips).set({ status }).where(eq(payslips.id, payslipId)).returning();

  const issuedPayslip = async (): Promise<string> => {
    const payslipId = await createPayslip(db, organizationId, employmentId);
    await setStatus(payslipId, PayslipStatus.ISSUED);
    return payslipId;
  };

  const december = { startOn: new Date("2026-12-01"), endOn: new Date("2026-12-31") };

  const createYearlyWage = async ({
    wageEmploymentId = employmentId,
    startOn = new Date("2026-01-01"),
    endOn = null,
  }: {
    wageEmploymentId?: string;
    startOn?: Date;
    endOn?: Nullable<Date>;
  } = {}): Promise<string> => {
    const { id: wageTypeId } = await wageTypeByCode(db, organizationId, "1200");
    const [row] = await db
      .insert(wages)
      .values({
        organizationId,
        employmentId: wageEmploymentId,
        wageTypeId,
        startOn,
        endOn,
        quantity: 1,
        unitPrice: 600000n,
        currency: "CHF",
        recurrence: WageRecurrence.YEARLY,
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const insertLine = (values: Partial<typeof payslipLines.$inferInsert> & { payslipId: string }) =>
    db
      .insert(payslipLines)
      .values({
        organizationId,
        wageTypeId: monthlySalaryId,
        quantity: 1,
        unitPrice: 700000n,
        ...values,
      })
      .returning();

  const insertStatutoryContribution = (
    values: Partial<typeof payslipStatutoryContributions.$inferInsert> & {
      payslipId: string;
    },
  ) =>
    db
      .insert(payslipStatutoryContributions)
      .values({
        organizationId,
        statutoryContributionRateId: statutoryRateId,
        payer: PayslipContributionPayer.EMPLOYEE,
        base: 700000n,
        ...values,
      })
      .returning();

  const insertOrganizationContribution = (
    values: Partial<typeof payslipOrganizationContributions.$inferInsert> & {
      payslipId: string;
    },
  ) =>
    db
      .insert(payslipOrganizationContributions)
      .values({
        organizationId,
        organizationContributionRateId,
        payer: PayslipContributionPayer.EMPLOYEE,
        base: 700000n,
        ...values,
      })
      .returning();

  const insertIndividualContribution = (
    values: Partial<typeof payslipIndividualContributions.$inferInsert> & {
      payslipId: string;
    },
  ) =>
    db
      .insert(payslipIndividualContributions)
      .values({
        organizationId,
        individualContributionAmountId,
        payer: PayslipContributionPayer.EMPLOYER,
        amountMethod: ContributionAmountMethod.CALCULATED,
        ...values,
      })
      .returning();

  const insertIndividualContributionAmount = async (
    values: Partial<typeof individualContributionAmounts.$inferInsert> & {
      organizationId: string;
      employmentId: string;
    },
  ): Promise<string> => {
    const [row] = await db
      .insert(individualContributionAmounts)
      .values({
        contribution: IndividualContribution.OCCUPATIONAL_PENSION,
        startOn: new Date("2026-01-01"),
        payer: ContributionPayer.EMPLOYER,
        amount: 25000n,
        periodicity: ContributionPeriodicity.MONTHLY,
        currency: "CHF",
        ...values,
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const setIndividualContributionAmount = (amount: bigint) =>
    db
      .update(individualContributionAmounts)
      .set({ amount })
      .where(eq(individualContributionAmounts.id, individualContributionAmountId))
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
        batchId: await createBatch(db, organizationId),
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
          batchId: await createBatch(db, organizationId),
          employmentId,
          positionId: (await positionOf(db, employmentId)).id,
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
        .set({
          employmentId: otherEmploymentId,
          positionId: (await positionOf(db, otherEmploymentId)).id,
        })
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

    test("accepts moving a draft to another batch", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      const batchId = await createBatch(db, organizationId);

      const [row] = await db
        .update(payslips)
        .set({ batchId })
        .where(eq(payslips.id, payslipId))
        .returning();

      expect(row?.batchId).toBe(batchId);
    });

    test("rejects moving an issued payslip to another batch", async () => {
      const payslipId = await issuedPayslip();

      const error = await db
        .update(payslips)
        .set({ batchId: await createBatch(db, organizationId) })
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
      await insertOrganizationContribution({ payslipId });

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

    const moveLine = async ({ from, to }: { from: string; to: string }) =>
      db
        .update(payslipLines)
        .set({ payslipId: to })
        .where(eq(payslipLines.payslipId, from))
        .returning()
        .catch((e: unknown) => e);

    test("rejects moving a line of an issued payslip to a draft", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      await insertLine({ payslipId });
      await setStatus(payslipId, PayslipStatus.ISSUED);
      const draftId = await createPayslip(db, organizationId, employmentId, {
        startOn: new Date("2026-02-01"),
        endOn: new Date("2026-02-28"),
      });

      expect(causeMessage(await moveLine({ from: payslipId, to: draftId }))).toContain(
        "is issued and its rows cannot be modified",
      );
    });

    test("rejects moving a line of a draft to an issued payslip", async () => {
      const payslipId = await issuedPayslip();
      const draftId = await createPayslip(db, organizationId, employmentId, {
        startOn: new Date("2026-02-01"),
        endOn: new Date("2026-02-28"),
      });
      await insertLine({ payslipId: draftId });

      expect(causeMessage(await moveLine({ from: draftId, to: payslipId }))).toContain(
        "is issued and its rows cannot be modified",
      );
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

      const error = await insertOrganizationContribution({ payslipId }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("is paid and its rows cannot be modified");
    });
  });

  describe("check_lines_organization", () => {
    test("rejects a line with another organization than its payslip", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      const otherOrganizationId = await createOrganization(db);

      const error = await insertLine({
        payslipId,
        organizationId: otherOrganizationId,
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain(
        "organization_id must match the parent payroll.payslips",
      );
    });

    test("rejects a wage type of another organization", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      const otherOrganizationId = await createOrganization(db);
      const { id: otherWageTypeId } = await wageTypeByCode(db, otherOrganizationId, "1000");

      const error = await insertLine({
        payslipId,
        wageTypeId: otherWageTypeId,
      }).catch((e: unknown) => e);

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

  describe("check_organization_contributions_organization", () => {
    test("rejects a rate of another organization", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      const otherOrganizationId = await createOrganization(db);
      const otherRateId = await insertOrganizationContributionRate(otherOrganizationId);

      const error = await insertOrganizationContribution({
        payslipId,
        organizationContributionRateId: otherRateId,
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain(
        "organization_id must match the payroll.organization_contribution_rates",
      );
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

    test("accepts ending a wage after the days of the draft", async () => {
      const wageId = await createWage(db, organizationId, employmentId, monthlySalaryId);
      await createPayslip(db, organizationId, employmentId);

      const [row] = await db
        .update(wages)
        .set({ endOn: new Date("2026-01-31") })
        .where(eq(wages.id, wageId))
        .returning();

      expect(row?.endOn).toEqual(new Date("2026-01-31"));
    });

    test("rejects ending a wage during the draft", async () => {
      const wageId = await createWage(db, organizationId, employmentId, monthlySalaryId);
      await createPayslip(db, organizationId, employmentId);

      const error = await db
        .update(wages)
        .set({ endOn: new Date("2026-01-15") })
        .where(eq(wages.id, wageId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("A draft payslip covers the wage");
    });

    test("rejects moving the start of a wage into the draft", async () => {
      const wageId = await createWage(db, organizationId, employmentId, monthlySalaryId);
      await createPayslip(db, organizationId, employmentId);

      const error = await db
        .update(wages)
        .set({ startOn: new Date("2026-01-15") })
        .where(eq(wages.id, wageId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("A draft payslip covers the wage");
    });

    test("accepts removing the end of a wage after the days of the draft", async () => {
      const wageId = await createWage(db, organizationId, employmentId, monthlySalaryId, {
        endOn: new Date("2026-01-31"),
      });
      await createPayslip(db, organizationId, employmentId);

      const [row] = await db
        .update(wages)
        .set({ endOn: null })
        .where(eq(wages.id, wageId))
        .returning();

      expect(row?.endOn).toBeNull();
    });

    test("rejects moving the start of a wage after the draft into the draft", async () => {
      const wageId = await createWage(db, organizationId, employmentId, monthlySalaryId, {
        startOn: new Date("2026-02-01"),
      });
      await createPayslip(db, organizationId, employmentId);

      const error = await db
        .update(wages)
        .set({ startOn: new Date("2026-01-01") })
        .where(eq(wages.id, wageId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("A draft payslip covers the wage");
    });

    test("rejects changing the amount and the end of a wage covered by a draft", async () => {
      const wageId = await createWage(db, organizationId, employmentId, monthlySalaryId);
      await createPayslip(db, organizationId, employmentId);

      const error = await db
        .update(wages)
        .set({ unitPrice: 750000n, endOn: new Date("2026-01-31") })
        .where(eq(wages.id, wageId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("A draft payslip covers the wage");
    });

    test("accepts changing the amount of a wage after the draft", async () => {
      const wageId = await createWage(db, organizationId, employmentId, monthlySalaryId, {
        startOn: new Date("2026-02-01"),
      });
      await createPayslip(db, organizationId, employmentId);

      const [row] = await db
        .update(wages)
        .set({ unitPrice: 750000n })
        .where(eq(wages.id, wageId))
        .returning();

      expect(row?.unitPrice).toBe(750000n);
    });

    test("rejects moving a wage to an employment with a draft", async () => {
      const wageId = await createWage(db, organizationId, employmentId, monthlySalaryId);
      const otherEmploymentId = await createEmployment(
        db,
        organizationId,
        await createEmployee(db, organizationId),
      );
      await createPayslip(db, organizationId, otherEmploymentId);

      const error = await db
        .update(wages)
        .set({ employmentId: otherEmploymentId })
        .where(eq(wages.id, wageId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("A draft payslip covers the dates of the wage");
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

    test("accepts changing a yearly wage while the January draft is open", async () => {
      const wageId = await createYearlyWage();
      await createPayslip(db, organizationId, employmentId);

      const [row] = await db
        .update(wages)
        .set({ unitPrice: 650000n })
        .where(eq(wages.id, wageId))
        .returning();

      expect(row?.unitPrice).toBe(650000n);
    });

    test("rejects a yearly wage starting before the December draft", async () => {
      await createPayslip(db, organizationId, employmentId, december);

      const error = await createYearlyWage().catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("A draft payslip covers the dates of the wage");
    });

    test("rejects moving the start of a yearly wage while the December draft is open", async () => {
      const wageId = await createYearlyWage();
      await createPayslip(db, organizationId, employmentId, december);

      const error = await db
        .update(wages)
        .set({ startOn: new Date("2026-03-01") })
        .where(eq(wages.id, wageId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("A draft payslip covers the wage");
    });

    test("rejects changing a yearly wage ended before December while the December draft is open", async () => {
      const wageId = await createYearlyWage({ endOn: new Date("2026-09-30") });
      await createPayslip(db, organizationId, employmentId, december);

      const error = await db
        .update(wages)
        .set({ unitPrice: 650000n })
        .where(eq(wages.id, wageId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("A draft payslip covers the wage");
    });

    test("rejects changing a yearly wage while the last draft of an employment is open", async () => {
      const leavingEmploymentId = await createEmployment(
        db,
        organizationId,
        await createEmployee(db, organizationId),
        { endOn: new Date("2026-04-30") },
      );
      const wageId = await createYearlyWage({ wageEmploymentId: leavingEmploymentId });
      await createPayslip(db, organizationId, leavingEmploymentId, {
        startOn: new Date("2026-04-01"),
        endOn: new Date("2026-04-30"),
      });

      const error = await db
        .update(wages)
        .set({ unitPrice: 650000n })
        .where(eq(wages.id, wageId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("A draft payslip covers the wage");
    });
  });

  describe("check_wages_editable", () => {
    const updateWage = ({
      wageId,
      values,
    }: {
      wageId: string;
      values: Partial<typeof wages.$inferInsert>;
    }) =>
      db
        .update(wages)
        .set(values)
        .where(eq(wages.id, wageId))
        .returning()
        .catch((e: unknown) => e);

    test("accepts ending a wage once its payslip is issued", async () => {
      const wageId = await createWage(db, organizationId, employmentId, monthlySalaryId);
      await issuedPayslip();

      const result = await updateWage({
        wageId,
        values: { endOn: new Date("2026-06-30") },
      });

      expect(result).not.toBeInstanceOf(Error);
    });

    test.each([
      { unitPrice: 750000n },
      { quantity: 2 },
      { startOn: new Date("2026-01-02") },
      { recurrence: WageRecurrence.ONE_TIME, endOn: new Date("2026-01-01") },
    ])("rejects changing %p once its payslip is issued", async (values) => {
      const wageId = await createWage(db, organizationId, employmentId, monthlySalaryId);
      await issuedPayslip();

      expect(causeMessage(await updateWage({ wageId, values }))).toContain(
        "An issued payslip covers the wage",
      );
    });

    test("rejects deleting a wage once its payslip is issued", async () => {
      const wageId = await createWage(db, organizationId, employmentId, monthlySalaryId);
      await issuedPayslip();

      const error = await db
        .delete(wages)
        .where(eq(wages.id, wageId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("An issued payslip covers the wage");
    });

    test("accepts changing a wage starting after the issued payslip", async () => {
      await createWage(db, organizationId, employmentId, monthlySalaryId, {
        endOn: new Date("2026-01-31"),
      });
      await issuedPayslip();

      const wageId = await createWage(db, organizationId, employmentId, monthlySalaryId, {
        startOn: new Date("2026-02-01"),
      });

      const result = await updateWage({
        wageId,
        values: { unitPrice: 750000n },
      });

      expect(result).not.toBeInstanceOf(Error);
    });

    test("accepts changing a yearly wage once the January payslip is issued", async () => {
      const wageId = await createYearlyWage();
      await issuedPayslip();

      const result = await updateWage({
        wageId,
        values: { unitPrice: 650000n },
      });

      expect(result).not.toBeInstanceOf(Error);
    });

    test("rejects changing a yearly wage ended before December once the December payslip is issued", async () => {
      const wageId = await createYearlyWage({ endOn: new Date("2026-09-30") });
      const payslipId = await createPayslip(db, organizationId, employmentId, december);
      await setStatus(payslipId, PayslipStatus.ISSUED);

      expect(causeMessage(await updateWage({ wageId, values: { unitPrice: 650000n } }))).toContain(
        "An issued payslip covers the wage",
      );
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

      const [line] = await insertLine({
        payslipId,
        unitPrice: 700000n,
        amount: 1n,
      });

      expect(line?.amount).toBe(700000n);
    });

    test("rounds to five units by default", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);

      const [line] = await insertLine({
        payslipId,
        quantity: 1.5,
        unitPrice: 1234n,
      });

      expect(line?.amount).toBe(1850n);
    });

    test("rounds half away from zero", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);

      const [line] = await insertLine({
        payslipId,
        quantity: 0.5,
        unitPrice: 2475n,
      });

      expect(line?.amount).toBe(1240n);
    });

    test("rounds a negative correction", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);

      const [line] = await insertLine({
        payslipId,
        quantity: 1,
        unitPrice: -1237n,
      });

      expect(line?.amount).toBe(-1235n);
    });

    test("rounds to the unit when the settings say so", async () => {
      await setRounding(Rounding.UNIT);
      const payslipId = await createPayslip(db, organizationId, employmentId);

      const [line] = await insertLine({
        payslipId,
        quantity: 1.5,
        unitPrice: 1234n,
      });

      expect(line?.amount).toBe(1851n);
    });

    test("rounds to the unit a payslip in another currency than the base currency", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId, {
        currency: "EUR",
        exchangeRate: 0.93,
      });

      const [line] = await insertLine({
        payslipId,
        quantity: 1.5,
        unitPrice: 1234n,
      });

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

  const aggregatesOf = async (payslipId: string) => {
    const [row] = await db
      .select()
      .from(payslipAggregates)
      .where(eq(payslipAggregates.payslipId, payslipId));
    assertNonNullish(row);
    return row;
  };

  describe("create_payslip_aggregates", () => {
    test("starts at zero without lines", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);

      expect(await aggregatesOf(payslipId)).toMatchObject({ grossAmount: 0n, toPayAmount: 0n });
    });

    test("deletes the aggregates with their payslip", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      await insertLine({ payslipId });

      await db.delete(payslips).where(eq(payslips.id, payslipId));

      const rows = await db
        .select()
        .from(payslipAggregates)
        .where(eq(payslipAggregates.payslipId, payslipId));

      expect(rows).toEqual([]);
    });
  });

  describe("refresh_payslip_aggregates", () => {
    test("sums the lines into the gross", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      await insertLine({ payslipId, unitPrice: 700000n });
      await insertLine({ payslipId, quantity: 0.5, unitPrice: 100000n });

      expect(await aggregatesOf(payslipId)).toMatchObject({
        grossAmount: 750000n,
        toPayAmount: 750000n,
      });
    });

    test("subtracts the contributions paid by the employee from the gross", async () => {
      individualContributionAmountId = await insertIndividualContributionAmount({
        organizationId,
        employmentId,
        payer: ContributionPayer.EMPLOYEE,
      });
      const payslipId = await createPayslip(db, organizationId, employmentId);
      await insertLine({ payslipId, unitPrice: 700000n });
      await insertStatutoryContribution({ payslipId, base: 700000n });
      await insertOrganizationContribution({ payslipId, base: 700000n });
      await insertIndividualContribution({ payslipId, payer: PayslipContributionPayer.EMPLOYEE });

      expect(await aggregatesOf(payslipId)).toMatchObject({
        grossAmount: 700000n,
        toPayAmount: 700000n - 37100n - 7350n - 25000n,
      });
    });

    test("ignores the contributions paid by the employer", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      await insertLine({ payslipId, unitPrice: 700000n });
      await insertStatutoryContribution({ payslipId, payer: PayslipContributionPayer.EMPLOYER });

      expect(await aggregatesOf(payslipId)).toMatchObject({
        grossAmount: 700000n,
        toPayAmount: 700000n,
      });
    });

    test("recomputes the amounts when a line changes", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      const [line] = await insertLine({ payslipId, unitPrice: 700000n });
      assertNonNullish(line);

      await db.update(payslipLines).set({ quantity: 2 }).where(eq(payslipLines.id, line.id));

      expect(await aggregatesOf(payslipId)).toMatchObject({
        grossAmount: 1400000n,
        toPayAmount: 1400000n,
      });
    });

    test("recomputes the amounts when a line is deleted", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      const [line] = await insertLine({ payslipId, unitPrice: 700000n });
      assertNonNullish(line);

      await db.delete(payslipLines).where(eq(payslipLines.id, line.id));

      expect(await aggregatesOf(payslipId)).toMatchObject({ grossAmount: 0n, toPayAmount: 0n });
    });

    test("sums the lines of two transactions adding a line to the same payslip", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      const line = {
        organizationId,
        payslipId,
        wageTypeId: monthlySalaryId,
        quantity: 1,
      };

      const { promise: firstInserted, resolve: markFirstInserted } = Promise.withResolvers<void>();
      const { promise: firstReleased, resolve: releaseFirst } = Promise.withResolvers<void>();

      const first = db.transaction(async (tx) => {
        await tx.insert(payslipLines).values({ ...line, unitPrice: 700000n });
        markFirstInserted();
        await firstReleased;
      });

      await firstInserted;

      const second = db.transaction(async (tx) => {
        await tx.insert(payslipLines).values({ ...line, unitPrice: 100000n });
      });

      const waitForSecondBlocked = async (): Promise<void> => {
        const [row] = await db.execute<{ waiting: number }>(
          sql`SELECT count(*)::int AS waiting FROM pg_stat_activity WHERE wait_event_type = 'Lock' AND datname = current_database()`,
        );

        if ((row?.waiting ?? 0) > 0) {
          return;
        }

        await Bun.sleep(10);
        await waitForSecondBlocked();
      };

      await waitForSecondBlocked();
      releaseFirst();
      await Promise.all([first, second]);

      expect(await aggregatesOf(payslipId)).toMatchObject({
        grossAmount: 800000n,
        toPayAmount: 800000n,
      });
    });

    test("leaves the lines outside the gross salary out of the gross but pays them", async () => {
      const { id: expensesId } = await wageTypeByCode(db, organizationId, "6000");
      const payslipId = await createPayslip(db, organizationId, employmentId);
      await insertLine({ payslipId, unitPrice: 700000n });
      await insertLine({ payslipId, wageTypeId: expensesId, unitPrice: 20000n });

      expect(await aggregatesOf(payslipId)).toMatchObject({
        grossAmount: 700000n,
        toPayAmount: 720000n,
      });
    });

    test("subtracts the deduction lines", async () => {
      const { id: deductionId } = await wageTypeByCode(db, organizationId, "2050");
      const payslipId = await createPayslip(db, organizationId, employmentId);
      await insertLine({ payslipId, unitPrice: 700000n });
      await insertLine({ payslipId, wageTypeId: deductionId, unitPrice: 50000n });

      expect(await aggregatesOf(payslipId)).toMatchObject({
        grossAmount: 650000n,
        toPayAmount: 650000n,
      });
    });

    test("recomputes the amounts when the wage type of a line changes", async () => {
      const { id: expensesId } = await wageTypeByCode(db, organizationId, "6000");
      const payslipId = await createPayslip(db, organizationId, employmentId);
      const [line] = await insertLine({ payslipId, unitPrice: 700000n });
      assertNonNullish(line);

      await db
        .update(payslipLines)
        .set({ wageTypeId: expensesId })
        .where(eq(payslipLines.id, line.id));

      expect(await aggregatesOf(payslipId)).toMatchObject({
        grossAmount: 0n,
        toPayAmount: 700000n,
      });
    });

    test("recomputes the drafts when a wage type leaves the gross salary", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      await insertLine({ payslipId, unitPrice: 700000n });

      await db
        .update(wageTypes)
        .set({ inGrossSalary: false })
        .where(eq(wageTypes.id, monthlySalaryId));

      expect(await aggregatesOf(payslipId)).toMatchObject({
        grossAmount: 0n,
        toPayAmount: 700000n,
      });
    });

    test("recomputes the drafts when a wage type becomes a deduction", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      await insertLine({ payslipId, unitPrice: 700000n });

      await db
        .update(wageTypes)
        .set({ kind: WageTypeKind.DEDUCTION })
        .where(eq(wageTypes.id, monthlySalaryId));

      expect(await aggregatesOf(payslipId)).toMatchObject({
        grossAmount: -700000n,
        toPayAmount: -700000n,
      });
    });

    test("recomputes the amount to pay when the payer of a contribution changes", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      await insertLine({ payslipId, unitPrice: 700000n });
      const [contribution] = await insertStatutoryContribution({ payslipId, base: 700000n });
      assertNonNullish(contribution);

      await db
        .update(payslipStatutoryContributions)
        .set({ payer: PayslipContributionPayer.EMPLOYER })
        .where(eq(payslipStatutoryContributions.id, contribution.id));

      expect(await aggregatesOf(payslipId)).toMatchObject({ toPayAmount: 700000n });
    });

    test("recomputes the amount to pay when a contribution is deleted", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      await insertLine({ payslipId, unitPrice: 700000n });
      const [contribution] = await insertStatutoryContribution({ payslipId, base: 700000n });
      assertNonNullish(contribution);

      await db
        .delete(payslipStatutoryContributions)
        .where(eq(payslipStatutoryContributions.id, contribution.id));

      expect(await aggregatesOf(payslipId)).toMatchObject({ toPayAmount: 700000n });
    });
  });

  describe("compute_statutory_contributions_amount", () => {
    test("computes the base × the statutory rate whatever the caller sets", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);

      const [row] = await insertStatutoryContribution({
        payslipId,
        base: 700000n,
        amount: 1n,
      });

      expect(row?.amount).toBe(37100n);
    });

    test("rounds to five units", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);

      const [row] = await insertStatutoryContribution({
        payslipId,
        base: 123456n,
      });

      expect(row?.amount).toBe(6545n);
    });
  });

  describe("compute_organization_contributions_amount", () => {
    test("computes the base × the rate of the organization whatever the caller sets", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);

      const [row] = await insertOrganizationContribution({
        payslipId,
        base: 700000n,
        amount: 1n,
      });

      expect(row?.amount).toBe(7350n);
    });

    test("rounds to five units", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);

      const [row] = await insertOrganizationContribution({
        payslipId,
        base: 123456n,
      });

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
          recurrence: WageRecurrence.MONTHLY,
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

      expect(causeMessage(error)).toContain(
        "cannot be changed once it has lines, contributions or admin costs",
      );
    });

    test("accepts changing the currency of a draft without lines or contributions", async () => {
      const batchId = await createBatch(db, organizationId);
      const payslipId = await createPayslip(db, organizationId, employmentId, { batchId });
      await db
        .insert(batchExchangeRates)
        .values({ organizationId, batchId, currency: "EUR", exchangeRate: 0.93 });

      const [row] = await db
        .update(payslips)
        .set({ currency: "EUR", exchangeRate: 0.93 })
        .where(eq(payslips.id, payslipId))
        .returning();

      expect(row?.currency).toBe("EUR");
    });
  });

  describe("check_wage_types_editable", () => {
    const updateWageType = (
      values: Partial<Pick<typeof wageTypes.$inferInsert, "kind" | "name" | "inGrossSalary">>,
    ) => db.update(wageTypes).set(values).where(eq(wageTypes.id, monthlySalaryId)).returning();

    test("rejects changing the kind of a wage type used by an issued payslip", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      await insertLine({ payslipId });
      await setStatus(payslipId, PayslipStatus.ISSUED);

      const error = await updateWageType({ kind: WageTypeKind.DEDUCTION }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("is used by an issued payslip");
    });

    test("rejects moving a wage type used by an issued payslip out of the gross salary", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      await insertLine({ payslipId });
      await setStatus(payslipId, PayslipStatus.ISSUED);

      const error = await updateWageType({ inGrossSalary: false }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("is used by an issued payslip");
    });

    test("accepts changing the kind of a wage type used by a draft only", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      await insertLine({ payslipId });

      const [row] = await updateWageType({ kind: WageTypeKind.DEDUCTION });

      expect(row?.kind).toBe(WageTypeKind.DEDUCTION);
    });

    test("accepts changing the kind of a wage type no line of an issued payslip uses", async () => {
      await issuedPayslip();

      const [row] = await updateWageType({ kind: WageTypeKind.DEDUCTION });

      expect(row?.kind).toBe(WageTypeKind.DEDUCTION);
    });

    test("accepts changing the name of a wage type used by an issued payslip", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      await insertLine({ payslipId });
      await setStatus(payslipId, PayslipStatus.ISSUED);

      const [row] = await updateWageType({ name: "Fixlohn" });

      expect(row?.name).toBe("Fixlohn");
    });
  });

  describe("check_organization_contribution_rates_no_payslip", () => {
    const updateRate = (
      values: Partial<
        Pick<
          typeof organizationContributionRates.$inferInsert,
          "contribution" | "code" | "rate" | "startOn" | "endOn"
        >
      >,
    ) =>
      db
        .update(organizationContributionRates)
        .set(values)
        .where(eq(organizationContributionRates.id, organizationContributionRateId))
        .returning();

    const createPayslipWithRate = async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      await insertOrganizationContribution({ payslipId });
      return payslipId;
    };

    test("rejects changing a rate used by a draft", async () => {
      await createPayslipWithRate();

      const error = await updateRate({ rate: 1.1 }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("cannot be changed while payslips use it");
    });

    test("rejects changing a rate used by an issued payslip", async () => {
      await setStatus(await createPayslipWithRate(), PayslipStatus.ISSUED);

      const error = await updateRate({ rate: 1.1 }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("cannot be changed while payslips use it");
    });

    test("accepts changing a rate no payslip uses", async () => {
      const [row] = await updateRate({ rate: 1.1 });

      expect(row?.rate).toBe(1.1);
    });

    test("rejects changing the contribution of a rate used by a draft", async () => {
      await createPayslipWithRate();

      const error = await updateRate({
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("cannot be changed while payslips use it");
    });

    test("rejects changing the contribution of a rate used by an issued payslip", async () => {
      await setStatus(await createPayslipWithRate(), PayslipStatus.ISSUED);

      const error = await updateRate({
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("cannot be changed while payslips use it");
    });

    test("accepts changing the contribution of a rate no payslip uses", async () => {
      const [row] = await updateRate({ contribution: OrganizationContribution.FAMILY_ALLOWANCE });

      expect(row?.contribution).toBe(OrganizationContribution.FAMILY_ALLOWANCE);
    });

    test("rejects changing the code of a rate used by a draft", async () => {
      await createPayslipWithRate();

      const error = await updateRate({ code: "A2" }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("cannot be changed while payslips use it");
    });

    test("rejects changing the code of a rate used by an issued payslip", async () => {
      await setStatus(await createPayslipWithRate(), PayslipStatus.ISSUED);

      const error = await updateRate({ code: "A2" }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("cannot be changed while payslips use it");
    });

    test("accepts changing the code of a rate no payslip uses", async () => {
      const [row] = await updateRate({ code: "A2" });

      expect(row?.code).toBe("A2");
    });

    test("rejects an end before the last day of a draft", async () => {
      await createPayslipWithRate();

      const error = await updateRate({ endOn: new Date("2026-01-30") }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("must cover the payslips which use it");
    });

    test("rejects an end before the last day of an issued payslip", async () => {
      await setStatus(await createPayslipWithRate(), PayslipStatus.ISSUED);

      const error = await updateRate({ endOn: new Date("2026-01-30") }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("must cover the payslips which use it");
    });

    test("rejects a start after the last day of a payslip", async () => {
      await createPayslipWithRate();

      const error = await updateRate({ startOn: new Date("2026-02-01") }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("must cover the payslips which use it");
    });

    test("accepts an end on the last day of a payslip", async () => {
      await createPayslipWithRate();

      const [row] = await updateRate({ endOn: new Date("2026-01-31") });

      expect(row?.endOn).toEqual(new Date("2026-01-31"));
    });

    test("accepts any dates for a rate no payslip uses", async () => {
      await createPayslip(db, organizationId, employmentId);

      const [row] = await updateRate({ endOn: new Date("2026-01-15") });

      expect(row?.endOn).toEqual(new Date("2026-01-15"));
    });
  });

  describe("individual contributions", () => {
    beforeEach(async () => {
      individualContributionAmountId = await insertIndividualContributionAmount({
        organizationId,
        employmentId,
      });
    });

    describe("check_individual_contributions_organization", () => {
      test("rejects an amount of another organization", async () => {
        const payslipId = await createPayslip(db, organizationId, employmentId);
        const otherOrganizationId = await createOrganization(db);
        const otherEmployeeId = await createEmployee(db, otherOrganizationId);
        const otherEmploymentId = await createEmployment(db, otherOrganizationId, otherEmployeeId);
        const otherAmountId = await insertIndividualContributionAmount({
          organizationId: otherOrganizationId,
          employmentId: otherEmploymentId,
        });

        const error = await insertIndividualContribution({
          payslipId,
          individualContributionAmountId: otherAmountId,
        }).catch((e: unknown) => e);

        expect(causeMessage(error)).toContain(
          "organization_id must match the payroll.individual_contribution_amounts",
        );
      });

      test("rejects an amount of another employment of the organization", async () => {
        const payslipId = await createPayslip(db, organizationId, employmentId);
        const otherEmployeeId = await createEmployee(db, organizationId);
        const otherEmploymentId = await createEmployment(db, organizationId, otherEmployeeId);
        const otherAmountId = await insertIndividualContributionAmount({
          organizationId,
          employmentId: otherEmploymentId,
        });

        const error = await insertIndividualContribution({
          payslipId,
          individualContributionAmountId: otherAmountId,
        }).catch((e: unknown) => e);

        expect(causeMessage(error)).toContain("must be one of the employment of its payslip");
      });
    });

    describe("compute_individual_contributions_amount", () => {
      test("computes the monthly amount whatever the caller sets", async () => {
        const payslipId = await createPayslip(db, organizationId, employmentId);

        const [row] = await insertIndividualContribution({
          payslipId,
          amount: 1n,
        });

        expect(row?.amount).toBe(25000n);
      });

      test("divides a yearly amount by 12 and rounds it to five units", async () => {
        const payslipId = await createPayslip(db, organizationId, employmentId);
        const yearlyAmountId = await insertIndividualContributionAmount({
          organizationId,
          employmentId,
          code: "BVG2",
          amount: 300100n,
          periodicity: ContributionPeriodicity.YEARLY,
        });

        const [row] = await insertIndividualContribution({
          payslipId,
          individualContributionAmountId: yearlyAmountId,
        });

        expect(row?.amount).toBe(25010n);
      });

      test("keeps a manual amount as entered", async () => {
        const payslipId = await createPayslip(db, organizationId, employmentId);

        const [row] = await insertIndividualContribution({
          payslipId,
          amountMethod: ContributionAmountMethod.MANUAL,
          amount: -5000n,
        });

        expect(row?.amount).toBe(-5000n);
      });
    });

    describe("check_payslip_row_editable individual contributions", () => {
      test("rejects an individual contribution on an issued payslip", async () => {
        const payslipId = await issuedPayslip();

        const error = await insertIndividualContribution({ payslipId }).catch((e: unknown) => e);

        expect(causeMessage(error)).toContain("is issued and its rows cannot be modified");
      });
    });

    describe("check_payslip_currency_no_rows individual contributions", () => {
      test("rejects changing the currency of a draft that has an individual contribution", async () => {
        const payslipId = await createPayslip(db, organizationId, employmentId);
        await insertIndividualContribution({ payslipId });

        const error = await db
          .update(payslips)
          .set({ currency: "EUR", exchangeRate: 0.93 })
          .where(eq(payslips.id, payslipId))
          .catch((e: unknown) => e);

        expect(causeMessage(error)).toContain(
          "cannot be changed once it has lines, contributions or admin costs",
        );
      });
    });

    describe("check_individual_contribution_amounts_no_payslip", () => {
      const updateDates = (
        values: Partial<
          Pick<typeof individualContributionAmounts.$inferInsert, "startOn" | "endOn">
        >,
      ) =>
        db
          .update(individualContributionAmounts)
          .set(values)
          .where(eq(individualContributionAmounts.id, individualContributionAmountId))
          .returning();

      test("rejects changing an amount used by a draft", async () => {
        const payslipId = await createPayslip(db, organizationId, employmentId);
        await insertIndividualContribution({ payslipId });

        const error = await setIndividualContributionAmount(30000n).catch((e: unknown) => e);

        expect(causeMessage(error)).toContain("cannot be changed while payslips use it");
      });

      test("accepts changing an amount no payslip uses", async () => {
        const [row] = await setIndividualContributionAmount(30000n);

        expect(row?.amount).toBe(30000n);
      });

      test("accepts changing an amount a draft only uses for a manual contribution", async () => {
        const payslipId = await createPayslip(db, organizationId, employmentId);
        await insertIndividualContribution({
          payslipId,
          amountMethod: ContributionAmountMethod.MANUAL,
          amount: -5000n,
        });

        const [row] = await setIndividualContributionAmount(30000n);

        expect(row?.amount).toBe(30000n);
      });

      test("rejects changing an amount used by an issued payslip", async () => {
        const payslipId = await createPayslip(db, organizationId, employmentId);
        await insertIndividualContribution({ payslipId });
        await setStatus(payslipId, PayslipStatus.ISSUED);

        const error = await setIndividualContributionAmount(30000n).catch((e: unknown) => e);

        expect(causeMessage(error)).toContain("cannot be changed while payslips use it");
      });

      test("rejects a start after the last day of an issued payslip", async () => {
        const payslipId = await createPayslip(db, organizationId, employmentId);
        await insertIndividualContribution({ payslipId });
        await setStatus(payslipId, PayslipStatus.ISSUED);

        const error = await updateDates({ startOn: new Date("2026-02-01") }).catch(
          (e: unknown) => e,
        );

        expect(causeMessage(error)).toContain("must overlap the payslips which use it");
      });

      test("rejects an end before the first day of a draft", async () => {
        const payslipId = await createPayslip(db, organizationId, employmentId, {
          startOn: new Date("2026-02-01"),
          endOn: new Date("2026-02-28"),
        });
        await insertIndividualContribution({ payslipId });

        const error = await updateDates({ endOn: new Date("2026-01-31") }).catch((e: unknown) => e);

        expect(causeMessage(error)).toContain("must overlap the payslips which use it");
      });

      test("accepts an end within the dates of a payslip", async () => {
        const payslipId = await createPayslip(db, organizationId, employmentId);
        await insertIndividualContribution({ payslipId });

        const [row] = await updateDates({ endOn: new Date("2026-01-15") });

        expect(row?.endOn).toEqual(new Date("2026-01-15"));
      });
    });

    describe("check_individual_contribution_amounts_currency", () => {
      test("rejects an amount in another currency than a payslip of its dates", async () => {
        await createPayslip(db, organizationId, employmentId);

        const error = await insertIndividualContributionAmount({
          organizationId,
          employmentId,
          code: "BVG2",
          currency: "EUR",
        }).catch((e: unknown) => e);

        expect(causeMessage(error)).toContain(
          "must be in the currency of the payslips of its employment over the same dates",
        );
      });
    });

    describe("check_payslips_individual_contribution_amounts_currency", () => {
      test("rejects a payslip in another currency than the amounts of its period", async () => {
        const error = await createPayslip(db, organizationId, employmentId, {
          currency: "EUR",
          exchangeRate: 0.93,
        }).catch((e: unknown) => e);

        expect(causeMessage(error)).toContain(
          "must be in the currency of the individual contribution amounts of its employment over its period",
        );
      });

      test("accepts a payslip in any currency when its period has no amounts", async () => {
        const payslipId = await createPayslip(db, organizationId, employmentId, {
          startOn: new Date("2025-12-01"),
          endOn: new Date("2025-12-31"),
          currency: "EUR",
          exchangeRate: 0.93,
        });

        const [row] = await db.select().from(payslips).where(eq(payslips.id, payslipId));

        expect(row?.currency).toBe("EUR");
      });
    });

    describe("organization deletion", () => {
      test("deletes an organization with an issued payslip and its contributions", async () => {
        const payslipId = await createPayslip(db, organizationId, employmentId);
        await insertLine({ payslipId });
        await insertStatutoryContribution({ payslipId });
        await insertOrganizationContribution({ payslipId });
        await insertIndividualContribution({ payslipId });
        await setStatus(payslipId, PayslipStatus.ISSUED);
        await db
          .update(organizations)
          .set({ deletedAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000) })
          .where(eq(organizations.id, organizationId));

        await db.delete(organizations).where(eq(organizations.id, organizationId));

        const rows = await db.select().from(payslips).where(eq(payslips.id, payslipId));

        expect(rows).toEqual([]);
      });
    });
  });
});
