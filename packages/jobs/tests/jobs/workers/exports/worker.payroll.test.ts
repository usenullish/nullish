import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { assertNonNullish, type Result } from "@usenullish/nullish-common";
import { envDataDir, envDbUrl } from "@usenullish/nullish-env";
import {
  ContributionPayer,
  DbSchema,
  ExemptionWaiverType,
  OrganizationContribution,
  StatutoryContribution,
  WageRecurrence,
} from "@usenullish/nullish-schema/db";
import { StoragePath } from "@usenullish/nullish-schema/jobs";
import {
  createBatch,
  createContact,
  createEmployee,
  createEmployeeBankRelation,
  createEmployment,
  createIndividualContributionAmount,
  createOrganization,
  createWage,
  resetDb,
  seedUser,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  wageTypeIdByCode,
} from "../../../_test-utils";
import { DraftPayslipsWorker } from "../../../../src/jobs/workers/draft-payslips/worker";
import { ExportsWorker } from "../../../../src/jobs/workers/exports/worker";
import { IssuePayslipsWorker } from "../../../../src/jobs/workers/issue-payslips/worker";
import { PayPayslipsWorker } from "../../../../src/jobs/workers/pay-payslips/worker";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const periods = DbSchema.Ledger.Periods.PeriodsSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const wageTypes = DbSchema.Payroll.WageTypes.WageTypesSchema;
const employmentContributions =
  DbSchema.Payroll.EmploymentContributions.EmploymentContributionsSchema;
const exemptionWaivers = DbSchema.Payroll.ExemptionWaivers.ExemptionWaiversSchema;
const organizationContributionRates =
  DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;
const statutoryAdminCostRates =
  DbSchema.Payroll.StatutoryAdminCostRates.StatutoryAdminCostRatesSchema;
const statutoryContributionRates =
  DbSchema.Payroll.StatutoryContributionRates.StatutoryContributionRatesSchema;

const TABLES = [
  { file: "core/payroll_settings", table: DbSchema.Core.Payroll.PayrollSettingsSchema },
  { file: "core/contacts", table: DbSchema.Core.Contacts.OrganizationContactsSchema },
  {
    file: "payroll/working_schedules",
    table: DbSchema.Payroll.WorkingSchedules.WorkingSchedulesSchema,
  },
  {
    file: "payroll/organization_contribution_rates",
    table: DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema,
  },
  {
    file: "payroll/statutory_admin_cost_rates",
    table: DbSchema.Payroll.StatutoryAdminCostRates.StatutoryAdminCostRatesSchema,
  },
  { file: "payroll/employees", table: DbSchema.Payroll.Employees.EmployeesSchema },
  {
    file: "payroll/bank_relations",
    table: DbSchema.Payroll.BankRelations.EmployeeBankRelationsSchema,
  },
  {
    file: "payroll/salary_certificates",
    table: DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema,
  },
  {
    file: "payroll/salary_certificate_attributes",
    table: DbSchema.Payroll.SalaryCertificates.SalaryCertificateAttributesSchema,
  },
  { file: "payroll/employments", table: DbSchema.Payroll.Employments.EmploymentsSchema },
  { file: "payroll/positions", table: DbSchema.Payroll.Employments.PositionsSchema },
  { file: "payroll/wages", table: DbSchema.Payroll.Wages.WagesSchema },
  {
    file: "payroll/employment_contributions",
    table: DbSchema.Payroll.EmploymentContributions.EmploymentContributionsSchema,
  },
  {
    file: "payroll/individual_contribution_amounts",
    table: DbSchema.Payroll.IndividualContributionAmounts.IndividualContributionAmountsSchema,
  },
  {
    file: "payroll/exemption_waivers",
    table: DbSchema.Payroll.ExemptionWaivers.ExemptionWaiversSchema,
  },
  { file: "payroll/batches", table: DbSchema.Payroll.Batches.BatchesSchema },
  {
    file: "payroll/batch_exchange_rates",
    table: DbSchema.Payroll.BatchExchangeRates.BatchExchangeRatesSchema,
  },
  {
    file: "payroll/batch_journal_entries",
    table: DbSchema.Payroll.BatchJournal.BatchJournalEntriesSchema,
  },
  { file: "payroll/payslips", table: DbSchema.Payroll.Payslips.PayslipsSchema },
  { file: "payroll/lines", table: DbSchema.Payroll.Payslips.PayslipLinesSchema },
  {
    file: "payroll/statutory_contributions",
    table: DbSchema.Payroll.Payslips.PayslipStatutoryContributionsSchema,
  },
  {
    file: "payroll/organization_contributions",
    table: DbSchema.Payroll.Payslips.PayslipOrganizationContributionsSchema,
  },
  {
    file: "payroll/individual_contributions",
    table: DbSchema.Payroll.Payslips.PayslipIndividualContributionsSchema,
  },
  {
    file: "payroll/statutory_admin_costs",
    table: DbSchema.Payroll.Payslips.PayslipStatutoryAdminCostsSchema,
  },
  {
    file: "payroll/payslip_journal_entries",
    table: DbSchema.Payroll.PayslipJournal.PayslipJournalEntriesSchema,
  },
];

