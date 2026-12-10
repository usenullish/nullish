import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  CivilStatus,
  ContributionPayer,
  ContributionPeriodicity,
  DbSchema,
  IndividualContribution,
  LegalSex,
} from "@usenullish/nullish-schema/db";
import { ChangeIndividualContributionAmountService } from "../../../../src/payroll/services/individual-contribution-amounts/individual-contribution-amount.change";
import { asc, eq } from "drizzle-orm";
import {
  createOrganization,
  insertEmployment,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  workingScheduleIdOf,
} from "../../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const amounts = DbSchema.Payroll.IndividualContributionAmounts.IndividualContributionAmountsSchema;

const createEmployee = async (organizationId: string): Promise<string> => {
  const [row] = await db
    .insert(employees)
    .values({
      organizationId,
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

describe("payroll/services/individual-contribution-amounts/individual-contribution-amount.change", () => {
  let orgId: string;
  let workingScheduleId: string;
  let employmentId: string;
  let amountId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    workingScheduleId = await workingScheduleIdOf(db, orgId);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    employmentId = await insertEmployment({
      db,
      organizationId: orgId,
      employeeId: await createEmployee(orgId),
      startOn: new Date("2026-01-01"),
      workingScheduleId,
    });

    const [amount] = await db
      .insert(amounts)
      .values({
        organizationId: orgId,
        employmentId,
        contribution: IndividualContribution.OCCUPATIONAL_PENSION,
        code: "BVG1",
        payer: ContributionPayer.EMPLOYEE,
        startOn: new Date("2026-01-01"),
        amount: 25000n,
        periodicity: ContributionPeriodicity.MONTHLY,
        currency: "CHF",
      })
      .returning();
    assertNonNullish(amount);
    amountId = amount.id;
  });

  const amountsOf = async () =>
    await db
      .select()
      .from(amounts)
      .where(eq(amounts.employmentId, employmentId))
      .orderBy(asc(amounts.startOn));

  const change = async ({
    amountId: id = amountId,
    startOn,
    userId = TEST_USER_ID,
  }: {
    amountId?: string;
    startOn: string;
    userId?: string;
  }) =>
    await ChangeIndividualContributionAmountService.create({
      db,
      userId,
      individualContributionAmountId: id,
    }).change({
      values: {
        startOn: new Date(startOn),
        amount: 30000n,
        periodicity: ContributionPeriodicity.MONTHLY,
        currency: "CHF",
      },
    });

  describe("change", () => {
    test("ends the amount the day before and adds the new one", async () => {
      const result = await change({ startOn: "2026-07-01" });

      if (result.status === "error") {
        throw result.err;
      }

      expect(
        (await amountsOf()).map(({ startOn, endOn, amount }) => ({ startOn, endOn, amount })),
      ).toEqual([
        { startOn: new Date("2026-01-01"), endOn: new Date("2026-06-30"), amount: 25000n },
        { startOn: new Date("2026-07-01"), endOn: null, amount: 30000n },
      ]);
    });

    test("returns the new amount, of the same contribution, code and payer", async () => {
      const result = await change({ startOn: "2026-07-01" });

      expect(result.status === "success" && result.result.startOn).toEqual(new Date("2026-07-01"));
      expect(result.status === "success" && result.result.endOn).toBeNull();
      expect(result.status === "success" && result.result).toMatchObject({
        contribution: IndividualContribution.OCCUPATIONAL_PENSION,
        code: "BVG1",
        payer: ContributionPayer.EMPLOYEE,
        amount: 30000n,
      });
    });

    test("changes the new amount again", async () => {
      const first = await change({ startOn: "2026-07-01" });

      if (first.status === "error") {
        throw first.err;
      }

      const second = await change({ amountId: first.result.id, startOn: "2026-10-01" });

      expect(second.status).toBe("success");
      expect(await amountsOf()).toHaveLength(3);
    });

    test("refuses a change starting on or before the amount starts", async () => {
      const result = await change({ startOn: "2026-01-01" });

      expect(result.status).toBe("error");
      expect(await amountsOf()).toHaveLength(1);
    });

    test("refuses a user outside the organization", async () => {
      const result = await change({ startOn: "2026-07-01", userId: TEST_OTHER_USER_ID });

      expect(result.status).toBe("error");
      expect(await amountsOf()).toHaveLength(1);
    });
  });
});
