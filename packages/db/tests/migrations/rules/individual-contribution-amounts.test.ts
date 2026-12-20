import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  ContributionPayer,
  ContributionPeriodicity,
  IndividualContribution,
} from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  individualContributionAmounts,
  createEmployee,
  createEmployment,
  createOrganization,
  employments,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("individual contribution amounts", () => {
  let organizationId: string;
  let employmentId: string;

  const insertAmount = (values: Partial<typeof individualContributionAmounts.$inferInsert>) =>
    db
      .insert(individualContributionAmounts)
      .values({
        organizationId,
        employmentId,
        contribution: IndividualContribution.OCCUPATIONAL_PENSION,
        code: "BVG1",
        startOn: new Date("2026-01-01"),
        payer: ContributionPayer.EMPLOYER,
        amount: 25000n,
        periodicity: ContributionPeriodicity.MONTHLY,
        currency: "CHF",
        ...values,
      })
      .returning();

  const errorOf = (values: Partial<typeof individualContributionAmounts.$inferInsert>) =>
    insertAmount(values).catch((e: unknown) => e);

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

  test("accepts a yearly amount", async () => {
    const [row] = await insertAmount({
      amount: 300000n,
      periodicity: ContributionPeriodicity.YEARLY,
    });

    expect(row?.periodicity).toBe(ContributionPeriodicity.YEARLY);
  });

  describe("individual_contribution_amounts_no_overlap", () => {
    test("rejects the same amount twice at the same time", async () => {
      await insertAmount({});

      expect(causeMessage(await errorOf({ startOn: new Date("2026-07-01") }))).toContain(
        "individual_contribution_amounts_no_overlap",
      );
    });

    test("rejects the same amount without code twice at the same time", async () => {
      await insertAmount({ code: null });

      expect(causeMessage(await errorOf({ code: null }))).toContain(
        "individual_contribution_amounts_no_overlap",
      );
    });

    test("accepts an amount of the employee and one of the employer", async () => {
      await insertAmount({});

      const [row] = await insertAmount({ payer: ContributionPayer.EMPLOYEE });

      expect(row?.payer).toBe(ContributionPayer.EMPLOYEE);
    });

    test("rejects an amount of the employee and the employer while an amount of the employer runs", async () => {
      await insertAmount({});

      expect(
        causeMessage(await errorOf({ payer: ContributionPayer.EMPLOYEE_AND_EMPLOYER })),
      ).toContain("individual_contribution_amounts_no_overlap");
    });

    test("accepts two codes at the same time", async () => {
      await insertAmount({});

      const [row] = await insertAmount({ code: "BVG2" });

      expect(row?.code).toBe("BVG2");
    });

    test("accepts the same amount for another employment", async () => {
      await insertAmount({});

      const employeeId = await createEmployee(db, organizationId);
      const otherEmploymentId = await createEmployment(db, organizationId, employeeId);

      const [row] = await insertAmount({ employmentId: otherEmploymentId });

      expect(row?.employmentId).toBe(otherEmploymentId);
    });

    test("accepts a new amount starting the day after the previous one ends", async () => {
      await insertAmount({ endOn: new Date("2026-06-30") });

      const [row] = await insertAmount({ startOn: new Date("2026-07-01") });

      expect(row?.startOn).toEqual(new Date("2026-07-01"));
    });
  });

  describe("checks", () => {
    test("rejects an amount ending before it starts", async () => {
      expect(causeMessage(await errorOf({ endOn: new Date("2025-12-31") }))).toContain(
        "individual_contribution_amounts_end_after_start",
      );
    });

    test("rejects a negative amount", async () => {
      expect(causeMessage(await errorOf({ amount: -1n }))).toContain(
        "individual_contribution_amounts_amount_non_negative",
      );
    });
  });

  describe("check_individual_contribution_amounts_organization", () => {
    test("rejects an amount with another organization than its employment", async () => {
      const otherOrganizationId = await createOrganization(db);

      expect(causeMessage(await errorOf({ organizationId: otherOrganizationId }))).toContain(
        "organization_id must match the parent payroll.employments",
      );
    });

    test("rejects moving an amount to another organization", async () => {
      const [row] = await insertAmount({});
      const otherOrganizationId = await createOrganization(db);

      const error = await db
        .update(individualContributionAmounts)
        .set({ organizationId: otherOrganizationId })
        .where(eq(individualContributionAmounts.id, row?.id ?? ""))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain(
        "organization_id must match the parent payroll.employments",
      );
    });
  });

  describe("check_individual_contribution_amounts_employment_immutable", () => {
    test("rejects moving an amount to another employment", async () => {
      const [row] = await insertAmount({});
      const otherEmploymentId = await createEmployment(
        db,
        organizationId,
        await createEmployee(db, organizationId),
      );

      const error = await db
        .update(individualContributionAmounts)
        .set({ employmentId: otherEmploymentId })
        .where(eq(individualContributionAmounts.id, row?.id ?? ""))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("employment_id cannot be changed once set");
    });
  });

  test("deletes the amounts with their employment", async () => {
    await insertAmount({});

    await db.delete(employments).where(eq(employments.id, employmentId));

    const rows = await db
      .select()
      .from(individualContributionAmounts)
      .where(eq(individualContributionAmounts.employmentId, employmentId));

    expect(rows).toEqual([]);
  });
});