const assertSuccess = <T>(result: Result<T>): T => {
  if (result.status === "error") {
    throw result.err;
  }

  return result.result;
};

const seedRates = async ({ organizationId }: { organizationId: string }) => {
  await db.insert(organizationContributionRates).values({
    organizationId,
    contribution: OrganizationContribution.FAMILY_ALLOWANCE,
    startOn: new Date("2026-01-01"),
    payer: ContributionPayer.EMPLOYER,
    rate: 1.2,
  });

  await db.insert(statutoryAdminCostRates).values({
    organizationId,
    contribution: StatutoryContribution.SOCIAL_SECURITY,
    startOn: new Date("2026-01-01"),
    payer: ContributionPayer.EMPLOYER,
    rate: 2.55,
  });
};

const hire = async ({
  organizationId,
  currency,
}: {
  organizationId: string;
  currency: string;
}): Promise<string> => {
  const employeeId = await createEmployee({ db, organizationId });
  const { employmentId } = await createEmployment({ db, organizationId, employeeId });

  await createWage({
    db,
    organizationId,
    employmentId,
    wageTypeId: await wageTypeIdByCode({ db, organizationId, code: "1000" }),
    currency,
  });
  await createIndividualContributionAmount({ db, organizationId, employmentId, currency });
  await db.insert(employmentContributions).values({
    organizationId,
    employmentId,
    contribution: OrganizationContribution.FAMILY_ALLOWANCE,
  });

  return employmentId;
};

const seedFormerEmployee = async ({ organizationId }: { organizationId: string }) => {
  const startOn = new Date("2024-01-01");
  const endOn = new Date("2025-12-31");

  const employeeId = await createEmployee({ db, organizationId });
  const bankRelationId = await createEmployeeBankRelation({
    db,
    organizationId,
    employeeId,
    disabledAt: new Date("2025-12-31"),
  });
  const { employmentId, positionId } = await createEmployment({
    db,
    organizationId,
    employeeId,
    startOn,
    endOn,
  });
  const amountId = await createIndividualContributionAmount({
    db,
    organizationId,
    employmentId,
    startOn,
    endOn,
  });
  await db.insert(exemptionWaivers).values({
    organizationId,
    employmentId,
    type: ExemptionWaiverType.SMALL_SALARY,
    startYear: 2025,
    endYear: 2025,
  });

  return { bankRelationId, employmentId, positionId, amountId };
};

const seedPayslips = async ({
  organizationId,
  userId,
}: {
  organizationId: string;
  userId: string;
}) => {
  await db.insert(periods).values({
    organizationId,
    startOn: new Date("2026-01-01"),
    endOn: new Date("2026-12-31"),
  });

  const employmentId = await hire({ organizationId, currency: "CHF" });
  await hire({ organizationId, currency: "EUR" });

  const batchId = await createBatch({ db, organizationId });

  assertSuccess(
    await DraftPayslipsWorker.create({
      db,
      payload: { userId, batchId, exchangeRates: [{ currency: "EUR", exchangeRate: 0.93 }] },
    }).draft(),
  );
  assertSuccess(await IssuePayslipsWorker.create({ db, payload: { userId, batchId } }).issue());

  const [payslip] = await db
    .select({ id: payslips.id })
    .from(payslips)
    .where(eq(payslips.employmentId, employmentId));
  assertNonNullish(payslip);

  assertSuccess(
    await PayPayslipsWorker.create({
      db,
      payload: {
        userId,
        batchId,
        payslipIds: [payslip.id],
        currency: "CHF",
        exchangeRate: 1,
        validOn: "2026-03-25",
        bankRelationId: null,
      },
    }).pay(),
  );
};

