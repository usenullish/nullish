import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { assertNonNullish } from "@usenullish/nullish-common";
import {
  ContributionPayer,
  PayslipContributionPayer,
  PayslipStatus,
  StatutoryAdminCostContribution,
} from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createEmployee,
  createEmployment,
  createOrganization,
  createPayslip,
  payslips,
  payslipStatutoryAdminCosts,
  resetDb,
  seedUsers,
  statutoryAdminCostRates,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("statutory admin costs", () => {
  let organizationId: string;
  let employmentId: string;

  const insertRate = (values: Partial<typeof statutoryAdminCostRates.$inferInsert>) =>
    db
      .insert(statutoryAdminCostRates)
      .values({
        organizationId,
        contribution: StatutoryAdminCostContribution.SOCIAL_SECURITY,
        startOn: new Date("2026-01-01"),
        payer: ContributionPayer.EMPLOYER,
        rate: 2.55,
        ...values,
      })
      .returning();

  const errorOf = (values: Partial<typeof statutoryAdminCostRates.$inferInsert>) =>
    insertRate(values).catch((e: unknown) => e);

  const insertRateId = async (
    values: Partial<typeof statutoryAdminCostRates.$inferInsert> = {},
  ) => {
    const [row] = await insertRate(values);
    assertNonNullish(row);
    return row.id;
  };

  const insertAdminCosts = (
    values: Partial<typeof payslipStatutoryAdminCosts.$inferInsert> & {
      payslipId: string;
      statutoryAdminCostRateId: string;
    },
  ) =>
    db
      .insert(payslipStatutoryAdminCosts)
      .values({
        organizationId,
        payer: PayslipContributionPayer.EMPLOYER,
        base: 100000n,
        ...values,
      })
      .returning();

  const updateRate = ({ id, rate }: { id: string; rate: number }) =>
    db
      .update(statutoryAdminCostRates)
      .set({ rate })
      .where(eq(statutoryAdminCostRates.id, id))
      .returning()
      .catch((e: unknown) => e);

  const issue = (payslipId: string) =>
    db.update(payslips).set({ status: PayslipStatus.ISSUED }).where(eq(payslips.id, payslipId));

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
    const employeeId = await createEmployee(db, organizationId);
    employmentId = await createEmployment(db, organizationId, employeeId);
  });

  test("accepts a rate with four decimals", async () => {
    const [row] = await insertRate({ rate: 2.5525 });

    expect(Number(row?.rate)).toBe(2.5525);
  });

  describe("statutory_admin_cost_rates_no_overlap", () => {
    test("rejects two rates of the same contribution at the same time", async () => {
      await insertRate({});

      expect(causeMessage(await errorOf({ startOn: new Date("2027-01-01") }))).toContain(
        "statutory_admin_cost_rates_no_overlap",
      );
    });

    test("accepts the same rate in another organization", async () => {
      await insertRate({});
      const otherOrganizationId = await createOrganization(db);

      const [row] = await insertRate({ organizationId: otherOrganizationId });

      expect(row?.organizationId).toBe(otherOrganizationId);
    });

    test("accepts a new rate starting the day after the previous one ends", async () => {
      await insertRate({ endOn: new Date("2026-12-31") });

      const [row] = await insertRate({ startOn: new Date("2027-01-01"), rate: 2.4 });

      expect(Number(row?.rate)).toBe(2.4);
    });
  });

  test("rejects a rate on the unemployment insurance", async () => {
    const error = await db
      .insert(statutoryAdminCostRates)
      .values({
        organizationId,
        contribution: sql`'unemployment_insurance'`,
        startOn: new Date("2026-01-01"),
        payer: ContributionPayer.EMPLOYER,
        rate: 2.55,
      })
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain(
      "invalid input value for enum payroll.statutory_admin_cost_contribution",
    );
  });

  test("rejects a rate paid by the employee", async () => {
    const error = await db
      .insert(statutoryAdminCostRates)
      .values({
        organizationId,
        contribution: StatutoryAdminCostContribution.SOCIAL_SECURITY,
        startOn: new Date("2026-01-01"),
        payer: sql`'employee'`,
        rate: 2.55,
      })
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain(
      "invalid input value for enum payroll.contribution_admin_payer",
    );
  });

  test("rejects admin costs of a payslip paid by the employee", async () => {
    const statutoryAdminCostRateId = await insertRateId();
    const payslipId = await createPayslip(db, organizationId, employmentId);

    const error = await db
      .insert(payslipStatutoryAdminCosts)
      .values({
        organizationId,
        payslipId,
        statutoryAdminCostRateId,
        payer: sql`'employee'`,
        base: 100000n,
      })
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain(
      "invalid input value for enum payroll.payslip_admin_contribution_payer",
    );
  });

  describe("checks", () => {
    test("rejects a rate ending before it starts", async () => {
      expect(causeMessage(await errorOf({ endOn: new Date("2025-12-31") }))).toContain(
        "statutory_admin_cost_rates_end_after_start",
      );
    });

    test("rejects a negative rate", async () => {
      expect(causeMessage(await errorOf({ rate: -1 }))).toContain(
        "statutory_admin_cost_rates_rate_non_negative",
      );
    });
  });

  describe("check_organization_immutable", () => {
    test("rejects changing the organization of a rate", async () => {
      const id = await insertRateId();
      const otherOrganizationId = await createOrganization(db);

      const error = await db
        .update(statutoryAdminCostRates)
        .set({ organizationId: otherOrganizationId })
        .where(eq(statutoryAdminCostRates.id, id))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("organization_id cannot be changed once set");
    });
  });

  describe("check_statutory_admin_cost_rates_no_payslip", () => {
    const updateDates = ({
      id,
      ...dates
    }: { id: string } & Partial<
      Pick<typeof statutoryAdminCostRates.$inferInsert, "startOn" | "endOn">
    >) =>
      db
        .update(statutoryAdminCostRates)
        .set(dates)
        .where(eq(statutoryAdminCostRates.id, id))
        .returning()
        .catch((e: unknown) => e);

    const insertUsedRateId = async () => {
      const statutoryAdminCostRateId = await insertRateId();
      const payslipId = await createPayslip(db, organizationId, employmentId);
      await insertAdminCosts({ payslipId, statutoryAdminCostRateId });
      return { statutoryAdminCostRateId, payslipId };
    };

    test("rejects changing a rate used by a draft payslip", async () => {
      const { statutoryAdminCostRateId } = await insertUsedRateId();

      expect(causeMessage(await updateRate({ id: statutoryAdminCostRateId, rate: 3 }))).toContain(
        "cannot be changed while payslips use it",
      );
    });

    test("rejects changing a rate used by an issued payslip", async () => {
      const { statutoryAdminCostRateId, payslipId } = await insertUsedRateId();
      await issue(payslipId);

      expect(causeMessage(await updateRate({ id: statutoryAdminCostRateId, rate: 3 }))).toContain(
        "cannot be changed while payslips use it",
      );
    });

    test("accepts changing a rate used by no payslip", async () => {
      const id = await insertRateId();

      expect(await updateRate({ id, rate: 3 })).toMatchObject([{ rate: 3 }]);
    });

    test("rejects an end before the last day of a draft payslip", async () => {
      const { statutoryAdminCostRateId } = await insertUsedRateId();

      expect(
        causeMessage(
          await updateDates({ id: statutoryAdminCostRateId, endOn: new Date("2026-01-30") }),
        ),
      ).toContain("must cover the payslips which use it");
    });

    test("rejects an end before the last day of an issued payslip", async () => {
      const { statutoryAdminCostRateId, payslipId } = await insertUsedRateId();
      await issue(payslipId);

      expect(
        causeMessage(
          await updateDates({ id: statutoryAdminCostRateId, endOn: new Date("2026-01-30") }),
        ),
      ).toContain("must cover the payslips which use it");
    });

    test("rejects a start after the last day of a payslip", async () => {
      const { statutoryAdminCostRateId } = await insertUsedRateId();

      expect(
        causeMessage(
          await updateDates({ id: statutoryAdminCostRateId, startOn: new Date("2026-02-01") }),
        ),
      ).toContain("must cover the payslips which use it");
    });

    test("accepts an end on the last day of a payslip", async () => {
      const { statutoryAdminCostRateId } = await insertUsedRateId();

      expect(
        await updateDates({ id: statutoryAdminCostRateId, endOn: new Date("2026-01-31") }),
      ).toMatchObject([{ endOn: new Date("2026-01-31") }]);
    });

    test("accepts any dates for a rate used by no payslip", async () => {
      const id = await insertRateId();
      await createPayslip(db, organizationId, employmentId);

      expect(await updateDates({ id, endOn: new Date("2026-01-15") })).toMatchObject([
        { endOn: new Date("2026-01-15") },
      ]);
    });
  });

  describe("check_statutory_admin_costs_organization", () => {
    test("rejects admin costs with another organization than their payslip", async () => {
      const statutoryAdminCostRateId = await insertRateId();
      const payslipId = await createPayslip(db, organizationId, employmentId);
      const otherOrganizationId = await createOrganization(db);

      const error = await insertAdminCosts({
        payslipId,
        statutoryAdminCostRateId,
        organizationId: otherOrganizationId,
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain(
        "organization_id must match the parent payroll.payslips",
      );
    });

    test("rejects admin costs at a rate of another organization", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId);
      const otherOrganizationId = await createOrganization(db);
      const statutoryAdminCostRateId = await insertRateId({ organizationId: otherOrganizationId });

      const error = await insertAdminCosts({ payslipId, statutoryAdminCostRateId }).catch(
        (e: unknown) => e,
      );

      expect(causeMessage(error)).toContain(
        "organization_id must match the payroll.statutory_admin_cost_rates",
      );
    });
  });

  describe("check_payslip_currency_no_rows", () => {
    test("rejects changing the currency of a draft that has admin costs", async () => {
      const statutoryAdminCostRateId = await insertRateId();
      const payslipId = await createPayslip(db, organizationId, employmentId);
      await insertAdminCosts({ payslipId, statutoryAdminCostRateId });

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

  describe("compute_statutory_admin_costs_amount", () => {
    test("computes the base × the rate whatever the caller sets", async () => {
      const statutoryAdminCostRateId = await insertRateId();
      const payslipId = await createPayslip(db, organizationId, employmentId);

      const [row] = await insertAdminCosts({
        payslipId,
        statutoryAdminCostRateId,
        base: 100000n,
        amount: 1n,
      });

      expect(row?.amount).toBe(2550n);
    });

    test("recomputes the amount when the base changes", async () => {
      const statutoryAdminCostRateId = await insertRateId();
      const payslipId = await createPayslip(db, organizationId, employmentId);
      const [row] = await insertAdminCosts({ payslipId, statutoryAdminCostRateId });
      assertNonNullish(row);

      const [updated] = await db
        .update(payslipStatutoryAdminCosts)
        .set({ base: 200000n })
        .where(eq(payslipStatutoryAdminCosts.id, row.id))
        .returning();

      expect(updated?.amount).toBe(5100n);
    });
  });

  describe("check_payslip_row_editable", () => {
    test("rejects admin costs on an issued payslip", async () => {
      const statutoryAdminCostRateId = await insertRateId();
      const payslipId = await createPayslip(db, organizationId, employmentId);
      await issue(payslipId);

      const error = await insertAdminCosts({ payslipId, statutoryAdminCostRateId }).catch(
        (e: unknown) => e,
      );

      expect(causeMessage(error)).toContain("is issued and its rows cannot be modified");
    });

    test("rejects changing the admin costs of an issued payslip", async () => {
      const statutoryAdminCostRateId = await insertRateId();
      const payslipId = await createPayslip(db, organizationId, employmentId);
      const [row] = await insertAdminCosts({ payslipId, statutoryAdminCostRateId });
      assertNonNullish(row);
      await issue(payslipId);

      const error = await db
        .update(payslipStatutoryAdminCosts)
        .set({ base: 200000n })
        .where(eq(payslipStatutoryAdminCosts.id, row.id))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("is issued and its rows cannot be modified");
    });

    test("rejects deleting the admin costs of an issued payslip", async () => {
      const statutoryAdminCostRateId = await insertRateId();
      const payslipId = await createPayslip(db, organizationId, employmentId);
      const [row] = await insertAdminCosts({ payslipId, statutoryAdminCostRateId });
      assertNonNullish(row);
      await issue(payslipId);

      const error = await db
        .delete(payslipStatutoryAdminCosts)
        .where(eq(payslipStatutoryAdminCosts.id, row.id))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("is issued and its rows cannot be modified");
    });
  });

  test("deletes the admin costs with their payslip", async () => {
    const statutoryAdminCostRateId = await insertRateId();
    const payslipId = await createPayslip(db, organizationId, employmentId);
    await insertAdminCosts({ payslipId, statutoryAdminCostRateId });

    await db.delete(payslips).where(eq(payslips.id, payslipId));

    const rows = await db
      .select()
      .from(payslipStatutoryAdminCosts)
      .where(eq(payslipStatutoryAdminCosts.payslipId, payslipId));

    expect(rows).toHaveLength(0);
  });
});
