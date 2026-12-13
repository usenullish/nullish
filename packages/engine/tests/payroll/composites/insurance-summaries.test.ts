import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish, type Nullable } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  CivilStatus,
  ContributionPayer,
  ContributionPeriodicity,
  DbSchema,
  IndividualContribution,
  LegalSex,
  OrganizationContribution,
} from "@usenullish/nullish-schema/db";
import { DbCollectionInsuranceSummaries } from "../../../src/payroll/composites/insurance-summaries";
import {
  createOrganization,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  workingScheduleIdOf,
  insertEmployment,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const employmentContributions =
  DbSchema.Payroll.EmploymentContributions.EmploymentContributionsSchema;
const individualContributionAmounts =
  DbSchema.Payroll.IndividualContributionAmounts.IndividualContributionAmountsSchema;

describe("payroll/composites/insurance-summaries", () => {
  let orgId: string;
  let anneEmploymentId: string;
  let peterEmploymentId: string;
  let futureEmploymentId: string;
  let formerEmploymentId: string;
  let januaryAmountId: string;
  let februaryAmountId: string;

  const createEmployee = async ({
    organizationId,
    lastName,
  }: {
    organizationId: string;
    lastName: string;
  }): Promise<string> => {
    const [row] = await db
      .insert(employees)
      .values({
        organizationId,
        lastName,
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

  const insertAmount = async ({
    startOn,
    endOn,
  }: {
    startOn: Date;
    endOn: Nullable<Date>;
  }): Promise<string> => {
    const [row] = await db
      .insert(individualContributionAmounts)
      .values({
        organizationId: orgId,
        employmentId: anneEmploymentId,
        contribution: IndividualContribution.OCCUPATIONAL_PENSION,
        startOn,
        endOn,
        payer: ContributionPayer.EMPLOYEE,
        amount: 25_000n,
        periodicity: ContributionPeriodicity.MONTHLY,
        currency: "CHF",
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    const otherOrgId = await createOrganization(db, TEST_OTHER_USER_ID);
    const workingScheduleId = await workingScheduleIdOf(db, orgId);

    const anneId = await createEmployee({ organizationId: orgId, lastName: "Muster" });
    const peterId = await createEmployee({ organizationId: orgId, lastName: "Keller" });
    const formerId = await createEmployee({ organizationId: orgId, lastName: "Zeller" });
    const futureId = await createEmployee({ organizationId: orgId, lastName: "Weber" });
    const otherId = await createEmployee({ organizationId: otherOrgId, lastName: "Other" });

    anneEmploymentId = await insertEmployment({
      db,
      organizationId: orgId,
      employeeId: anneId,
      startOn: new Date("2026-01-01"),
      workingScheduleId,
    });
    peterEmploymentId = await insertEmployment({
      db,
      organizationId: orgId,
      employeeId: peterId,
      startOn: new Date("2026-03-01"),
      workingScheduleId,
    });
    formerEmploymentId = await insertEmployment({
      db,
      organizationId: orgId,
      employeeId: formerId,
      startOn: new Date("2024-01-01"),
      endOn: new Date("2025-06-30"),
      workingScheduleId,
    });
    futureEmploymentId = await insertEmployment({
      db,
      organizationId: orgId,
      employeeId: futureId,
      startOn: new Date("2099-01-01"),
      workingScheduleId,
    });
    await insertEmployment({
      db,
      organizationId: otherOrgId,
      employeeId: otherId,
      startOn: new Date("2026-01-01"),
      workingScheduleId: await workingScheduleIdOf(db, otherOrgId),
    });

    await db.insert(employmentContributions).values([
      {
        organizationId: orgId,
        employmentId: anneEmploymentId,
        contribution: OrganizationContribution.SICKNESS_INSURANCE,
        code: "A1",
      },
      {
        organizationId: orgId,
        employmentId: anneEmploymentId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        code: null,
      },
      {
        organizationId: orgId,
        employmentId: peterEmploymentId,
        contribution: OrganizationContribution.SICKNESS_INSURANCE,
        code: "B1",
      },
    ]);

    januaryAmountId = await insertAmount({
      startOn: new Date("2026-01-01"),
      endOn: new Date("2026-01-31"),
    });
    februaryAmountId = await insertAmount({ startOn: new Date("2026-02-01"), endOn: null });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  const list = async ({
    userId = TEST_USER_ID,
    limit = 100,
    filters,
  }: {
    userId?: string;
    limit?: number;
    filters?: {
      search?: string;
      validOn?: Date;
      insuredIn?: OrganizationContribution;
      notInsuredIn?: OrganizationContribution;
    };
  } = {}) => {
    const result = await DbCollectionInsuranceSummaries.create({
      db,
      userId,
      foreignKeyId: orgId,
    }).list({
      pagination: { limit, offset: 0 },
      sort: { field: "lastName", direction: "asc" },
      filters,
    });

    if (result.status === "error") {
      throw result.err;
    }

    return result.result.data;
  };

  describe("list", () => {
    test("returns the employments of the organization with their employee", async () => {
      const data = await list();

      expect(data.map(({ employment: { id } }) => id)).toEqual([
        peterEmploymentId,
        anneEmploymentId,
        futureEmploymentId,
        formerEmploymentId,
      ]);
      expect(data.map(({ employee: { lastName } }) => lastName)).toEqual([
        "Keller",
        "Muster",
        "Weber",
        "Zeller",
      ]);
    });

    test("filters the employments valid on a date", async () => {
      const data = await list({ filters: { validOn: new Date("2026-03-01") } });

      expect(data.map(({ employment: { id } }) => id)).toEqual([
        peterEmploymentId,
        anneEmploymentId,
      ]);
    });

    test("returns the contributions of each employment", async () => {
      const data = await list();

      expect(
        data.map(({ contributions }) =>
          contributions
            .map(({ contribution, code }) => ({ contribution, code }))
            .toSorted((a, b) => a.contribution.localeCompare(b.contribution)),
        ),
      ).toEqual([
        [{ contribution: OrganizationContribution.SICKNESS_INSURANCE, code: "B1" }],
        [
          { contribution: OrganizationContribution.FAMILY_ALLOWANCE, code: null },
          { contribution: OrganizationContribution.SICKNESS_INSURANCE, code: "A1" },
        ],
        [],
        [],
      ]);
    });

    test("returns all the amounts without a date", async () => {
      const data = await list({ filters: { search: "must" } });

      expect(data.map(({ amounts }) => amounts.map(({ id }) => id).toSorted())).toEqual([
        [januaryAmountId, februaryAmountId].toSorted(),
      ]);
    });

    test("returns the amounts valid on the date", async () => {
      const data = await list({ filters: { search: "must", validOn: new Date("2026-01-15") } });

      expect(data.map(({ amounts }) => amounts.map(({ id }) => id))).toEqual([[januaryAmountId]]);
    });

    test("searches the employees", async () => {
      const data = await list({ filters: { search: "must" } });

      expect(data.map(({ employment: { id } }) => id)).toEqual([anneEmploymentId]);
    });

    test("filters the employments insured in a contribution whatever its code", async () => {
      const data = await list({
        filters: { insuredIn: OrganizationContribution.SICKNESS_INSURANCE },
      });

      expect(data.map(({ employment: { id } }) => id)).toEqual([
        peterEmploymentId,
        anneEmploymentId,
      ]);
    });

    test("filters the employments not insured in a contribution", async () => {
      const data = await list({
        filters: { notInsuredIn: OrganizationContribution.FAMILY_ALLOWANCE },
      });

      expect(data.map(({ employment: { id } }) => id)).toEqual([
        peterEmploymentId,
        futureEmploymentId,
        formerEmploymentId,
      ]);
    });

    test("combines the filters", async () => {
      const data = await list({
        filters: {
          insuredIn: OrganizationContribution.SICKNESS_INSURANCE,
          notInsuredIn: OrganizationContribution.FAMILY_ALLOWANCE,
          search: "must",
        },
      });

      expect(data).toEqual([]);
    });

    test("paginates the employments", async () => {
      const data = await list({ limit: 1 });

      expect(data.map(({ employment: { id } }) => id)).toEqual([peterEmploymentId]);
    });

    test("returns nothing to a user outside the organization", async () => {
      expect(await list({ userId: TEST_OTHER_USER_ID })).toEqual([]);
    });
  });
});