const seedPayroll = async ({
  organizationId,
  userId,
}: {
  organizationId: string;
  userId: string;
}) => {
  await createContact({ db, organizationId });
  await seedRates({ organizationId });

  const former = await seedFormerEmployee({ organizationId });

  await seedPayslips({ organizationId, userId });

  return former;
};

const exportDir = ({ organizationId }: { organizationId: string }): string =>
  join(envDataDir(), StoragePath.Organizations, organizationId);

describe("ExportsWorker, payroll", () => {
  let organizationId: string;
  let otherOrganizationId: string;
  let former: Awaited<ReturnType<typeof seedPayroll>>;
  let files: Map<string, unknown>;

  const rowsOf = (file: string) => files.get(`${file}.json`);

  const idsOf = (file: string): string[] =>
    (rowsOf(file) as { id: string }[]).map(({ id }) => id).sort();

  beforeAll(async () => {
    await resetDb({ db });
    await seedUser({ db });
    await seedUser({ db, userId: TEST_OTHER_USER_ID });

    organizationId = await createOrganization({ db, withAddress: true });
    otherOrganizationId = await createOrganization({
      db,
      withAddress: true,
      userId: TEST_OTHER_USER_ID,
    });

    former = await seedPayroll({ organizationId, userId: TEST_USER_ID });
    await seedPayroll({ organizationId: otherOrganizationId, userId: TEST_OTHER_USER_ID });

    const { exportId } = assertSuccess(
      await ExportsWorker.create({ db, payload: { userId: TEST_USER_ID, organizationId } }).run(),
    );

    const bytes = await Bun.file(join(exportDir({ organizationId }), `${exportId}.tar.gz`)).bytes();
    const archive = await new Bun.Archive(bytes).files();

    files = new Map(
      await Promise.all(
        [...archive].map(async ([path, file]) => [path, JSON.parse(await file.text())] as const),
      ),
    );
  });

  afterAll(async () => {
    await rm(exportDir({ organizationId }), { recursive: true, force: true });
    await resetDb({ db });
    await client.close();
  });

  test.each(TABLES)("exports every row of $file", async ({ file, table }) => {
    const rows = await db
      .select({ id: table.id })
      .from(table)
      .where(eq(table.organizationId, organizationId));

    expect(rows.length).toBeGreaterThan(0);
    expect(idsOf(file)).toEqual(rows.map(({ id }) => id).sort());
  });

  test("exports the former employees and their disabled bank account", () => {
    expect(idsOf("payroll/employments")).toContain(former.employmentId);
    expect(idsOf("payroll/positions")).toContain(former.positionId);
    expect(idsOf("payroll/individual_contribution_amounts")).toContain(former.amountId);
    expect(idsOf("payroll/bank_relations")).toContain(former.bankRelationId);
  });

  test("exports the wage types with their contributions, their recurrences and their purpose", async () => {
    const rows = await db
      .select({ id: wageTypes.id })
      .from(wageTypes)
      .where(eq(wageTypes.organizationId, organizationId));

    expect(rowsOf("payroll/wage_types")).toHaveLength(rows.length);
    expect(rowsOf("payroll/wage_types")).toContainEqual({
      wageType: expect.objectContaining({ code: "1000" }),
      contributions: expect.arrayContaining(["social_security"]),
      recurrences: [WageRecurrence.MONTHLY],
      systemPurpose: null,
    });
  });

  test("exports the statutory rates the contributions refer to", async () => {
    const rows = await db
      .select({ id: statutoryContributionRates.id })
      .from(statutoryContributionRates);

    expect(idsOf("payroll/statutory_contribution_rates")).toEqual(rows.map(({ id }) => id).sort());
  });

  test("exports nothing of another organization", () => {
    expect(JSON.stringify([...files.values()])).not.toContain(otherOrganizationId);
  });
});
