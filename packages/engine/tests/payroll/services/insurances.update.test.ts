import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { assertNonNullish, type Nullable } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  CivilStatus,
  ContributionPayer,
  DbSchema,
  LegalSex,
  OrganizationContribution,
} from "@usenullish/nullish-schema/db";
import { InsuranceAction, type Services } from "@usenullish/nullish-schema/services";
import { EngineError } from "../../../src/errors";
import { UpdateInsurancesService } from "../../../src/payroll/services/insurances.update";
import {
  createOrganization,
  insertEmployment,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  workingScheduleIdOf,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const rates = DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;
const employmentContributions =
  DbSchema.Payroll.EmploymentContributions.EmploymentContributionsSchema;

type UpdateInsurancesArgs = Services["Payroll"]["UpdateInsurances"]["Args"];

const createEmployment = async (organizationId: string): Promise<string> => {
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

  return await insertEmployment({
    db,
    organizationId,
    employeeId: row.id,
    startOn: new Date("2026-01-01"),
    workingScheduleId: await workingScheduleIdOf(db, organizationId),
  });
};

const createRate = async ({
  organizationId,
  contribution,
  code,
}: {
  organizationId: string;
  contribution: OrganizationContribution;
  code: Nullable<string>;
}): Promise<string> => {
  const [row] = await db
    .insert(rates)
    .values({
      organizationId,
      contribution,
      code,
      payer: ContributionPayer.EMPLOYEE_AND_EMPLOYER,
      rate: 0.5,
      startOn: new Date("2026-01-01"),
    })
    .returning();
  assertNonNullish(row);
  return row.id;
};

const createContribution = async ({
  organizationId,
  employmentId,
  contribution,
  code,
}: {
  organizationId: string;
  employmentId: string;
  contribution: OrganizationContribution;
  code: Nullable<string>;
}): Promise<string> => {
  const [row] = await db
    .insert(employmentContributions)
    .values({ organizationId, employmentId, contribution, code })
    .returning();
  assertNonNullish(row);
  return row.id;
};

describe("payroll/services/insurances.update", () => {
  let orgId: string;
  let otherOrgId: string;
  let ktgA1RateId: string;
  let fakRateId: string;
  let otherRateId: string;
  let employmentId: string;
  let otherEmploymentId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    otherOrgId = await createOrganization(db, TEST_OTHER_USER_ID);

    ktgA1RateId = await createRate({
      organizationId: orgId,
      contribution: OrganizationContribution.SICKNESS_INSURANCE,
      code: "A1",
    });
    fakRateId = await createRate({
      organizationId: orgId,
      contribution: OrganizationContribution.FAMILY_ALLOWANCE,
      code: null,
    });
    otherRateId = await createRate({
      organizationId: otherOrgId,
      contribution: OrganizationContribution.FAMILY_ALLOWANCE,
      code: null,
    });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    employmentId = await createEmployment(orgId);
    otherEmploymentId = await createEmployment(otherOrgId);
  });

  const contributionsOf = async (id: string) =>
    (
      await db
        .select()
        .from(employmentContributions)
        .where(eq(employmentContributions.employmentId, id))
    )
      .map(({ contribution, code }) => ({ contribution, code }))
      .toSorted((a, b) => a.contribution.localeCompare(b.contribution));

  const update = async ({
    args,
    userId = TEST_USER_ID,
  }: {
    args: UpdateInsurancesArgs;
    userId?: string;
  }) => await UpdateInsurancesService.create({ db, userId }).update(args);

  describe("update", () => {
    test("insures the employment in the contract of the rate", async () => {
      const result = await update({
        args: {
          insurances: [
            {
              action: InsuranceAction.INSURE,
              employmentId,
              organizationContributionRateId: ktgA1RateId,
            },
            {
              action: InsuranceAction.INSURE,
              employmentId,
              organizationContributionRateId: fakRateId,
            },
          ],
        },
      });

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result.insured).toHaveLength(2);
      expect(result.result.removed).toEqual([]);
      expect(await contributionsOf(employmentId)).toEqual([
        { contribution: OrganizationContribution.FAMILY_ALLOWANCE, code: null },
        { contribution: OrganizationContribution.SICKNESS_INSURANCE, code: "A1" },
      ]);
    });

    test("removes the contribution of the employment", async () => {
      const employmentContributionId = await createContribution({
        organizationId: orgId,
        employmentId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        code: null,
      });

      const result = await update({
        args: { insurances: [{ action: InsuranceAction.REMOVE, employmentContributionId }] },
      });

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result.removed.map(({ id }) => id)).toEqual([employmentContributionId]);
      expect(await contributionsOf(employmentId)).toEqual([]);
    });

    test("removes and insures the same contract again in one update", async () => {
      const employmentContributionId = await createContribution({
        organizationId: orgId,
        employmentId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        code: null,
      });

      const result = await update({
        args: {
          insurances: [
            {
              action: InsuranceAction.INSURE,
              employmentId,
              organizationContributionRateId: fakRateId,
            },
            { action: InsuranceAction.REMOVE, employmentContributionId },
          ],
        },
      });

      if (result.status === "error") {
        throw result.err;
      }

      expect(await contributionsOf(employmentId)).toEqual([
        { contribution: OrganizationContribution.FAMILY_ALLOWANCE, code: null },
      ]);
    });

    describe("errors", () => {
      const expectNotFound = async (args: UpdateInsurancesArgs) => {
        const result = await update({ args });

        expect(result.status).toBe("error");
        expect(result.status === "error" && result.err).toBeInstanceOf(EngineError);
      };

      test("refuses a rate of an organization the user is not a member of", async () => {
        await expectNotFound({
          insurances: [
            {
              action: InsuranceAction.INSURE,
              employmentId,
              organizationContributionRateId: otherRateId,
            },
          ],
        });

        expect(await contributionsOf(employmentId)).toEqual([]);
      });

      test("refuses an employment of an organization the user is not a member of", async () => {
        const result = await update({
          args: {
            insurances: [
              {
                action: InsuranceAction.INSURE,
                employmentId: otherEmploymentId,
                organizationContributionRateId: fakRateId,
              },
            ],
          },
        });

        expect(result.status).toBe("error");

        expect(await contributionsOf(otherEmploymentId)).toEqual([]);
      });

      test("refuses to remove a contribution of an organization the user is not a member of", async () => {
        const employmentContributionId = await createContribution({
          organizationId: otherOrgId,
          employmentId: otherEmploymentId,
          contribution: OrganizationContribution.FAMILY_ALLOWANCE,
          code: null,
        });

        await expectNotFound({
          insurances: [{ action: InsuranceAction.REMOVE, employmentContributionId }],
        });

        expect(await contributionsOf(otherEmploymentId)).toEqual([
          { contribution: OrganizationContribution.FAMILY_ALLOWANCE, code: null },
        ]);
      });

      test("applies nothing when one insurance is refused", async () => {
        await expectNotFound({
          insurances: [
            {
              action: InsuranceAction.INSURE,
              employmentId,
              organizationContributionRateId: fakRateId,
            },
            {
              action: InsuranceAction.INSURE,
              employmentId,
              organizationContributionRateId: otherRateId,
            },
          ],
        });

        expect(await contributionsOf(employmentId)).toEqual([]);
      });

      test("refuses a contract the employment is already insured in", async () => {
        await createContribution({
          organizationId: orgId,
          employmentId,
          contribution: OrganizationContribution.FAMILY_ALLOWANCE,
          code: null,
        });

        const result = await update({
          args: {
            insurances: [
              {
                action: InsuranceAction.INSURE,
                employmentId,
                organizationContributionRateId: fakRateId,
              },
            ],
          },
        });

        expect(result.status).toBe("error");
      });

      test("refuses a user outside the organization", async () => {
        const result = await update({
          userId: TEST_OTHER_USER_ID,
          args: {
            insurances: [
              {
                action: InsuranceAction.INSURE,
                employmentId,
                organizationContributionRateId: fakRateId,
              },
            ],
          },
        });

        expect(result.status).toBe("error");
        expect(await contributionsOf(employmentId)).toEqual([]);
      });
    });
  });
});
