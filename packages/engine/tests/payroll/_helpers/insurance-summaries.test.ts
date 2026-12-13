import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { asc, desc } from "drizzle-orm";
import { assertNonNullish, type Nullable, type Option } from "@usenullish/nullish-common";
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
import type { Composites } from "@usenullish/nullish-schema/composites";
import {
  listEmployments,
  loadInsuranceSummaries,
} from "../../../src/payroll/_helpers/insurance-summaries";
import {
  createOrganization,
  resetDb,
  seedUsers,
  TEST_USER_ID,
  workingScheduleIdOf,
  insertEmployment,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

type FilterInsuranceSummaries = Composites["InsuranceSummaries"]["Filter"];

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const employments = DbSchema.Payroll.Employments.EmploymentsSchema;
const employmentContributions =
  DbSchema.Payroll.EmploymentContributions.EmploymentContributionsSchema;
const individualContributionAmounts =
  DbSchema.Payroll.IndividualContributionAmounts.IndividualContributionAmountsSchema;

describe("payroll/_helpers/insurance-summaries", () => {
  let organizationId: string;
  let otherOrganizationId: string;
  let anneEmploymentId: string;
  let peterEmploymentId: string;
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

  const createEmployment = async ({
    organizationId,
    lastName,
    startOn,
    endOn = null,
  }: {
    organizationId: string;
    lastName: string;
    startOn: string;
    endOn?: Nullable<string>;
  }): Promise<string> =>
    await insertEmployment({
      db,
      organizationId,
      employeeId: await createEmployee({ organizationId, lastName }),
      startOn: new Date(startOn),
      endOn: endOn === null ? null : new Date(endOn),
      workingScheduleId: await workingScheduleIdOf(db, organizationId),
    });

  const insertAmount = async ({
    startOn,
    endOn,
  }: {
    startOn: string;
    endOn: Nullable<string>;
  }): Promise<string> => {
    const [row] = await db
      .insert(individualContributionAmounts)
      .values({
        organizationId,
        employmentId: anneEmploymentId,
        contribution: IndividualContribution.OCCUPATIONAL_PENSION,
        startOn: new Date(startOn),
        endOn: endOn === null ? null : new Date(endOn),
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

    organizationId = await createOrganization(db, TEST_USER_ID);
    otherOrganizationId = await createOrganization(db, TEST_USER_ID);

    anneEmploymentId = await createEmployment({
      organizationId,
      lastName: "Muster",
      startOn: "2026-01-01",
    });
    peterEmploymentId = await createEmployment({
      organizationId,
      lastName: "Keller",
      startOn: "2026-03-01",
    });
    formerEmploymentId = await createEmployment({
      organizationId,
      lastName: "Zeller",
      startOn: "2024-01-01",
      endOn: "2025-06-30",
    });
    await createEmployment({
      organizationId: otherOrganizationId,
      lastName: "Other",
      startOn: "2026-01-01",
    });

    await db.insert(employmentContributions).values([
      {
        organizationId,
        employmentId: anneEmploymentId,
        contribution: OrganizationContribution.SICKNESS_INSURANCE,
        code: "A1",
      },
      {
        organizationId,
        employmentId: peterEmploymentId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        code: null,
      },
    ]);

    januaryAmountId = await insertAmount({ startOn: "2026-01-01", endOn: "2026-01-31" });
    februaryAmountId = await insertAmount({ startOn: "2026-02-01", endOn: null });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  const list = ({
    organizationId: listOrganizationId = organizationId,
    filters,
    limit = 100,
  }: {
    organizationId?: string;
    filters?: Option<FilterInsuranceSummaries>;
    limit?: number;
  } = {}) =>
    db.transaction((tx) =>
      listEmployments({
        tx,
        organizationId: listOrganizationId,
        filters,
        pagination: { limit, offset: 0 },
        orderBy: [asc(employees.lastName), desc(employments.id)],
      }),
    );

  const load = async (filters?: FilterInsuranceSummaries) => {
    const rows = await list({ filters });
    const [first, ...rest] = rows;
    assertNonNullish(first);

    return await db.transaction((tx) =>
      loadInsuranceSummaries({ tx, employments: [first, ...rest], validOn: filters?.validOn }),
    );
  };

  describe("listEmployments", () => {
    test("returns the employments of the organization with their employee, in the given order", async () => {
      const rows = await list();

      expect(rows.map(({ employment: { id } }) => id)).toEqual([
        peterEmploymentId,
        anneEmploymentId,
        formerEmploymentId,
      ]);
      expect(rows.map(({ employee: { lastName } }) => lastName)).toEqual([
        "Keller",
        "Muster",
        "Zeller",
      ]);
    });

    test("does not return the employments of another organization", async () => {
      const rows = await list({ organizationId: otherOrganizationId });

      expect(rows.map(({ employee: { lastName } }) => lastName)).toEqual(["Other"]);
    });

    test("returns the employments valid on a date", async () => {
      const rows = await list({ filters: { validOn: new Date("2026-02-01") } });

      expect(rows.map(({ employment: { id } }) => id)).toEqual([anneEmploymentId]);
    });

    test("returns an employment ending on the date", async () => {
      const rows = await list({ filters: { validOn: new Date("2025-06-30") } });

      expect(rows.map(({ employment: { id } }) => id)).toEqual([formerEmploymentId]);
    });

    test("searches the employees", async () => {
      const rows = await list({ filters: { search: "kel" } });

      expect(rows.map(({ employment: { id } }) => id)).toEqual([peterEmploymentId]);
    });

    test("returns the employments insured in a contribution", async () => {
      const rows = await list({
        filters: { insuredIn: OrganizationContribution.SICKNESS_INSURANCE },
      });

      expect(rows.map(({ employment: { id } }) => id)).toEqual([anneEmploymentId]);
    });

    test("returns the employments not insured in a contribution", async () => {
      const rows = await list({
        filters: { notInsuredIn: OrganizationContribution.SICKNESS_INSURANCE },
      });

      expect(rows.map(({ employment: { id } }) => id)).toEqual([
        peterEmploymentId,
        formerEmploymentId,
      ]);
    });

    test("paginates the employments", async () => {
      const rows = await list({ limit: 1 });

      expect(rows.map(({ employment: { id } }) => id)).toEqual([peterEmploymentId]);
    });
  });

  describe("loadInsuranceSummaries", () => {
    test("returns a summary per employment, in the given order", async () => {
      const summaries = await load();

      expect(summaries.map(({ employment: { id } }) => id)).toEqual([
        peterEmploymentId,
        anneEmploymentId,
        formerEmploymentId,
      ]);
    });

    test("does not mix the contributions of several employments", async () => {
      const summaries = await load();

      expect(
        summaries.map(({ contributions }) =>
          contributions.map(({ contribution, code }) => ({ contribution, code })),
        ),
      ).toEqual([
        [{ contribution: OrganizationContribution.FAMILY_ALLOWANCE, code: null }],
        [{ contribution: OrganizationContribution.SICKNESS_INSURANCE, code: "A1" }],
        [],
      ]);
    });

    test("returns all the amounts without a date", async () => {
      const summaries = await load({ search: "must" });

      expect(summaries.map(({ amounts }) => amounts.map(({ id }) => id).toSorted())).toEqual([
        [januaryAmountId, februaryAmountId].toSorted(),
      ]);
    });

    test("returns the amounts valid on the date", async () => {
      const summaries = await load({ search: "must", validOn: new Date("2026-03-15") });

      expect(summaries.map(({ amounts }) => amounts.map(({ id }) => id))).toEqual([
        [februaryAmountId],
      ]);
    });

    test("returns an amount ending on the date", async () => {
      const summaries = await load({ search: "must", validOn: new Date("2026-01-31") });

      expect(summaries.map(({ amounts }) => amounts.map(({ id }) => id))).toEqual([
        [januaryAmountId],
      ]);
    });
  });
});
