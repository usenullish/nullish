import type { Tx } from "@usenullish/nullish-db";
import { DbSchema, PayslipStatus } from "@usenullish/nullish-schema/db";
import { RecordsSchema } from "@usenullish/nullish-schema/records";
import { and, desc, eq, gte, inArray, lt, ne, sql, type SQLWrapper } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import * as z from "zod";
import { convertBetweenCurrencies } from "./_currency";
import type { PayslipIds, PayslipOrganizationContribution } from "./drafts";
import { sumLines } from "./lines";
import { isOrganizationContributionWageType } from "./organization-contributions";

const IssuedOrganizationContributionSchema = z.strictObject({
  payslipId: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.id,
  contribution:
    RecordsSchema.Payroll.ContributionRatesSchema.SelectOrganizationContributionRatesSchema.shape
      .contribution,
  code: RecordsSchema.Payroll.ContributionRatesSchema.SelectOrganizationContributionRatesSchema
    .shape.code,
  bases: z.strictObject({
    lines: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipLinesSchema.shape.amount,
    contribution: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipLinesSchema.shape.amount,
  }),
});

export type IssuedOrganizationContribution = z.infer<typeof IssuedOrganizationContributionSchema>;

type Amount = PayslipOrganizationContribution["base"];

const currenciesTable = DbSchema.Core.Currencies.CurrenciesSchema;
const draftCurrenciesTable = alias(currenciesTable, "draft_currencies");
const payslipsTable = DbSchema.Payroll.Payslips.PayslipsSchema;
const draftsTable = alias(payslipsTable, "drafts");
const payslipLinesTable = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const organizationContributionsTable =
  DbSchema.Payroll.Payslips.PayslipOrganizationContributionsSchema;
const organizationContributionRatesTable =
  DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;
const wageTypesTable = DbSchema.Payroll.WageTypes.WageTypesSchema;
const wageTypeContributionsTable = DbSchema.Payroll.WageTypes.WageTypeContributionsSchema;

// For each payslip and contract (contribution and code), what the issued payslips of its employment
// earlier in the year were charged: the lines subject to the contract and the stored bases
export const listIssuedOrganizationContributions = async ({
  tx,
  payslipIds,
}: {
  tx: Tx;
  payslipIds: PayslipIds;
}): Promise<IssuedOrganizationContribution[]> => {
  // The employee and the employer each have a row with the same base, so only one of them is read
  const bases = tx
    .selectDistinctOn(
      [
        organizationContributionsTable.payslipId,
        organizationContributionRatesTable.contribution,
        organizationContributionRatesTable.code,
      ],
      {
        payslipId: organizationContributionsTable.payslipId,
        rateId: organizationContributionsTable.organizationContributionRateId,
        base: organizationContributionsTable.base,
      },
    )
    .from(organizationContributionsTable)
    .innerJoin(
      organizationContributionRatesTable,
      eq(
        organizationContributionRatesTable.id,
        organizationContributionsTable.organizationContributionRateId,
      ),
    )
    .orderBy(
      organizationContributionsTable.payslipId,
      organizationContributionRatesTable.contribution,
      organizationContributionRatesTable.code,
      desc(organizationContributionsTable.base),
    )
    .as("bases");

  const issuedContributions = tx
    .select({
      employmentId: payslipsTable.employmentId,
      startOn: payslipsTable.startOn,
      endOn: payslipsTable.endOn,
      currency: payslipsTable.currency,
      exchangeRate: payslipsTable.exchangeRate,
      contribution: organizationContributionRatesTable.contribution,
      code: organizationContributionRatesTable.code,
      lines: sumLines().as("lines"),
      base: sql<Amount>`max(${bases.base})`.as("base"),
    })
    .from(payslipsTable)
    .innerJoin(bases, eq(bases.payslipId, payslipsTable.id))
    .innerJoin(
      organizationContributionRatesTable,
      eq(organizationContributionRatesTable.id, bases.rateId),
    )
    .innerJoin(payslipLinesTable, eq(payslipLinesTable.payslipId, payslipsTable.id))
    .innerJoin(wageTypesTable, eq(wageTypesTable.id, payslipLinesTable.wageTypeId))
    .innerJoin(
      wageTypeContributionsTable,
      and(
        eq(wageTypeContributionsTable.wageTypeId, wageTypesTable.id),
        isOrganizationContributionWageType(),
      ),
    )
    .where(
      and(
        ne(payslipsTable.status, PayslipStatus.DRAFT),
        inArray(
          payslipsTable.employmentId,
          tx
            .select({ employmentId: draftsTable.employmentId })
            .from(draftsTable)
            .where(inArray(draftsTable.id, payslipIds)),
        ),
      ),
    )
    .groupBy(payslipsTable.id, organizationContributionRatesTable.id)
    .as("issued_contributions");

  const convertAmount = (amount: SQLWrapper) =>
    convertBetweenCurrencies({
      amount,
      from: {
        exchangeRate: issuedContributions.exchangeRate,
        decimals: currenciesTable.decimals,
      },
      to: { exchangeRate: draftsTable.exchangeRate, decimals: draftCurrenciesTable.decimals },
    });

  const rows = await tx
    .select({
      payslipId: draftsTable.id,
      contribution: issuedContributions.contribution,
      code: issuedContributions.code,
      bases: {
        lines: sql`sum(${convertAmount(issuedContributions.lines)})`.mapWith(
          payslipLinesTable.amount,
        ),
        contribution: sql`sum(${convertAmount(issuedContributions.base)})`.mapWith(
          organizationContributionsTable.base,
        ),
      },
    })
    .from(draftsTable)
    .innerJoin(
      issuedContributions,
      and(
        eq(issuedContributions.employmentId, draftsTable.employmentId),
        gte(issuedContributions.startOn, sql`date_trunc('year', ${draftsTable.startOn})`),
        lt(issuedContributions.endOn, draftsTable.startOn),
      ),
    )
    .innerJoin(currenciesTable, eq(currenciesTable.code, issuedContributions.currency))
    .innerJoin(draftCurrenciesTable, eq(draftCurrenciesTable.code, draftsTable.currency))
    .where(inArray(draftsTable.id, payslipIds))
    .groupBy(draftsTable.id, issuedContributions.contribution, issuedContributions.code);

  return rows.map((row) => IssuedOrganizationContributionSchema.parse(row));
};
